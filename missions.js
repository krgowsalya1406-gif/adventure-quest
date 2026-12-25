// Mission engine: activation, objective tracking, rewards, world gates and markers.
import * as THREE from 'three';
import { MISSIONS, PLACES, LANDMARKS, VEHICLES, ITEMS } from '../data.js';
import { dist2d, rng } from '../util.js';
import { CAVE } from '../world/terrain.js';

const ORDER = ['Dawn', 'Noon', 'Dusk', 'Night'];

export class Missions {
  constructor(game) {
    this.game = game;
    this.defs = Object.fromEntries(MISSIONS.map((m) => [m.id, m]));
    this.puzzle = 0; this.race = null;
    this.buildWorldProps();
    const ev = game.events;
    ev.on('chest', (id) => this.completeIf((st) => st.t === 'chest' && st.chest === id));
    ev.on('dig', () => this.completeIf((st) => st.t === 'dig'));
  }

  def(id) { return this.defs[id]; }
  rec(id) { return this.game.state.missions[id]; }
  step(id) { const r = this.rec(id); return r?.status === 'active' ? this.defs[id].steps[r.step] : null; }
  active() { return MISSIONS.filter((m) => this.rec(m.id)?.status === 'active'); }

  buildWorldProps() {
    const { scene, terrain, colliders } = this.game;
    const r = rng(5);
    this.rockfall = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: 0x8a8178, flatShading: true, roughness: 1 });
    for (let i = 0; i < 16; i++) {
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(1.2 + r() * 1.3), mat);
      m.position.set(CAVE.x - 6 + (i % 6) * 2.5 + r(), CAVE.floor + Math.floor(i / 6) * 2.2 + 0.6, CAVE.mouth + r());
      m.rotation.set(r() * 6, r() * 6, 0); m.castShadow = true;
      this.rockfall.add(m);
    }
    scene.add(this.rockfall);
    const mist = new THREE.MeshBasicMaterial({ color: 0xd8e8ff, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false });
    this.mist = new THREE.Mesh(new THREE.CylinderGeometry(68, 68, 16, 48, 1, true), mist);
    this.mist.position.set(PLACES.isle.x, 3, PLACES.isle.z);
    scene.add(this.mist);
    // clue carved on the cave mural
    const c = document.createElement('canvas'); c.width = 512; c.height = 224;
    const g = c.getContext('2d');
    g.fillStyle = '#3a342c'; g.fillRect(0, 0, 512, 224);
    g.fillStyle = '#ffd98a'; g.textAlign = 'center'; g.font = 'bold 40px Georgia';
    ['The Four Suns wake in order:', 'DAWN, then NOON,', 'then DUSK,', 'and last the NIGHT.'].forEach((t, i) => g.fillText(t, 256, 46 + i * 52));
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const mural = new THREE.Mesh(new THREE.PlaneGeometry(8, 3.5), new THREE.MeshBasicMaterial({ map: tex }));
    mural.position.set(CAVE.x, CAVE.floor + 2.6, CAVE.cz - CAVE.r + 1.9);
    scene.add(mural);
    for (const [x, z, col] of [[CAVE.x - 15, CAVE.cz - 4, 0x55ddff], [CAVE.x + 14, CAVE.cz - 8, 0xbb66ff], [CAVE.x, CAVE.neck + 30, 0x55ffaa]]) {
      const l = new THREE.PointLight(col, 60, 34, 1.5); l.position.set(x, CAVE.floor + 3, z); scene.add(l);
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.45), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 1.4 }));
      gem.scale.y = 2; gem.position.set(x + (x < CAVE.x ? -3 : x > CAVE.x ? 3 : -5), CAVE.floor + 0.8, z); scene.add(gem);
    }
    // checkpoint ring for races
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(4, 0.35, 8, 32), new THREE.MeshBasicMaterial({ color: 0x35e0ff }));
    this.ring.visible = false; scene.add(this.ring);
    this.digMark = terrain.height(-52, 402);
    this.colliders = colliders;
  }

  /** Re-apply gates, doors and escort state after loading a save. */
  reset() {
    const s = this.game.state, { structures, npcs } = this.game;
    this.puzzle = 0; this.race = null; this.ring.visible = false;
    if (this.rockCollider) { this.colliders.remove(this.rockCollider); this.rockCollider = null; }
    if (!s.unlocked.cave) this.rockCollider = this.colliders.box(CAVE.x, CAVE.mouth, 16, 3, CAVE.floor - 2, CAVE.floor + 12, 0, { noStand: true });
    this.rockfall.visible = !s.unlocked.cave;
    this.mist.visible = !s.unlocked.isle;
    for (const st of structures.temple.stones) st.mesh.material.emissiveIntensity = s.unlocked.temple ? 1 : 0.08;
    structures.temple.door.position.y = this.game.terrain.height(-320, 290) + (s.unlocked.temple ? -2.4 : 2.2);
    this.openWarehouse(!!s.unlocked.ruins, true);
    // escort in progress resumes beside the player
    for (const m of this.active()) {
      const st = this.step(m.id);
      if (st.t === 'escort') { const n = npcs.get(st.npc); n.follow = true; npcs.put(n, s.pos[0] - 2, s.pos[2] - 2); }
    }
    if (s.collected.pipHome) npcs.put(npcs.get('pip'), 4, 52), (npcs.get('pip').def = { ...npcs.get('pip').def, at: [4, 52], roam: 6 });
  }

  openWarehouse(open, quiet) {
    const w = this.game.structures.warehouse;
    if (open && w.collider) { this.colliders.remove(w.collider); w.collider = null; }
    if (!open && !w.collider) w.collider = this.colliders.box(-398, -244, 6, 0.5, this.game.terrain.height(-398, -252), this.game.terrain.height(-398, -252) + 5);
    w.door.visible = !open;
    if (open && !quiet) { this.game.state.unlocked.ruins = true; this.game.ui.banner('Ironworks unlocked', 'The warehouse door creaks open'); this.game.save(); }
  }

  /** The sea mist keeps swimmers and boats away from the isle until the ward is lifted. */
  barrier(pos) {
    if (this.game.state.unlocked.isle) return;
    const i = PLACES.isle, d = dist2d(pos.x, pos.z, i.x, i.z);
    if (d < 70) {
      pos.x = i.x + ((pos.x - i.x) / d) * 70; pos.z = i.z + ((pos.z - i.z) / d) * 70;
      this.game.ui.hint('A strange sea mist turns you back. Finish “Rare Relics”.');
    }
  }

  start(id) {
    const s = this.game.state;
    if (s.missions[id]?.status === 'active') return;
    s.missions[id] = { status: 'active', step: 0 };
    s.tracked = id;
    const m = this.defs[id];
    this.game.ui.banner(m.title, m.main ? 'New main mission' : 'Side mission accepted');
    if (id === 'deliver') this.game.inventory.add('package', 3);
    this.enterStep(id);
    this.game.save();
  }

  enterStep(id) {
    const st = this.step(id);
    if (st?.t === 'race') this.ring.visible = false;
    if (st?.t === 'escort') this.game.npcs.get(st.npc).follow = true;
  }

  advance(id) {
    const m = this.defs[id], r = this.rec(id);
    r.step++;
    this.game.audio.pickup();
    if (r.step >= m.steps.length) return this.finish(id);
    this.enterStep(id);
    this.game.save();
  }

  completeIf(test) {
    for (const m of this.active()) if (test(this.step(m.id), m)) this.advance(m.id);
  }

  finish(id) {
    const { state, progress, inventory, ui, audio, vehicles } = this.game;
    const m = this.defs[id], rw = m.reward, r = this.rec(id);
    r.status = 'done'; r.completions = (r.completions || 0) + 1;
    progress.addCoins(rw.coins || 0); progress.addXP(rw.xp || 0);
    for (const [k, n] of Object.entries(rw.items || {})) inventory.add(k, n);
    if (m.unlock) { state.unlocked[m.unlock] = true; }
    for (const [vid, v] of Object.entries(VEHICLES)) if (v.unlock === id) vehicles.grant(vid);
    audio.fanfare();
    const bits = [`+${rw.xp} XP`, `+${rw.coins} coins`, ...Object.entries(rw.items || {}).map(([k, n]) => `${ITEMS[k].name} ×${n}`), m.unlockText].filter(Boolean);
    ui.banner(`Mission complete: ${m.title}`, bits.join(' · '));
    progress.achieve('first');
    if (m.unlock === 'cave') { this.rockfall.visible = false; this.colliders.remove(this.rockCollider); this.rockCollider = null; }
    if (m.unlock === 'isle') this.mist.visible = false;
    if (m.main) {
      const mains = MISSIONS.filter((x) => x.main), next = mains[mains.findIndex((x) => x.id === id) + 1];
      if (next) { state.missions[next.id] = { status: 'active', step: 0 }; this.enterStep(next.id); state.tracked = next.id; setTimeout(() => ui.toast(`New mission: ${next.title}`), 2500); }
      progress.checkLegend();
    } else state.tracked = this.active().find((x) => x.main)?.id || this.active()[0]?.id || null;
    this.game.save();
  }

  /** What an NPC says when spoken to, honouring mission steps and side-mission offers. */
  talk(npc) {
    const { inventory, state, ui } = this.game;
    for (const m of this.active()) {
      const st = this.step(m.id);
      if (st.t === 'talk' && st.npc === npc.id) {
        if (st.take && !Object.entries(st.take).every(([k, n]) => inventory.count(k) >= n)) return { lines: ['Come back when you have everything.'] };
        return {
          lines: st.lines,
          done: () => {
            Object.entries(st.take || {}).forEach(([k, n]) => inventory.remove(k, n));
            Object.entries(st.give || {}).forEach(([k, n]) => inventory.add(k, n));
            this.advance(m.id);
          },
        };
      }
      if (st.t === 'deliver' && st.to.includes(npc.id) && !(this.rec(m.id).data || []).includes(npc.id)) {
        return {
          lines: ['A parcel for me? Thank you kindly!'],
          done: () => {
            const r = this.rec(m.id); (r.data ||= []).push(npc.id);
            inventory.remove('package');
            ui.toast(`Parcel delivered (${r.data.length}/${st.to.length})`);
            if (r.data.length >= st.to.length) this.advance(m.id); else this.game.save();
          },
        };
      }
    }
    const offer = npc.def.offers;
    if (offer) {
      const m = this.defs[offer], r = state.missions[offer];
      if (!r || (r.status === 'done' && m.repeatable)) {
        return { lines: [...npc.def.lines, `${m.desc} Will you help? (Reward: ${m.reward.coins} coins)`], choices: [['Accept', () => this.start(offer)], ['Not now', () => {}]] };
      }
      if (r.status === 'done') return { lines: ['You have already done me a great service. Thank you!'] };
    }
    const line = npc.def.lines[npc.line++ % npc.def.lines.length];
    return { lines: [line], shop: npc.def.shop };
  }

  /** Press E on a temple stone. */
  touchStone(stone) {
    const { audio, ui, state } = this.game;
    if (state.unlocked.temple) return ui.hint('The stones are already awake.');
    if (!this.active().some((m) => this.step(m.id).t === 'puzzle')) return ui.hint('The stone is cold. Perhaps its time has not come.');
    if (stone.name !== ORDER[this.puzzle]) {
      this.puzzle = 0; audio.hurt();
      this.game.structures.temple.stones.forEach((s) => { s.mesh.material.emissiveIntensity = 0.08; });
      return ui.toast('The lights fade. That was not the right order. (The cave mural holds the clue.)', 'warn');
    }
    this.puzzle++;
    stone.mesh.material.emissiveIntensity = 1;
    audio.tone(330 * (1 + this.puzzle * 0.25), 0.8, { type: 'triangle', vol: 0.3 });
    if (this.puzzle === 4) {
      state.unlocked.temple = true;
      this.game.structures.temple.door.position.y = this.game.terrain.height(-320, 290) - 2.4;
      ui.toast('The four suns blaze. The temple door grinds open!', 'gold');
      this.completeIf((s) => s.t === 'puzzle');
    }
  }

  /** World position of the current objective, used by map, GPS and tracker. */
  target(id) {
    const st = this.step(id);
    if (!st) return null;
    const { npcs, pickups, player, state } = this.game;
    const npcPos = (n) => { const p = npcs.get(n).pos; return [p.x, p.z]; };
    if (st.t === 'visit' || st.t === 'dig') return st.at;
    if (st.t === 'talk') return npcPos(st.npc);
    if (st.t === 'escort') return st.to;
    if (st.t === 'puzzle') return [-320, 294];
    if (st.t === 'chest') { const c = pickups.chests.find((x) => x.id === st.chest); return [c.x, c.z]; }
    if (st.t === 'deliver') { const left = st.to.filter((n) => !(this.rec(id).data || []).includes(n)); return left.length ? npcPos(left[0]) : null; }
    if (st.t === 'race') { const i = this.race?.id === id ? this.race.i : 0; return st.points[i]; }
    if (st.t === 'collect') {
      const want = st.stat ? 'coin' : st.item;
      // the Ironworks crystal is behind a locked door: point at the key first
      let best = null, bd = 1e9;
      for (const p of pickups.list) {
        if (p.taken || p.item !== want) continue;
        const d = dist2d(p.x, p.z, player.pos.x, player.pos.z);
        if (d < bd) { bd = d; best = [p.x, p.z]; }
      }
      if (want === 'crystal' && best && dist2d(...best, -398, -256) < 4 && !state.unlocked.ruins) return state.inv.rustykey ? [-398, -243] : [-168, -74];
      return best;
    }
    if (st.t === 'discover') { const k = LANDMARKS.find((l) => !state.discovered[l]); return k ? [PLACES[k].x, PLACES[k].z] : null; }
    return null;
  }

  progressText(id) {
    const st = this.step(id), { state, inventory } = this.game;
    if (!st) return '';
    if (st.t === 'collect') return `${Math.min(st.n, st.stat ? state[st.stat] : inventory.count(st.item))} / ${st.n}`;
    if (st.t === 'discover') return `${LANDMARKS.filter((l) => state.discovered[l]).length} / ${st.n}`;
    if (st.t === 'deliver') return `${(this.rec(id).data || []).length} / ${st.to.length}`;
    if (st.t === 'puzzle') return `${this.puzzle} / 4`;
    if (st.t === 'race' && this.race) return `Checkpoint ${this.race.i + 1}/${st.points.length} · ${Math.ceil(this.race.time)}s`;
    return `Step ${this.rec(id).step + 1} of ${this.defs[id].steps.length}`;
  }

  update(dt) {
    const { state, player, npcs, inventory, ui, audio } = this.game;
    const pos = player.vehicle ? player.vehicle.group.position : player.pos;
    for (const [id, p] of Object.entries(PLACES)) {
      if (!state.discovered[id] && dist2d(pos.x, pos.z, p.x, p.z) < p.r) {
        if (id === 'isle' && !state.unlocked.isle) continue;
        if (id === 'cave' && !state.unlocked.cave) continue;
        state.discovered[id] = true;
        ui.banner(p.name, 'Location discovered · +20 XP'); this.game.progress.addXP(20); audio.coin();
        if (LANDMARKS.every((l) => state.discovered[l])) this.game.progress.achieve('explorer');
      }
    }
    if (this.mist.visible) this.mist.material.opacity = 0.4 + Math.sin(performance.now() / 900) * 0.08;
    let racing = false;
    for (const m of this.active()) {
      const st = this.step(m.id);
      if (st.t === 'visit' && dist2d(pos.x, pos.z, ...st.at) < st.r) this.advance(m.id);
      else if (st.t === 'collect' && (st.stat ? state[st.stat] : inventory.count(st.item)) >= st.n) this.advance(m.id);
      else if (st.t === 'discover' && LANDMARKS.filter((l) => state.discovered[l]).length >= st.n) this.advance(m.id);
      else if (st.t === 'escort') {
        const n = npcs.get(st.npc);
        if (dist2d(n.pos.x, n.pos.z, ...st.to) < 16 && dist2d(pos.x, pos.z, ...st.to) < 16) {
          n.follow = false; n.def = { ...n.def, at: [4, 52], roam: 6 };
          state.collected.pipHome = true;
          this.advance(m.id);
        }
      } else if (st.t === 'race') {
        const v = player.vehicle;
        if (!this.race) {
          const [sx, sz] = st.points[0];
          this.ring.position.set(sx, this.game.terrain.height(sx, sz) + 3.4, sz);
          this.ring.rotation.y = Math.PI / 2;
          racing = true;
        }
        if (!this.race && v && v.def.type !== 'boat' && dist2d(pos.x, pos.z, ...st.points[0]) < 9) {
          this.race = { id: m.id, i: 0, time: st.time };
          ui.banner('Go!', `${st.time} seconds to finish the rally`); audio.horn();
        }
        if (this.race?.id !== m.id) continue;
        racing = true;
        this.race.time -= dt;
        const [cx, cz] = st.points[this.race.i];
        const next = st.points[Math.min(this.race.i + 1, st.points.length - 1)];
        this.ring.position.set(cx, this.game.terrain.height(cx, cz) + 3.4, cz);
        if (Math.abs(cx - 148) < 2) this.ring.position.y = 9;
        this.ring.rotation.y = Math.atan2(next[0] - cx, next[1] - cz) || Math.PI / 2;
        if (dist2d(pos.x, pos.z, cx, cz) < 8) { this.race.i++; audio.coin(); }
        if (this.race.i >= st.points.length) { this.race = null; this.advance(m.id); }
        else if (this.race.time <= 0) { this.race = null; ui.toast('Time is up! Return to the start and try again.', 'warn'); }
      }
    }
    this.ring.visible = racing;
  }
}
