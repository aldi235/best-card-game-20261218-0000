// Tidebound Duel — the card pool. Four suits, each with its own temper:
// Ember hits hard, Tide draws and mends, Gale is cheap and swift, Stone endures.
// Every name, glyph and number here is original to this game.

export const SUITS = {
  ember: { name: 'Ember', glyph: '▲', hue: 'ember' },
  tide:  { name: 'Tide',  glyph: '●', hue: 'tide' },
  gale:  { name: 'Gale',  glyph: '✦', hue: 'gale' },
  stone: { name: 'Stone', glyph: '◆', hue: 'stone' },
};

// kind: 'creature' | 'burst' | 'mend' | 'draw'
// keywords: shield (blocks first damage), venom (poisons what it wounds),
//           swift (attacks the turn it is played), mend (heals you on play)
export const CARD_POOL = [
  { id: 'cinder-imp',    name: 'Cinder Imp',    suit: 'ember', kind: 'creature', cost: 1, power: 2, health: 1, text: 'Swift. Small, loud, already burning.', keywords: ['swift'] },
  { id: 'ash-hound',     name: 'Ash Hound',     suit: 'ember', kind: 'creature', cost: 2, power: 3, health: 2, text: 'It fetches only sparks.', keywords: [] },
  { id: 'pyre-knight',   name: 'Pyre Knight',   suit: 'ember', kind: 'creature', cost: 4, power: 5, health: 4, text: 'Sworn to the last lantern.', keywords: [] },
  { id: 'magma-titan',   name: 'Magma Titan',   suit: 'ember', kind: 'creature', cost: 7, power: 8, health: 8, text: 'The harbour bell rings itself.', keywords: [] },
  { id: 'ember-burst',   name: 'Ember Burst',   suit: 'ember', kind: 'burst',    cost: 2, amount: 3, text: 'Deal 3 damage to a lane.', keywords: [] },
  { id: 'sunfall',       name: 'Sunfall',       suit: 'ember', kind: 'burst',    cost: 5, amount: 6, text: 'Deal 6 damage to a lane.', keywords: [] },

  { id: 'tide-sprite',   name: 'Tide Sprite',   suit: 'tide', kind: 'creature', cost: 1, power: 1, health: 2, text: 'Draw a card when played.', keywords: ['draw'] },
  { id: 'reef-warden',   name: 'Reef Warden',   suit: 'tide', kind: 'creature', cost: 3, power: 2, health: 5, text: 'Shield. It guards the shallows.', keywords: ['shield'] },
  { id: 'deep-leviathan',name: 'Deep Leviathan',suit: 'tide', kind: 'creature', cost: 6, power: 6, health: 7, text: 'Older than the tide charts.', keywords: [] },
  { id: 'second-wind',   name: 'Second Wind',   suit: 'tide', kind: 'draw',     cost: 2, amount: 2, text: 'Draw 2 cards.', keywords: [] },
  { id: 'moonwell',      name: 'Moonwell Draught', suit: 'tide', kind: 'mend',  cost: 2, amount: 5, text: 'Restore 5 life.', keywords: [] },
  { id: 'riptide',       name: 'Riptide',       suit: 'tide', kind: 'burst',    cost: 3, amount: 4, text: 'Deal 4 damage to a lane.', keywords: [] },

  { id: 'gale-scout',    name: 'Gale Scout',    suit: 'gale', kind: 'creature', cost: 1, power: 1, health: 1, text: 'Swift. Already gone.', keywords: ['swift'] },
  { id: 'storm-dancer',  name: 'Storm Dancer',  suit: 'gale', kind: 'creature', cost: 3, power: 4, health: 3, text: 'Swift. Counts thunder in steps.', keywords: ['swift'] },
  { id: 'venom-kite',    name: 'Venom Kite',    suit: 'gale', kind: 'creature', cost: 3, power: 2, health: 3, text: 'Venom. Its tail writes warnings.', keywords: ['venom'] },
  { id: 'sky-serpent',   name: 'Sky Serpent',   suit: 'gale', kind: 'creature', cost: 5, power: 5, health: 5, text: 'Venom. Rain follows it home.', keywords: ['venom'] },
  { id: 'gust',          name: 'Cutting Gust',  suit: 'gale', kind: 'burst',    cost: 1, amount: 2, text: 'Deal 2 damage to a lane.', keywords: [] },

  { id: 'pebble-golem',  name: 'Pebble Golem',  suit: 'stone', kind: 'creature', cost: 2, power: 1, health: 4, text: 'Shield. Mostly patience.', keywords: ['shield'] },
  { id: 'bastion-bear',  name: 'Bastion Bear',  suit: 'stone', kind: 'creature', cost: 4, power: 3, health: 6, text: 'Shield. Hibernates standing up.', keywords: ['shield'] },
  { id: 'mountain-elder',name: 'Mountain Elder',suit: 'stone', kind: 'creature', cost: 6, power: 4, health: 9, text: 'Shield. Remembers every winter.', keywords: ['shield'] },
  { id: 'stonefeast',    name: 'Stonefeast',    suit: 'stone', kind: 'mend',     cost: 3, amount: 7, text: 'Restore 7 life.', keywords: [] },
  { id: 'rockslide',     name: 'Rockslide',     suit: 'stone', kind: 'burst',    cost: 4, amount: 5, text: 'Deal 5 damage to a lane.', keywords: [] },
];

export const CARD_BY_ID = Object.fromEntries(CARD_POOL.map((c) => [c.id, c]));

// A 26-card deck: two copies of the cheap staples, one of each heavy hitter.
export function buildDeckIds() {
  const ids = [];
  for (const card of CARD_POOL) {
    ids.push(card.id);
    if (card.cost <= 3) ids.push(card.id);
  }
  return ids;
}

export function keywordLabel(keyword) {
  return { shield: '⛨ Shield', venom: '☠ Venom', swift: '» Swift', draw: '✎ Draw' }[keyword] ?? keyword;
}
