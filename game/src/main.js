// Emberfall Deck — game loop and screen flow.
// One clear job: own the game object, run the frame loop, and route every
// click/key to the right screen's action (title, map, combat, reward, rest).
import { VIEW_W, VIEW_H, SCREEN } from './config.js';
import { render } from './render.js';
import { attachInput } from './input.js';
import { newRun, availableNodes, isNodeAvailable, mapNodeById, pickEnemyForNode, rollRewardCards, rollRelic, rollGold, addCardToDeck, upgradeCardInDeck } from './state.js';
import { startCombat, playCard, endPlayerTurn, updateFloaters } from './combat.js';
import { makeCardInstance, RELICS } from './cards.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

function fitCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = VIEW_W * dpr;
  canvas.height = VIEW_H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

const game = {
  run: null,
  combat: null,
  screen: SCREEN.TITLE,
  time: 0,
  hover: null,
  mouse: { x: 0, y: 0 },
  hotspots: [],
  rewardCards: [],
  lastEnemyName: '',
  lastGold: 0,
  restMessage: '',
  actions: null,
};

function setStatus(text) {
  statusEl.textContent = text;
}

function beginRun() {
  game.run = newRun();
  game.combat = null;
  game.rewardCards = [];
  game.screen = SCREEN.MAP;
  setStatus('Choose a room on the map.');
}

function enterNode(node) {
  const run = game.run;
  run.nodeId = node.id;
  run.column = node.column;
  run.floor = node.column + 1;
  node.done = true;
  if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') {
    const enemy = pickEnemyForNode(run.rng, node);
    game.combat = startCombat(run, enemy);
    game.screen = SCREEN.COMBAT;
    setStatus(`Fight the ${enemy.name}.`);
  } else if (node.type === 'rest') {
    game.restMessage = '';
    game.screen = SCREEN.REST;
    setStatus('Rest at the campfire.');
  } else if (node.type === 'treasure') {
    const relicId = rollRelic(run.rng, run.relics);
    if (relicId) {
      run.relics.push(relicId);
      game.restMessage = `Found relic: ${RELICS[relicId].name} — ${RELICS[relicId].text}`;
    } else {
      run.gold += 40;
      game.restMessage = 'The cache is empty, but you find 40 gold.';
    }
    game.screen = SCREEN.REST;
    setStatus(game.restMessage);
  }
}

function onCombatEnd() {
  const run = game.run;
  const combat = game.combat;
  if (combat.won) {
    const node = mapNodeById(run, run.nodeId);
    if (node && node.type === 'boss') {
      game.screen = SCREEN.VICTORY;
      setStatus('Victory! The Ashen King falls.');
      return;
    }
    game.lastEnemyName = combat.enemy.name;
    game.lastGold = rollGold(run.rng, 12, 25);
    run.gold += game.lastGold;
    game.rewardCards = rollRewardCards(run.rng, 3).map((id) => makeCardInstance(id));
    game.screen = SCREEN.REWARD;
    setStatus('Choose a card reward.');
  } else {
    game.screen = SCREEN.DEFEAT;
    setStatus('Defeat. The embers fade.');
  }
}

