// Health, stamina, food and water, plus damage and respawn.
import { clamp } from '../util.js';

export class Survival {
  constructor(game) { this.game = game; this.hurtTimer = 0; this.rest = 0; }
  get s() { return this.game.state.stats; }
  get maxHealth() { return 100 + this.game.state.upgrades.health * 15 + (this.game.state.character === 'knight' ? 20 : 0); }
  get maxStamina() { return 100 + this.game.state.upgrades.stamina * 15 + (this.game.state.character === 'barbarian' ? 20 : 0); }

  spend(n) { this.s.stamina = clamp(this.s.stamina - n, 0, this.maxStamina); this.rest = 0.8; }

  damage(n, cause) {
    if (this.dead) return;
    this.s.health -= n; this.hurtTimer = 6;
    this.game.audio.hurt(); this.game.ui.flash();
    if (this.s.health <= 0) this.die(cause);
  }

  die(cause) {
    const { state, player, ui, vehicles } = this.game;
    this.dead = true;
    if (player.vehicle) { player.vehicle.speed = 0; vehicles.exit(); }
    const lost = Math.floor(state.coins * 0.1);
    state.coins -= lost;
    Object.assign(this.s, { health: this.maxHealth, stamina: this.maxStamina, food: Math.max(this.s.food, 50), water: Math.max(this.s.water, 50) });
    player.place(-4, null, 56, Math.PI);
    this.game.rig.snap(Math.PI);
    ui.toast(`You were overcome by ${cause}. The villagers carried you home (−${lost} coins).`, 'warn');
    this.dead = false;
    this.game.save();
  }

  consume(item) {
    const s = this.s;
    s.food = clamp(s.food + (item.food || 0), 0, 100);
    s.water = clamp(s.water + (item.water || 0), 0, 100);
    s.health = clamp(s.health + (item.health || (item.food ? 6 : 0)), 0, this.maxHealth);
    s.stamina = clamp(s.stamina + (item.stamina || 0), 0, this.maxStamina);
  }

  /** Sleep by a fire: heals fully and skips to the next morning. */
  sleep() {
    const s = this.s;
    s.health = this.maxHealth; s.stamina = this.maxStamina;
    s.food = Math.max(10, s.food - 10); s.water = Math.max(10, s.water - 10);
    this.game.env.time = 7;
    this.game.ui.fade();
    this.game.ui.toast('You rest until morning. Health restored.');
    this.game.save();
  }

  update(dt) {
    const s = this.s, { safeZone, player } = this.game;
    this.hurtTimer -= dt; this.rest -= dt;
    s.food = Math.max(0, s.food - dt * 0.085);
    s.water = Math.max(0, s.water - dt * 0.115);
    if (this.rest <= 0 && !player.swimming) {
      const rate = s.food < 15 || s.water < 15 ? 6 : 18;
      s.stamina = Math.min(this.maxStamina, s.stamina + rate * dt);
    }
    if (s.food <= 0 || s.water <= 0) { s.health -= dt * 0.6; if (s.health <= 0) this.die('hunger and thirst'); }
    else if (this.hurtTimer <= 0 && s.health < this.maxHealth) s.health = Math.min(this.maxHealth, s.health + dt * (safeZone() ? 2.5 : 0.6));
    if (player.swimming && s.stamina <= 0) this.damage(8 * dt, 'the deep water');
  }
}
