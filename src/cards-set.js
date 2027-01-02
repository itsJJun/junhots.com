// The trading cards the server knows: id -> rarity, from the page's own list
import { CARDS } from "../cards/public/set.js";
export const SET = Object.fromEntries(CARDS.map((c) => [c.id, c.tier]));

// What is in a pack: three Commons, a Common or Rare, and a last card that is Rare or better. The last card is
// always one the viewer doesn't have yet, as long as its rarity has one left. The Cards page says these chances.
export const ODDS = { fourthRare: 0.4, lastLegendary: 0.08, lastEpic: 0.27 };

// random(n): a fair whole number from 0 to n-1. have: Set of card ids the viewer owns. Never two of a card in a pack.
export function roll(have, random) {
  const out = [];
  const pick = (tier, fresh) => {
    const all = Object.keys(SET).filter((id) => SET[id] === tier && !out.includes(id));
    const missing = fresh ? all.filter((id) => !have.has(id)) : [];
    const from = missing.length ? missing : all;
    out.push(from[random(from.length)]);
  };
  const chance = (p) => random(1000) < p * 1000;
  for (let i = 0; i < 3; i++) pick("common");
  pick(chance(ODDS.fourthRare) ? "rare" : "common");
  const r = random(1000) / 1000;
  pick(r < ODDS.lastLegendary ? "legendary" : r < ODDS.lastLegendary + ODDS.lastEpic ? "epic" : "rare", true);
  return out;
}