function handleClick(hit) {
  const run = game.run;
  switch (hit.id) {
    case 'start':
      if (game.screen === SCREEN.TITLE) beginRun();
      break;
    case 'deck':
      if (game.screen !== SCREEN.DECK) {
        game.returnScreen = game.screen;
        game.screen = SCREEN.DECK;
      }
      break;
    case 'deck-close':
      game.screen = game.returnScreen || SCREEN.MAP;
      break;
    case 'map-node': {
      if (game.screen !== SCREEN.MAP) break;
      const node = hit.data;
      if (isNodeAvailable(run, node)) enterNode(node);
      break;
    }
    case 'card': {
      if (game.screen !== SCREEN.COMBAT || !game.combat) break;
      const result = playCard(game.combat, hit.data);
      if (!result.ok) setStatus(`Cannot play that card: ${result.reason}.`);
      else if (game.combat.over) onCombatEnd();
      break;
    }
    case 'end-turn': {
      if (game.screen !== SCREEN.COMBAT || !game.combat) break;
      endPlayerTurn(game.combat);
      if (game.combat.over) onCombatEnd();
      break;
    }
    case 'reward-card': {
      if (game.screen !== SCREEN.REWARD) break;
      const card = game.rewardCards.find((c) => c.uid === hit.data);
      if (card) {
        addCardToDeck(run, card.id, card.upgraded);
        game.rewardCards = game.rewardCards.filter((c) => c.uid !== card.uid);
        setStatus(`Added ${card.name} to your deck.`);
      }
      break;
    }
    case 'reward-skip':
      if (game.screen === SCREEN.REWARD) {
        game.rewardCards = [];
        setStatus('Skipped the reward.');
      }
      break;
    case 'reward-continue':
      if (game.screen === SCREEN.REWARD) {
        game.screen = SCREEN.MAP;
        setStatus('Choose your next room.');
      }
      break;
    case 'rest-heal': {
      if (game.screen !== SCREEN.REST) break;
      const healed = Math.min(Math.ceil(run.maxHp * 0.3), run.maxHp - run.hp);
      run.hp += healed;
      game.restMessage = `You rest and recover ${healed} HP.`;
      break;
    }
    case 'rest-upgrade': {
      if (game.screen !== SCREEN.REST) break;
      const upgradeable = run.deck.filter((c) => !c.upgraded);
      if (upgradeable.length === 0) {
        game.restMessage = 'Every card is already upgraded.';
      } else {
        const pick = upgradeable[Math.floor(run.rng() * upgradeable.length)];
        upgradeCardInDeck(run, pick.uid);
        game.restMessage = `Sharpened ${pick.name} — it is stronger now.`;
      }
      break;
    }
    case 'rest-leave':
      if (game.screen === SCREEN.REST) {
        game.screen = SCREEN.MAP;
        setStatus('Choose your next room.');
      }
      break;
    case 'restart':
      beginRun();
      break;
    case 'title':
      game.screen = SCREEN.TITLE;
      break;
    default:
      break;
  }
}

function handleKey(key) {
  if (key === 'd' || key === 'D') {
    if (game.screen === SCREEN.DECK) {
      game.screen = game.returnScreen || SCREEN.MAP;
    } else if (game.screen === SCREEN.MAP || game.screen === SCREEN.COMBAT) {
      game.returnScreen = game.screen;
      game.screen = SCREEN.DECK;
    }
    return;
  }
  if (key === 'Escape') {
    if (game.screen === SCREEN.DECK) game.screen = game.returnScreen || SCREEN.MAP;
    return;
  }
  if (key === 'Enter') {
    if (game.screen === SCREEN.TITLE) beginRun();
    else if (game.screen === SCREEN.VICTORY || game.screen === SCREEN.DEFEAT) beginRun();
    return;
  }
  if (key === 'e' || key === 'E') {
    if (game.screen === SCREEN.COMBAT && game.combat && !game.combat.over) {
      endPlayerTurn(game.combat);
      if (game.combat.over) onCombatEnd();
    }
    return;
  }
  const num = Number.parseInt(key, 10);
  if (num >= 1 && num <= 9 && game.screen === SCREEN.COMBAT && game.combat) {
    const card = game.combat.hand[num - 1];
    if (card) {
      const result = playCard(game.combat, card.uid);
      if (!result.ok) setStatus(`Cannot play that card: ${result.reason}.`);
      else if (game.combat.over) onCombatEnd();
    }
  }
}

game.actions = { handleClick, handleKey };

// Debug hooks for automated play-testing only: they let a headless browser
// drive the same clicks a player would. They change no game rules.
window.__emberfall = {
  game,
  state: () => ({
    screen: game.screen,
    hp: game.run ? game.run.hp : null,
    hand: game.combat ? game.combat.hand.map((c) => c.name) : null,
    energy: game.combat ? game.combat.energy : null,
    enemyHp: game.combat ? game.combat.enemy.hp : null,
    hotspots: game.hotspots.map((h) => ({ id: h.id, kind: h.kind, x: h.x, y: h.y, w: h.w, h: h.h })),
  }),
};

fitCanvas();
window.addEventListener('resize', fitCanvas);
attachInput(canvas, game);

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;
  game.time += dt;
  if (game.combat) updateFloaters(game.combat, dt);
  render(ctx, game);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
