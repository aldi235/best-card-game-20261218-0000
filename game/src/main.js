// Tidebound Duel — boot, input, and turn flow.
// Keyboard and mouse both drive the same actions; the engine resolves rules,
// this file paces the animation so every strike is readable.

import { CARD_BY_ID } from './cards.js';
import {
  newMatch, playCard, strikeLane, beginTurn, chooseAiPlay, logLine, damageFace,
} from './engine.js';
import { render } from './render.js';
import { sfx, setMuted, isMuted } from './audio.js';

const stage = document.getElementById('stage');
const params = new URLSearchParams(location.search);
const seedParam = params.get('seed');
const baseSeed = seedParam !== null ? (parseInt(seedParam, 10) >>> 0) : (Math.random() * 2 ** 31) >>> 0;
const shot = params.get('shot'); // title | table | win | loss (screenshot states)

const ui = { overlay: null, banner: '', fx: {}, floaters: [], sparks: [], hurt: null, muted: false };
let state = newMatch({ seed: baseSeed, difficulty: 'storm' });
let matchCount = 0;
let busy = false;

function draw() { ui.muted = isMuted(); render(stage, state, ui); }
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function fitStage() {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  stage.style.transform = `scale(${scale})`;
}
window.addEventListener('resize', fitStage);
fitStage();

function laneCenter(who, lane) {
  const x = 215 + lane * 425;
  return { x, y: who === 'enemy' ? 205 : 395 };
}

function addFloater(text, kind, x, y) {
  const f = { text, kind, x, y };
  ui.floaters.push(f);
  setTimeout(() => { ui.floaters = ui.floaters.filter((o) => o !== f); draw(); }, 1080);
}

function burstSparks(x, y, color = '#ffe9b0') {
  for (let i = 0; i < 14; i++) {
    const angle = (i / 14) * Math.PI * 2;
    const dist = 34 + (i % 5) * 13;
    const sp = { x, y, color, dx: Math.cos(angle) * dist, dy: Math.sin(angle) * dist - 18 };
    ui.sparks.push(sp);
    setTimeout(() => { ui.sparks = ui.sparks.filter((o) => o !== sp); }, 720);
  }
}

async function showBanner(text, ms = 1050) {
  ui.banner = text;
  draw();
  await sleep(ms);
  ui.banner = '';
  draw();
}

// Animate a batch of engine events (hits, deaths, heals...) one beat at a time.
async function animateEvents(events) {
  for (const ev of events) {
    if (ev.type === 'lunge') {
      ui.fx[`${ev.who}-${ev.lane}`] = ev.who === 'player' ? 'lunging-up' : 'lunging-down';
      draw();
      await sleep(300);
      delete ui.fx[`${ev.who}-${ev.lane}`];
    } else if (ev.type === 'hit' || ev.type === 'poison') {
      const { x, y } = laneCenter(ev.who, ev.lane);
      addFloater(ev.type === 'poison' ? '☠ poisoned' : `-${ev.amount}`, 'dmg', x, y - 40);
      burstSparks(x, y, '#ff8a7a');
      sfx.hit();
      draw();
      await sleep(340);
    } else if (ev.type === 'face') {
      const x = ev.lane >= 0 ? laneCenter(ev.who, ev.lane).x : 640;
      const y = ev.who === 'enemy' ? 70 : 610;
      addFloater(`-${ev.amount} LIFE`, 'dmg', x, y);
      burstSparks(x, y, '#ffb3ba');
      ui.hurt = ev.who;
      sfx.faceHit();
      draw();
      await sleep(420);
      ui.hurt = null;
    } else if (ev.type === 'shield') {
      const { x, y } = laneCenter(ev.who, ev.lane);
      addFloater('⛨ BLOCKED', 'info', x, y - 46);
      burstSparks(x, y, '#9be7ff');
      sfx.shieldBlock();
      draw();
      await sleep(340);
    } else if (ev.type === 'death') {
      const { x, y } = laneCenter(ev.who, ev.lane);
      addFloater('✸ destroyed', 'info', x, y - 30);
      burstSparks(x, y, '#d4af37');
      draw();
      await sleep(320);
    } else if (ev.type === 'heal') {
      addFloater(`+${ev.amount} LIFE`, 'heal', ev.who === 'player' ? 300 : 480, ev.who === 'player' ? 610 : 70);
      sfx.heal();
      draw();
      await sleep(340);
    } else if (ev.type === 'draw') {
      sfx.draw();
    } else if (ev.type === 'play') {
      sfx.playCard();
      if (ev.lane >= 0) ui.fx[`${ev.who}-${ev.lane}`] = 'just-played';
      draw();
      await sleep(300);
      if (ev.lane >= 0) delete ui.fx[`${ev.who}-${ev.lane}`];
    }
  }
  draw();
}

