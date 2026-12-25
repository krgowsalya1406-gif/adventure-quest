// Progress and settings persistence (localStorage, wrapped so private mode never crashes the game).
const SAVE_KEY = 'adventure-quest-save-v1';
const SET_KEY = 'adventure-quest-settings-v1';

export const DEFAULT_SETTINGS = { quality: 'medium', master: 0.8, music: 0.5, sfx: 0.8, mute: false, sens: 1, invertY: false };

export function newState(character) {
  return {
    version: 1, character, outfit: 'default', outfits: ['default'],
    pos: [0, null, 58], yaw: Math.PI, coins: 20, coinsFound: 0, xp: 0, level: 1, points: 0,
    upgrades: { health: 0, stamina: 0, speed: 0 },
    inv: { bread: 2, water: 2 }, equipped: null,
    stats: { health: 100, stamina: 100, food: 90, water: 90 },
    missions: { m1: { status: 'active', step: 0 }, coins: { status: 'active', step: 0 }, landmarks: { status: 'active', step: 0 } },
    tracked: 'm1', collected: {}, unlocked: {}, discovered: { village: true },
    vehicles: {}, achievements: {}, explored: [], time: 8.5, tutorialDone: false,
  };
}

const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };

export const loadGame = () => { const s = read(SAVE_KEY); return s?.version === 1 ? s : null; };
export const saveGame = (state) => write(SAVE_KEY, state);
export const clearSave = () => { try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ } };
export const loadSettings = () => ({ ...DEFAULT_SETTINGS, ...(read(SET_KEY) || {}) });
export const saveSettings = (s) => write(SET_KEY, s);
