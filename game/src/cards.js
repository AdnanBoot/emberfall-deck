// Emberfall Deck — every card in the game.
// One clear job: card definitions (data) plus how each one resolves in combat.
// A card's `play` receives (combat, card) and may call combat helpers.
let uidCounter = 1;

export function makeCardInstance(defId, upgraded = false) {
  const def = CARD_DEFS[defId];
  if (!def) throw new Error(`unknown card ${defId}`);
  return {
    uid: uidCounter++,
    id: defId,
    name: def.name,
    cost: upgraded ? Math.max(0, def.cost - (def.upgradeCostCut ? 1 : 0)) : def.cost,
    type: def.type,
    text: upgraded ? def.upgradedText : def.text,
    upgraded,
    def,
  };
}

export function cardDisplayDamage(card, combat) {
  const base = card.upgraded ? card.def.upgradedDamage ?? card.def.damage ?? 0 : card.def.damage ?? 0;
  return base + (combat ? combat.playerStrength : 0);
}

export function cardDisplayBlock(card) {
  const base = card.upgraded ? card.def.upgradedBlock ?? card.def.block ?? 0 : card.def.block ?? 0;
  return base;
}

// damage: flat damage; block: flat block; burn: burn stacks applied to enemy;
// heal: HP restored; draw: cards drawn; energyGain: energy gained.
export const CARD_DEFS = {
  strike: {
    name: 'Strike', cost: 1, type: 'Attack', damage: 6, upgradedDamage: 9,
    text: 'Deal 6 damage.', upgradedText: 'Deal 9 damage.',
    play(c, card) { c.dealDamageToEnemy(cardDisplayDamage(card, c)); },
  },
  heavy_ember: {
    name: 'Heavy Ember', cost: 2, type: 'Attack', damage: 11, upgradedDamage: 15,
    text: 'Deal 11 damage.', upgradedText: 'Deal 15 damage.',
    play(c, card) { c.dealDamageToEnemy(cardDisplayDamage(card, c)); },
  },
  blaze: {
    name: 'Blaze', cost: 3, type: 'Attack', damage: 16, upgradedDamage: 21, burn: 4,
    text: 'Deal 16 damage. Apply 4 Burn.', upgradedText: 'Deal 21 damage. Apply 4 Burn.',
    play(c, card) {
      c.dealDamageToEnemy(cardDisplayDamage(card, c));
      c.applyBurnToEnemy(card.def.burn + (c.hasRelic('kindled_heart') ? 1 : 0));
    },
  },
  ember_spark: {
    name: 'Ember Spark', cost: 0, type: 'Attack', damage: 3, upgradedDamage: 5, burn: 2,
    text: 'Deal 3 damage. Apply 2 Burn.', upgradedText: 'Deal 5 damage. Apply 2 Burn.',
    play(c, card) {
      c.dealDamageToEnemy(cardDisplayDamage(card, c));
      c.applyBurnToEnemy(card.def.burn + (c.hasRelic('kindled_heart') ? 1 : 0));
    },
  },
  cinder_burst: {
    name: 'Cinder Burst', cost: 2, type: 'Attack', damage: 5, upgradedDamage: 8, burn: 2,
    text: 'Deal 5 damage. Apply 2 Burn. If the enemy burns, deal 5 more.',
    upgradedText: 'Deal 8 damage. Apply 2 Burn. If the enemy burns, deal 8 more.',
    play(c, card) {
      const burning = c.enemy.burn > 0;
      c.dealDamageToEnemy(cardDisplayDamage(card, c));
      c.applyBurnToEnemy(card.def.burn + (c.hasRelic('kindled_heart') ? 1 : 0));
      if (burning) c.dealDamageToEnemy(cardDisplayDamage(card, c));
    },
  },
  fan_flames: {
    name: 'Fan the Flames', cost: 1, type: 'Attack', damage: 4, upgradedDamage: 6,
    text: 'Deal 4 damage, +3 per Burn on the enemy.', upgradedText: 'Deal 6 damage, +4 per Burn on the enemy.',
    play(c, card) {
      const per = card.upgraded ? 4 : 3;
      c.dealDamageToEnemy(cardDisplayDamage(card, c) + per * c.enemy.burn);
    },
  },
  swift_cut: {
    name: 'Swift Cut', cost: 0, type: 'Attack', damage: 4, upgradedDamage: 6,
    text: 'Deal 4 damage.', upgradedText: 'Deal 6 damage.',
    play(c, card) { c.dealDamageToEnemy(cardDisplayDamage(card, c)); },
  },
  kindle: {
    name: 'Kindle', cost: 1, type: 'Skill', burn: 3,
    text: 'Apply 3 Burn.', upgradedText: 'Apply 5 Burn.',
    play(c, card) {
      const stacks = card.upgraded ? 5 : 3;
      c.applyBurnToEnemy(stacks + (c.hasRelic('kindled_heart') ? 1 : 0));
    },
  },
  guard: {
    name: 'Guard', cost: 1, type: 'Skill', block: 5, upgradedBlock: 8,
    text: 'Gain 5 Block.', upgradedText: 'Gain 8 Block.',
    play(c, card) { c.gainBlock(cardDisplayBlock(card)); },
  },
  stone_wall: {
    name: 'Stone Wall', cost: 2, type: 'Skill', block: 11, upgradedBlock: 15,
    text: 'Gain 11 Block.', upgradedText: 'Gain 15 Block.',
    play(c, card) { c.gainBlock(cardDisplayBlock(card)); },
  },
  ember_shield: {
    name: 'Ember Shield', cost: 1, type: 'Skill', block: 4, upgradedBlock: 6,
    text: 'Gain 4 Block, +2 per Burn on the enemy.', upgradedText: 'Gain 6 Block, +3 per Burn on the enemy.',
    play(c, card) {
      const per = card.upgraded ? 3 : 2;
      c.gainBlock(cardDisplayBlock(card) + per * c.enemy.burn);
    },
  },
  leech_ember: {
    name: 'Leech Ember', cost: 1, type: 'Attack', damage: 4, upgradedDamage: 6, heal: 3,
    text: 'Deal 4 damage. Heal 3 HP.', upgradedText: 'Deal 6 damage. Heal 5 HP.',
    play(c, card) {
      c.dealDamageToEnemy(cardDisplayDamage(card, c));
      c.healPlayer(card.upgraded ? 5 : 3);
    },
  },
  focus: {
    name: 'Focus', cost: 0, type: 'Skill', draw: 2,
    text: 'Draw 2 cards.', upgradedText: 'Draw 3 cards.',
    play(c, card) { c.drawCards(card.upgraded ? 3 : 2); },
  },
  second_wind: {
    name: 'Second Wind', cost: 1, type: 'Skill', energyGain: 2,
    text: 'Gain 2 Energy. Draw 1 card.', upgradedText: 'Gain 2 Energy. Draw 2 cards.',
    play(c, card) {
      c.energy += 2;
      c.drawCards(card.upgraded ? 2 : 1);
    },
  },
  sharpen: {
    name: 'Sharpen', cost: 1, type: 'Power', damage: 0,
    text: 'Gain 2 Strength.', upgradedText: 'Gain 3 Strength.',
    play(c, card) { c.playerStrength += card.upgraded ? 3 : 2; },
  },
};

export const STARTER_DECK = [
  'strike', 'strike', 'strike', 'strike',
  'guard', 'guard', 'guard', 'guard',
  'ember_spark', 'kindle',
];

export const REWARD_POOL = [
  'heavy_ember', 'blaze', 'cinder_burst', 'fan_flames', 'swift_cut',
  'stone_wall', 'ember_shield', 'leech_ember', 'focus', 'second_wind',
  'sharpen', 'kindle', 'ember_spark', 'strike', 'guard',
];

export const RELICS = {
  lantern_core: {
    name: 'Lantern Core',
    text: 'Heal 4 HP after each combat.',
  },
  cinder_boots: {
    name: 'Cinder Boots',
    text: 'Start each combat with 4 Block.',
  },
  kindled_heart: {
    name: 'Kindled Heart',
    text: 'Your Burn applies +1 stack.',
  },
  ember_coin: {
    name: 'Ember Coin',
    text: 'Start each combat with +1 Energy on turn 1.',
  },
};