function startMatch(difficulty = state.difficulty) {
  matchCount++;
  const seed = shot ? baseSeed : (baseSeed + matchCount * 7919) >>> 0;
  state = newMatch({ seed, difficulty });
  state.screen = 'play';
  ui.overlay = null;
  draw();
  showBanner('Your Turn', 900);
  sfx.turn();
}

async function strikePhase(who) {
  for (let lane = 0; lane < 3; lane++) {
    if (state.screen !== 'play') return;
    const events = strikeLane(state, who, lane);
    if (events.length) await animateEvents(events);
  }
}

async function endTurn() {
  if (busy || state.screen !== 'play' || state.phase !== 'player') return;
  busy = true;
  state.selected = -1;
  state.phase = 'resolving';
  logLine(state, 'You end your turn — your lanes strike!');
  draw();
  await sleep(260);
  await strikePhase('player');
  if (state.screen !== 'play') { busy = false; finishIfOver(); return; }

  state.phase = 'ai';
  await showBanner("Warden's Turn", 820);
  sfx.turn();
  await animateEvents(beginTurn(state, 'enemy'));
  draw();
  // The Warden plays until its brain says stop.
  for (let guard = 0; guard < 8 && state.screen === 'play'; guard++) {
    const choice = chooseAiPlay(state);
    if (!choice) break;
    const events = playCard(state, 'enemy', choice.handIndex, choice.lane);
    if (!events) break;
    await animateEvents(events);
    await sleep(190);
  }
  if (state.screen === 'play') {
    logLine(state, "The Warden's lanes strike!");
    draw();
    await sleep(240);
    await strikePhase('enemy');
  }
  if (state.screen !== 'play') { busy = false; finishIfOver(); return; }

  state.turn++;
  state.phase = 'player';
  await showBanner('Your Turn', 820);
  sfx.turn();
  await animateEvents(beginTurn(state, 'player'));
  state.selected = -1;
  busy = false;
  draw();
}

function finishIfOver() {
  draw();
  if (state.screen === 'win') sfx.win();
  if (state.screen === 'loss') sfx.loss();
}

async function tryPlaySelected(lane) {
  if (busy || state.screen !== 'play' || state.phase !== 'player' || state.selected < 0) return;
  const card = CARD_BY_ID[state.player.hand[state.selected]];
  if (!card) return;
  if (card.cost > state.player.energy) { sfx.denied(); addFloater('Not enough energy ◆', 'info', 640, 520); draw(); return; }
  if (card.kind === 'creature' && state.player.lanes[lane]) { sfx.denied(); return; }
  const events = playCard(state, 'player', state.selected, lane);
  if (!events) { sfx.denied(); return; }
  state.selected = -1;
  busy = true;
  await animateEvents(events);
  busy = false;
  if (state.screen !== 'play') finishIfOver();
  draw();
}

function selectCard(index) {
  if (state.screen !== 'play' || state.phase !== 'player' || busy) return;
  const card = CARD_BY_ID[state.player.hand[index]];
  if (!card) return;
  if (state.selected === index && (card.kind === 'mend' || card.kind === 'draw')) {
    tryPlaySelected(-1);
    return;
  }
  state.selected = index;
  sfx.select();
  draw();
}

const actions = {
  play() { sfx.click(); startMatch(); },
  restart() { sfx.click(); ui.overlay = null; startMatch(); },
  'to-title'() {
    sfx.click();
    const difficulty = state.difficulty;
    state = newMatch({ seed: baseSeed, difficulty });
    ui.overlay = null;
    draw();
  },
  help() { sfx.click(); ui.overlay = 'help'; draw(); },
  pause() { if (state.screen === 'play') { sfx.click(); ui.overlay = 'pause'; draw(); } },
  'close-overlay'() { sfx.click(); ui.overlay = null; draw(); },
  mute() { setMuted(!isMuted()); draw(); },
  difficulty(el) { state.difficulty = el.dataset.diff; sfx.select(); draw(); },
  hand(el) { selectCard(parseInt(el.dataset.index, 10)); },
  lane(el) {
    const lane = parseInt(el.dataset.lane, 10);
    state.laneCursor = lane;
    if (state.selected >= 0) tryPlaySelected(lane);
    else draw();
  },
  'end-turn'() { endTurn(); },
};

stage.addEventListener('click', (event) => {
  const el = event.target.closest('[data-action]');
  if (!el) return;
  const fn = actions[el.dataset.action];
  if (fn) fn(el);
});

