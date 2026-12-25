// Third-person character controller: walk, run, sprint, crouch, jump, climb, swim.
import * as THREE from 'three';
import { clamp, damp, dampAngle } from '../util.js';
import { HALF, CHARACTERS, OUTFITS } from '../data.js';
import { Character } from './characters.js';

export class Player {
  constructor(game) {
    this.game = game;
    this.model = new Character('rogue');
    this.pos = this.model.group.position;
    this.yaw = Math.PI; this.vy = 0; this.speed = 0;
    this.grounded = true; this.crouch = false; this.walkMode = false;
    this.swimming = false; this.climb = null; this.vehicle = null; this.stepDist = 0;
    this.torch = new THREE.PointLight(0xffa040, 0, 28, 1.4);
    game.scene.add(this.model.group, this.torch);
  }

  setCharacter(id, outfit) {
    this.id = id;
    this.model.setModel(id, OUTFITS[outfit].color);
    this.heldId = null;
    this.perks = CHARACTERS.find((c) => c.id === id);
  }

  place(x, y, z, yaw = this.yaw) {
    this.pos.set(x, y ?? this.game.terrain.height(x, z), z);
    this.yaw = yaw; this.vy = 0; this.climb = null; this.swimming = false;
    this.model.group.rotation.y = yaw;
    this.model.body.rotation.x = 0; this.model.body.position.set(0, 0, 0);
  }

  get maxSpeedBonus() { return 1 + (this.id === 'rogue' ? 0.1 : 0) + this.game.state.upgrades.speed * 0.06; }

  floor(x, z, y) {
    return Math.max(this.game.terrain.height(x, z), this.game.colliders.floorAt(x, z, y));
  }

  update(dt, camYaw) {
    const { input, state, terrain, colliders, audio, survival } = this.game;
    this.updateTorch();
    if (this.vehicle) return;
    const m = this.model;
    if (input.hit('KeyC')) this.crouch = !this.crouch;
    if (input.hit('KeyX')) this.walkMode = !this.walkMode;
    if (this.climb) { this.updateClimb(dt); m.update(dt); if (this.climb) m.pose('climb', this.climbMoving, dt); return; }

    const fwd = (input.down('KeyW', 'ArrowUp') ? 1 : 0) - (input.down('KeyS', 'ArrowDown') ? 1 : 0);
    const side = (input.down('KeyD', 'ArrowRight') ? 1 : 0) - (input.down('KeyA', 'ArrowLeft') ? 1 : 0);
    const moving = !!(fwd || side);
    const sprint = input.down('ShiftLeft', 'ShiftRight') && moving && !this.crouch && state.stats.stamina > 1;
    let target = 0;
    if (moving) target = this.crouch ? 2 : this.walkMode ? 2.4 : sprint ? 9 : 5.2;
    if (this.swimming) target = moving ? (sprint ? 4.6 : 2.8) : 0;
    target *= this.maxSpeedBonus;

    if (moving) {
      // camera-relative heading: camYaw is the direction the camera looks towards
      const heading = camYaw + Math.atan2(-side, fwd);
      this.yaw = dampAngle(this.yaw, heading, 14, dt);
    }
    this.speed = damp(this.speed, target, 12, dt);
    const dx = Math.sin(this.yaw) * this.speed * dt, dz = Math.cos(this.yaw) * this.speed * dt;

    // block walking up near-vertical terrain
    const nx = this.pos.x + dx, nz = this.pos.z + dz;
    const rise = terrain.height(nx + Math.sin(this.yaw) * 0.6, nz + Math.cos(this.yaw) * 0.6) - terrain.height(this.pos.x, this.pos.z);
    const steep = this.grounded && rise > 1.25 && terrain.height(nx, nz) > this.pos.y + 0.02;
    if (!steep) { this.pos.x = nx; this.pos.z = nz; }
    colliders.resolve(this.pos, 0.42, this.crouch ? 1.1 : 1.8);
    this.game.missions.barrier(this.pos);
    this.pos.x = clamp(this.pos.x, -HALF + 8, HALF - 8);
    this.pos.z = clamp(this.pos.z, -HALF + 8, HALF - 8);

    // water
    const water = terrain.water(this.pos.x, this.pos.z);
    const floor = this.floor(this.pos.x, this.pos.z, this.pos.y);
    const wasSwimming = this.swimming;
    this.swimming = water - floor > 1.25 && this.pos.y < water - 0.85;
    if (this.swimming && !wasSwimming) { audio.splash(); this.game.progress.achieve('swim'); this.crouch = false; }

    if (this.swimming) {
      this.vy = 0;
      this.pos.y = damp(this.pos.y, Math.max(floor, water - 1.15), 8, dt);
      this.grounded = false;
    } else {
      if (input.hit('Space') && this.grounded && state.stats.stamina > 4) {
        this.vy = this.crouch ? 5.5 : 7.4;
        this.grounded = false; this.crouch = false;
        survival.spend(6);
        m.lock = 0;
      }
      this.vy -= 20 * dt;
      this.pos.y += this.vy * dt;
      if (this.pos.y <= floor || (this.grounded && this.vy <= 0 && this.pos.y - floor < 0.45)) {
        if (this.vy < -15) survival.damage((-this.vy - 15) * 4, 'a hard fall');
        this.pos.y = floor; this.vy = 0; this.grounded = true;
      } else this.grounded = false;
    }
    if (sprint && !this.swimming) survival.spend(14 * dt);
    if (this.swimming && moving) survival.spend((sprint ? 9 : 3) * dt);

    // ladders and cliffs: walk into the foot (or step off the top) while holding W
    if (fwd > 0 && !this.swimming) {
      for (const l of this.game.structures.climbs) {
        const d = Math.hypot(this.pos.x - l.x, this.pos.z - l.z);
        if (d < 0.95 && this.pos.y >= l.y0 - 0.6 && this.pos.y < l.y1 - 1) { this.startClimb(l); break; }
      }
    }

    // animation
    m.group.rotation.y = this.yaw;
    m.body.rotation.x = damp(m.body.rotation.x, this.swimming ? (moving ? 1.25 : 0.35) : 0, 8, dt);
    m.body.position.y = damp(m.body.position.y, this.swimming ? (moving ? 0.95 : 0.15) : this.crouch ? -0.3 : 0, 8, dt);
    m.body.position.z = damp(m.body.position.z, this.swimming && moving ? -0.7 : 0, 8, dt);
    m.body.scale.y = damp(m.body.scale.y, this.crouch ? 0.8 : 1, 10, dt);
    if (m.lock <= 0) {
      if (this.swimming) m.play('Idle');
      else if (!this.grounded) m.play('Jump_Idle', { fade: 0.1 });
      else if (this.speed < 0.4) m.play(this.crouch ? 'Sit_Floor_Idle' : 'Idle');
      else if (this.speed < 3) m.play('Walking_A', { speed: this.speed / 2.2 });
      else if (this.speed < 7) m.play('Running_A', { speed: this.speed / 5.4 });
      else m.play('Running_B', { speed: this.speed / 7.6 });
    }
    m.update(dt);
    if (this.swimming) m.pose('swim', moving, dt);

    if (this.grounded || this.swimming) {
      this.stepDist += this.speed * dt;
      if (this.stepDist > (this.swimming ? 2.6 : 1.9)) {
        this.stepDist = 0;
        audio.step(this.swimming || water > this.pos.y + 0.1 ? 'water' : 'ground');
      }
    }
  }

