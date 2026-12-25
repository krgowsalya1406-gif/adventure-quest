// Collectible items and chests placed around the world.
import * as THREE from 'three';
import { ITEMS } from '../data.js';
import { rng } from '../util.js';
import { RIVER } from '../world/terrain.js';

function placements(terrain) {
  const list = [];
  const r = rng(99);
  const add = (id, item, x, z, y) => list.push({ id, item, x, z, y: y ?? terrain.height(x, z) });
  const scatter = (prefix, item, cx, cz, spread, n) => {
    for (let i = 0, k = 0; i < n && k < n * 20; k++) {
      const x = cx + (r() * 2 - 1) * spread, z = cz + (r() * 2 - 1) * spread;
      if (terrain.water(x, z) > -100 || terrain.height(x, z) > 40) continue;
      add(`${prefix}${i++}`, item, x, z);
    }
  };
  // coins: trails along roads plus clusters in interesting places
  const trails = [[[0, 30], [0, -80]], [[40, 36], [120, 36]], [[0, 100], [8, 230]], [[-70, 26], [-140, -10]], [[268, -40], [374, -40]], [[-60, -360], [-60, -418]]];
  let c = 0;
  for (const [[ax, az], [bx, bz]] of trails) for (let i = 0; i < 7; i++) add(`coin${c++}`, 'coin', ax + (bx - ax) * i / 6 + 2.2, az + (bz - az) * i / 6 + 2);
  scatter('coinv', 'coin', 0, 30, 70, 10); scatter('coinb', 'coin', 20, 395, 60, 8); scatter('coinc', 'coin', 320, -40, 75, 10); scatter('coinj', 'coin', -300, 260, 90, 8);

  [[-205, -302, 'eagle', 26.4], [-386, -228, 'ruins'], [-372, 318, 'jungle'], [152, -268, 'falls'], [-48, -2, 'tower', terrain.height(-48, -2) + 8.3]]
    .forEach(([x, z, name, y]) => add(`statue_${name}`, 'statuette', x, z, y));
  add('crystal_cave', 'crystal', -75, -452);
  add('crystal_falls', 'crystal', 104, -312);
  add('crystal_ruins', 'crystal', -398, -256);
  [1, 2, 3, 4, 6].forEach((seg, i) => { const [x, z] = RIVER[seg]; add(`ore${i}`, 'ore', x - 16, z + 6); });
  scatter('herb', 'herb', -60, 120, 60, 8); scatter('herbf', 'herb', -180, -30, 50, 7); scatter('apple', 'apple', -105, 185, 25, 8);
  scatter('applev', 'apple', 30, 110, 40, 5); scatter('water', 'water', 20, 380, 60, 4); scatter('waterf', 'water', -220, 40, 70, 4);
  scatter('cloth', 'cloth', -385, -240, 30, 4); scatter('wood', 'wood', -220, -30, 80, 10); scatter('stone', 'stone', -40, -240, 70, 10);
  scatter('isle', 'coin', -40, 548, 18, 10);
  add('rustykey', 'rustykey', -168, -74);
  return list;
}

function meshFor(item) {
  const m = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.4, metalness: 0.3, emissive: c, emissiveIntensity: 0.25, ...o });
  const g = new THREE.Group();
  const add = (geo, mat, y = 0, rz = 0) => { const o = new THREE.Mesh(geo, mat); o.position.y = y; o.rotation.z = rz; g.add(o); return o; };
  switch (item) {
    case 'coin': add(new THREE.CylinderGeometry(0.32, 0.32, 0.08, 16).rotateX(Math.PI / 2), m(0xffc627, { metalness: 0.8 })); break;
    case 'statuette': add(new THREE.CylinderGeometry(0.25, 0.3, 0.18, 8), m(0x8a6a20), -0.3); add(new THREE.ConeGeometry(0.2, 0.55, 6), m(0xffd34d), 0.05); add(new THREE.SphereGeometry(0.15, 8, 6), m(0xffd34d), 0.42); break;
    case 'crystal': add(new THREE.OctahedronGeometry(0.4), m(0x7be0ff, { emissiveIntensity: 1 })).scale.y = 1.7; break;
    case 'ore': add(new THREE.DodecahedronGeometry(0.34), m(0x8a93a8, { metalness: 0.8 })); break;
    case 'herb': for (let i = 0; i < 5; i++) add(new THREE.ConeGeometry(0.07, 0.55, 4), m(0x4ee07a), 0, (i - 2) * 0.4); break;
    case 'apple': add(new THREE.SphereGeometry(0.22, 10, 8), m(0xe63b2e)); add(new THREE.ConeGeometry(0.06, 0.14, 4), m(0x3a8a30), 0.26); break;
    case 'water': add(new THREE.CylinderGeometry(0.14, 0.14, 0.46, 8), m(0x55b8ff)); add(new THREE.CylinderGeometry(0.06, 0.06, 0.12, 8), m(0xffffff), 0.29); break;
    case 'cloth': add(new THREE.BoxGeometry(0.45, 0.2, 0.35), m(0xe8d8f0)); break;
    case 'wood': add(new THREE.CylinderGeometry(0.13, 0.13, 0.8, 7), m(0x9a6b3f), 0, Math.PI / 2); break;
    case 'stone': add(new THREE.DodecahedronGeometry(0.24), m(0x9a958d)); break;
    case 'rustykey': add(new THREE.TorusGeometry(0.16, 0.05, 6, 12), m(0xd08a4a), 0.2); add(new THREE.BoxGeometry(0.07, 0.4, 0.07), m(0xd08a4a), -0.12); break;
    default: add(new THREE.BoxGeometry(0.35, 0.35, 0.35), m(0xffffff));
  }
  return g;
}

