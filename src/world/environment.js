// Day/night cycle, sky, dynamic lighting and weather (sunny, rain, fog, storm).
import * as THREE from 'three';
import { clamp, lerp, smooth, damp } from '../util.js';
import { CAVE } from './terrain.js';

const WEATHER = {
  sunny: { rain: 0, fog: 0.0016, dim: 1, label: '☀️ Sunny' },
  rain:  { rain: 0.7, fog: 0.004, dim: 0.6, label: '🌧️ Rain' },
  fog:   { rain: 0, fog: 0.016, dim: 0.75, label: '🌫️ Fog' },
  storm: { rain: 1, fog: 0.006, dim: 0.38, label: '⛈️ Storm' },
};

export class Environment {
  constructor(scene, audio) {
    this.scene = scene; this.audio = audio;
    this.time = 8.5; this.weather = 'sunny'; this.timer = 140; this.cur = { ...WEATHER.sunny }; this.flash = 0;
    this.sun = new THREE.DirectionalLight(0xffffff, 2.4);
    this.sun.castShadow = true;
    const sc = this.sun.shadow.camera;
    sc.left = sc.bottom = -70; sc.right = sc.top = 70; sc.near = 10; sc.far = 320;
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.6;
    this.hemi = new THREE.HemisphereLight(0xbfdcff, 0x5a6a3a, 0.9);
    scene.add(this.sun, this.sun.target, this.hemi);
    scene.fog = new THREE.FogExp2(0xaac8e8, 0.0016);

    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color() }, bottom: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3() }, sunCol: { value: new THREE.Color() } },
      vertexShader: 'varying vec3 v; void main(){ v = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform vec3 top, bottom, sunDir, sunCol; varying vec3 v;
        void main(){ float h = clamp(v.y, 0.0, 1.0); vec3 c = mix(bottom, top, pow(h, 0.55));
        float s = max(dot(normalize(v), sunDir), 0.0); c += sunCol * (pow(s, 900.0) * 3.0 + pow(s, 12.0) * 0.25);
        gl_FragColor = vec4(c, 1.0); #include <colorspace_fragment>
        }`.replace('gl_FragColor = vec4(c, 1.0); #include <colorspace_fragment>', 'gl_FragColor = vec4(c, 1.0);\n#include <colorspace_fragment>\n'),
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(900, 24, 16), this.skyMat);
    this.sky.renderOrder = -1;
    scene.add(this.sky);

    const stars = new Float32Array(900 * 3);
    for (let i = 0; i < 900; i++) {
      const a = Math.random() * 6.283, e = Math.asin(Math.random() * 0.95 + 0.05);
      stars.set([Math.cos(a) * Math.cos(e) * 800, Math.sin(e) * 800, Math.sin(a) * Math.cos(e) * 800], i * 3);
    }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(stars, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 1.8, sizeAttenuation: false, transparent: true, fog: false }));
    scene.add(this.stars);

    const n = 2500, rp = new Float32Array(n * 6);
    for (let i = 0; i < n; i++) {
      const x = Math.random() * 60 - 30, y = Math.random() * 30, z = Math.random() * 60 - 30;
      rp.set([x, y, z, x + 0.05, y + 0.7, z], i * 6);
    }
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3));
    this.rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0xaaccee, transparent: true, opacity: 0.45 }));
    this.rain.frustumCulled = false;
    scene.add(this.rain);
  }

  setWeather(name, duration = 100 + Math.random() * 80) { this.weather = name; this.timer = duration; }
  get isNight() { return this.time < 6 || this.time > 19; }
  get label() { return WEATHER[this.weather].label; }
  get clock() { const h = Math.floor(this.time), m = Math.floor((this.time % 1) * 60 / 10) * 10; return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`; }

  update(dt, focus, camera, structures) {
    this.time = (this.time + dt / 40) % 24;           // one full day lasts 16 minutes
    this.timer -= dt;
    if (this.timer <= 0) {
      const k = Math.random();
      this.setWeather(this.weather !== 'sunny' ? 'sunny' : k < 0.45 ? 'rain' : k < 0.7 ? 'fog' : k < 0.85 ? 'storm' : 'sunny');
    }
    const w = WEATHER[this.weather];
    for (const key of ['rain', 'fog', 'dim']) this.cur[key] = damp(this.cur[key], w[key], 0.4, dt);

    const ang = ((this.time - 6) / 24) * Math.PI * 2;
    const elev = Math.sin(ang);
    const day = smooth(-0.12, 0.25, elev), dusk = 1 - smooth(0.02, 0.45, Math.abs(elev));
    const dir = new THREE.Vector3(Math.cos(ang), Math.max(Math.abs(elev), 0.12), 0.35).normalize();

    const u = this.skyMat.uniforms;
    u.top.value.set(0x050a1c).lerp(new THREE.Color(0x3b7fd4), day);
    u.bottom.value.set(0x131c35).lerp(new THREE.Color(0xbcdcf2), day).lerp(new THREE.Color(0xff9a55), dusk * 0.75);
    const grey = new THREE.Color(0x6f7884).multiplyScalar(0.15 + day * 0.85);
    u.top.value.lerp(grey, 1 - this.cur.dim); u.bottom.value.lerp(grey, 1 - this.cur.dim);
    u.sunDir.value.copy(dir);
    u.sunCol.value.set(elev > 0 ? 0xffe2b0 : 0x8899cc).multiplyScalar((elev > 0 ? 1 : 0.35) * smooth(0.6, 1, this.cur.dim));

    // inside the cave only the torch and crystals light the way
    const inCave = focus.z < CAVE.mouth - 4 && focus.z > CAVE.cz - CAVE.r - 4 && Math.abs(focus.x - CAVE.x) < CAVE.r + 2 && focus.y < CAVE.floor + 7;
    const cave = inCave ? 0.16 : 1;
    this.inCave = inCave;

    this.flash = Math.max(0, this.flash - dt * 4);
    if (this.weather === 'storm' && Math.random() < dt * 0.09) { this.flash = 1; setTimeout(() => this.audio.thunder(), 500 + Math.random() * 900); }

    this.sun.color.set(elev > 0 ? 0xfff1d6 : 0x9fb6ff).lerp(new THREE.Color(0xff9348), dusk * 0.7);
    this.sun.intensity = lerp(0.45, 2.6, day) * this.cur.dim * (inCave ? 0 : 1);
    this.sun.position.copy(focus).addScaledVector(dir, 150);
    this.sun.target.position.copy(focus);
    this.hemi.intensity = (lerp(0.7, 1.15, day) * lerp(1, this.cur.dim, 0.8) + this.flash * 3) * cave;
    this.scene.fog.color.copy(u.bottom.value).multiplyScalar(inCave ? 0.12 : 1);
    this.scene.fog.density = this.cur.fog;

    this.sky.position.copy(camera.position); this.stars.position.copy(camera.position);
    this.stars.material.opacity = (1 - day) * this.cur.dim; this.stars.visible = day < 0.95;
    this.rain.visible = this.cur.rain > 0.05 && !inCave;
    if (this.rain.visible) {
      this.rain.material.opacity = 0.5 * this.cur.rain;
      const fall = (performance.now() * 0.025) % 30;
      this.rain.position.set(camera.position.x, camera.position.y - 12 - fall + 15, camera.position.z);
      this.rain.scale.y = 1;
    }
    const night = clamp(1 - day + (1 - this.cur.dim) * 0.6, 0, 1);
    structures.windowMat.emissiveIntensity = night * 0.9;
    structures.lampMat.emissiveIntensity = night * 2.5;
    this.night = night;
  }
}
