// Emberfall Deck — run state and the branching map.
// One clear job: the run's data (deck, gold, relics, map) and how a run starts
// and moves from room to room. Combat itself lives in combat.js.
import { makeRng, shuffleInPlace, pickRandom, rollRange } from './rng.js';
import { makeCardInstance, STARTER_DECK, REWARD_POOL, RELICS } from './cards.js';
import { makeEnemy } from './enemies.js';

export const MAP_COLUMNS = 5; // columns 0..3 are road, column 4 is the boss
export const NODE_TYPES = ['battle', 'elite', 'rest', 'treasure'];

export function newRun() {
  const rng = makeRng((Date.now() ^ (Math.random() * 0xffffffff)) >>> 0);
  const run = {
    rng,
    seed: (Date.now() >>> 0),
    hp: 70,
    maxHp: 70,
    gold: 0,
    deck: STARTER_DECK.map((id) => makeCardInstance(id)),
    relics: [],
    map: buildMap(rng),
    column: -1, // no node visited yet; column 0 nodes are all open
    nodeId: null,
    floor: 0,
    combatsWon: 0,
    screen: 'title',
    returnScreen: 'map',
  };
  return run;
}

function nodeIdFor(column, row) {
  return `c${column}r${row}`;
}

// A branching road: each column holds 2-3 nodes, each node links to 1-2 nodes
// in the next column. Column 0 is always battle, column 4 is the boss.
export function buildMap(rng) {
  const columns = [];
  const rowsPerColumn = [2, 3, 3, 2];
  for (let col = 0; col < 4; col++) {
    const nodes = [];
    for (let row = 0; row < rowsPerColumn[col]; row++) {
      let type;
      if (col === 0) {
        type = 'battle';
      } else if (col === 3) {
        type = row === 0 ? 'rest' : 'treasure';
      } else {
        const roll = rng();
        type = roll < 0.55 ? 'battle' : roll < 0.75 ? 'elite' : roll < 0.88 ? 'rest' : 'treasure';
      }
      nodes.push({ id: nodeIdFor(col, row), column: col, row, type, done: false, next: [] });
    }
    columns.push(nodes);
  }
  // Boss column.
  columns.push([{ id: nodeIdFor(4, 0), column: 4, row: 0, type: 'boss', done: false, next: [] }]);

  // Link each node forward: connect to the nearest node(s) in the next column.
  for (let col = 0; col < 4; col++) {
    const here = columns[col];
    const ahead = columns[col + 1];
    for (const node of here) {
      const targetRow = Math.round((node.row / Math.max(1, here.length - 1)) * (ahead.length - 1));
      node.next.push(ahead[targetRow].id);
      if (ahead.length > 1 && rng() < 0.45) {
        const extra = targetRow === 0 ? 1 : targetRow - 1;
        if (!node.next.includes(ahead[extra].id)) node.next.push(ahead[extra].id);
      }
    }
    // Every node ahead must have at least one incoming link.
    for (const node of ahead) {
      const hasIncoming = here.some((n) => n.next.includes(node.id));
      if (!hasIncoming) {
        const nearest = here.reduce((best, n) => {
          const d = Math.abs(n.row - node.row);
          return d < Math.abs(best.row - node.row) ? n : best;
        }, here[0]);
        nearest.next.push(node.id);
      }
    }
  }
  return columns;
}

export function mapNodeById(run, id) {
  for (const col of run.map) for (const node of col) if (node.id === id) return node;
  return null;
}

export function availableNodes(run) {
  if (run.column < 0) return run.map[0].slice();
  const current = mapNodeById(run, run.nodeId);
  if (!current) return [];
  return current.next.map((id) => mapNodeById(run, id)).filter(Boolean);
}

export function isNodeAvailable(run, node) {
  return availableNodes(run).some((n) => n.id === node.id);
}

export function pickEnemyForNode(rng, node) {
  if (node.type === 'boss') return makeEnemy('ashen_king');
  if (node.type === 'elite') return makeEnemy(pickRandom(rng, ['ember_knight', 'soot_mage']));
  return makeEnemy(pickRandom(rng, ['cinder_wisp', 'ash_hound', 'soot_mage']));
}

export function rollRewardCards(rng, count = 3) {
  const pool = shuffleInPlace(rng, REWARD_POOL.slice());
  return pool.slice(0, count);
}

export function rollRelic(rng, owned) {
  const ids = Object.keys(RELICS).filter((id) => !owned.includes(id));
  if (ids.length === 0) return null;
  return pickRandom(rng, ids);
}

export function rollGold(rng, min, max) {
  return rollRange(rng, min, max);
}

export function addCardToDeck(run, defId, upgraded = false) {
  run.deck.push(makeCardInstance(defId, upgraded));
}

export function removeCardFromDeck(run, uid) {
  const idx = run.deck.findIndex((c) => c.uid === uid);
  if (idx >= 0) run.deck.splice(idx, 1);
}

export function upgradeCardInDeck(run, uid) {
  const card = run.deck.find((c) => c.uid === uid);
  if (!card || card.upgraded) return false;
  card.upgraded = true;
  card.text = card.def.upgradedText;
  card.cost = Math.max(0, card.cost - (card.def.upgradeCostCut ? 1 : 0));
  return true;
}
