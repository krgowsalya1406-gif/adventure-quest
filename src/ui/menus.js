// Title, character select, settings, pause, inventory, journal, shop, garage and map screens.
import { ITEMS, RECIPES, CHARACTERS, MISSIONS, VEHICLES, OUTFITS, ACHIEVEMENTS, PLACES, JOBS, BUSINESSES } from '../data.js';
import { saveSettings, loadGame } from '../core/save.js';
import { el } from './hud.js';

export class Menus {
  constructor(game) {
    this.game = game;
    this.root = el('<div id="screen" class="hidden"></div>');
    document.getElementById('ui').appendChild(this.root);
    this.name = null;
    this.root.addEventListener('click', (e) => { if (e.target.closest('button')) { game.audio.start(); game.audio.click(); } });
  }

  open(name, html, cls = '') {
    this.name = name;
    this.root.className = cls;
    this.root.innerHTML = html;
    return this.root;
  }
  close() { this.name = null; this.root.className = 'hidden'; this.root.innerHTML = ''; }
  on(sel, fn) { this.root.querySelectorAll(sel).forEach((b) => { b.onclick = () => fn(b.dataset.v, b); }); }

  title() {
    const has = !!loadGame();
    this.open('title', `<div class="titlebox">
      <h1><span>Adventure Quest</span><em>Open World</em></h1>
      <p>Explore. Drive. Discover the secrets of Willowbrook.</p>
      <nav>
        <button data-v="new">New Game</button>
        <button data-v="continue" ${has ? '' : 'disabled title="No saved game yet"'}>Continue</button>
        <button data-v="settings">Settings</button>
        <button data-v="exit">Exit</button>
      </nav></div>`, 'title');
    this.on('button', (v) => {
      if (v === 'new') this.select(has);
      if (v === 'continue') this.game.continueGame();
      if (v === 'settings') this.settings(() => this.title());
      if (v === 'exit') this.farewell();
    });
  }

  farewell() {
    this.open('exit', `<div class="titlebox"><h1><span>Farewell</span><em>for now</em></h1>
      <p>Your progress is saved on this device. You can close this tab.</p><nav><button data-v="back">Back to title</button></nav></div>`, 'title solid');
    window.close();
    this.on('button', () => this.title());
  }

  select(hasSave) {
    let chosen = 'rogue';
    this.open('select', `<div class="selectbox">
      <h2>Choose your adventurer</h2>
      <div class="cards">${CHARACTERS.map((c) => `<button class="card" data-v="${c.id}"><b>${c.name}</b><span>${c.role}</span><small>${c.perk}</small></button>`).join('')}</div>
      ${hasSave ? '<p class="warn">Starting a new game replaces your saved progress.</p>' : ''}
      <nav><button id="back">Back</button><button id="go" class="primary">Begin adventure</button></nav>
    </div>`, 'select');
    const mark = () => this.root.querySelectorAll('.card').forEach((b) => b.classList.toggle('on', b.dataset.v === chosen));
    this.on('.card', (v) => { chosen = v; mark(); this.game.preview(v); });
    this.root.querySelector('#back').onclick = () => { this.game.preview(null); this.title(); };
    this.root.querySelector('#go').onclick = () => this.game.newGame(chosen);
    mark(); this.game.preview(chosen);
  }

  settings(back) {
    const s = this.game.settings;
    const slider = (k, label, max = 1) => `<label>${label}<input type="range" data-k="${k}" min="${k === 'sens' ? 0.3 : 0}" max="${max}" step="0.05" value="${s[k]}"></label>`;
    this.open('settings', `<div class="window small"><h2>Settings</h2>
      <label>Graphics quality<select data-k="quality">${['low', 'medium', 'high'].map((q) => `<option ${s.quality === q ? 'selected' : ''}>${q}</option>`).join('')}</select></label>
      ${slider('master', 'Master volume')}${slider('music', 'Music')}${slider('sfx', 'Sound effects')}
      <label>Mute all<input type="checkbox" data-k="mute" ${s.mute ? 'checked' : ''}></label>
      ${slider('sens', 'Mouse sensitivity', 2.5)}
      <label>Invert mouse Y<input type="checkbox" data-k="invertY" ${s.invertY ? 'checked' : ''}></label>
      <nav><button class="primary" id="done">Done</button></nav></div>`, 'modal');
    this.root.querySelectorAll('[data-k]').forEach((i) => {
      i.oninput = () => {
        s[i.dataset.k] = i.type === 'checkbox' ? i.checked : i.type === 'range' ? +i.value : i.value;
        saveSettings(s); this.game.audio.start(); this.game.applySettings();
      };
    });
    this.root.querySelector('#done').onclick = back;
  }

