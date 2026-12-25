// Character models: CC0 KayKit GLB files with a procedural fallback if loading fails.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';

const MODELS = ['knight', 'rogue', 'mage', 'barbarian', 'rogue_hooded'];
const library = {};
const SCALE = 0.78;   // model units to metres (about 1.8 m tall)

export async function loadCharacters(onProgress) {
  const loader = new GLTFLoader();
  // Decode embedded textures through <img>, which also works under strict content security policies.
  loader.register((parser) => { parser.textureLoader = new THREE.TextureLoader(parser.options.manager); return { name: 'img_textures' }; });
  let done = 0;
  await Promise.all(MODELS.map(async (name) => {
    try {
      library[name] = await loader.loadAsync(`${import.meta.env.BASE_URL}models/${name}.glb`);
    } catch (err) {
      console.warn(`Model "${name}" failed to load, using the built-in fallback.`, err.message);
      library[name] = null;
    }
    onProgress?.(++done / MODELS.length);
  }));
}

/** Box-built humanoid with the same interface as the GLB characters. */
function fallback(tint) {
  const root = new THREE.Group();
  const mat = (c) => new THREE.MeshStandardMaterial({ color: new THREE.Color(c).multiply(new THREE.Color(tint)), roughness: 0.8 });
  const mesh = (w, h, d, c, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c)); m.position.y = y; m.castShadow = true; return m; };
  root.add(mesh(0.55, 0.65, 0.3, 0x3d6db0, 1.1), mesh(0.4, 0.4, 0.38, 0xe8b990, 1.65));
  const limbs = [[-0.38, 1.38, 0x3d6db0], [0.38, 1.38, 0x3d6db0], [-0.15, 0.78, 0x39405a], [0.15, 0.78, 0x39405a]].map(([x, y, c]) => {
    const pivot = new THREE.Group(); pivot.position.set(x, y, 0);
    pivot.add(mesh(0.18, 0.75, 0.2, c, -0.37)); root.add(pivot); return pivot;
  });
  return { root, limbs };
}

export class Character {
  constructor(model, { tint = 0xffffff, scale = 1 } = {}) {
    this.group = new THREE.Group();
    this.body = new THREE.Group();   // tilted for swimming without affecting heading
    this.group.add(this.body);
    this.current = null; this.phase = 0; this.lock = 0;
    this.setModel(model, tint, scale);
  }

  setModel(model, tint = 0xffffff, scale = 1) {
    this.body.clear();
    this.materials = []; this.actions = {}; this.current = null; this.bones = {}; this.tools = {};
    const gltf = library[model];
    if (!gltf) {
      const f = fallback(tint);
      this.limbs = f.limbs; this.mixer = null;
      f.root.scale.setScalar(scale);
      f.root.traverse((o) => { if (o.isMesh) this.materials.push(o.material); });
      this.body.add(f.root);
      return;
    }
    this.limbs = null;
    const root = clone(gltf.scene);
    root.scale.setScalar(SCALE * scale);
    const seen = new Map();
    root.traverse((o) => {
      if (o.isBone || o.type === 'Object3D') this.bones[o.name] ||= o;
      if (o.isMesh) {
        o.castShadow = true; o.frustumCulled = false;
        if (!seen.has(o.material)) { const m = o.material.clone(); m.color.set(tint); seen.set(o.material, m); this.materials.push(m); }
        o.material = seen.get(o.material);
      }
    });
    // hide the pack's built-in weapons and shields until a tool is equipped
    for (const slot of ['handslotr', 'handslotl']) this.bones[slot]?.children.forEach((c) => { c.visible = false; });
    this.body.add(root);
    this.mixer = new THREE.AnimationMixer(root);
    for (const clip of gltf.animations) this.actions[clip.name] = this.mixer.clipAction(clip);
    this.play('Idle');
    this.mixer.update(Math.random());
  }

  tint(color) { this.materials.forEach((m) => m.color.set(color)); }

  play(name, { fade = 0.18, speed = 1, once = false } = {}) {
    const a = this.actions[name];
    this.anim = name; this.animSpeed = speed;
    if (!a) return;
    a.timeScale = speed;
    if (this.current === a && !once) return;
    a.reset();
    a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
    a.clampWhenFinished = once;
    a.fadeIn(fade).play();
    if (this.current && this.current !== a) this.current.fadeOut(fade);
    this.current = a;
  }