  startClimb(ladder) {
    this.climb = ladder; this.vy = 0; this.speed = 0; this.crouch = false;
    this.pos.x = ladder.x + Math.sin(ladder.facing) * 0.35;
    this.pos.z = ladder.z + Math.cos(ladder.facing) * 0.35;
    this.yaw = ladder.facing + Math.PI;
    this.model.group.rotation.y = this.yaw;
    this.model.body.rotation.x = 0; this.model.body.position.set(0, 0, 0);
    this.model.lock = 0; this.model.play('Idle');
    this.game.progress.achieve('climb');
  }

  updateClimb(dt) {
    const { input, audio } = this.game, l = this.climb;
    const v = (input.down('KeyW', 'ArrowUp') ? 1 : 0) - (input.down('KeyS', 'ArrowDown') ? 1 : 0);
    this.climbMoving = v !== 0;
    this.pos.y += v * 3 * dt;
    this.grounded = false;
    this.stepDist += Math.abs(v) * 3 * dt;
    if (this.stepDist > 0.9) { this.stepDist = 0; audio.step('ground'); }
    if (this.pos.y >= l.y1 - 0.3) {           // hop over the edge
      this.pos.set(l.x - Math.sin(l.facing) * 1.3, l.y1, l.z - Math.cos(l.facing) * 1.3);
      this.climb = null; this.grounded = true;
    } else if ((v < 0 && this.pos.y <= l.y0 + 0.05) || input.hit('Space') || input.hit('KeyE')) {
      this.pos.x += Math.sin(l.facing) * 0.9; this.pos.z += Math.cos(l.facing) * 0.9;
      this.climb = null;
    }
  }

  updateTorch() {
    const { state, env, input } = this.game;
    if (input.hit('KeyT') && state.inv.torch) this.torchOn = !this.torchOn;
    const lit = state.inv.torch && (this.torchOn || state.equipped === 'torch');
    // a faint glow always remains in the cave so it can never be pitch black
    this.torch.intensity = lit ? 55 : env.inCave ? 9 : 0;
    this.torch.position.set(this.pos.x, this.pos.y + 2.3, this.pos.z);
    const want = state.equipped || (this.torchOn && state.inv.torch ? 'torch' : null);
    const held = this.vehicle || this.swimming || this.climb ? null : want;
    if (held !== this.heldId) { this.heldId = held; this.model.hold(held); }
  }
}