  pause() {
    this.open('pause', `<div class="window small"><h2>Paused</h2><nav class="col">
      <button data-v="resume" class="primary">Resume</button><button data-v="map">Map</button><button data-v="journal">Mission journal</button>
      <button data-v="settings">Settings</button><button data-v="view">Switch camera view (V)</button><button data-v="unstuck">Unstuck (return to village)</button>
      <button data-v="restart">Restart adventure</button><button data-v="quit">Save and quit to title</button></nav></div>`, 'modal');
    this.on('button', (v, b) => {
      const g = this.game;
      if (v === 'resume') g.resume();
      if (v === 'map') this.map();
      if (v === 'journal') this.journal();
      if (v === 'settings') this.settings(() => this.pause());
      if (v === 'view') { g.rig.toggle(); g.resume(); }
      if (v === 'unstuck') { g.unstuck(); g.resume(); }
      if (v === 'restart') { if (b.dataset.sure) g.newGame(g.state.character); else { b.dataset.sure = 1; b.textContent = 'Click again to erase progress and restart'; } }
      if (v === 'quit') g.quit();
    });
  }

  header(title, tab) {
    return `<header><h2>${title}</h2><div class="tabs">${[['inventory', 'Inventory (I)'], ['journal', 'Journal (J)'], ['map', 'Map (M)']]
      .map(([k, l]) => `<button data-tab="${k}" class="${k === tab ? 'on' : ''}">${l}</button>`).join('')}</div><button id="close">✕ Close</button></header>`;
  }
  wireHeader() {
    this.root.querySelectorAll('[data-tab]').forEach((b) => { b.onclick = () => this[b.dataset.tab](); });
    this.root.querySelector('#close').onclick = () => this.game.resume();
  }

  inventory(cat = 'All', note = '') {
    const g = this.game, s = g.state;
    const cats = ['All', 'Food', 'Water', 'Tools', 'Keys', 'Treasure', 'Collectibles', 'Materials', 'Mission Objects'];
    const items = Object.entries(s.inv).filter(([id]) => cat === 'All' || ITEMS[id].cat === cat);
    this.open('inventory', `<div class="window">${this.header('Inventory', 'inventory')}
      <div class="cols"><section>
        <div class="filters">${cats.map((c) => `<button data-cat="${c}" class="${c === cat ? 'on' : ''}">${c}</button>`).join('')}</div>
        <div class="grid"><div class="item"><i>🪙</i><b>Coins</b><span>×${s.coins}</span></div>
          ${items.map(([id, n]) => `<button class="item ${s.equipped === id ? 'on' : ''}" data-use="${id}"><i>${ITEMS[id].icon}</i><b>${ITEMS[id].name}</b><span>×${n}</span><small>${ITEMS[id].tool ? (s.equipped === id ? 'Equipped' : 'Equip') : ITEMS[id].food || ITEMS[id].water || ITEMS[id].health || id === 'campfire' ? 'Use' : ITEMS[id].cat}</small></button>`).join('')}
        </div><p class="note">${note}</p></section>
      <aside><h3>Crafting</h3>${RECIPES.map((r) => `<button class="recipe" data-craft="${r.out}" ${g.inventory.canCraft(r) ? '' : 'disabled'}>${ITEMS[r.out].icon} ${ITEMS[r.out].name}<small>${Object.entries(r.need).map(([k, n]) => `${n} ${ITEMS[k].name} (${g.inventory.count(k)})`).join(', ')}</small></button>`).join('')}
        <h3>Upgrades · ${s.points} point${s.points === 1 ? '' : 's'}</h3>${['health', 'stamina', 'speed'].map((k) => `<button class="recipe" data-up="${k}" ${s.points && s.upgrades[k] < 5 ? '' : 'disabled'}>${k[0].toUpperCase() + k.slice(1)} ${'●'.repeat(s.upgrades[k])}${'○'.repeat(5 - s.upgrades[k])}</button>`).join('')}
      </aside></div></div>`, 'modal');
    this.wireHeader();
    this.root.querySelectorAll('[data-cat]').forEach((b) => { b.onclick = () => this.inventory(b.dataset.cat); });
    this.root.querySelectorAll('[data-use]').forEach((b) => { b.onclick = () => this.inventory(cat, g.inventory.use(b.dataset.use)); });
    this.root.querySelectorAll('[data-craft]').forEach((b) => { b.onclick = () => { g.inventory.craft(b.dataset.craft); g.save(); this.inventory(cat, `Crafted ${ITEMS[b.dataset.craft].name}`); }; });
    this.root.querySelectorAll('[data-up]').forEach((b) => { b.onclick = () => { g.progress.upgrade(b.dataset.up); g.save(); this.inventory(cat); }; });
  }

