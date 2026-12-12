// Emberfall Deck — the combat engine.
// One clear job: one fight's rules — drawing, playing cards, enemy turns,
// burn ticks, block, death and victory. Rendering lives in render.js.
import { START_ENERGY, HAND_SIZE } from './config.js';
import { makeRng, shuffleInPlace } from './rng.js';
import { currentIntent, advanceIntent } from './enemies.js';

export function startCombat(run, enemy) {
  const rng = run.rng;
  const combat = {
    run,
    enemy,
    rng,
    turn: 1,
    energy: START_ENERGY + (run.relics.includes('ember_coin') ? 1 : 0),
    maxEnergy: START_ENERGY,
    playerBlock: run.relics.includes('cinder_boots') ? 4 : 0,
    playerStrength: 0,
    drawPile: shuffleInPlace(rng, run.deck.slice()),
    discardPile: [],
    hand: [],
    floaters: [], // {x, y, text, color, life}
    log: [],
    over: false,
    won: false,
    enemyActing: false,
    phase: 'player', // 'player' | 'enemy' | 'done'
  };
  combat.drawCards = (n) => drawCards(combat, n);
  combat.drawCards(HAND_SIZE);
  combat.log.push(`The ${enemy.name} blocks your path.`);
  return combat;
}

export function drawCards(combat, count) {
  for (let i = 0; i < count; i++) {
    if (combat.drawPile.length === 0) {
      if (combat.discardPile.length === 0) return;
      combat.drawPile = shuffleInPlace(combat.rng, combat.discardPile.splice(0));
      combat.log.push('Discard reshuffled into the draw pile.');
    }
    const card = combat.drawPile.pop();
    combat.hand.push(card);
  }
}

export function hasRelic(combat, id) {
  return combat.run.relics.includes(id);
}

export function canPlayCard(combat, card) {
  return combat.phase === 'player' && !combat.over && combat.energy >= card.cost;
}

export function playCard(combat, cardUid) {
  const idx = combat.hand.findIndex((c) => c.uid === cardUid);
  if (idx < 0) return { ok: false, reason: 'not in hand' };
  const card = combat.hand[idx];
  if (combat.phase !== 'player' || combat.over) return { ok: false, reason: 'not your turn' };
  if (combat.energy < card.cost) return { ok: false, reason: 'not enough energy' };
  combat.energy -= card.cost;
  combat.hand.splice(idx, 1);
  combat.discardPile.push(card);
  const api = combatApi(combat);
  card.def.play(api, card);
  combat.log.push(`Played ${card.name}.`);
  checkEnemyDeath(combat);
  return { ok: true, card };
}

// The small API cards call back into; kept separate so cards.js stays data.
export function combatApi(combat) {
  return {
    enemy: combat.enemy,
    get energy() { return combat.energy; },
    set energy(v) { combat.energy = v; },
    playerStrength: combat.playerStrength,
    hasRelic: (id) => hasRelic(combat, id),
    dealDamageToEnemy: (n) => dealDamageToEnemy(combat, n),
    gainBlock: (n) => gainBlock(combat, n),
    applyBurnToEnemy: (n) => applyBurnToEnemy(combat, n),
    healPlayer: (n) => healPlayer(combat, n),
    drawCards: (n) => drawCards(combat, n),
  };
}

export function dealDamageToEnemy(combat, amount) {
  const enemy = combat.enemy;
  let remaining = amount;
  if (enemy.block > 0) {
    const absorbed = Math.min(enemy.block, remaining);
    enemy.block -= absorbed;
    remaining -= absorbed;
  }
  if (remaining > 0) {
    enemy.hp = Math.max(0, enemy.hp - remaining);
    addFloater(combat, 640, 250, `-${remaining}`, '#ffb347');
  } else {
    addFloater(combat, 640, 250, 'Blocked', '#9fb7d8');
  }
}

export function gainBlock(combat, amount) {
  combat.playerBlock += amount;
  addFloater(combat, 640, 470, `+${amount} Block`, '#5aa2e6');
}

