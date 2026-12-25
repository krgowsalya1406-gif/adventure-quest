// Inventory, item use, equipping and crafting.
import { ITEMS, RECIPES } from '../data.js';

export class Inventory {
  constructor(game) { this.game = game; }
  count(id) { return this.game.state.inv[id] || 0; }
  add(id, n = 1) { this.game.state.inv[id] = this.count(id) + n; }
  remove(id, n = 1) {
    if (this.count(id) < n) return false;
    const s = this.game.state;
    s.inv[id] -= n;
    if (s.inv[id] <= 0) { delete s.inv[id]; if (s.equipped === id) s.equipped = null; }
    return true;
  }

  /** Eat, drink, equip or place an item. Returns a message for the player. */
  use(id) {
    const item = ITEMS[id], { state, survival, audio } = this.game;
    if (!this.count(id)) return '';
    if (item.tool) {
      state.equipped = state.equipped === id ? null : id;
      audio.click();
      return state.equipped ? `${item.name} equipped` : `${item.name} put away`;
    }
    if (id === 'campfire') {
      if (this.game.player.swimming || this.game.player.vehicle) return 'Stand on dry land first';
      this.game.placeCamp();
      this.remove(id);
      return 'Campfire built. Press E beside it to rest.';
    }
    if (item.food || item.water || item.health || item.stamina) {
      survival.consume(item);
      this.remove(id); audio.pickup();
      return `Used ${item.name}`;
    }
    return `${item.name}: kept for your journey`;
  }

  canCraft(r) { return Object.entries(r.need).every(([k, n]) => this.count(k) >= n); }
  craft(out) {
    const r = RECIPES.find((x) => x.out === out);
    if (!r || !this.canCraft(r)) return false;
    Object.entries(r.need).forEach(([k, n]) => this.remove(k, n));
    this.add(out);
    this.game.audio.coin();
    this.game.progress.addXP(15);
    this.game.progress.achieve('craft');
    return true;
  }
}
