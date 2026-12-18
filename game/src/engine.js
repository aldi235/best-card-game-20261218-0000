// Tidebound Duel — rules engine and the Warden's brain.
// Three lanes. Play creatures into lanes and cast spells with energy; when a
// side ends its turn, its creatures strike the lane across from them. First
// life total to reach zero loses. The engine is UI-agnostic: it mutates state
// and reports events through a callback the renderer animates.

import { CARD_BY_ID, buildDeckIds } from './cards.js';

export const LANES = 3;
export const MAX_HAND = 7;
export const DIFFICULTIES = {
  calm:    { label: 'Calm',    enemyLife: 26, enemyEnergy: 0, blunder: 0.35, blurb: 'A gentle Warden. Learn the lanes.' },
  storm:   { label: 'Storm',   enemyLife: 30, enemyEnergy: 0, blunder: 0.12, blurb: 'The Warden plays to win.' },
  tempest: { label: 'Tempest', enemyLife: 34, enemyEnergy: 1, blurb: 'More life, more energy, no mercy.', blunder: 0 },
};

// Deterministic RNG (mulberry32) so ?seed= reproduces a shuffle exactly.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffledDeck(rng) {
  const ids = buildDeckIds();
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids;
}

function makeSide(life) {
  return {
    life, maxLife: life,
    energy: 3, maxEnergy: 3,
    hand: [], deck: [], discard: [],
    lanes: [null, null, null],
  };
}

export function newMatch({ seed = 1, difficulty = 'storm' } = {}) {
  const rng = makeRng(seed);
  const diff = DIFFICULTIES[difficulty] ?? DIFFICULTIES.storm;
  const state = {
    screen: 'title', // title | play | win | loss
    difficulty, seed, rng,
    turn: 1, phase: 'player', // player | resolving | ai | over
    player: makeSide(30),
    enemy: makeSide(diff.enemyLife),
    selected: -1, laneCursor: 1,
    log: [],
    stats: { dealt: 0, taken: 0, played: 0, slain: 0 },
    banner: '', winner: null,
  };
  state.player.deck = shuffledDeck(rng);
  state.enemy.deck = shuffledDeck(rng);
  state.enemy.energy += diff.enemyEnergy;
  state.enemy.maxEnergy += diff.enemyEnergy;
  for (let i = 0; i < 5; i++) { drawCard(state, 'player'); drawCard(state, 'enemy'); }
  logLine(state, 'The Warden of the Deep rises. Your move, duelist.');
  return state;
}

export function logLine(state, text) {
  state.log.push(text);
  if (state.log.length > 40) state.log.shift();
}

export function drawCard(state, who) {
  const side = state[who];
  if (side.deck.length === 0) {
    if (side.discard.length === 0) return null;
    side.deck = side.discard.splice(0);
    for (let i = side.deck.length - 1; i > 0; i--) {
      const j = Math.floor(state.rng() * (i + 1));
      [side.deck[i], side.deck[j]] = [side.deck[j], side.deck[i]];
    }
    logLine(state, `${who === 'player' ? 'You shuffle' : 'The Warden shuffles'} the discard back in.`);
  }
  const id = side.deck.pop();
  if (side.hand.length >= MAX_HAND) {
    side.discard.push(id);
    logLine(state, `${CARD_BY_ID[id].name} burns away — hand is full.`);
    return null;
  }
  side.hand.push(id);
  return id;
}

export function creatureFrom(cardId) {
  const card = CARD_BY_ID[cardId];
  return {
    cardId, name: card.name, suit: card.suit,
    power: card.power, hp: card.health, maxHp: card.health,
    shieldUp: card.keywords.includes('shield'),
    venom: card.keywords.includes('venom'),
    sick: !card.keywords.includes('swift'),
    poisoned: 0,
  };
}

export function canAfford(state, who, handIndex) {
  const id = state[who].hand[handIndex];
  return id !== undefined && CARD_BY_ID[id].cost <= state[who].energy;
}