export class Pickups {
  constructor(game) {
    this.game = game;
    this.list = placements(game.terrain).map((p) => {
      const mesh = meshFor(p.item);
      mesh.position.set(p.x, p.y + 0.7, p.z);
      game.scene.add(mesh);
      return { ...p, mesh, taken: false };
    });
    this.chests = [
      { id: 'isle', x: -40, z: 550, loot: { crown: 1, gem: 2 }, coins: 250 },
      { id: 'cave', x: -48, z: -458, loot: { gem: 1, bandage: 2 }, coins: 60 },
      { id: 'ruins', x: -404, z: -256, loot: { sword: 1, gem: 1 }, coins: 80 },
      { id: 'eagle', x: -208, z: -303, loot: { gem: 1, trailmix: 2 }, coins: 75, y: 26.4 },
    ].map((c) => {
      const g = new THREE.Group();
      const wood = new THREE.MeshStandardMaterial({ color: 0x7a4a25 }), gold = new THREE.MeshStandardMaterial({ color: 0xe8b830, metalness: 0.7, roughness: 0.35 });
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.6, 0.8), wood); base.position.y = 0.3;
      const lid = new THREE.Group(); lid.position.set(0, 0.6, -0.4);
      const top = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.28, 0.84), wood); top.position.set(0, 0.14, 0.4);
      const lock = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.24, 0.06), gold); lock.position.set(0, 0.05, 0.84);
      lid.add(top, lock); g.add(base, lid);
      for (const x of [-0.45, 0.45]) { const band = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.62, 0.84), gold); band.position.set(x, 0.3, 0); g.add(band); }
      g.position.set(c.x, c.y ?? game.terrain.height(c.x, c.z), c.z);
      game.scene.add(g);
      return { ...c, group: g, lid };
    });
  }

  reset(state) {
    for (const p of this.list) { p.taken = !!state.collected[p.id]; p.mesh.visible = !p.taken; }
    for (const c of this.chests) c.lid.rotation.x = state.collected[`chest_${c.id}`] ? -1.9 : 0;
  }

  /** Coins are picked up by walking over them; everything else needs E. */
  nearest(pos, range = 2.2) {
    let best = null, bd = range;
    for (const p of this.list) {
      if (p.taken || p.item === 'coin') continue;
      const d = Math.hypot(p.x - pos.x, p.z - pos.z);
      if (d < bd && Math.abs(p.y - pos.y) < 2.2) { bd = d; best = p; }
    }
    return best;
  }
  nearestChest(pos) { return this.chests.find((c) => !this.game.state.collected[`chest_${c.id}`] && c.group.position.distanceTo(pos) < 2.4); }

  take(p) {
    const { state, inventory, audio, ui, progress, events } = this.game;
    p.taken = true; p.mesh.visible = false; state.collected[p.id] = true;
    if (p.item === 'coin') {
      state.coinsFound++; progress.addCoins(1); audio.coin();
    } else {
      inventory.add(p.item); audio.pickup();
      ui.toast(`${ITEMS[p.item].icon} Picked up ${ITEMS[p.item].name}`);
      progress.addXP(p.item === 'statuette' || p.item === 'crystal' ? 40 : 4);
    }
    events.emit('pickup', p.item);
  }

  open(c) {
    const { state, inventory, progress, audio, ui, events } = this.game;
    state.collected[`chest_${c.id}`] = true; c.lid.rotation.x = -1.9;
    for (const [k, n] of Object.entries(c.loot)) inventory.add(k, n);
    progress.addCoins(c.coins); progress.addXP(60); audio.fanfare();
    ui.toast(`Chest opened: ${c.coins} coins, ${Object.entries(c.loot).map(([k, n]) => `${n}× ${ITEMS[k].name}`).join(', ')}`, 'gold');
    events.emit('chest', c.id);
    this.game.save();
  }

  update(dt) {
    const { player } = this.game;
    const pos = player.vehicle ? player.vehicle.group.position : player.pos;
    const t = performance.now() / 1000;
    for (const p of this.list) {
      if (p.taken) continue;
      const near = Math.abs(p.x - pos.x) < 90 && Math.abs(p.z - pos.z) < 90;
      p.mesh.visible = near;
      if (!near) continue;
      p.mesh.rotation.y = t * 2 + p.x;
      p.mesh.position.y = p.y + 0.7 + Math.sin(t * 2.5 + p.z) * 0.1;
      if (p.item === 'coin' && Math.hypot(p.x - pos.x, p.z - pos.z) < (player.vehicle ? 2.4 : 1.2) && Math.abs(p.y - pos.y) < 2.5) this.take(p);
    }
  }
}