  /** One-shot action that temporarily overrides locomotion. */
  act(name, duration = 0.8) { this.current = null; this.play(name, { once: true }); this.lock = duration; }

  /** Show a held tool (simple meshes attached to the right hand). */
  hold(id) {
    const hand = this.bones.handslotr;
    if (!hand) return;
    for (const [k, t] of Object.entries(this.tools)) t.visible = k === id;
    if (!id || this.tools[id]) return;
    const g = new THREE.Group();
    const m = (c, e = 0) => new THREE.MeshStandardMaterial({ color: c, emissive: e ? c : 0, emissiveIntensity: e });
    const add = (geo, mat, y) => { const o = new THREE.Mesh(geo, mat); o.position.y = y; g.add(o); };
    add(new THREE.CylinderGeometry(0.05, 0.05, id === 'torch' ? 0.7 : 1, 6), m(0x8a5a35), 0.25);
    if (id === 'shovel') add(new THREE.BoxGeometry(0.28, 0.34, 0.05), m(0x8c939c), 0.9);
    if (id === 'axe') add(new THREE.BoxGeometry(0.42, 0.24, 0.08), m(0x8c939c), 0.7);
    if (id === 'sword') add(new THREE.BoxGeometry(0.14, 0.9, 0.04), m(0xc8d2dd), 0.95);
    if (id === 'torch') add(new THREE.SphereGeometry(0.14, 8, 6), m(0xffa030, 1), 0.68);
    hand.add(g); this.tools[id] = g;
  }

  /** Rotate a bone so it points along a world direction (independent of rig axes). */
  aim(boneName, childName, dir) {
    const bone = this.bones[boneName], child = this.bones[childName];
    if (!bone || !child) return;
    bone.updateWorldMatrix(true, true);
    const from = child.getWorldPosition(new THREE.Vector3()).sub(bone.getWorldPosition(new THREE.Vector3())).normalize();
    const delta = new THREE.Quaternion().setFromUnitVectors(from, dir.clone().normalize());
    const world = bone.getWorldQuaternion(new THREE.Quaternion()).premultiply(delta);
    bone.quaternion.copy(bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(world));
  }

  /** Code-driven swim and climb cycles, layered over the mixer pose. */
  pose(kind, moving, dt) {
    this.phase += dt * (moving ? 6 : 2);
    const p = this.phase, yaw = this.group.rotation.y;
    const dir = (x, y, z) => new THREE.Vector3(x * Math.cos(yaw) + z * Math.sin(yaw), y, -x * Math.sin(yaw) + z * Math.cos(yaw));
    for (const [s, side, o] of [['l', 1, 0], ['r', -1, Math.PI]]) {
      if (kind === 'swim') {
        const a = moving ? p + o : Math.sin(p + o) * 0.5 + 1.2;
        const arm = dir(side * 0.55, Math.sin(a) * 0.8, Math.cos(a));
        this.aim(`upperarm${s}`, `lowerarm${s}`, arm); this.aim(`lowerarm${s}`, `wrist${s}`, arm);
        this.aim(`upperleg${s}`, `lowerleg${s}`, dir(side * 0.1, -0.35 + Math.sin(p * 1.6 + o) * 0.3, -1));
      } else {
        const up = Math.sin(p + o);
        this.aim(`upperarm${s}`, `lowerarm${s}`, dir(side * 0.35, 0.6 + up * 0.5, 0.6));
        this.aim(`lowerarm${s}`, `wrist${s}`, dir(0, 1, 0.3));
        this.aim(`upperleg${s}`, `lowerleg${s}`, dir(side * 0.15, -0.7 - up * 0.3, 0.55 - up * 0.3));
        this.aim(`lowerleg${s}`, `foot${s}`, dir(0, -1, -0.15));
      }
    }
  }

  update(dt) {
    this.lock = Math.max(0, this.lock - dt);
    if (this.mixer) { this.mixer.update(dt); return; }
    // fallback animation
    const a = this.anim || 'Idle';
    const rate = a.startsWith('Running') ? 11 : a.startsWith('Walking') ? 7 : 0;
    this.phase += dt * rate * (this.animSpeed || 1);
    const s = rate ? Math.sin(this.phase) * 0.7 : 0;
    if (this.limbs) [s, -s, -s, s].forEach((v, i) => { this.limbs[i].rotation.x = v; });
  }
}
