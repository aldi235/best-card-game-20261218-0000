// Tidebound Duel — DOM renderer. The whole table is rebuilt from state on
// every change; transient animation hints (lunges, floaters, sparks) ride
// along in the ui object so the engine stays free of presentation concerns.

import { CARD_BY_ID, SUITS, keywordLabel } from './cards.js';
import { DIFFICULTIES, LANES, boardPower } from './engine.js';

const LANE_NAMES = ['West Shallows', 'The Channel', 'East Reef'];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function cardHtml(cardId, { creature = null, classes = '', keyHint = '' } = {}) {
  const card = CARD_BY_ID[cardId];
  const suit = SUITS[card.suit];
  const power = creature ? creature.power : card.power;
  const health = creature ? creature.hp : card.health;
  const wounded = creature && creature.hp < creature.maxHp;
  const stats = card.kind === 'creature'
    ? `<div class="stats"><div class="stat power" title="Power">${power}⚔</div><div class="stat health${wounded ? ' wounded' : ''}" title="Health">${health}♥</div></div>`
    : `<div class="stats"><div class="stat amount">${card.kind === 'burst' ? card.amount + '✸' : card.kind === 'mend' ? '+' + card.amount + '♥' : '+' + card.amount + '✎'}</div></div>`;
  const keywords = card.keywords.length
    ? `<div class="keywords">${card.keywords.map(keywordLabel).join(' · ')}</div>` : '';
  const tags = creature ? `
    ${creature.shieldUp ? '<div class="shield-ring"></div>' : ''}
    ${creature.sick ? '<div class="sick-tag">SUMMONING</div>' : ''}
    ${creature.poisoned ? `<div class="poison-tag">☠ ${creature.poisoned}/turn</div>` : ''}` : '';
  return `<div class="card ${card.suit} ${classes}" data-card="${card.id}">
    <div class="cost" title="Energy cost">${card.cost}</div>
    <div class="suit-tag">${suit.glyph} ${suit.name}</div>
    <div class="card-name">${esc(card.name)}</div>
    <div class="art">${suit.glyph}</div>
    <div class="card-text">${esc(card.text)}</div>
    ${keywords}${stats}${tags}
    ${keyHint ? `<div class="key-hint">${keyHint}</div>` : ''}
  </div>`;
}

function motesHtml() {
  let html = '';
  for (let i = 0; i < 26; i++) {
    const left = (i * 173) % 1240 + 14;
    const size = 3 + (i * 7) % 9;
    const dur = 11 + (i * 13) % 14;
    const delay = -((i * 29) % 17);
    html += `<div class="mote" style="left:${left}px;bottom:-20px;width:${size}px;height:${size}px;animation-duration:${dur}s;animation-delay:${delay}s"></div>`;
  }
  return html + '<div class="wave-line" style="top:104px"></div><div class="wave-line" style="bottom:206px"></div>';
}

