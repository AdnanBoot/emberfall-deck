// Emberfall Deck — enemy definitions and intent logic.
// One clear job: what each foe looks like, how much HP it has, and what it
// plans to do next (its intent, shown to the player before it acts).
export const ENEMY_DEFS = {
  cinder_wisp: {
    name: 'Cinder Wisp', maxHp: 24, kind: 'wisp',
    flavor: 'A spark that learned to hate.',
    // intent cycle: attack 5, attack 8, block 6, repeat.
    intents: [
      { kind: 'attack', value: 5 },
      { kind: 'attack', value: 8 },
      { kind: 'block', value: 6 },
    ],
  },
  ash_hound: {
    name: 'Ash Hound', maxHp: 34, kind: 'hound',
    flavor: 'It hunts by the smell of smoke.',
    intents: [
      { kind: 'attack', value: 7 },
      { kind: 'attack', value: 10 },
      { kind: 'block', value: 8 },
      { kind: 'attack', value: 7 },
    ],
  },
  ember_knight: {
    name: 'Ember Knight', maxHp: 50, kind: 'knight',
    flavor: 'A guard who never left his post.',
    intents: [
      { kind: 'attack', value: 9 },
      { kind: 'strengthen', value: 2 },
      { kind: 'attack', value: 12 },
      { kind: 'block', value: 10 },
    ],
  },
  soot_mage: {
    name: 'Soot Mage', maxHp: 30, kind: 'mage',
    flavor: 'She throws the dark between fires.',
    intents: [
      { kind: 'attack', value: 6 },
      { kind: 'strengthen', value: 3 },
      { kind: 'attack', value: 11 },
      { kind: 'block', value: 7 },
    ],
  },
  ashen_king: {
    name: 'The Ashen King', maxHp: 85, kind: 'king',
    flavor: 'The last ember of a burned crown.',
    intents: [
      { kind: 'attack', value: 10 },
      { kind: 'attack', value: 14 },
      { kind: 'strengthen', value: 2 },
      { kind: 'block', value: 12 },
      { kind: 'attack', value: 18 },
    ],
  },
};

export function makeEnemy(defId) {
  const def = ENEMY_DEFS[defId];
  if (!def) throw new Error(`unknown enemy ${defId}`);
  return {
    id: defId,
    name: def.name,
    kind: def.kind,
    flavor: def.flavor,
    maxHp: def.maxHp,
    hp: def.maxHp,
    block: 0,
    burn: 0,
    strength: 0,
    intentIndex: 0,
    def,
  };
}

export function currentIntent(enemy) {
  return enemy.def.intents[enemy.intentIndex % enemy.def.intents.length];
}

export function advanceIntent(enemy) {
  enemy.intentIndex = (enemy.intentIndex + 1) % enemy.def.intents.length;
}

export function intentLabel(enemy) {
  const intent = currentIntent(enemy);
  const power = intent.value + (intent.kind === 'attack' ? enemy.strength : 0);
  if (intent.kind === 'attack') return `Attacks for ${power}`;
  if (intent.kind === 'block') return `Gains ${intent.value} Block`;
  if (intent.kind === 'strengthen') return `Gains ${intent.value} Strength`;
  return 'Unknown';
}
