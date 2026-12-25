// XP, levels, coins, upgrades and achievements.
import { ACHIEVEMENTS, MISSIONS } from '../data.js';

export class Progression {
  constructor(game) { this.game = game; }
  need(level = this.game.state.level) { return 100 + (level - 1) * 80; }

  addXP(n) {
    const s = this.game.state;
    s.xp += Math.round(n * (s.character === 'mage' ? 1.15 : 1));
    while (s.xp >= this.need()) {
      s.xp -= this.need(); s.level++; s.points++;
      this.game.audio.fanfare();
      this.game.ui.banner(`Level ${s.level}`, 'Upgrade point earned — spend it in the Inventory (I)');
      if (s.level >= 5) this.achieve('lvl5');
    }
  }
  addCoins(n) {
    const s = this.game.state;
    s.coins += n;
    if (s.coins >= 500) this.achieve('rich');
  }
  upgrade(kind) {
    const s = this.game.state;
    if (s.points < 1 || s.upgrades[kind] >= 5) return false;
    s.points--; s.upgrades[kind]++;
    this.game.audio.coin();
    return true;
  }
  achieve(id) {
    const s = this.game.state;
    if (!s || s.achievements[id]) return;
    s.achievements[id] = true;
    const [title, desc] = ACHIEVEMENTS[id];
    this.game.ui.toast(`🏅 Achievement: ${title} — ${desc}`, 'gold');
  }
  checkLegend() {
    const s = this.game.state;
    if (MISSIONS.filter((m) => m.main).every((m) => s.missions[m.id]?.status === 'done')) {
      this.achieve('legend');
      this.game.ui.banner('Legend of Willowbrook', 'Every main quest complete. The world is yours to roam.');
    }
  }
}