function titleHtml(state, ui) {
  const showcase = ['pyre-knight', 'deep-leviathan', 'sky-serpent'];
  const tilts = ['-5deg', '0deg', '5deg'];
  const diffs = Object.entries(DIFFICULTIES).map(([key, d]) => `
    <button class="btn diff-btn ${state.difficulty === key ? 'chosen' : ''}" data-action="difficulty" data-diff="${key}">
      <b>${d.label}</b><span>${d.blurb}</span>
    </button>`).join('');
  return `<div class="title-screen">
    <div class="title-kicker">A three-lane card duel</div>
    <h1 class="title-name">TIDEBOUND <span class="amp">DUEL</span></h1>
    <p class="title-sub">Play creatures into three lanes, cast Ember, Tide, Gale and Stone,
      and sink the Warden of the Deep before the tide takes you. 30 life each. No mercy, only weather.</p>
    <div class="title-cards">${showcase.map((id, i) => cardHtml(id, { classes: '' }).replace('class="card', `style="--tilt:${tilts[i]}" class="card`)).join('')}</div>
    <div class="difficulty-row">${diffs}</div>
    <div class="title-actions">
      <button class="btn primary" data-action="play">⚔&nbsp; Play the Duel</button>
      <button class="btn" data-action="help">How to Play</button>
      <button class="btn icon-btn" data-action="mute" title="Mute (M)">${ui.muted ? '🔇' : '🔊'}</button>
    </div>
    <div class="title-foot">Mouse or keyboard · 1–7 select · ←/→ lane · Enter play · Space end turn · H help · P pause · M mute</div>
  </div>`;
}

function lifeBadge(side, hurt) {
  return `<div class="life-badge ${hurt ? 'hurt' : ''}"><small>LIFE</small>♥ ${Math.max(0, side.life)}</div>`;
}

function energyBadge(side) {
  const pips = Array.from({ length: side.maxEnergy }, (_, i) =>
    `<div class="pip ${i < side.energy ? 'on' : ''}"></div>`).join('');
  return `<div class="energy-badge"><small>ENERGY</small>◆ ${side.energy}/${side.maxEnergy}<div class="pips">${pips}</div></div>`;
}

function laneHtml(state, ui, lane) {
  const foe = state.enemy.lanes[lane];
  const mine = state.player.lanes[lane];
  const selectedCard = state.selected >= 0 ? CARD_BY_ID[state.player.hand[state.selected]] : null;
  const targetable = state.phase === 'player' && selectedCard &&
    ((selectedCard.kind === 'creature' && !mine) || selectedCard.kind === 'burst');
  const cursor = state.phase === 'player' && state.laneCursor === lane && selectedCard;
  const slot = (creature, who) => {
    if (!creature) return `<div class="slot-empty">${who === 'enemy' ? '♆' : '⚓'}</div>`;
    const fx = ui.fx[`${who}-${lane}`] ?? '';
    return cardHtml(creature.cardId, { creature, classes: `${creature.sick ? 'sick' : ''} ${fx}` });
  };
  return `<div class="lane ${targetable ? 'targetable' : ''} ${cursor ? 'cursor' : ''}" data-action="lane" data-lane="${lane}">
    <div class="slot">${slot(foe, 'enemy')}</div>
    <div class="lane-name">Lane ${lane + 1} · ${LANE_NAMES[lane]}</div>
    <div class="slot">${slot(mine, 'player')}</div>
  </div>`;
}

function hintText(state) {
  if (state.phase === 'ai') return 'The Warden is thinking…';
  if (state.phase === 'resolving') return 'Your creatures strike!';
  if (state.selected < 0) return 'Pick a card from your hand, or press End Turn and let your lanes strike.';
  const card = CARD_BY_ID[state.player.hand[state.selected]];
  if (!card) return '';
  if (card.kind === 'creature') return `Choose an open lane for ${card.name} (click a lane, or ←/→ then Enter).`;
  if (card.kind === 'burst') return `Choose a lane to blast with ${card.name} for ${card.amount}.`;
  return `Press Enter (or click the card again) to cast ${card.name}.`;
}

function tableHtml(state, ui) {
  const foe = state.enemy;
  const me = state.player;
  const hand = me.hand.map((id, i) => {
    const card = CARD_BY_ID[id];
    const classes = `${i === state.selected ? 'selected' : ''} ${card.cost > me.energy ? 'unaffordable' : ''}`;
    return `<div data-action="hand" data-index="${i}">${cardHtml(id, { classes, keyHint: String(i + 1) })}</div>`;
  }).join('');
  const oppBacks = foe.hand.map(() => '<div class="card-back">♆</div>').join('');
  const log = state.log.slice(-3).map((line) => `<div>${esc(line)}</div>`).join('');
  const turnText = state.phase === 'player' ? `Turn ${state.turn} — your move`
    : state.phase === 'ai' ? `Turn ${state.turn} — Warden's move` : `Turn ${state.turn}`;
  return `<div class="table">
    <div class="versus-bar">
      <div class="portrait foe"><div class="face">♆</div>
        <div><div class="who">Warden of the Deep</div><div class="sub">${DIFFICULTIES[state.difficulty].label} · board power ${boardPower(foe)}⚔</div></div>
      </div>
      ${lifeBadge(foe, ui.hurt === 'enemy')}
      ${energyBadge(foe)}
      <div class="opp-hand"><div class="label">Warden's<br>hand</div>${oppBacks}</div>
      <div class="pile-count"><b>${foe.deck.length}</b>deck</div>
      <div class="pile-count"><b>${foe.discard.length}</b>discard</div>
      <div class="top-controls">
        <button class="btn icon-btn" data-action="help" title="Help (H)">?</button>
        <button class="btn icon-btn" data-action="pause" title="Pause (P)">⏸</button>
        <button class="btn icon-btn" data-action="mute" title="Mute (M)">${ui.muted ? '🔇' : '🔊'}</button>
      </div>
    </div>
    <div class="lanes">${[0, 1, 2].map((lane) => laneHtml(state, ui, lane)).join('')}</div>
    <div class="dock">
      <div class="dock-left">
        <div class="row">
          <div class="portrait" style="min-width:0"><div class="face" style="width:46px;height:46px;font-size:24px">⚓</div>
            <div><div class="who" style="font-size:18px">You, the Duelist</div><div class="sub">board power ${boardPower(me)}⚔</div></div>
          </div>
        </div>
        <div class="row">${lifeBadge(me, ui.hurt === 'player')}${energyBadge(me)}</div>
        <div class="row">
          <span class="turn-label">${turnText}</span>
          <span class="pile-count"><b>${me.deck.length}</b>deck</span>
          <span class="pile-count"><b>${me.discard.length}</b>discard</span>
        </div>
        <div class="log">${log}</div>
      </div>
      <div class="hand">${hand || '<div class="hint-line">Your hand is empty — end the turn to draw.</div>'}</div>
      <div class="dock-right">
        <button class="btn primary" id="end-turn" data-action="end-turn" ${state.phase !== 'player' ? 'disabled' : ''}>End Turn ⚔</button>
        <div class="hint-line">${hintText(state)}</div>
      </div>
    </div>
  </div>`;
}

