// Emberfall Deck — shared constants for canvas size, layout and tuning.
// One clear job: every number the other modules agree on lives here.
export const VIEW_W = 1280;
export const VIEW_H = 720;

export const PLAYER_MAX_HP = 70;
export const START_ENERGY = 3;
export const HAND_SIZE = 5;
export const START_GOLD = 0;

export const CARD_W = 150;
export const CARD_H = 200;
export const CARD_GAP = 14;

export const COLORS = {
  bg: '#17100c',
  bgDeep: '#100a08',
  panel: '#241812',
  panelLine: '#4a3226',
  gold: '#f2c14e',
  ember: '#ff7a2f',
  emberSoft: '#ff9d5c',
  hp: '#e5484d',
  block: '#5aa2e6',
  energy: '#3ec6e0',
  text: '#f5e9d8',
  muted: '#b9a48d',
  cardBg: '#2c1e15',
  cardLine: '#6b4a2f',
  enemyBg: '#2a1a12',
  good: '#7fce6e',
  burn: '#ff5a1f',
};

export const SCREEN = {
  TITLE: 'title',
  MAP: 'map',
  COMBAT: 'combat',
  REWARD: 'reward',
  REST: 'rest',
  VICTORY: 'victory',
  DEFEAT: 'defeat',
  DECK: 'deck',
};
