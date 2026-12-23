// Reads replay files for "Your match history" (public/my-games.js starts a few of these). Runs in the visitor's
// browser; the files never leave it. In: { files: [{ file, key, toon }], heroIds, maps, toon }. Out, one message
// per file: { key, game } or { key, skip }, then always { done: true } (with error: true if nothing could be read).
import { readReplay, readToons } from "./reader.js";

const P = fetch(new URL("./protocol.json", import.meta.url)).then((r) => (r.ok ? r.json() : Promise.reject(r.status)));
const norm = (s) =>
  String(s || "")
    .toLowerCase()
    .replace(/[^a-z]/g, "");

self.onmessage = async ({ data }) => {
  if (data.toons) return findMe(data.toons);
  const { files, heroIds, maps, toon } = data;
  try {
    const proto = await P;
    // "BattlefieldOfEternity" -> "Battlefield of Eternity"; maps the site doesn't list (ARAM) keep the game's title
    const mapName = (internal, title) =>
      maps.find((m) => norm(m) === norm(internal)) ||
      maps.find((m) => norm(title).includes(norm(m))) ||
      title ||
      internal;
    for (const f of files) {
      const key = f.key;
      try {
        const bytes = new Uint8Array(await f.file.arrayBuffer());
        const r = readReplay(bytes, proto, { toon: f.toon || toon, heroIds, mapName });
        self.postMessage(r.skip ? { key, skip: r.skip } : { key, game: r });
      } catch (e) {
        self.postMessage({ key, skip: "unreadable" });
      }
    }
    self.postMessage({ done: true });
  } catch (e) {
    self.postMessage({ done: true, error: true });
  }
};

// Which account is the visitor's when the folder path doesn't say: the one account in every replay. Two accounts
// in every replay (a friend you always queue with) or a single replay: no answer, rather than a wrong one.
async function findMe(files) {
  const count = {};
  let read = 0;
  try {
    const proto = await P;
    for (const file of files) {
      try {
        const toons = new Set(readToons(new Uint8Array(await file.arrayBuffer()), proto));
        if (!toons.size) continue;
        read++;
        for (const t of toons) count[t] = (count[t] || 0) + 1;
      } catch {}
    }
  } catch {}
  const all = Object.keys(count).filter((t) => count[t] === read);
  self.postMessage({ toon: read >= 2 && all.length === 1 ? all[0] : "" });
}
