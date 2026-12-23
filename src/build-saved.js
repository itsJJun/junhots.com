// When each of Jun's builds was last saved, so the Builds page can say whether a build was saved before or after
// the hero's last patch change. The server stamps it; the page never sends its own date.
//   b.saved = time (ms) of the last save that changed the build (name, talents, situational talents, matchups, note).
// A build that comes back unchanged keeps its old date (a Recommend toggle or another build's edit doesn't count),
// and a build saved before this existed keeps none: the page shows nothing for it.

const sig = (b) => JSON.stringify([b.name, b.picks, b.alt, b.good, b.with, b.note]);

// next: the cleaned builds being saved ({ hero: [build] }), prev: what was stored before. Changes next in place.
export function stampSaved(next, prev, now = Date.now()) {
  for (const [hero, list] of Object.entries(next)) {
    const left = [...(Array.isArray(prev?.[hero]) ? prev[hero] : [])];
    for (const b of list) {
      const i = left.findIndex((o) => o && sig(o) === sig(b));
      if (i >= 0) {
        const old = left.splice(i, 1)[0];
        if (Number.isFinite(old.saved) && old.saved > 0) b.saved = old.saved;
      } else b.saved = now;
    }
  }
  return next;
}