// Play a card from hand. lane is required for creatures and bursts.
// Returns an event object describing what happened, or null if illegal.
export function playCard(state, who, handIndex, lane) {
  const side = state[who];
  const foe = who === 'player' ? state.enemy : state.player;
  const foeName = who === 'player' ? 'enemy' : 'player';
  const cardId = side.hand[handIndex];
  if (cardId === undefined) return null;
  const card = CARD_BY_ID[cardId];
  if (card.cost > side.energy) return null;
  if (card.kind === 'creature' && side.lanes[lane]) return null;
  if ((card.kind === 'creature' || card.kind === 'burst') && (lane < 0 || lane >= LANES)) return null;

  side.energy -= card.cost;
  side.hand.splice(handIndex, 1);
  side.discard.push(cardId);
  if (who === 'player') state.stats.played++;
  const actor = who === 'player' ? 'You play' : 'Warden plays';
  const events = [{ type: 'play', who, cardId, lane }];

  if (card.kind === 'creature') {
    side.lanes[lane] = creatureFrom(cardId);
    logLine(state, `${actor} ${card.name} (${card.power}/${card.health}) in lane ${lane + 1}.`);
    if (card.keywords.includes('draw')) {
      drawCard(state, who);
      events.push({ type: 'draw', who });
      logLine(state, `${card.name} brings a card with the tide.`);
    }
  } else if (card.kind === 'burst') {
    const target = foe.lanes[lane];
    logLine(state, `${actor} ${card.name} — ${card.amount} damage to lane ${lane + 1}.`);
    events.push(...damageLane(state, foeName, lane, card.amount, who));
  } else if (card.kind === 'mend') {
    const healed = Math.min(card.amount, side.maxLife - side.life);
    side.life += healed;
    logLine(state, `${actor} ${card.name} and restores ${healed} life.`);
    events.push({ type: 'heal', who, amount: healed });
  } else if (card.kind === 'draw') {
    for (let i = 0; i < card.amount; i++) drawCard(state, who);
    logLine(state, `${actor} ${card.name} and draws ${card.amount}.`);
    events.push({ type: 'draw', who });
  }
  checkEnd(state);
  return events;
}

// Damage the creature in a lane, or the side's life if the lane is open.
export function damageLane(state, who, lane, amount, sourceWho) {
  const side = state[who];
  const creature = side.lanes[lane];
  if (!creature) return damageFace(state, who, amount, sourceWho, lane);
  if (creature.shieldUp) {
    creature.shieldUp = false;
    logLine(state, `${creature.name}'s shield shatters, blocking the blow.`);
    return [{ type: 'shield', who, lane }];
  }
  creature.hp -= amount;
  const events = [{ type: 'hit', who, lane, amount }];
  if (creature.hp <= 0) {
    side.lanes[lane] = null;
    if (sourceWho === 'player') state.stats.slain++;
    logLine(state, `${creature.name} is destroyed!`);
    events.push({ type: 'death', who, lane, name: creature.name });
  } else {
    logLine(state, `${creature.name} takes ${amount} (now ${creature.hp} health).`);
  }
  return events;
}

export function damageFace(state, who, amount, sourceWho, lane = -1) {
  const side = state[who];
  side.life -= amount;
  if (sourceWho === 'player' && who === 'enemy') state.stats.dealt += amount;
  if (sourceWho === 'enemy' && who === 'player') state.stats.taken += amount;
  logLine(state, who === 'enemy'
    ? `The Warden takes ${amount} damage (${Math.max(0, side.life)} life left).`
    : `You take ${amount} damage (${Math.max(0, side.life)} life left).`);
  checkEnd(state);
  return [{ type: 'face', who, lane, amount }];
}

export function checkEnd(state) {
  if (state.screen !== 'play') return;
  if (state.enemy.life <= 0) {
    state.screen = 'win'; state.winner = 'player'; state.phase = 'over';
    logLine(state, 'The Warden sinks beneath the tide. You win!');
  } else if (state.player.life <= 0) {
    state.screen = 'loss'; state.winner = 'enemy'; state.phase = 'over';
    logLine(state, 'The tide takes you. The Warden wins.');
  }
}

// One lane's attack during a side's strike phase. Returns events.
export function strikeLane(state, who, lane) {
  const side = state[who];
  const foeName = who === 'player' ? 'enemy' : 'player';
  const creature = side.lanes[lane];
  if (!creature || creature.sick || state.screen !== 'play') return [];
  const events = [{ type: 'lunge', who, lane }];
  const defender = state[foeName].lanes[lane];
  if (defender) {
    events.push(...damageLane(state, foeName, lane, creature.power, who));
    if (creature.venom && state[foeName].lanes[lane]) {
      state[foeName].lanes[lane].poisoned += 1;
      logLine(state, `${defender.name} is poisoned.`);
      events.push({ type: 'poison', who: foeName, lane });
    }
  } else {
    events.push(...damageFace(state, foeName, creature.power, who, lane));
  }
  return events;
}