  journal() {
    const g = this.game, s = g.state;
    const card = (m) => {
      const r = s.missions[m.id], status = !r ? (m.main ? 'Locked' : `Not started · ask ${m.giver === 'post' ? 'Courier Finn' : m.giver === 'kid' ? 'Little Tam' : m.giver === 'racer' ? 'Zed' : 'Healer Ysa'}`) : r.status === 'done' ? 'Completed ✓' : 'Active';
      const rw = m.reward;
      return `<div class="mission ${r?.status || 'locked'} ${s.tracked === m.id ? 'on' : ''}">
        <h4>${m.title}<em>${status}</em></h4><p>${m.desc}</p>
        <p><b>Objective:</b> ${r?.status === 'active' ? `${g.missions.step(m.id).text} — ${g.missions.progressText(m.id)}` : r?.status === 'done' ? 'All objectives complete' : m.steps[0].text}</p>
        <small>📍 ${PLACES[m.location].name} · 🎁 ${rw.xp} XP, ${rw.coins} coins${rw.items ? `, ${Object.keys(rw.items).map((k) => ITEMS[k].name).join(', ')}` : ''}${m.unlockText ? ` · ${m.unlockText}` : ''}</small>
        ${r?.status === 'active' && s.tracked !== m.id ? `<button data-track="${m.id}">Track</button>` : ''}</div>`;
    };
    this.open('journal', `<div class="window">${this.header('Mission Journal', 'journal')}
      <div class="cols"><section class="scroll"><h3>Main quest</h3>${MISSIONS.filter((m) => m.main).map(card).join('')}<h3>Side missions</h3>${MISSIONS.filter((m) => !m.main).map(card).join('')}</section>
      <aside><h3>Achievements</h3>${Object.entries(ACHIEVEMENTS).map(([k, [t, d]]) => `<div class="badge ${s.achievements[k] ? 'on' : ''}">🏅 <b>${t}</b><small>${d}</small></div>`).join('')}</aside></div></div>`, 'modal');
    this.wireHeader();
    this.root.querySelectorAll('[data-track]').forEach((b) => { b.onclick = () => { s.tracked = b.dataset.track; g.map.waypoint = null; this.journal(); }; });
  }

