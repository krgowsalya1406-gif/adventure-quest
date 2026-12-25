// In-game heads-up display, notifications and dialogue box.
import { VEHICLES } from '../data.js';

export const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };

export class HUD {
  constructor(game) {
    this.game = game;
    this.root = el(`<div id="hud" class="hidden">
      <div class="panel vitals">
        <div class="lvl"><b id="level">1</b><div><span id="pname"></span><div class="bar xp"><i id="xp"></i></div></div></div>
        <div class="row">❤<div class="bar hp"><i id="hp"></i></div></div>
        <div class="row">⚡<div class="bar st"><i id="st"></i></div></div>
        <div class="needs"><span>🍖 <b id="food"></b></span><span>💧 <b id="water"></b></span><span>🪙 <b id="coins"></b></span></div>
      </div>
      <div class="topright">
        <div id="mapslot"></div>
        <div class="where"><b id="zone"></b><span id="clock"></span></div>
        <div class="panel tracker"><h4 id="mtitle"></h4><p id="mobj"></p><small id="mprog"></small></div>
      </div>
      <div id="vehicle" class="panel hidden"><b id="vname"></b><div><span id="speed">0</span> km/h</div><small>W/S drive · A/D steer · Space brake · H horn · F exit</small></div>
      <div id="equipped" class="panel hidden"></div>
      <div id="prompt" class="hidden"></div>
      <div id="hint" class="hidden"></div>
      <div id="crosshair" class="hidden"></div>
      <div id="tutorial" class="panel hidden"></div>
      <div id="toasts"></div>
      <div id="banner" class="hidden"><h2></h2><p></p></div>
      <div id="dialog" class="panel hidden"><h4></h4><p></p><div class="choices"></div></div>
      <div id="hurt"></div><div id="fader"></div>
      <div id="keys">WASD move · Shift sprint · Space jump · E interact · F vehicle · M map · I inventory · J journal · O photo · Q phone · Esc pause</div>
    </div>`);
    document.getElementById('ui').appendChild(this.root);
    this.q = (s) => this.root.querySelector(s);
    this.q('#mapslot').replaceWith(game.map.mini);
    this.cache = {};
  }

  show(on) { this.root.classList.toggle('hidden', !on); }
  set(id, v) { if (this.cache[id] !== v) { this.cache[id] = v; this.q(`#${id}`).textContent = v; } }
  bar(id, v) { this.q(`#${id}`).style.width = `${Math.max(0, Math.min(1, v)) * 100}%`; }

  toast(text, kind = '') {
    const t = el(`<div class="toast ${kind}"></div>`);
    t.textContent = text;
    this.q('#toasts').appendChild(t);
    while (this.q('#toasts').children.length > 4) this.q('#toasts').firstChild.remove();
    setTimeout(() => t.remove(), 5200);
  }
  banner(title, sub) {
    const b = this.q('#banner');
    b.querySelector('h2').textContent = title; b.querySelector('p').textContent = sub;
    b.classList.remove('hidden', 'show'); void b.offsetWidth; b.classList.add('show');
    clearTimeout(this.bt); this.bt = setTimeout(() => b.classList.add('hidden'), 4200);
  }
  hint(text) {
    const h = this.q('#hint');
    h.textContent = text; h.classList.remove('hidden');
    clearTimeout(this.ht); this.ht = setTimeout(() => h.classList.add('hidden'), 2600);
  }
  prompt(text) {
    const p = this.q('#prompt');
    p.classList.toggle('hidden', !text);
    if (text && this.cache.prompt !== text) { this.cache.prompt = text; p.innerHTML = text; }
  }
  flash() { this.restart('#hurt'); }
  fade() { this.restart('#fader'); }
  restart(sel) { const e = this.q(sel); e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); }

  // ---- dialogue
  talk(name, lines, { choices, done } = {}) {
    this.dialog = { name, lines, i: 0, choices, done };
    this.q('#dialog').classList.remove('hidden');
    this.renderDialog();
  }
  renderDialog() {
    const d = this.dialog, box = this.q('#dialog');
    box.querySelector('h4').textContent = d.name;
    const p = box.querySelector('p'), text = d.lines[d.i];
    clearInterval(this.typer);
    let n = 0; p.textContent = '';
    this.typer = setInterval(() => { p.textContent = text.slice(0, (n += 2)); if (n >= text.length) clearInterval(this.typer); }, 18);
    this.game.audio.talk();
    const last = d.i === d.lines.length - 1, ch = box.querySelector('.choices');
    ch.innerHTML = '';
    const options = last && d.choices ? d.choices.map(([label], i) => [`${i + 1}. ${label}`, () => this.choose(i)]) : [[last ? 'E · Close' : 'E · Next', () => this.next()]];
    for (const [label, fn] of options) { const b = el('<button></button>'); b.textContent = label; b.onclick = fn; ch.appendChild(b); }
  }
  next() {
    const d = this.dialog;
    if (!d) return;
    if (d.i < d.lines.length - 1) { d.i++; this.renderDialog(); return; }
    if (d.choices) return;            // a choice is required
    this.closeDialog(); d.done?.();
  }
  choose(i) {
    const d = this.dialog;
    if (!d?.choices?.[i] || d.i < d.lines.length - 1) return;
    this.closeDialog(); d.choices[i][1]();
  }
  closeDialog() { this.dialog = null; clearInterval(this.typer); this.q('#dialog').classList.add('hidden'); }

  update() {
    const { state, survival, progress, env, map, player, missions, locationName, safeZone, settings, input } = this.game;
    const s = state.stats;
    this.set('level', String(state.level)); this.set('pname', `${player.perks.name} · ${player.perks.role}`);
    this.bar('xp', state.xp / progress.need()); this.bar('hp', s.health / survival.maxHealth); this.bar('st', s.stamina / survival.maxStamina);
    this.set('food', String(Math.ceil(s.food))); this.set('water', String(Math.ceil(s.water))); this.set('coins', String(state.coins));
    this.set('zone', `${locationName()} · ${safeZone() ? '🛡️ Safe' : '⚠️ Wild'}`);
    this.set('clock', `${env.clock} ${env.label}`);
    const id = state.tracked, m = id && missions.def(id), st = m && missions.step(id);
    this.q('.tracker').classList.toggle('hidden', !st);
    if (st) {
      const t = missions.target(id), p = player.vehicle?.group.position || player.pos;
      this.set('mtitle', m.title); this.set('mobj', st.text);
      this.set('mprog', `${missions.progressText(id)}${t ? ` · ${Math.round(Math.hypot(t[0] - p.x, t[1] - p.z))} m` : ''}`);
    }
    const v = player.vehicle;
    this.q('#vehicle').classList.toggle('hidden', !v);
    if (v) { this.set('vname', VEHICLES[v.id].name); this.set('speed', String(Math.round(Math.abs(v.speed) * 3.6))); }
    const eq = this.q('#equipped');
    eq.classList.toggle('hidden', !state.equipped || !!v);
    if (state.equipped) this.set('equipped', `Left click: use ${state.equipped}`);
    this.q('#crosshair').classList.toggle('hidden', !this.game.rig.first);
    this.q('#keys').classList.toggle('dim', this.game.playTime > 60 && !!settings && !input.down('F1'));
    map.drawMini(player.vehicle?.group.position || player.pos, this.game.rig.yaw);
  }
}
