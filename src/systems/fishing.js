// Fishing: cast with the rod, wait for the bite, click again to reel in.
import * as THREE from 'three';
import { ITEMS } from '../data.js';
import { dist2d } from '../util.js';

const CAST = 4;          // metres ahead of the player
const ANGLE = 0.5;       // radians to the side, so the character does not hide the bobber
const WINDOW = 1.5;      // seconds to react to a bite
// [item, share of catches]
const FISH = [['sardine', 0.6], ['trout', 0.3], ['carp', 0.1]];

export class Fishing {
  constructor(game) {
    this.game = game;
    this.line = null;    // { x, z, y, from, wait, bite, t }

    this.bobber = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff3b30 }));
    const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
    this.string = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xffffff }));
    this.string.frustumCulled = false;
    this.bobber.visible = this.string.visible = false;
    game.scene.add(this.bobber, this.string);
  }

  /** Left click with the rod equipped: cast, or reel in. */
  click() {
    if (this.line) return this.reel();
    const { player, terrain, ui, audio, survival } = this.game;
    const p = player.pos;
    const x = p.x + Math.sin(player.yaw - ANGLE) * CAST, z = p.z + Math.cos(player.yaw - ANGLE) * CAST;
    const y = terrain.water(x, z);
    if (y < -100 || y - terrain.height(x, z) < 0.2) return ui.hint('Face the river or the sea to cast');
    player.model.act('1H_Melee_Attack_Chop', 0.55);
    survival.spend(2);
    audio.splash();
    this.line = { x, y, z, from: [p.x, p.z], wait: 2 + Math.random() * 4, bite: 0, t: 0 };
    this.bobber.position.set(x, y, z);
    this.bobber.visible = this.string.visible = true;
    this.draw();
    ui.hint('Line cast. Wait for a bite…');
  }

  reel() {
    const bitten = this.line.bite > 0;
    this.stop();
    const { inventory, progress, state, ui, audio } = this.game;
    if (!bitten) return ui.hint('Reeled in too soon');
    let roll = Math.random();
    const id = (FISH.find(([, share]) => (roll -= share) < 0) || FISH[0])[0];
    inventory.add(id);
    state.fishCaught = (state.fishCaught || 0) + 1;
    audio.pickup();
    ui.toast(`${ITEMS[id].icon} You caught a ${ITEMS[id].name}!`, id === 'carp' ? 'gold' : '');
    progress.addXP(id === 'carp' ? 30 : 8);
    if (state.fishCaught >= 10) progress.achieve('angler');
    this.game.save();
  }

  stop() {
    this.line = null;
    this.bobber.visible = this.string.visible = false;
  }

  update(dt) {
    const l = this.line;
    if (!l) return;
    const { player, state, ui, audio } = this.game;
    const moved = dist2d(player.pos.x, player.pos.z, ...l.from) > 0.6;
    if (moved || player.vehicle || player.swimming || state.equipped !== 'rod') return this.stop();
    l.t += dt;
    if (l.bite > 0) {
      l.bite -= dt;
      if (l.bite <= 0) { ui.hint('It got away…'); l.wait = 2 + Math.random() * 4; }
    } else {
      l.wait -= dt;
      if (l.wait <= 0) { l.bite = WINDOW; audio.splash(); ui.hint('❗ A bite! Left click now'); }
    }
    this.bobber.position.y = l.y + (l.bite > 0 ? -0.12 + Math.sin(l.t * 30) * 0.08 : Math.sin(l.t * 3) * 0.04);
    this.draw();
  }

  draw() {
    const { player } = this.game, a = this.string.geometry.attributes.position;
    a.setXYZ(0, player.pos.x + Math.sin(player.yaw) * 0.6, player.pos.y + 1.4, player.pos.z + Math.cos(player.yaw) * 0.6);
    a.setXYZ(1, this.bobber.position.x, this.bobber.position.y, this.bobber.position.z);
    a.needsUpdate = true;
  }
}