  /** The in-game smartphone. */
  phone(app = 'home', note = '') {
    const g = this.game, s = g.state, eco = g.economy, e = eco.data;
    const apps = [['bank', '🏦', 'Bank'], ['jobs', '💼', 'Jobs'], ['business', '🏪', 'Business'], ['messages', '✉️', `Messages${e.unread ? ` (${e.unread})` : ''}`], ['contacts', '👥', 'Contacts'], ['gps', '🗺️', 'Map & GPS']];
    const row = (title, sub, button) => `<div class="line"><b>${title}<small>${sub}</small></b>${button}</div>`;
    const amounts = (kind, have) => [50, 200, 'all'].map((n) => `<button data-${kind}="${n}" ${have > 0 ? '' : 'disabled'}>${n === 'all' ? 'All' : n}</button>`).join('');
    let body = '';
    if (app === 'home') body = `<div class="grid">${apps.map(([id, icon, label]) => `<button class="item" data-app="${id}"><i>${icon}</i><b>${label}</b></button>`).join('')}</div>`;
    if (app === 'bank') body = `<p>Balance: <b>🪙 ${e.bank}</b><br>In your pocket: 🪙 ${s.coins}</p>
      <h3>Deposit</h3><div class="filters">${amounts('dep', s.coins)}</div><h3>Withdraw</h3><div class="filters">${amounts('wd', e.bank)}</div>
      <p><small>Savings earn 2% each game day, up to 50 coins.</small></p>`;
    if (app === 'jobs') body = Object.entries(JOBS).map(([id, j]) => row(`${j.name} · 🪙 ${j.pay}`, j.task,
      e.shift?.id === id ? `<button data-quit="${id}">Quit shift</button>` : `<button data-work="${id}" ${eco.canWork(id) ? '' : 'disabled'}>${e.worked[id] === e.day ? 'Done today' : 'Start'}</button>`)).join('');
    if (app === 'business') body = `<p>Bank balance: 🪙 ${e.bank}</p>` + Object.entries(BUSINESSES).map(([id, b]) => row(`${b.name} · 🪙 ${b.price}`, `Earns ${b.income} coins a day`,
      `<button data-buy="${id}" ${!eco.owns(id) && e.bank >= b.price ? '' : 'disabled'}>${eco.owns(id) ? 'Owned' : 'Buy'}</button>`)).join('');
    if (app === 'messages') { e.unread = 0; body = e.inbox.map((m) => row(m.from, `Day ${m.day}: ${m.text}`, '')).join('') || '<p>No messages yet.</p>'; }
    if (app === 'contacts') body = g.npcs.list.filter((n) => ['Mission giver', 'Shopkeeper', 'Racer', 'Fisherman', 'City clerk'].includes(n.def.role))
      .map((n) => row(n.def.name, n.def.role, `<button data-gps="${n.id}">Set GPS</button>`)).join('');
    this.open('phone', `<div class="window small phone"><header><h2>📱 ${app === 'home' ? `Day ${e.day}` : apps.find((a) => a[0] === app)[2].replace(/ \(.*/, '')}</h2><button id="close">✕ Close</button></header>
      <div class="scroll">${body}</div><p class="note">${note}</p>${app === 'home' ? '' : '<nav><button data-app="home">‹ Home</button></nav>'}</div>`, 'modal');
    const each = (attr, fn) => this.root.querySelectorAll(`[data-${attr}]`).forEach((b) => { b.onclick = () => fn(b.getAttribute(`data-${attr}`)); });
    this.root.querySelector('#close').onclick = () => g.resume();
    each('app', (id) => (id === 'gps' ? this.map() : this.phone(id)));
    each('dep', (n) => this.phone(app, `Deposited ${eco.deposit(n === 'all' ? s.coins : +n)} coins`));
    each('wd', (n) => this.phone(app, `Withdrew ${eco.withdraw(n === 'all' ? e.bank : +n)} coins`));
    each('work', (id) => { eco.startShift(id); g.map.waypoint = null; this.phone(app, 'Shift started. Follow the green marker.'); });
    each('quit', () => { eco.quitShift(); this.phone(app, 'Shift cancelled'); });
    each('buy', (id) => { eco.buy(id); this.phone(app); });
    each('gps', (id) => { const n = g.npcs.get(id); g.map.waypoint = [n.pos.x, n.pos.z]; this.phone(app, `GPS set to ${n.def.name}`); });
  }

  map() {
    const g = this.game, block = g.travelBlock();
    const spots = Object.keys(PLACES).filter((id) => g.state.discovered[id]);
    this.open('map', `<div class="window full">${this.header('World Map', 'map')}
      <div class="filters travel"><b>${block || 'Fast travel:'}</b>${block ? '' : spots.map((id) => `<button data-go="${id}">${PLACES[id].name}</button>`).join('')}</div><canvas id="bigmap"></canvas>
      <footer><span><i style="background:#fff"></i>You</span><span><i style="background:#ffb000"></i>Main mission</span><span><i style="background:#4dabf7"></i>Side mission</span><span><i style="background:#6ee7ff"></i>People</span><span><i style="background:#ffd23f"></i>Coins</span><span><i style="background:#d78bff"></i>Items</span><span><i style="background:#ff9f1c"></i>Chests</span><span><i style="background:#7dff8a"></i>Vehicles</span><span>Dark = unexplored · Click: waypoint · Drag: pan · Wheel: zoom</span></footer></div>`, 'modal');
    this.wireHeader();
    this.root.querySelectorAll('[data-go]').forEach((b) => { b.onclick = () => g.travel(b.dataset.go); });
    this.game.map.open(this.root.querySelector('#bigmap'));
  }