// Start-of-turn upkeep for a side: poison ticks, sickness clears, energy grows.
export function beginTurn(state, who) {
  const side = state[who];
  const events = [];
  for (let lane = 0; lane < LANES; lane++) {
    const c = side.lanes[lane];
    if (!c) continue;
    c.sick = false;
    if (c.poisoned > 0) {
      c.hp -= c.poisoned;
      logLine(state, `Venom eats at ${c.name} for ${c.poisoned}.`);
      events.push({ type: 'hit', who, lane, amount: c.poisoned });
      if (c.hp <= 0) {
        side.lanes[lane] = null;
        logLine(state, `${c.name} succumbs to venom!`);
        events.push({ type: 'death', who, lane, name: c.name });
      }
    }
  }
  side.maxEnergy = Math.min(8, side.maxEnergy + 1);
  side.energy = side.maxEnergy;
  drawCard(state, who);
  events.push({ type: 'draw', who });
  return events;
}

// ---- The Warden's brain ----------------------------------------------------
// Scores every legal play and takes the best, repeatedly, until nothing is
// affordable or worth playing. Difficulty adds blunders and resources.

function scorePlay(state, handIndex, lane) {
  const me = state.enemy;
  const foe = state.player;
  const card = CARD_BY_ID[me.hand[handIndex]];
  if (card.cost > me.energy) return -Infinity;
  if (card.kind === 'creature') {
    if (me.lanes[lane]) return -Infinity;
    let score = card.power * 2 + card.health + card.cost;
    if (card.keywords.includes('shield')) score += 2;
    if (card.keywords.includes('venom')) score += 2;
    if (card.keywords.includes('swift')) score += 1.5;
    const across = foe.lanes[lane];
    if (!across) score += card.power * 1.2; // open lane: face damage coming
    else {
      if (card.power >= across.hp && !across.shieldUp) score += 4; // trades up
      if (across.power >= me.life / 3) score += 3; // block a heavy hitter
    }
    // Desperate defence: an unblocked lane that would kill us next strike.
    const incoming = foe.lanes.reduce((sum, c, i) => sum + (c && !me.lanes[i] ? c.power : 0), 0);
    if (!me.lanes[lane] && across && incoming >= me.life) score += 12;
    return score;
  }
  if (card.kind === 'burst') {
    const target = foe.lanes[lane];
    if (target) {
      if (target.shieldUp) return card.amount >= 4 ? 1 : -Infinity; // pop shields only with big bursts
      if (card.amount >= target.hp) return 6 + target.power * 2; // clean kill
      return card.amount * 0.8;
    }
    if (card.amount >= foe.life) return 100; // lethal
    return card.amount * 0.9; // chip face damage
  }
  if (card.kind === 'mend') {
    if (me.life > me.maxLife - 4) return -Infinity;
    return 3 + (me.maxLife - me.life) * 0.4;
  }
  if (card.kind === 'draw') {
    return me.hand.length <= 3 ? 5 : 2;
  }
  return 0;
}

export function chooseAiPlay(state) {
  const me = state.enemy;
  const options = [];
  for (let i = 0; i < me.hand.length; i++) {
    const card = CARD_BY_ID[me.hand[i]];
    if (card.kind === 'creature' || card.kind === 'burst') {
      for (let lane = 0; lane < LANES; lane++) {
        const score = scorePlay(state, i, lane);
        if (score > -Infinity) options.push({ handIndex: i, lane, score });
      }
    } else {
      const score = scorePlay(state, i, -1);
      if (score > -Infinity) options.push({ handIndex: i, lane: -1, score });
    }
  }
  if (options.length === 0) return null;
  options.sort((a, b) => b.score - a.score);
  const diff = DIFFICULTIES[state.difficulty] ?? DIFFICULTIES.storm;
  if (state.rng() < diff.blunder && options.length > 1) {
    return options[Math.floor(state.rng() * Math.min(3, options.length))];
  }
  // Hold back a little energy discipline: skip tiny plays when a bigger card
  // is one energy away and the board is not urgent.
  const best = options[0];
  if (best.score < 2.5 && me.hand.some((id) => CARD_BY_ID[id].cost === me.energy + 1)) return null;
  return best;
}

export function boardPower(side) {
  return side.lanes.reduce((sum, c) => sum + (c ? c.power : 0), 0);
}
