// Entry point: creates the renderer and every system, then runs the game loop.
import * as THREE from 'three';
import './ui/style.css';
import { PLACES, TRAVEL } from './data.js';
import { Events, dist2d } from './util.js';
import { Input } from './core/input.js';
import { Audio } from './core/audio.js';
import { loadGame, saveGame, loadSettings, newState, clearSave } from './core/save.js';
import { Terrain } from './world/terrain.js';
import { Colliders } from './world/colliders.js';
import { buildStructures } from './world/structures.js';
import { buildVegetation } from './world/vegetation.js';
import { Environment } from './world/environment.js';
import { loadCharacters } from './entities/characters.js';
import { Player } from './entities/player.js';
import { CameraRig } from './entities/camera.js';
import { Vehicles } from './entities/vehicles.js';
import { NPCs } from './entities/npcs.js';
import { Wildlife } from './entities/wildlife.js';
import { Pickups } from './entities/pickups.js';
import { Inventory } from './systems/inventory.js';
import { Survival } from './systems/survival.js';
import { Progression } from './systems/progression.js';
import { Missions } from './systems/missions.js';
import { Fishing } from './systems/fishing.js';
import { Economy } from './systems/economy.js';
import { Dog } from './entities/dog.js';
import { Christmas } from './world/christmas.js';
import { GameMap } from './ui/map.js';
import { HUD } from './ui/hud.js';
import { Menus } from './ui/menus.js';

const QUALITY = {
  low:    { ratio: 0.7, shadow: 0, view: 230, grass: 400 },
  medium: { ratio: 1, shadow: 1024, view: 380, grass: 1300 },
  high:   { ratio: 1.75, shadow: 2048, view: 600, grass: 2200 },
};
const GARAGE = [276, 8];
const FIRE = [-6, 57];

const TUTORIAL = [
  ['Look around', 'Click the screen, then move the mouse. Scroll to zoom.', (g) => Math.abs(g.rig.yaw - g.tut.yaw) > 0.5],
  ['Move', 'Walk around with W A S D.', (g) => dist2d(g.player.pos.x, g.player.pos.z, ...g.tut.pos) > 6],
  ['Sprint and jump', 'Hold Shift to sprint, press Space to jump.', (g) => !g.player.grounded && !g.player.swimming],
  ['Your map', 'Press M to open the map, then close it.', (g) => g.tut.seen.map],
  ['Your pack', 'Press I to open your inventory, then close it.', (g) => g.tut.seen.inventory],
];

class Game {
  constructor() {
    this.settings = loadSettings();
    this.canvas = document.getElementById('game');
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.scene = new THREE.Scene();
    this.events = new Events();
    this.input = new Input(this.canvas);
    this.audio = new Audio(this.settings);
    this.mode = 'loading';
    this.playTime = 0; this.saveTimer = 0;
    this.clock = new THREE.Clock();
  }

