// Emberfall Deck — canvas rendering for every screen.
// One clear job: draw the game. It also rebuilds `game.hotspots`, the list of
// clickable rectangles input.js uses, so art and hit-testing never drift.
import { VIEW_W, VIEW_H, CARD_W, CARD_H, CARD_GAP, COLORS, SCREEN } from './config.js';
import { intentLabel } from './enemies.js';
import { RELICS } from './cards.js';

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'center', weight = 'bold') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px Georgia, 'Times New Roman', serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function wrapText(ctx, str, x, y, maxWidth, lineHeight, size, color) {
  ctx.fillStyle = color;
  ctx.font = `${size}px Georgia, 'Times New Roman', serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const words = str.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  lines.forEach((l, i) => ctx.fillText(l, x, y + i * lineHeight));
  return lines.length;
}

function drawButton(ctx, game, id, label, x, y, w, h, opts = {}) {
  const hovered = game.hover && game.hover.id === id;
  ctx.fillStyle = hovered ? '#5a3a22' : (opts.color || '#3a2618');
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = hovered ? COLORS.gold : COLORS.cardLine;
  ctx.lineWidth = hovered ? 3 : 2;
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, opts.size || 20, opts.textColor || COLORS.text);
  game.hotspots.push({ id, x, y, w, h, kind: opts.kind || 'button', data: opts.data });
}

function drawHpBar(ctx, x, y, w, hp, maxHp, label) {
  ctx.fillStyle = '#1a0f0a';
  roundRect(ctx, x, y, w, 22, 11);
  ctx.fill();
  const frac = Math.max(0, hp / maxHp);
  ctx.fillStyle = COLORS.hp;
  if (frac > 0) {
    roundRect(ctx, x + 2, y + 2, (w - 4) * frac, 18, 9);
    ctx.fill();
  }
  ctx.strokeStyle = COLORS.panelLine;
  ctx.lineWidth = 1;
  ctx.stroke();
  text(ctx, `${label} ${hp}/${maxHp}`, x + w / 2, y + 12, 14, COLORS.text);
}

export function render(ctx, game) {
  game.hotspots = [];
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawEmberBackground(ctx, game.time);
  switch (game.screen) {
    case SCREEN.TITLE: drawTitle(ctx, game); break;
    case SCREEN.MAP: drawMap(ctx, game); break;
    case SCREEN.COMBAT: drawCombat(ctx, game); break;
    case SCREEN.REWARD: drawReward(ctx, game); break;
    case SCREEN.REST: drawRest(ctx, game); break;
    case SCREEN.VICTORY: drawEndScreen(ctx, game, true); break;
    case SCREEN.DEFEAT: drawEndScreen(ctx, game, false); break;
    default: drawTitle(ctx, game);
  }
  if (game.screen === SCREEN.DECK) drawDeckOverlay(ctx, game);
  drawFloaters(ctx, game);
}

function drawEmberBackground(ctx, time) {
  // Slow drifting ember dots, drawn from a fixed pseudo-random set.
  ctx.save();
  for (let i = 0; i < 42; i++) {
    const sx = (i * 173 + 41) % VIEW_W;
    const speed = 12 + (i % 5) * 6;
    const sy = VIEW_H - ((time * speed + i * 97) % (VIEW_H + 40)) + 20;
    const alpha = 0.12 + 0.14 * Math.abs(Math.sin(time * 0.7 + i));
    ctx.fillStyle = `rgba(255, 122, 47, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, 1.5 + (i % 3), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawTitle(ctx, game) {
  text(ctx, 'EMBERFALL', VIEW_W / 2, 190, 84, COLORS.ember, 'center', 'bold');
  text(ctx, 'DECK', VIEW_W / 2, 268, 84, COLORS.gold, 'center', 'bold');
  text(ctx, 'A roguelike deckbuilder', VIEW_W / 2, 330, 24, COLORS.muted);
  wrapText(ctx, 'You are the last Lantern-Keeper. Climb the burning road, build a deck of ember cards, and put out the Ashen King.',
    VIEW_W / 2, 385, 640, 28, 18, COLORS.text);
  drawButton(ctx, game, 'start', 'Begin the Run  (Enter)', VIEW_W / 2 - 160, 460, 320, 56, { size: 22 });
  text(ctx, 'Mouse: click cards, nodes and buttons  •  Keys: 1-7 play a card, E ends turn, D shows deck', VIEW_W / 2, 560, 15, COLORS.muted, 'center', 'normal');
  text(ctx, 'Deck • Hand • Energy • Enemy intents • Branching map • One run, win or lose', VIEW_W / 2, 590, 15, COLORS.muted, 'center', 'normal');
}

function drawTopBar(ctx, game) {
  const run = game.run;
  ctx.fillStyle = COLORS.panel;
  ctx.fillRect(0, 0, VIEW_W, 64);
  ctx.fillStyle = COLORS.panelLine;
  ctx.fillRect(0, 64, VIEW_W, 2);
  drawHpBar(ctx, 20, 20, 260, run.hp, run.maxHp, 'HP');
  text(ctx, `Floor ${Math.max(1, run.floor)}`, 320, 32, 18, COLORS.text, 'left');
  text(ctx, `Gold ${run.gold}`, 420, 32, 18, COLORS.gold, 'left');
  if (run.relics.length > 0) {
    run.relics.forEach((id, i) => {
      const x = 520 + i * 34;
      ctx.fillStyle = '#4a2f16';
      ctx.beginPath();
      ctx.arc(x, 32, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = COLORS.gold;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      text(ctx, '◆', x, 33, 14, COLORS.gold);
    });
    text(ctx, run.relics.map((id) => RELICS[id].name).join('  •  '), 520 + run.relics.length * 34 + 8, 32, 14, COLORS.muted, 'left', 'normal');
  }
  drawButton(ctx, game, 'deck', `Deck (${run.deck.length})  [D]`, VIEW_W - 190, 12, 170, 40, { size: 16 });
}

const NODE_LABEL = { battle: 'Battle', elite: 'Elite', rest: 'Rest', treasure: 'Treasure', boss: 'BOSS' };
const NODE_COLOR = { battle: '#c65a2e', elite: '#a03d8a', rest: '#4e9e57', treasure: '#c9a227', boss: '#e5484d' };

function drawMap(ctx, game) {
  const run = game.run;
  drawTopBar(ctx, game);
  text(ctx, 'Choose your road', VIEW_W / 2, 100, 30, COLORS.text);
  text(ctx, 'Each room ends the run one step closer to the Ashen King.', VIEW_W / 2, 132, 16, COLORS.muted, 'center', 'normal');
  const colX = (col) => 190 + col * 225;
  const rowY = (col, row, count) => 300 + (count === 1 ? 0 : (row - (count - 1) / 2) * 130);
  // Edges first.
  ctx.lineWidth = 2;
  for (let col = 0; col < 4; col++) {
    for (const node of run.map[col]) {
      for (const nextId of node.next) {
        const next = run.map.flat().find((n) => n.id === nextId);
        const x1 = colX(col);
        const y1 = rowY(col, node.row, run.map[col].length);
        const x2 = colX(next.column);
        const y2 = rowY(next.column, next.row, run.map[next.column].length);
        ctx.strokeStyle = node.done ? '#6b4a2f' : '#8a6a4a';
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
    }
  }
  for (let col = 0; col < 5; col++) {
    for (const node of run.map[col]) {
      const x = colX(col);
      const y = rowY(col, node.row, run.map[col].length);
      const available = node.type !== 'boss' || run.column === 3;
      const open = (run.column < 0 && col === 0) || (run.column >= 0 && run.map[run.column].some((n) => n.id === run.nodeId && n.next.includes(node.id)));
      const r = node.type === 'boss' ? 40 : 30;
      ctx.fillStyle = node.done ? '#3a2a1e' : NODE_COLOR[node.type];
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = open ? COLORS.gold : COLORS.panelLine;
      ctx.lineWidth = open ? 3 : 2;
      ctx.stroke();
      if (open) {
        ctx.fillStyle = 'rgba(242, 193, 78, 0.18)';
        ctx.beginPath();
        ctx.arc(x, y, r + 8, 0, Math.PI * 2);
        ctx.fill();
      }
      text(ctx, node.type === 'boss' ? '♛' : NODE_LABEL[node.type][0], x, y - 2, 22, COLORS.text);
      text(ctx, NODE_LABEL[node.type], x, y + r + 18, 14, open ? COLORS.text : COLORS.muted);
      if (open) {
        game.hotspots.push({ id: 'map-node', x: x - r - 8, y: y - r - 8, w: (r + 8) * 2, h: (r + 8) * 2, kind: 'map-node', data: node });
      }
    }
  }
  const avail = run.column < 0 ? run.map[0] : [];
  if (run.column < 0) text(ctx, 'Pick a starting room', VIEW_W / 2, 660, 18, COLORS.gold);
}

function drawEnemyFigure(ctx, kind, x, y, scale, time) {
  const bob = Math.sin(time * 1.6) * 4;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(scale, scale);
  if (kind === 'wisp') {
    ctx.fillStyle = '#ff8c3a';
    ctx.beginPath();
    ctx.moveTo(0, -52);
    ctx.quadraticCurveTo(38, -20, 30, 18);
    ctx.quadraticCurveTo(0, 42, -30, 18);
    ctx.quadraticCurveTo(-38, -20, 0, -52);
    ctx.fill();
    ctx.fillStyle = '#ffe9b0';
    ctx.beginPath(); ctx.arc(-11, -8, 6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(11, -8, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#241812';
    ctx.beginPath(); ctx.arc(-11, -8, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(11, -8, 2.5, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'hound') {
    ctx.fillStyle = '#5a4636';
    roundRect(ctx, -52, -8, 104, 40, 18); ctx.fill();
    ctx.beginPath(); ctx.arc(48, -18, 26, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(32, -40); ctx.lineTo(38, -58); ctx.lineTo(48, -42); ctx.fill();
    ctx.beginPath(); ctx.moveTo(56, -42); ctx.lineTo(64, -58); ctx.lineTo(66, -38); ctx.fill();
    ctx.fillStyle = '#ff5a1f';
    ctx.beginPath(); ctx.arc(56, -22, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3a2c20';
    ctx.fillRect(-46, 28, 10, 22); ctx.fillRect(-8, 28, 10, 22);
    ctx.fillRect(30, 28, 10, 22); ctx.fillRect(-2, 28, 10, 22);
    ctx.fillStyle = '#ff7a2f';
    ctx.beginPath(); ctx.moveTo(-52, 6); ctx.quadraticCurveTo(-72, -6, -66, -22); ctx.quadraticCurveTo(-52, -14, -50, 2); ctx.fill();
  } else if (kind === 'mage') {
    ctx.fillStyle = '#4a3a6b';
    ctx.beginPath(); ctx.moveTo(0, -58); ctx.lineTo(34, 34); ctx.lineTo(-34, 34); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8d8c0';
    ctx.beginPath(); ctx.arc(0, -34, 20, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#4a3a6b';
    ctx.beginPath(); ctx.moveTo(-20, -38); ctx.lineTo(0, -72); ctx.lineTo(20, -38); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ff5a1f';
    ctx.beginPath(); ctx.arc(-7, -36, 3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(7, -36, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff9d5c';
    ctx.beginPath(); ctx.arc(38, -6, 8, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'knight') {
    ctx.fillStyle = '#7a6a58';
    roundRect(ctx, -30, -34, 60, 72, 10); ctx.fill();
    ctx.fillStyle = '#5a4a38';
    ctx.beginPath(); ctx.arc(0, -48, 22, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c65a2e';
    ctx.fillRect(-4, -70, 8, 22);
    ctx.fillStyle = '#ff5a1f';
    ctx.fillRect(-12, -52, 8, 4); ctx.fillRect(4, -52, 8, 4);
    ctx.fillStyle = '#8a7a68';
    ctx.fillRect(-52, -30, 12, 52); ctx.fillRect(40, -30, 12, 52);
    ctx.fillStyle = '#e8d8c0';
    ctx.beginPath(); ctx.moveTo(52, -28); ctx.lineTo(66, 30); ctx.lineTo(52, 30); ctx.closePath(); ctx.fill();
  } else { // king
    ctx.fillStyle = '#3a2a3a';
    roundRect(ctx, -36, -30, 72, 76, 12); ctx.fill();
    ctx.fillStyle = '#c9a227';
    ctx.beginPath(); ctx.moveTo(-24, -52); ctx.lineTo(-24, -72); ctx.lineTo(-12, -58); ctx.lineTo(0, -76); ctx.lineTo(12, -58); ctx.lineTo(24, -72); ctx.lineTo(24, -52); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8d8c0';
    ctx.beginPath(); ctx.arc(0, -42, 20, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff2e2e';
    ctx.beginPath(); ctx.arc(-7, -44, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(7, -44, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff7a2f';
    ctx.beginPath(); ctx.arc(-40, 10, 9, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(40, 10, 9, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawCombat(ctx, game) {
  const combat = game.combat;
  const run = game.run;
  const enemy = combat.enemy;
  drawTopBar(ctx, game);
  // Enemy intent bubble (readable before the hit).
  const intent = intentLabel(enemy);
  ctx.fillStyle = '#2a1a12';
  roundRect(ctx, VIEW_W / 2 - 190, 84, 380, 40, 12);
  ctx.fill();
  ctx.strokeStyle = COLORS.ember;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, `⚔ ${enemy.name} intends: ${intent}`, VIEW_W / 2, 105, 18, COLORS.emberSoft);
  // Enemy figure + HP + status.
  drawEnemyFigure(ctx, enemy.kind, VIEW_W / 2, 250, 1.35, game.time);
  drawHpBar(ctx, VIEW_W / 2 - 150, 330, 300, enemy.hp, enemy.maxHp, 'HP');
  let statusY = 364;
  if (enemy.block > 0) { text(ctx, `🛡 Block ${enemy.block}`, VIEW_W / 2 - 90, statusY, 16, COLORS.block, 'center', 'normal'); }
  if (enemy.burn > 0) { text(ctx, `🔥 Burn ${enemy.burn}`, VIEW_W / 2, statusY, 16, COLORS.burn); }
  if (enemy.strength > 0) { text(ctx, `💪 Str ${enemy.strength}`, VIEW_W / 2 + 90, statusY, 16, COLORS.gold, 'center', 'normal'); }
  text(ctx, enemy.flavor, VIEW_W / 2, 392, 15, COLORS.muted, 'center', 'normal');
  // Player status line.
  text(ctx, `You — Turn ${combat.turn}`, 110, 420, 18, COLORS.text, 'left');
  if (combat.playerBlock > 0) text(ctx, `🛡 Block ${combat.playerBlock}`, 110, 448, 16, COLORS.block, 'left', 'normal');
  if (combat.playerStrength > 0) text(ctx, `💪 Strength ${combat.playerStrength}`, 110, 472, 16, COLORS.gold, 'left', 'normal');
  // Energy orb + piles.
  ctx.fillStyle = '#123a44';
  ctx.beginPath(); ctx.arc(110, 130, 34, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = COLORS.energy; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, `${combat.energy}`, 110, 130, 30, COLORS.energy);
  text(ctx, 'ENERGY', 110, 178, 12, COLORS.muted, 'center', 'normal');
  text(ctx, `Draw ${combat.drawPile.length}`, 1170, 130, 16, COLORS.text, 'right', 'normal');
  text(ctx, `Discard ${combat.discardPile.length}`, 1170, 156, 16, COLORS.muted, 'right', 'normal');
  // End Turn button.
  drawButton(ctx, game, 'end-turn', 'End Turn  [E]', 1070, 600, 180, 56, { size: 20, color: combat.phase === 'player' ? '#5a2a16' : '#2a1a12' });
  // Hand of cards.
  drawHand(ctx, game, combat);
  // Combat log (last 3 lines), tucked at the top-right under the piles.
  const lines = combat.log.slice(-3);
  lines.forEach((line, i) => text(ctx, line, 1170, 196 + i * 20, 13, COLORS.muted, 'right', 'normal'));
}

export function handCardRects(hand) {
  const total = hand.length * CARD_W + (hand.length - 1) * CARD_GAP;
  const startX = (VIEW_W - total) / 2;
  const y = VIEW_H - CARD_H - 16;
  return hand.map((card, i) => ({ card, x: startX + i * (CARD_W + CARD_GAP), y }));
}

function drawHand(ctx, game, combat) {
  const rects = handCardRects(combat.hand);
  rects.forEach(({ card, x, y }) => {
    const hovered = game.hover && game.hover.kind === 'card' && game.hover.data === card.uid;
    const playable = combat.energy >= card.cost && combat.phase === 'player' && !combat.over;
    const drawY = hovered ? y - 34 : y;
    drawCard(ctx, card, x, drawY, hovered, playable);
    game.hotspots.push({ id: 'card', x, y: drawY, w: CARD_W, h: CARD_H, kind: 'card', data: card.uid });
  });
}

export function drawCard(ctx, card, x, y, hovered, playable) {
  ctx.save();
  if (!playable) ctx.globalAlpha = 0.55;
  ctx.fillStyle = COLORS.cardBg;
  roundRect(ctx, x, y, CARD_W, CARD_H, 12);
  ctx.fill();
  ctx.strokeStyle = hovered ? COLORS.gold : COLORS.cardLine;
  ctx.lineWidth = hovered ? 3 : 2;
  ctx.stroke();
  // Cost orb.
  ctx.fillStyle = '#123a44';
  ctx.beginPath(); ctx.arc(x + 24, y + 24, 16, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = COLORS.energy; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, `${card.cost}`, x + 24, y + 25, 18, COLORS.energy);
  // Name.
  ctx.fillStyle = COLORS.text;
  ctx.font = `bold 15px Georgia, serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const name = card.upgraded ? `${card.name}+` : card.name;
  ctx.fillText(name, x + 46, y + 24, CARD_W - 54);
  // Type ribbon.
  ctx.fillStyle = '#3a2618';
  ctx.fillRect(x + 8, y + 46, CARD_W - 16, 20);
  text(ctx, card.type.toUpperCase(), x + CARD_W / 2, y + 57, 11, COLORS.muted);
  // Art band (procedural ember glyph per card type).
  ctx.fillStyle = card.type === 'Attack' ? '#4a2410' : card.type === 'Power' ? '#3a2a10' : '#1e2a3a';
  roundRect(ctx, x + 8, y + 72, CARD_W - 16, 56, 8);
  ctx.fill();
  text(ctx, card.type === 'Attack' ? '⚔' : card.type === 'Power' ? '✦' : '🛡', x + CARD_W / 2, y + 100, 26, COLORS.emberSoft);
  // Rules text.
  wrapText(ctx, card.text, x + CARD_W / 2, y + 148, CARD_W - 20, 17, 13, COLORS.text);
  ctx.restore();
}

function drawReward(ctx, game) {
  const run = game.run;
  drawTopBar(ctx, game);
  text(ctx, 'Victory! Choose a card', VIEW_W / 2, 120, 30, COLORS.text);
  text(ctx, `The ${game.lastEnemyName || 'enemy'} is ash. +${game.lastGold || 0} gold. Pick one card for your deck, or skip.`, VIEW_W / 2, 152, 17, COLORS.muted, 'center', 'normal');
  const cards = game.rewardCards || [];
  const total = cards.length * CARD_W + (cards.length - 1) * 28;
  const startX = (VIEW_W - total) / 2;
  cards.forEach((card, i) => {
    const x = startX + i * (CARD_W + 28);
    const y = 200;
    const hovered = game.hover && game.hover.kind === 'reward-card' && game.hover.data === card.uid;
    drawCard(ctx, card, x, y, hovered, true);
    game.hotspots.push({ id: 'reward-card', x, y, w: CARD_W, h: CARD_H, kind: 'reward-card', data: card.uid });
  });
  drawButton(ctx, game, 'reward-skip', 'Skip', VIEW_W / 2 - 80, 450, 160, 50, { size: 20 });
  drawButton(ctx, game, 'reward-continue', 'Continue to Map', VIEW_W / 2 - 120, 520, 240, 50, { size: 20 });
}

function drawRest(ctx, game) {
  const run = game.run;
  drawTopBar(ctx, game);
  text(ctx, 'Campfire Rest', VIEW_W / 2, 140, 32, COLORS.text);
  text(ctx, 'The lantern light is warm here. Choose one.', VIEW_W / 2, 178, 17, COLORS.muted, 'center', 'normal');
  drawButton(ctx, game, 'rest-heal', 'Rest — Heal 30% HP', VIEW_W / 2 - 200, 260, 400, 60, { size: 20 });
  drawButton(ctx, game, 'rest-upgrade', 'Sharpen — Upgrade a random card', VIEW_W / 2 - 200, 340, 400, 60, { size: 20 });
  drawButton(ctx, game, 'rest-leave', 'Leave', VIEW_W / 2 - 100, 440, 200, 50, { size: 18 });
  if (game.restMessage) text(ctx, game.restMessage, VIEW_W / 2, 520, 18, COLORS.good);
}

function drawEndScreen(ctx, game, won) {
  const run = game.run;
  text(ctx, won ? 'THE ASHEN KING FALLS' : 'THE EMBERS FADE', VIEW_W / 2, 220, 48, won ? COLORS.gold : COLORS.hp);
  text(ctx, won ? 'Your lantern burns brighter than any crown. The run is won!' : 'Your lantern gutters out on the burning road.', VIEW_W / 2, 290, 20, COLORS.text, 'center', 'normal');
  text(ctx, `Floors reached: ${run.floor}   •   Combats won: ${run.combatsWon}   •   Deck: ${run.deck.length} cards   •   Gold: ${run.gold}`, VIEW_W / 2, 340, 17, COLORS.muted, 'center', 'normal');
  drawButton(ctx, game, 'restart', 'Play Again  (Enter)', VIEW_W / 2 - 140, 420, 280, 56, { size: 20 });
  drawButton(ctx, game, 'title', 'Back to Title', VIEW_W / 2 - 140, 496, 280, 50, { size: 18 });
}

function drawDeckOverlay(ctx, game) {
  const run = game.run;
  ctx.fillStyle = 'rgba(10, 6, 4, 0.92)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, `Your Deck — ${run.deck.length} cards`, VIEW_W / 2, 60, 28, COLORS.text);
  const perRow = 7;
  run.deck.forEach((card, i) => {
    const col = i % perRow;
    const row = Math.floor(i / perRow);
    const x = 90 + col * (CARD_W + 12);
    const y = 100 + row * (CARD_H + 14);
    if (y + CARD_H > VIEW_H - 90) return;
    drawCard(ctx, card, x, y, false, true);
  });
  drawButton(ctx, game, 'deck-close', 'Close  [D / Esc]', VIEW_W / 2 - 110, VIEW_H - 66, 220, 48, { size: 18 });
}

function drawFloaters(ctx, game) {
  const combat = game.combat;
  if (!combat) return;
  for (const f of combat.floaters) {
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
    text(ctx, f.text, f.x, f.y, 22, f.color);
  }
  ctx.globalAlpha = 1;
}