function helpHtml() {
  return `<div class="overlay"><div class="panel">
    <h2>How to Play</h2>
    <p>You and the <b>Warden of the Deep</b> each hold <b>30 life</b> across <b>three lanes</b>.
    Spend <b>energy ◆</b> (it grows by 1 each turn, up to 8) to play creatures into your lanes
    or cast spells. When you <b>End Turn</b>, every ready creature strikes the lane across from it:
    the enemy creature there, or the Warden directly if that lane is open. Then the Warden plays.</p>
    <p><b>Suits:</b> ▲ Ember hits hard · ● Tide draws &amp; mends · ✦ Gale is swift &amp; venomous · ◆ Stone endures.
    <b>Shield ⛨</b> blocks the first damage. <b>Venom ☠</b> poisons what it wounds.
    <b>Swift »</b> attacks the turn it is played; other creatures wait one turn (SUMMONING).
    First life total to reach zero loses.</p>
    <div class="keys">
      <div><kbd>1</kbd>–<kbd>7</kbd> select a card</div><div><kbd>←</kbd>/<kbd>→</kbd> choose a lane</div>
      <div><kbd>Enter</kbd> play the card</div><div><kbd>Space</kbd> end turn</div>
      <div><kbd>H</kbd> help</div><div><kbd>P</kbd>/<kbd>Esc</kbd> pause</div>
      <div><kbd>M</kbd> mute</div><div>Mouse: click card, click lane</div>
    </div>
    <div class="actions"><button class="btn primary" data-action="close-overlay">Back to the Duel</button></div>
  </div></div>`;
}

function pauseHtml(ui) {
  return `<div class="overlay"><div class="panel" style="width:520px">
    <h2>Paused</h2>
    <p style="text-align:center">The tide holds its breath.</p>
    <div class="actions" style="flex-direction:column;align-items:stretch">
      <button class="btn primary" data-action="close-overlay">Resume</button>
      <button class="btn" data-action="help">How to Play</button>
      <button class="btn" data-action="mute">${ui.muted ? 'Unmute' : 'Mute'} (M)</button>
      <button class="btn" data-action="restart">Restart Duel</button>
      <button class="btn" data-action="to-title">Abandon to Title</button>
    </div>
  </div></div>`;
}

function endHtml(state) {
  const won = state.screen === 'win';
  const s = state.stats;
  return `<div class="end-screen">
    <div class="title-kicker">${won ? 'The harbour bells ring' : 'The deep keeps its own'}</div>
    <h1 class="end-title ${won ? 'win' : 'loss'}">${won ? 'VICTORY' : 'DEFEAT'}</h1>
    <p class="end-sub">${won
      ? `The Warden of the Deep sinks beneath the tide on turn ${state.turn}, with ${Math.max(0, state.player.life)} of your life to spare. The lanes are yours, duelist.`
      : `The tide closes over you on turn ${state.turn}. The Warden still holds ${Math.max(0, state.enemy.life)} life — shuffle up and take the lanes back.`}</p>
    <div class="end-stats">
      <div class="stat-box"><b>${state.turn}</b><span>Turns</span></div>
      <div class="stat-box"><b>${s.dealt}</b><span>Damage dealt</span></div>
      <div class="stat-box"><b>${s.slain}</b><span>Creatures slain</span></div>
      <div class="stat-box"><b>${s.played}</b><span>Cards played</span></div>
    </div>
    <div class="end-actions">
      <button class="btn primary" data-action="restart">↻ Rematch</button>
      <button class="btn" data-action="to-title">Title Screen</button>
    </div>
  </div>`;
}

export function render(stage, state, ui) {
  let html = motesHtml();
  if (state.screen === 'title') html += titleHtml(state, ui);
  else html += tableHtml(state, ui);
  if (state.screen === 'win' || state.screen === 'loss') html += endHtml(state);
  if (ui.banner) html += `<div class="banner">${esc(ui.banner)}</div>`;
  if (ui.overlay === 'help') html += helpHtml();
  if (ui.overlay === 'pause') html += pauseHtml(ui);
  stage.innerHTML = html;
  // floaters + sparks live above the rebuilt table
  for (const f of ui.floaters) {
    const el = document.createElement('div');
    el.className = `floater ${f.kind}`;
    el.textContent = f.text;
    el.style.left = `${f.x}px`; el.style.top = `${f.y}px`;
    stage.appendChild(el);
  }
  for (const sp of ui.sparks) {
    const el = document.createElement('div');
    el.className = 'spark';
    el.style.left = `${sp.x}px`; el.style.top = `${sp.y}px`;
    el.style.background = sp.color;
    el.style.setProperty('--dx', `${sp.dx}px`);
    el.style.setProperty('--dy', `${sp.dy}px`);
    stage.appendChild(el);
  }
  const status = document.getElementById('status');
  if (status) status.textContent = state.log[state.log.length - 1] ?? '';
}

export { LANES };