  async boot() {
    const loading = document.createElement('div');
    loading.id = 'loading';
    loading.innerHTML = '<h1>ADVENTURE QUEST</h1><div class="bar"><i></i></div><p></p>';
    document.body.appendChild(loading);
    const progress = async (p, text) => {
      loading.querySelector('i').style.width = `${p * 100}%`;
      loading.querySelector('p').textContent = text;
      await new Promise((r) => setTimeout(r, 30));
    };
    await progress(0.05, 'Raising mountains…');
    this.terrain = new Terrain();
    this.colliders = new Colliders();
    this.terrain.build(this.scene);
    await progress(0.35, 'Building the city and villages…');
    this.structures = buildStructures(this.scene, this.terrain, this.colliders);
    await progress(0.55, 'Planting forests…');
    this.vegetation = buildVegetation(this.scene, this.terrain, this.colliders);
    this.env = new Environment(this.scene, this.audio);
    await progress(0.65, 'Waking the villagers…');
    await loadCharacters((p) => progress(0.65 + p * 0.2, 'Waking the villagers…'));
    this.inventory = new Inventory(this);
    this.survival = new Survival(this);
    this.progress = new Progression(this);
    this.player = new Player(this);
    this.rig = new CameraRig(this);
    this.vehicles = new Vehicles(this);
    this.npcs = new NPCs(this);
    this.wildlife = new Wildlife(this);
    this.pickups = new Pickups(this);
    this.missions = new Missions(this);
    this.fishing = new Fishing(this);
    this.economy = new Economy(this);
    this.dog = new Dog(this);
    this.christmas = new Christmas(this);
    await progress(0.92, 'Drawing the map…');
    this.map = new GameMap(this);
    this.hud = new HUD(this);
    this.menus = new Menus(this);
    this.ui = this.hud;
    this.camps = [];
    this.buildCamp(...FIRE);
    this.applySettings();
    addEventListener('resize', () => this.resize());
    addEventListener('beforeunload', () => this.save());
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.mode === 'play') this.pause(); });
    this.input.onUnlock = () => { if (this.mode === 'play' && !this.hud.dialog) this.pause(); };
    this.previewState();
    await progress(1, 'Ready');
    loading.remove();
    this.mode = 'title';
    this.menus.title();
    this.renderer.setAnimationLoop(() => this.frame());
  }

  /** A neutral state so the world can be shown behind the title screen. */
  previewState() {
    this.state = newState('rogue');
    this.loadWorld();
    this.player.model.group.visible = false;
  }

  applySettings() {
    const q = QUALITY[this.settings.quality];
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, q.ratio));
    this.viewDist = q.view;
    this.env.sun.castShadow = q.shadow > 0;
    if (q.shadow && this.env.sun.shadow.mapSize.x !== q.shadow) {
      this.env.sun.shadow.mapSize.set(q.shadow, q.shadow);
      this.env.sun.shadow.map?.dispose(); this.env.sun.shadow.map = null;
    }
    this.vegetation.grass.count = q.grass;
    this.rig.camera.far = 1500;
    this.audio.apply();
    this.resize();
  }
  resize() {
    this.renderer.setSize(innerWidth, innerHeight, false);
    this.rig.camera.aspect = innerWidth / innerHeight;
    this.rig.camera.updateProjectionMatrix();
    if (this.menus?.name === 'map') this.map.drawFull();
  }

  loadWorld() {
    const s = this.state;
    for (const c of this.camps.splice(1)) this.scene.remove(c.group);
    if (this.player.vehicle) { this.player.vehicle.driver = null; this.player.vehicle = null; this.scene.add(this.player.model.group); }
    this.player.setCharacter(s.character, s.outfit);
    this.vehicles.reset(s);
    this.npcs.reset();
    this.pickups.reset(s);
    this.map.reset(s);
    this.missions.reset();
    this.fishing.stop();
    this.economy.reset();
    this.dog.reset();
    this.env.time = s.time;
    this.env.setWeather('sunny', 90);
    const [x, y, z] = s.pos;
    this.player.place(x, y, z, s.yaw);
    this.rig.first = false;
    this.rig.snap(s.yaw);
    if (s.camp) this.buildCamp(...s.camp);
    const v = this.vehicles.list.find((o) => o.id === s.inVehicle);
    if (v) { this.vehicles.enter(v); this.rig.snap(v.yaw); }
  }

  newGame(character) {
    clearSave();
    this.preview(null);
    this.state = newState(character);
    this.loadWorld();
    this.begin();
    this.ui.banner('Willowbrook Village', 'Your adventure begins');
    this.ui.toast('New mission: Explore the Village');
    this.tut = { i: 0, yaw: this.rig.yaw, pos: [this.player.pos.x, this.player.pos.z], seen: {} };
    this.showTutorial();
    this.save();
  }
  continueGame() {
    const s = loadGame();
    if (!s) return;
    this.state = s;
    this.loadWorld();
    this.begin();
    this.tut = s.tutorialDone ? null : { i: 0, yaw: this.rig.yaw, pos: [this.player.pos.x, this.player.pos.z], seen: {} };
    this.showTutorial();
    this.ui.toast('Progress restored');
  }
  begin() {
    this.playTime = 0;
    this.hud.closeDialog();
    this.hud.q('#toasts').innerHTML = '';
    this.hud.show(true);
    this.resume();
  }
  resume() {
    this.menus.close();
    this.mode = 'play';
    this.input.enabled = true;
    this.input.keys.clear();
    this.audio.start();
    this.input.lock();
  }
  pause() { this.openModal(() => this.menus.pause()); }
  openModal(fn) {
    this.mode = 'menu';
    this.input.enabled = false;
    this.input.unlock();
    this.input.keys.clear();
    this.audio.ambience({ rain: 0, water: 0, wind: 0, engine: false, speed: 0 });
    fn();
  }
  quit() {
    this.save();
    this.hud.show(false);
    this.mode = 'title';
    this.input.enabled = false;
    this.menus.title();
  }
  unstuck() {
    if (this.player.vehicle) { this.player.vehicle.speed = 0; this.vehicles.exit(); }
    this.player.place(-4, null, 56, Math.PI);
    this.rig.snap(Math.PI);
  }

  /** Why fast travel is unavailable right now, or '' if it is allowed. */
  travelBlock() {
    if (this.player.vehicle) return 'Get out of your vehicle to fast travel';
    if (this.missions.race) return 'Finish the race before fast travelling';
    if (this.npcs.list.some((n) => n.follow)) return 'You cannot fast travel while leading someone home';
    return '';
  }
  travel(id) {
    if (!this.state.discovered[id] || this.travelBlock()) return;
    const [x, z] = TRAVEL[id];
    this.resume();
    this.player.place(x, null, z, this.player.yaw);
    this.rig.snap(this.player.yaw);
    this.hud.fade();
    this.ui.banner(PLACES[id].name, 'Fast travel');
    this.save();
  }

  save() {
    if (!this.state || (this.mode !== 'play' && this.mode !== 'menu')) return;
    const p = this.player, s = this.state;
    const pos = p.vehicle ? p.vehicle.group.position : p.pos;
    s.pos = [+pos.x.toFixed(2), +pos.y.toFixed(2), +pos.z.toFixed(2)];
    s.yaw = p.vehicle ? p.vehicle.yaw : p.yaw;
    s.inVehicle = p.vehicle?.id || null;
    s.time = this.env.time;
    this.vehicles.list.forEach((v) => this.vehicles.remember(v));
    saveGame(s);
  }

  /** Turntable preview on the character-select screen. */
  preview(id) {
    this.previewing = id;
    if (this.player.vehicle) { this.player.vehicle.driver = null; this.player.vehicle = null; this.scene.add(this.player.model.group); }
    this.player.model.group.visible = !!id;
    if (!id) return;
    this.player.setCharacter(id, 'default');
    this.player.place(0, null, 62, 0);
    this.player.model.act('Cheer', 1.5);
  }

  buildCamp(x, z) {
    const g = new THREE.Group(), y = this.terrain.height(x, z);
    const wood = new THREE.MeshStandardMaterial({ color: 0x6b4428 });
    for (let i = 0; i < 4; i++) { const log = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.1, 6), wood); log.rotation.set(0, i * 0.8, Math.PI / 2); log.position.y = 0.12 + i * 0.03; g.add(log); }
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.9, 7), new THREE.MeshBasicMaterial({ color: 0xff9a2a, transparent: true, opacity: 0.9 }));
    flame.position.y = 0.6; g.add(flame);
    const light = new THREE.PointLight(0xff8a30, 14, 16, 1.5); light.position.y = 1.2; g.add(light);
    g.position.set(x, y, z);
    this.scene.add(g);
    this.camps.push({ x, z, group: g, flame });
  }
  placeCamp() {
    const p = this.player, x = p.pos.x + Math.sin(p.yaw) * 1.8, z = p.pos.z + Math.cos(p.yaw) * 1.8;
    for (const c of this.camps.splice(1)) this.scene.remove(c.group);
    this.buildCamp(x, z);
    this.state.camp = [x, z];
  }

  safeZone = () => {
    const p = this.player.pos;
    return ['village', 'city', 'farm'].some((k) => dist2d(p.x, p.z, PLACES[k].x, PLACES[k].z) < PLACES[k].r + 10)
      || this.camps.some((c) => dist2d(p.x, p.z, c.x, c.z) < 7);
  };
  locationName = () => {
    const p = this.player.vehicle?.group.position || this.player.pos;
    if (this.env.inCave) return PLACES.cave.name;
    const hit = Object.values(PLACES).find((l) => dist2d(p.x, p.z, l.x, l.z) < l.r);
    if (hit) return hit.name;
    return p.z < -330 ? 'Northern Mountains' : p.z > 440 ? 'Southern Sea' : 'The Wilds';
  };

  /** Decide what E would do right now. */
  interaction() {
    const { player, state } = this, p = player.pos;
    if (player.vehicle || player.climb) return null;
    if (this.economy.atSpot(p)) return { text: 'Do the job here', run: () => { player.model.act('Interact', 0.7); this.economy.work(); } };
    const npc = this.npcs.nearest(p);
    if (npc && !npc.follow) return { text: `Talk to ${npc.def.name}`, run: () => this.talk(npc) };
    const chest = this.pickups.nearestChest(p);
    if (chest) return { text: 'Open chest', run: () => { player.model.act('Interact', 0.8); this.pickups.open(chest); } };
    const item = this.pickups.nearest(p);
    if (item) return { text: 'Pick up', run: () => { player.model.act('PickUp', 0.7); this.pickups.take(item); this.save(); } };
    if (this.dog.near(p)) return { text: 'Adopt the puppy', run: () => this.dog.adopt() };
    if (this.christmas.near(p)) return { text: 'Open your Christmas present', run: () => this.christmas.open() };
    const stone = this.structures.temple.stones.find((s) => dist2d(p.x, p.z, s.x, s.z) < 2.1);
    if (stone) return { text: `Touch the ${stone.name} stone`, run: () => { player.model.act('Interact', 0.6); this.missions.touchStone(stone); } };
    if (!state.unlocked.ruins && dist2d(p.x, p.z, -398, -243) < 3.5) {
      return state.inv.rustykey
        ? { text: 'Unlock the warehouse with the Rusty Key', run: () => this.missions.openWarehouse(true) }
        : { text: 'Locked. A rusty keyhole…', run: () => this.ui.hint('You need a key. Wanderer Oss may know something.') };
    }
    if (dist2d(p.x, p.z, ...GARAGE) < 6) return { text: 'Visit the Garage & Outfitter', run: () => this.openModal(() => this.menus.garage()) };
    if (this.camps.some((c) => dist2d(p.x, p.z, c.x, c.z) < 2.6)) return { text: 'Rest by the fire', run: () => this.survival.sleep() };
    if (this.terrain.water(p.x, p.z) > -100 && !player.swimming) return { text: 'Drink water', run: () => { state.stats.water = Math.min(100, state.stats.water + 25); this.audio.splash(); player.model.act('Use_Item', 0.8); } };
    return null;
  }

  talk(npc) {
    const d = this.missions.talk(npc);
    npc.talking = 6;
    this.player.yaw = Math.atan2(npc.pos.x - this.player.pos.x, npc.pos.z - this.player.pos.z);
    this.player.speed = 0;
    const after = d.done;
    const done = d.shop ? () => this.openModal(() => this.menus.shop(npc.def.name, d.shop)) : after;
    this.hud.talk(npc.def.name, d.lines, { choices: d.choices, done });
    this.dialogNpc = npc;
  }

  /** Left click: swing the equipped tool (or a punch). */
  useTool() {
    const { player, state } = this;
    if (player.vehicle || player.swimming || player.climb) return;
    const tool = state.equipped;
    if (tool === 'rod') return this.fishing.click();
    if (player.model.lock > 0) return;
    player.model.act(tool ? '1H_Melee_Attack_Chop' : 'Unarmed_Melee_Attack_Punch_A', 0.55);
    this.audio.burst(900, 0.15, 0.25, 'bandpass');
    this.survival.spend(3);
    const p = player.pos;
    if (tool === 'shovel' && this.missions.active().some((m) => this.missions.step(m.id).t === 'dig') && dist2d(p.x, p.z, -52, 402) < 3) {
      this.inventory.add('treasure'); this.audio.fanfare(); this.ui.toast('🏆 You unearthed the Golden Chalice!', 'gold');
      this.events.emit('dig'); this.save(); return;
    }
    if (this.wildlife.strike(p, player.yaw, tool === 'sword' ? 3 : tool ? 1.5 : 0.5)) return;
    if (tool === 'axe' || tool === 'shovel') {
      const fx = p.x + Math.sin(player.yaw) * 1.2, fz = p.z + Math.cos(player.yaw) * 1.2;
      const hit = this.colliders.near(fx, fz, 2).find((c) => c.item && dist2d(fx, fz, c.x, c.z) < c.r + 0.7);
      if (hit) {
        const rock = hit.item.type === 'rock';
        if (!rock && tool !== 'axe') return this.ui.hint('You need an axe for trees');
        hit.hits = (hit.hits || 0) + 1;
        this.audio.burst(rock ? 2500 : 700, 0.12, 0.5);
        if (hit.hits >= 3) {
          const what = rock ? 'stone' : 'wood';
          this.inventory.add(what, 2); this.vegetation.remove(hit.item);
          this.ui.toast(`+2 ${what}`); this.progress.addXP(6);
        }
      } else if (tool === 'shovel') this.ui.hint('Nothing here but soil');
    }
  }

  showTutorial() {
    const box = this.hud.q('#tutorial');
    box.classList.toggle('hidden', !this.tut);
    if (!this.tut) return;
    const [title, text] = TUTORIAL[this.tut.i];
    box.innerHTML = `<small>Tutorial ${this.tut.i + 1}/${TUTORIAL.length}</small><h4>${title}</h4><p>${text}</p><small>Press Enter to skip</small>`;
  }
  updateTutorial() {
    if (!this.tut) return;
    const skip = this.input.hit('Enter');
    if (!skip && !TUTORIAL[this.tut.i][2](this)) return;
    this.audio.coin();
    this.tut.i = skip ? TUTORIAL.length : this.tut.i + 1;
    if (this.tut.i >= TUTORIAL.length) {
      this.tut = null; this.state.tutorialDone = true;
      this.ui.toast('Follow the gold marker to your first mission.', 'gold');
      this.save();
    }
    this.showTutorial();
  }

  /** O: save the current view as a picture (the HUD is not part of the canvas). */
  snapshot() {
    this.renderer.render(this.scene, this.rig.camera);
    this.canvas.toBlob((blob) => {
      if (!blob) return this.ui.hint('Could not save the picture');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `adventure-quest-${Date.now()}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      this.ui.toast('📸 Picture saved to your downloads');
    });
  }

  /** Advance gameplay by dt seconds. */
  update(dt) {
    const { input, hud, player } = this;
    this.playTime += dt;
    if (hud.dialog) {
      if (input.hit('KeyE') || input.hit('Enter')) hud.next();
      for (let i = 0; i < 3; i++) if (input.hit(`Digit${i + 1}`)) hud.choose(i);
      if (input.hit('Escape')) hud.closeDialog();
      input.keys.delete('KeyW'); input.pressed.clear();
      if (this.dialogNpc && hud.dialog) this.dialogNpc.talking = 3;
    }
    if (input.hit('Escape') || input.hit('KeyP')) return this.pause();
    if (input.hit('KeyM')) { if (this.tut) this.tut.seen.map = true; return this.openModal(() => this.menus.map()); }
    if (input.hit('KeyI')) { if (this.tut) this.tut.seen.inventory = true; return this.openModal(() => this.menus.inventory()); }
    if (input.hit('KeyJ')) return this.openModal(() => this.menus.journal());
    if (input.hit('KeyV')) this.rig.toggle();
    if (input.hit('KeyQ')) return this.openModal(() => this.menus.phone());
    if (input.hit('KeyO')) this.snapshot();

    if (input.hit('KeyF') && !player.climb) {
      if (player.vehicle) this.vehicles.exit();
      else { const v = this.vehicles.nearest(player.pos); if (v) this.vehicles.enter(v); else hud.hint('No vehicle nearby'); }
    }
    this.vehicles.update(dt);
    player.update(dt, this.rig.yaw);

    const act = this.interaction();
    const near = !player.vehicle && this.vehicles.nearest(player.pos);
    let prompt = act && !hud.dialog ? `<kbd>E</kbd>${act.text}` : '';
    if (near && !hud.dialog) prompt += `${prompt ? ' &nbsp; ' : ''}<kbd>F</kbd>${this.vehicles.owned(near) ? 'Ride' : 'Locked:'} ${near.def.name}`;
    hud.prompt(prompt);
    if (act && input.hit('KeyE')) act.run();
    if (input.mouse.click && !hud.dialog) this.useTool();

    this.npcs.update(dt);
    this.wildlife.update(dt);
    this.pickups.update(dt);
    this.missions.update(dt);
    this.survival.update(dt);
    this.fishing.update(dt);
    this.economy.update();
    this.dog.update(dt);
    this.updateTutorial();

    const pos = player.vehicle?.group.position || player.pos;
    this.map.reveal(pos.x, pos.z);
    this.saveTimer += dt;
    if (this.saveTimer > 10) { this.saveTimer = 0; this.save(); }
  }

  updateAmbience() {
    const pos = this.player.vehicle?.group.position || this.player.pos, v = this.player.vehicle;
    let water = 0;
    for (const [dx, dz] of [[0, 0], [14, 0], [-14, 0], [0, 14], [0, -14]]) if (this.terrain.water(pos.x + dx, pos.z + dz) > -100) water += 0.2;
    water = Math.max(water, 1 - dist2d(pos.x, pos.z, 122, -318) / 70);
    this.audio.ambience({
      rain: this.env.inCave ? 0 : this.env.cur.rain, water, wind: Math.min(1, Math.max(0, (pos.y - 12) / 30)) + (this.env.weather === 'storm' ? 0.6 : 0),
      engine: v && v.def.type !== 'bicycle', speed: v?.speed || 0, night: this.env.isNight, forest: dist2d(pos.x, pos.z, PLACES.forest.x, PLACES.forest.z) < 150,
    });
  }

  /** Animated scenery shared by every mode. */
  animateWorld(dt, focus) {
    this.env.update(this.mode === 'play' ? dt : 0, focus, this.rig.camera, this.structures);
    this.christmas.update(dt);
    this.structures.windmill.rotation.z += dt * 0.6;
    this.structures.falls.offset.y += dt * 1.4;
    this.terrain.waterTex.offset.x += dt * 0.012; this.terrain.waterTex.offset.y += dt * 0.02;
    for (const c of this.camps) c.flame.scale.set(1, 0.85 + Math.random() * 0.35, 1);
    this.vegetation.update(focus.x, focus.z, this.viewDist);
  }

  tick(dt) {
    const cam = this.rig.camera;
    if (this.mode === 'play') {
      this.update(dt);
      if (this.mode === 'play') {
        this.rig.update(dt);
        this.animateWorld(dt, this.player.vehicle?.group.position || this.player.pos);
        this.updateAmbience();
        this.hud.update();
      }
    } else if (this.mode === 'title') {
      // slow cinematic orbit around the village (or a close-up on character select)
      const t = performance.now() / 1000;
      if (this.previewing) {
        this.player.model.update(dt);
        this.player.model.group.rotation.y = Math.sin(t * 0.6) * 0.5;
        const y = this.player.pos.y;
        cam.position.set(0, y + 1.9, 67); cam.lookAt(0, y + 0.7, 62);
      } else {
        const a = t * 0.04;
        cam.position.set(Math.sin(a) * 85, 32, 20 + Math.cos(a) * 85); cam.lookAt(0, 8, 20);
      }
      this.npcs.update(dt);
      this.animateWorld(dt, this.previewing ? this.player.pos : new THREE.Vector3(Math.sin(t * 0.04) * 20, 5, 30));
    } else if (this.input.hit('Escape') || (this.input.hit('KeyM') && this.menus.name === 'map') || (this.input.hit('KeyI') && this.menus.name === 'inventory') || (this.input.hit('KeyJ') && this.menus.name === 'journal') || (this.input.hit('KeyQ') && this.menus.name === 'phone')) {
      if (this.state && this.hud.root && !this.hud.root.classList.contains('hidden')) this.resume();
      else this.menus.title(), (this.mode = 'title');
    }
    this.input.endFrame();
  }

  frame() {
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.tick(dt);
    if (!this.freeze) this.renderer.render(this.scene, this.rig.camera);
  }

  /** Test hook: simulate time without waiting for animation frames. */
  step(seconds, dt = 1 / 30) { for (let t = 0; t < seconds; t += dt) this.tick(dt); }
}

const game = new Game();
window.__game = game;
game.boot().catch((err) => {
  console.error(err);
  document.body.innerHTML = `<p style="padding:40px">The game could not start: ${err.message}. A browser with WebGL 2 is required.</p>`;
});