  shop(name, stock, note = '') {
    const g = this.game, s = g.state;
    const fish = name === 'Old Koa' ? Object.keys(s.inv).filter((id) => ITEMS[id].sell) : [];
    const worth = fish.reduce((sum, id) => sum + ITEMS[id].sell * s.inv[id], 0);
    this.open('shop', `<div class="window small"><h2>${name}'s shop</h2><p>🪙 ${s.coins} coins</p>
      <div class="grid">${stock.map((id) => `<button class="item" data-v="${id}" ${s.coins >= ITEMS[id].price ? '' : 'disabled'}><i>${ITEMS[id].icon}</i><b>${ITEMS[id].name}</b><span>🪙 ${ITEMS[id].price}</span><small>Owned ${g.inventory.count(id)}</small></button>`).join('')}</div>
      <p class="note">${note}</p><nav>${worth ? `<button id="sell">Sell all fish (🪙 ${worth})</button>` : ''}<button id="done" class="primary">Done</button></nav></div>`, 'modal');
    this.on('.item', (id) => {
      if (s.coins < ITEMS[id].price) return;
      s.coins -= ITEMS[id].price; g.inventory.add(id); g.audio.coin(); g.save();
      this.shop(name, stock, `Bought ${ITEMS[id].name}`);
    });
    this.root.querySelector('#done').onclick = () => g.resume();
    const sell = this.root.querySelector('#sell');
    if (sell) sell.onclick = () => {
      fish.forEach((id) => g.inventory.remove(id, s.inv[id]));
      g.progress.addCoins(worth); g.audio.coin(); g.save();
      this.shop(name, stock, `Sold your fish for ${worth} coins`);
    };
  }

  garage(note = '') {
    const g = this.game, s = g.state;
    this.open('garage', `<div class="window"><header><h2>Harbor Garage & Outfitter</h2><span>🪙 ${s.coins}</span><button id="close">✕ Close</button></header>
      <div class="cols"><section><h3>Vehicles</h3>${g.vehicles.list.map((v) => {
        const own = g.vehicles.owned(v), d = VEHICLES[v.id];
        return `<div class="line"><b>${d.name}</b><small>Top speed ${Math.round(d.max * 3.6)} km/h</small>${own ? `<button data-recall="${v.id}">Deliver to parking spot</button>` : `<button data-buy="${v.id}" ${s.coins >= d.price ? '' : 'disabled'}>Buy 🪙 ${d.price}</button>`}</div>`;
      }).join('')}</section>
      <aside><h3>Outfits</h3>${Object.entries(OUTFITS).map(([k, o]) => `<div class="line"><b>${o.name}</b><button data-outfit="${k}" ${s.outfits.includes(k) || s.coins >= o.price ? '' : 'disabled'}>${s.outfit === k ? 'Wearing' : s.outfits.includes(k) ? 'Wear' : `Buy 🪙 ${o.price}`}</button></div>`).join('')}</aside></div>
      <p class="note">${note}</p></div>`, 'modal');
    this.root.querySelector('#close').onclick = () => g.resume();
    this.root.querySelectorAll('[data-buy]').forEach((b) => { b.onclick = () => { const id = b.dataset.buy; s.coins -= VEHICLES[id].price; g.vehicles.grant(id); g.audio.fanfare(); g.save(); this.garage(`${VEHICLES[id].name} is yours!`); }; });
    this.root.querySelectorAll('[data-recall]').forEach((b) => {
      b.onclick = () => {
        const id = b.dataset.recall, v = g.vehicles.list.find((x) => x.id === id), [x, z, yaw] = VEHICLES[id].at;
        v.yaw = yaw; v.speed = 0; v.group.position.set(x, g.vehicles.groundY(v, x, z, 20), z); v.group.rotation.set(0, yaw, 0); g.vehicles.remember(v); g.save();
        this.garage(`${VEHICLES[id].name} delivered`);
      };
    });
    this.root.querySelectorAll('[data-outfit]').forEach((b) => {
      b.onclick = () => {
        const k = b.dataset.outfit;
        if (!s.outfits.includes(k)) { s.coins -= OUTFITS[k].price; s.outfits.push(k); g.audio.coin(); }
        s.outfit = k; g.player.model.tint(OUTFITS[k].color); g.save(); this.garage(`${OUTFITS[k].name} outfit on`);
      };
    });
  }
}