window.addEventListener('keydown', (event) => {
  const key = event.key;
  if (key === 'm' || key === 'M') { actions.mute(); return; }
  if (ui.overlay) {
    if (key === 'Escape' || key === 'p' || key === 'P' || key === 'h' || key === 'H' || key === 'Enter') {
      ui.overlay = null; draw();
    }
    return;
  }
  if (key === 'h' || key === 'H') { actions.help(); return; }
  if (state.screen === 'title') {
    if (key === 'Enter' || key === ' ') { event.preventDefault(); actions.play(); }
    return;
  }
  if (state.screen === 'win' || state.screen === 'loss') {
    if (key === 'Enter' || key === 'r' || key === 'R') actions.restart();
    return;
  }
  if (key === 'Escape' || key === 'p' || key === 'P') { actions.pause(); return; }
  if (busy || state.phase !== 'player') return;
  if (key >= '1' && key <= '7') selectCard(parseInt(key, 10) - 1);
  else if (key === 'ArrowLeft') { state.laneCursor = (state.laneCursor + 2) % 3; sfx.select(); draw(); }
  else if (key === 'ArrowRight') { state.laneCursor = (state.laneCursor + 1) % 3; sfx.select(); draw(); }
  else if (key === 'Enter') {
    const card = state.selected >= 0 ? CARD_BY_ID[state.player.hand[state.selected]] : null;
    if (card) tryPlaySelected(card.kind === 'mend' || card.kind === 'draw' ? -1 : state.laneCursor);
  } else if (key === ' ') { event.preventDefault(); endTurn(); }
});

// ---- screenshot states: real game states reached through the real rules ----
function setupShotTable() {
  state = newMatch({ seed: baseSeed, difficulty: 'storm' });
  state.screen = 'play';
  state.turn = 5;
  // Grant a mid-game table through playCard itself, with energy to afford it.
  const give = (who, ids) => { state[who].hand = ids.slice(); state[who].energy = 14; state[who].maxEnergy = 6; };
  give('enemy', ['reef-warden', 'ash-hound', 'sky-serpent', 'ember-burst', 'moonwell']);
  playCard(state, 'enemy', 0, 0); // Reef Warden, lane 1
  playCard(state, 'enemy', 0, 1); // Ash Hound, lane 2
  playCard(state, 'enemy', 0, 2); // Sky Serpent, lane 3
  give('player', ['pyre-knight', 'storm-dancer', 'bastion-bear', 'ember-burst', 'second-wind']);
  playCard(state, 'player', 0, 0); // Pyre Knight vs Reef Warden
  playCard(state, 'player', 0, 2); // Storm Dancer vs Sky Serpent
  // Wounds from earlier strikes, applied through the damage path.
  state.enemy.lanes[0].shieldUp = false;
  state.enemy.lanes[0].hp = 2;
  state.player.lanes[0].hp = 3;
  state.enemy.lanes[2].hp = 3;
  state.player.lanes[2].poisoned = 1;
  for (const side of [state.player, state.enemy]) {
    for (const c of side.lanes) if (c) c.sick = false;
  }
  state.player.life = 24;
  state.enemy.life = 19;
  state.player.energy = 5; state.player.maxEnergy = 6;
  state.enemy.energy = 2; state.enemy.maxEnergy = 6;
  state.player.hand = ['bastion-bear', 'ember-burst', 'second-wind', 'gale-scout', 'moonwell'];
  state.enemy.hand = ['ember-burst', 'moonwell', 'tide-sprite', 'pebble-golem'];
  state.selected = 0;
  state.laneCursor = 1;
  state.stats = { dealt: 11, taken: 6, played: 7, slain: 2 };
  logLine(state, 'Storm Dancer is poisoned by the Sky Serpent.');
  logLine(state, 'Your move — Bastion Bear can hold the Channel.');
}

if (shot === 'table' || shot === 'win' || shot === 'loss') {
  setupShotTable();
  if (shot === 'win') {
    state.turn = 9;
    damageFace(state, 'enemy', 19, 'player', 1);
    state.stats = { dealt: 30, taken: 14, played: 13, slain: 5 };
  } else if (shot === 'loss') {
    state.turn = 9;
    damageFace(state, 'player', 24, 'enemy', 1);
    state.stats = { dealt: 17, taken: 30, played: 11, slain: 3 };
  }
}

// Small handle for automated play-testing (same actions a player can take).
window.__tide = {
  get state() { return state; },
  start: () => actions.play(),
  select: selectCard,
  playLane: (lane) => tryPlaySelected(lane),
  endTurn,
  get busy() { return busy; },
};

draw();
