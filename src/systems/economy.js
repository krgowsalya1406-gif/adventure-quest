// Bank, jobs, businesses and phone messages. Everything lives in state.eco so old saves keep working.
import * as THREE from 'three';
import { JOBS, BUSINESSES } from '../data.js';
import { dist2d } from '../util.js';

const INTEREST = 0.02, INTEREST_CAP = 50, INBOX = 20;

export class Economy {
  constructor(game) {
    this.game = game;
    this.last = null;
    this.beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 6, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x35e0a1, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }));
    this.beacon.visible = false;
    game.scene.add(this.beacon);
  }

  get data() {
    return (this.game.state.eco ||= { bank: 0, day: 1, businesses: {}, shift: null, worked: {}, inbox: [], unread: 0 });
  }

  reset() { this.last = null; this.placeBeacon(); }

  message(from, text) {
    const e = this.data;
    e.inbox.unshift({ from, text, day: e.day });
    e.inbox.length = Math.min(e.inbox.length, INBOX);
    e.unread++;
    this.game.ui.toast(`📱 New message from ${from} (Q)`);
  }

  // ---- bank
  deposit(n) {
    const s = this.game.state;
    n = Math.min(Math.floor(n), s.coins);
    if (!(n > 0)) return 0;
    s.coins -= n; this.data.bank += n;
    this.game.audio.coin(); this.game.save();
    return n;
  }
  withdraw(n) {
    n = Math.min(Math.floor(n), this.data.bank);
    if (!(n > 0)) return 0;
    this.data.bank -= n; this.game.progress.addCoins(n);
    this.game.audio.coin(); this.game.save();
    return n;
  }

  // ---- jobs
  canWork(id) { return !this.data.shift && this.data.worked[id] !== this.data.day; }
  startShift(id) {
    if (!JOBS[id] || !this.canWork(id)) return false;
    this.data.shift = { id, step: 0 };
    this.placeBeacon();
    this.message(JOBS[id].boss, `Your shift has started. ${JOBS[id].task}`);
    this.game.save();
    return true;
  }
  quitShift() { this.data.shift = null; this.placeBeacon(); this.game.save(); }

  get spot() {
    const sh = this.game.state.eco?.shift;
    return sh ? JOBS[sh.id].spots[sh.step] : null;
  }
  atSpot(p) { const at = this.spot; return !!at && dist2d(p.x, p.z, ...at) < 2.5; }

  work() {
    const sh = this.data.shift, job = JOBS[sh.id];
    sh.step++;
    this.game.audio.pickup();
    if (sh.step < job.spots.length) {
      this.game.ui.toast(`${job.name}: ${sh.step}/${job.spots.length} done`);
    } else {
      this.data.bank += job.pay;
      this.data.worked[sh.id] = this.data.day;
      this.data.shift = null;
      this.game.audio.fanfare();
      this.game.progress.addXP(30);
      this.game.progress.achieve('worker');
      this.message('Willow Bank', `Salary received: ${job.pay} coins for your ${job.name} shift.`);
    }
    this.placeBeacon();
    this.game.save();
  }

  placeBeacon() {
    const at = this.game.state && this.spot;
    this.beacon.visible = !!at;
    if (at) this.beacon.position.set(at[0], this.game.terrain.height(...at) + 3, at[1]);
  }

  // ---- businesses
  owns(id) { return !!this.data.businesses[id]; }
  buy(id) {
    const b = BUSINESSES[id];
    if (!b || this.owns(id) || this.data.bank < b.price) return false;
    this.data.bank -= b.price;
    this.data.businesses[id] = true;
    this.game.audio.fanfare();
    this.game.progress.achieve('owner');
    this.message('Willow Bank', `You now own the ${b.name}. It pays ${b.income} coins into your account each morning.`);
    this.game.save();
    return true;
  }

  newDay() {
    const e = this.data;
    e.day++;
    const interest = Math.min(INTEREST_CAP, Math.floor(e.bank * INTEREST));
    const income = Object.keys(e.businesses).reduce((sum, id) => sum + BUSINESSES[id].income, 0);
    e.bank += interest + income;
    if (interest + income) this.message('Willow Bank', `Day ${e.day}: ${income} coins business income and ${interest} coins interest paid in.`);
  }

  update() {
    const t = this.game.env.time;
    // the clock only runs backwards at midnight or after sleeping through to morning
    if (this.last !== null && this.last - t > 1) this.newDay();
    this.last = t;
  }
}