export function applyBurnToEnemy(combat, stacks) {
  if (stacks <= 0) return;
  combat.enemy.burn += stacks;
  addFloater(combat, 640, 210, `Burn +${stacks}`, '#ff5a1f');
}

export function healPlayer(combat, amount) {
  const run = combat.run;
  const healed = Math.min(amount, run.maxHp - run.hp);
  run.hp += healed;
  if (healed > 0) addFloater(combat, 640, 500, `+${healed} HP`, '#7fce6e');
}

export function addFloater(combat, x, y, text, color) {
  combat.floaters.push({ x: x + (Math.random() * 40 - 20), y, text, color, life: 1.0 });
}

export function endPlayerTurn(combat) {
  if (combat.phase !== 'player' || combat.over) return;
  combat.phase = 'enemy';
  // Discard the hand, then let the enemy act.
  combat.discardPile.push(...combat.hand.splice(0));
  combat.playerBlock = 0;
  runEnemyTurn(combat);
}

function runEnemyTurn(combat) {
  const enemy = combat.enemy;
  const run = combat.run;
  // Burn ticks at the start of the enemy's turn.
  if (enemy.burn > 0) {
    const burnDamage = enemy.burn;
    enemy.hp = Math.max(0, enemy.hp - burnDamage);
    addFloater(combat, 640, 230, `Burn -${burnDamage}`, '#ff5a1f');
    enemy.burn = Math.max(0, enemy.burn - 1);
    combat.log.push(`Burn sears the ${enemy.name} for ${burnDamage}.`);
    if (checkEnemyDeath(combat)) return;
  }
  const intent = currentIntent(enemy);
  if (intent.kind === 'attack') {
    const damage = intent.value + enemy.strength;
    let remaining = damage;
    if (combat.playerBlock > 0) {
      const absorbed = Math.min(combat.playerBlock, remaining);
      combat.playerBlock -= absorbed;
      remaining -= absorbed;
    }
    if (remaining > 0) {
      run.hp = Math.max(0, run.hp - remaining);
      addFloater(combat, 640, 480, `-${remaining}`, '#e5484d');
      combat.log.push(`The ${enemy.name} hits you for ${remaining}.`);
    } else {
      combat.log.push(`Your block stops the ${enemy.name}'s attack.`);
    }
  } else if (intent.kind === 'block') {
    enemy.block += intent.value;
    addFloater(combat, 640, 250, `+${intent.value} Block`, '#5aa2e6');
    combat.log.push(`The ${enemy.name} raises ${intent.value} block.`);
  } else if (intent.kind === 'strengthen') {
    enemy.strength += intent.value;
    addFloater(combat, 640, 250, `+${intent.value} Strength`, '#f2c14e');
    combat.log.push(`The ${enemy.name} grows stronger (+${intent.value}).`);
  }
  advanceIntent(enemy);
  if (run.hp <= 0) {
    combat.over = true;
    combat.won = false;
    combat.phase = 'done';
    combat.log.push('You fall. The embers fade.');
    return;
  }
  // New player turn.
  combat.turn += 1;
  combat.phase = 'player';
  combat.energy = combat.maxEnergy + (combat.turn === 1 && run.relics.includes('ember_coin') ? 1 : 0);
  combat.playerStrength = combat.playerStrength; // strength persists across turns
  combat.drawCards(HAND_SIZE);
}

function checkEnemyDeath(combat) {
  if (combat.enemy.hp > 0) return false;
  combat.over = true;
  combat.won = true;
  combat.phase = 'done';
  combat.run.combatsWon += 1;
  combat.log.push(`The ${combat.enemy.name} crumbles to ash.`);
  if (combat.run.relics.includes('lantern_core')) {
    combat.run.hp = Math.min(combat.run.maxHp, combat.run.hp + 4);
    combat.log.push('Lantern Core mends 4 HP.');
  }
  return true;
}

export function updateFloaters(combat, dt) {
  for (const f of combat.floaters) {
    f.y -= 28 * dt;
    f.life -= dt * 0.9;
  }
  combat.floaters = combat.floaters.filter((f) => f.life > 0);
}
