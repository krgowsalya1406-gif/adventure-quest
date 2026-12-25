// Orbit camera with smoothing, zoom, collision avoidance and first-person mode.
import * as THREE from 'three';
import { clamp, damp, dampAngle } from '../util.js';

export class CameraRig {
  constructor(game) {
    this.game = game;
    this.camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 1600);
    this.yaw = Math.PI; this.pitch = 0.28; this.zoom = 7; this.dist = 7;
    this.first = false; this.idle = 0;
    this.target = new THREE.Vector3();
  }

  toggle() { this.first = !this.first; }

  snap(yaw) {
    this.yaw = yaw; this.pitch = 0.28;
    this.target.copy(this.game.player.pos).y += 1.5;
  }

  update(dt) {
    const { input, settings, player, terrain, colliders } = this.game;
    const sens = 0.0024 * settings.sens;
    this.yaw -= input.mouse.dx * sens;
    this.pitch = clamp(this.pitch + input.mouse.dy * sens * (settings.invertY ? -1 : 1), this.first ? -1.2 : -0.45, 1.25);
    this.zoom = clamp(this.zoom + input.mouse.wheel * 0.9, 2.5, 18);
    this.idle = input.mouse.dx || input.mouse.dy ? 0 : this.idle + dt;

    const v = player.vehicle;
    const anchor = v ? v.group.position : player.pos;
    const height = v ? 1.8 : player.swimming ? 1.2 : player.crouch ? 1.1 : 1.55;
    // swing back behind a moving vehicle when the mouse is idle
    if (v && this.idle > 1.2 && Math.abs(v.speed) > 2) this.yaw = dampAngle(this.yaw, v.yaw + (v.speed < -1 ? Math.PI : 0), 2.5, dt);

    this.target.x = damp(this.target.x, anchor.x, 18, dt);
    this.target.y = damp(this.target.y, anchor.y + height, 12, dt);
    this.target.z = damp(this.target.z, anchor.z, 18, dt);

    const dir = new THREE.Vector3(Math.sin(this.yaw) * Math.cos(this.pitch), -Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch));
    const cam = this.camera;
    player.model.group.visible = !(this.first && !v);
    if (this.first) {
      cam.position.set(anchor.x, anchor.y + (v ? 1.75 : height + 0.1), anchor.z);
      if (!v) cam.position.addScaledVector(new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw)), 0.15);
      cam.lookAt(cam.position.clone().add(dir));
      return;
    }
    // march from the target towards the wanted position and stop before anything solid
    const want = this.zoom + (v ? 2.5 : 0);
    let free = want;
    for (let d = 0.6; d <= want; d += 0.3) {
      const x = this.target.x - dir.x * d, y = this.target.y - dir.y * d, z = this.target.z - dir.z * d;
      if (y < terrain.height(x, z) + 0.25 || colliders.blocked(x, y, z)) { free = Math.max(0.8, d - 0.45); break; }
    }
    this.dist = free < this.dist ? free : damp(this.dist, free, 5, dt);
    cam.position.copy(this.target).addScaledVector(dir, -this.dist);
    cam.position.y = Math.max(cam.position.y, terrain.height(cam.position.x, cam.position.z) + 0.25);
    cam.lookAt(this.target);
  }
}
