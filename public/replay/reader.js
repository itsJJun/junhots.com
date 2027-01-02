// Reads a Heroes of the Storm .StormReplay in the visitor's browser ("Your match history" on /games/?v=you).
// MPQ archive -> Blizzard's heroprotocol decoders (ported from Python; the type tables in protocol.json come from
// heroprotocol's newest protocol, which still reads 2.57 replays) -> a game in the same shape as Jun's games.
// Nothing leaves the browser. Player names are never kept: only heroes, teams, results and score lines.
// Checked on 2026-12-23 against 133 of Jun's games from the overlay: every field the same.
import { bunzip2 } from "./bzip2.js";

// ---------- MPQ archive ----------
const CRYPT = (() => {
  const t = new Uint32Array(0x500);
  let seed = 0x00100001;
  for (let i = 0; i < 256; i++) {
    for (let j = 0, index = i; j < 5; j++, index += 0x100) {
      seed = (seed * 125 + 3) % 0x2aaaab;
      const hi = (seed & 0xffff) * 65536;
      seed = (seed * 125 + 3) % 0x2aaaab;
      t[index] = hi + (seed & 0xffff);
    }
  }
  return t;
})();
const HASH = { TABLE_OFFSET: 0, HASH_A: 1, HASH_B: 2, TABLE: 3 };
function mpqHash(text, type) {
  let seed1 = 0x7fed7fed,
    seed2 = 0xeeeeeeee;
  for (const c of text.toUpperCase()) {
    const ch = c.charCodeAt(0);
    seed1 = (CRYPT[(HASH[type] << 8) + ch] ^ ((seed1 + seed2) >>> 0)) >>> 0;
    seed2 = (ch + seed1 + seed2 + ((seed2 << 5) >>> 0) + 3) >>> 0;
  }
  return seed1;
}
function decrypt(view, offset, words, key) {
  const out = new Uint32Array(words);
  let seed1 = key,
    seed2 = 0xeeeeeeee;
  for (let i = 0; i < words; i++) {
    seed2 = (seed2 + CRYPT[0x400 + (seed1 & 0xff)]) >>> 0;
    const value = (view.getUint32(offset + i * 4, true) ^ ((seed1 + seed2) >>> 0)) >>> 0;
    seed1 = (((~seed1 << 21) + 0x11111111) | (seed1 >>> 11)) >>> 0;
    seed2 = (value + seed2 + ((seed2 << 5) >>> 0) + 3) >>> 0;
    out[i] = value;
  }
  return out;
}

export class Mpq {
  constructor(bytes) {
    this.bytes = bytes;
    const v = (this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength));
    const magic = v.getUint32(0, true);
    let base = 0;
    if (magic === 0x1b51504d) {
      // "MPQ\x1b": user data first (the replay header lives here)
      base = v.getUint32(8, true);
      const size = v.getUint32(12, true);
      this.userData = bytes.subarray(16, 16 + size);
    } else if (magic !== 0x1a51504d) throw new Error("Not a replay file");
    this.base = base;
    const sectorShift = v.getUint16(base + 14, true);
    this.sectorSize = 512 << sectorShift;
    const hashOff = v.getUint32(base + 16, true),
      blockOff = v.getUint32(base + 20, true);
    const hashN = v.getUint32(base + 24, true),
      blockN = v.getUint32(base + 28, true);
    this.hashes = decrypt(v, base + hashOff, hashN * 4, mpqHash("(hash table)", "TABLE"));
    this.blocks = decrypt(v, base + blockOff, blockN * 4, mpqHash("(block table)", "TABLE"));
  }
  read(name) {
    const a = mpqHash(name, "HASH_A"),
      b = mpqHash(name, "HASH_B");
    for (let i = 0; i < this.hashes.length; i += 4) {
      if (this.hashes[i] !== a || this.hashes[i + 1] !== b) continue;
      const k = this.hashes[i + 3] * 4;
      const [offset, packed, size, flags] = this.blocks.subarray(k, k + 4);
      if (!(flags & 0x80000000) || !packed) return null;
      if (flags & 0x10000) throw new Error("Encrypted files are not supported");
      const start = this.base + offset;
      const data = this.bytes.subarray(start, start + packed);
      const unpack = (part) => {
        if (part[0] === 0x10) return bunzip2(part.subarray(1));
        if (part[0] === 0) return part.subarray(1);
        throw new Error("Unsupported compression " + part[0]);
      };
      if (flags & 0x01000000) return flags & 0x200 && size > packed ? unpack(data) : data;
      // Split into sectors
      const sectors = Math.floor(size / this.sectorSize) + 1 + (flags & 0x04000000 ? 1 : 0);
      const dv = new DataView(data.buffer, data.byteOffset, data.byteLength);
      const out = new Uint8Array(size);
      let used = 0,
        left = size;
      const last = flags & 0x04000000 ? sectors - 1 : sectors;
      for (let s = 0; s < last; s++) {
        let part = data.subarray(dv.getUint32(s * 4, true), dv.getUint32(s * 4 + 4, true));
        if (flags & 0x200 && left > part.length) part = unpack(part);
        out.set(part.subarray(0, size - used), used);
        used += part.length;
        left -= part.length;
      }
      return out;
    }
    return null;
  }
}

// ---------- Blizzard's bit decoders ----------
const P2 = (n) => 2 ** n;
class BitBuffer {
  constructor(bytes) {
    this.d = bytes;
    this.used = 0;
    this.next = 0;
    this.nextBits = 0;
  }
  done() {
    return this.nextBits === 0 && this.used >= this.d.length;
  }
  usedBits() {
    return this.used * 8 - this.nextBits;
  }
  align() {
    this.nextBits = 0;
  }
  bytes(n) {
    this.nextBits = 0;
    if (this.used + n > this.d.length) throw new Error("Truncated replay data");
    const out = this.d.subarray(this.used, this.used + n);
    this.used += n;
    return out;
  }
  bits(n) {
    // big-endian, values above 32 bits kept as plain numbers
    let result = 0,
      got = 0;
    while (got !== n) {
      if (this.nextBits === 0) {
        if (this.used >= this.d.length) throw new Error("Truncated replay data");
        this.next = this.d[this.used++];
        this.nextBits = 8;
      }
      const copy = Math.min(n - got, this.nextBits);
      result += (this.next & ((1 << copy) - 1)) * P2(n - got - copy);
      this.next >>= copy;
      this.nextBits -= copy;
      got += copy;
    }
    return result;
  }
}

const utf8 = new TextDecoder();
const text = (bytes) => (bytes instanceof Uint8Array ? utf8.decode(bytes) : String(bytes ?? ""));

function structFields(fields) {
  return fields.map(([name, type, tag]) => ({ name, type, tag }));
}

class Versioned {
  constructor(bytes, P) {
    this.buf = new BitBuffer(bytes);
    this.t = P.typeinfos;
    this.tags =
      P._tags ||
      (P._tags = P.typeinfos.map((t) =>
        t[0] === "_struct" ? new Map(structFields(t[1][0]).map((f) => [f.tag, f])) : null,
      ));
  }
  expect(n) {
    if (this.buf.bits(8) !== n) throw new Error("Corrupted replay data");
  }
  vint() {
    let b = this.buf.bits(8);
    const negative = b & 1;
    let result = (b >> 1) & 0x3f,
      shift = 6;
    while (b & 0x80) {
      b = this.buf.bits(8);
      result += (b & 0x7f) * P2(shift);
      shift += 7;
    }
    return negative ? -result : result;
  }
  instance(id) {
    const [kind, args] = this.t[id];
    switch (kind) {
      case "_array": {
        this.expect(0);
        const n = this.vint(),
          out = new Array(n);
        for (let i = 0; i < n; i++) out[i] = this.instance(args[1]);
        return out;
      }
      case "_bitarray": {
        this.expect(1);
        const n = this.vint();
        return [n, this.buf.bytes(Math.ceil(n / 8))];
      }
      case "_blob":
        this.expect(2);
        return this.buf.bytes(this.vint());
      case "_bool":
        this.expect(6);
        return this.buf.bits(8) !== 0;
      case "_choice": {
        this.expect(3);
        const tag = this.vint(),
          f = args[1][tag];
        if (!f) {
          this.skip();
          return {};
        }
        return { [f[0]]: this.instance(f[1]) };
      }
      case "_fourcc":
        this.expect(7);
        return this.buf.bytes(4);
      case "_int":
        this.expect(9);
        return this.vint();
      case "_null":
        return null;
      case "_optional":
        this.expect(4);
        return this.buf.bits(8) ? this.instance(args[0]) : null;
      case "_real32":
        this.expect(7);
        return new DataView(this.buf.bytes(4).slice().buffer).getFloat32(0);
      case "_real64":
        this.expect(8);
        return new DataView(this.buf.bytes(8).slice().buffer).getFloat64(0);
      case "_struct": {
        this.expect(5);
        const tags = this.tags[id];
        let result = {};
        const n = this.vint();
        for (let i = 0; i < n; i++) {
          const f = tags.get(this.vint());
          if (!f) {
            this.skip();
            continue;
          }
          if (f.name === "__parent") {
            const parent = this.instance(f.type);
            if (parent && typeof parent === "object" && !Array.isArray(parent) && !(parent instanceof Uint8Array))
              Object.assign(result, parent);
            else if (args[0].length === 1) result = parent;
            else result.__parent = parent;
          } else result[f.name] = this.instance(f.type);
        }
        return result;
      }
    }
    throw new Error("Unknown type " + kind);
  }
  skip() {
    const kind = this.buf.bits(8);
    if (kind === 0) for (let n = this.vint(); n > 0; n--) this.skip();
    else if (kind === 1) this.buf.bytes(Math.ceil(this.vint() / 8));
    else if (kind === 2) this.buf.bytes(this.vint());
    else if (kind === 3) {
      this.vint();
      this.skip();
    } else if (kind === 4) {
      if (this.buf.bits(8)) this.skip();
    } else if (kind === 5)
      for (let n = this.vint(); n > 0; n--) {
        this.vint();
        this.skip();
      }
    else if (kind === 6) this.buf.bytes(1);
    else if (kind === 7) this.buf.bytes(4);
    else if (kind === 8) this.buf.bytes(8);
    else if (kind === 9) this.vint();
  }
}

class BitPacked {
  constructor(bytes, P) {
    this.buf = new BitBuffer(bytes);
    this.t = P.typeinfos;
  }
  int(bounds) {
    return bounds[0] + this.buf.bits(bounds[1]);
  }
  instance(id) {
    const [kind, args] = this.t[id];
    switch (kind) {
      case "_array": {
        const n = this.int(args[0]),
          out = new Array(n);
        for (let i = 0; i < n; i++) out[i] = this.instance(args[1]);
        return out;
      }
      case "_bitarray": {
        const n = this.int(args[0]);
        // long bit arrays: read in chunks, keep only the length
        let left = n;
        while (left > 0) {
          const c = Math.min(24, left);
          this.buf.bits(c);
          left -= c;
        }
        return [n, null];
      }
      case "_blob":
        return this.buf.bytes(this.int(args[0]));
      case "_bool":
        return this.int([0, 1]) !== 0;
      case "_choice": {
        const tag = this.int(args[0]),
          f = args[1][tag];
        if (!f) throw new Error("Corrupted replay data");
        return { [f[0]]: this.instance(f[1]) };
      }
      case "_fourcc":
        return this.buf.bits(32);
      case "_int":
        return this.int(args[0]);
      case "_null":
        return null;
      case "_optional":
        return this.int([0, 1]) ? this.instance(args[0]) : null;
      case "_real32":
        this.buf.bits(32);
        return 0;
      case "_real64":
        this.buf.bits(32);
        this.buf.bits(32);
        return 0;
      case "_struct": {
        let result = {};
        for (const [name, type] of args[0]) {
          if (name === "__parent") {
            const parent = this.instance(type);
            if (parent && typeof parent === "object" && !Array.isArray(parent)) Object.assign(result, parent);
            else if (args[0].length === 1) result = parent;
            else result.__parent = parent;
          } else result[name] = this.instance(type);
        }
        return result;
      }
    }
    throw new Error("Unknown type " + kind);
  }
}

// Tracker events, decoding only the kinds we use (the rest are skipped without building objects)
const WANTED = new Set([
  "NNet.Replay.Tracker.SStatGameEvent",
  "NNet.Replay.Tracker.SScoreResultEvent",
  "NNet.Replay.Tracker.SHeroBannedEvent",
  "NNet.Replay.Tracker.SUnitBornEvent",
  "NNet.Replay.Tracker.SUnitDiedEvent",
]);
function* trackerEvents(bytes, P) {
  const d = new Versioned(bytes, P);
  let loop = 0;
  while (!d.buf.done()) {
    const delta = d.instance(P.svaruint32_typeid);
    loop += Object.values(delta)[0] || 0;
    const id = d.instance(P.tracker_eventid_typeid);
    const type = P.tracker_event_types[id];
    if (!type) throw new Error("Unknown tracker event " + id);
    if (WANTED.has(type[1])) {
      const e = d.instance(type[0]);
      e._event = type[1];
      e._loop = loop;
      yield e;
    } else d.skip();
    d.buf.align();
  }
}

// ---------- the game, in the website's shape ----------
const MODES = {
  50001: "Quick Match",
  50021: "Versus AI",
  50031: "Brawl",
  50041: "Practice",
  50051: "Unranked Draft",
  50061: "Hero League",
  50071: "Team League",
  50091: "Storm League",
  50101: "ARAM",
};
// "EndOfMatchAwardMostHealingBoolean" -> "mostHealing" (the names the overlay's decoder gives Jun's games)
const AWARD_RENAME = { MostAltarDamageDone: "MostAltarDamage" };
const awardName = (key) => {
  let name = key.replace(/^EndOfMatchAward/, "").replace(/Boolean$/, "");
  name = AWARD_RENAME[name] || name;
  return name === "MVP" ? "mvp" : name[0].toLowerCase() + name.slice(1);
};
const kv = (list) =>
  Object.fromEntries(
    (list || []).map((x) => [text(x.m_key), x.m_value instanceof Uint8Array ? text(x.m_value) : x.m_value]),
  );
const toonOf = (t) => `${t.m_region}-${text(t.m_programId)}-${t.m_realm}-${t.m_id}`;

// The account ids ("1-Hero-1-11702250") of everyone in a replay: to find which player is the visitor when the
// folder path doesn't say (the one in every replay)
export function readToons(bytes, P) {
  const mpq = new Mpq(bytes);
  if (!readable(mpq, P)) return [];
  const details = new Versioned(mpq.read("replay.details"), P).instance(P.game_details_typeid);
  return details.m_playerList.map((p) => toonOf(p.m_toon));
}

// Replays from build 85027 (2021) on share the format in protocol.json; older ones would decode wrong
export const OLDEST_BUILD = 85027;
const readable = (mpq, P) =>
  new Versioned(mpq.userData, P).instance(P.replay_header_typeid).m_version.m_baseBuild >= OLDEST_BUILD;

// ---------- the timeline (the same as the overlay's tierlist.replay_timeline) ----------
const BUILDINGS = { TownTownHallL2: "fort", TownTownHallL3: "keep", KingsCore: "core" };
// What each kind of event adds to T. Numbers in m_fixedData are times 4096.
const TIMELINE = {
  GatesOpen: (T, e) => (T.gates ??= e._loop),
  LevelUp(T, e) {
    const n = kv(e.m_intData);
    (T.lv[n.PlayerID] ||= []).push([n.Level, e._loop]);
  },
  PeriodicXPBreakdown(T, e) {
    const f = kv(e.m_fixedData),
      minute = Math.round(f.GameTime / 4096 / 60);
    const total = ["MinionXP", "CreepXP", "StructureXP", "HeroXP", "TrickleXP"].reduce((a, k) => a + (f[k] || 0), 0);
    (T.xp[minute] ||= {})[kv(e.m_intData).Team] = Math.round(total / 4096);
  },
  PlayerDeath(T, e) {
    const ints = (e.m_intData || []).map((x) => [text(x.m_key), x.m_value]),
      f = kv(e.m_fixedData);
    const where = f.PositionX != null && f.PositionY != null ? [f.PositionX, f.PositionY] : [];
    T.deaths.push([
      e._loop,
      ints.find(([k]) => k === "PlayerID")?.[1],
      ints.filter(([k]) => k === "KillingPlayer").map(([, v]) => v),
      where.map((v) => Math.round(v / 409.6) / 10),
    ]);
  },
  JungleCampCapture(T, e) {
    const camp = String(kv(e.m_stringData).CampType || "")
      .split(" ")[0]
      .toLowerCase();
    T.camps.push([e._loop, Math.round(kv(e.m_fixedData).TeamID / 4096), camp.replace(/[^a-z]/g, "").slice(0, 12)]);
  },
};
// hero(pid), team(pid): 1 or 2; mine: my team; loops: the whole game's length
function timelineOf(T, { hero, team, mine, loops, end }) {
  const gates = T.gates ?? 610,
    since = (loop) => Math.max(0, Math.round((loop - gates) / 16)),
    side = (t) => (t === mine ? "a" : "e"),
    first = { a: {}, e: {} };
  for (const [pid, rows] of Object.entries(T.lv))
    for (const [level, loop] of rows) {
      const s = first[side(team(+pid))];
      s[level] = Math.min(s[level] ?? Infinity, loop);
    }
  const levels = (s) =>
    Object.keys(first[s])
      .sort((a, b) => a - b)
      .map((l) => since(first[s][l]));
  const played = since(loops);
  return {
    xp: Object.keys(T.xp)
      .map(Number)
      .sort((a, b) => a - b)
      .filter((m) => m >= 1 && T.xp[m][1] != null && T.xp[m][2] != null)
      .map((m) => [T.xp[m][mine], T.xp[m][3 - mine]]),
    lv: { a: levels("a"), e: levels("e") },
    k: T.deaths
      .filter(([, pid]) => hero(pid))
      .map(([loop, pid, by, where]) => [
        since(loop),
        hero(pid),
        side(team(pid)),
        by.map(hero).filter(Boolean).slice(0, 5),
        ...where,
      ]),
    // Buildings belong to computer players 11 (team 1) and 12 (team 2)
    s: T.lost.filter(([, , o]) => o === 11 || o === 12).map(([loop, kind, o]) => [since(loop), kind, side(o - 10)]),
    c: T.camps.filter(([, t]) => t === 1 || t === 2).map(([loop, t, kind]) => [since(loop), side(t), kind]),
    end: played,
    tm: mine,
    go: Math.round(end + 1.9 - (0.98404 * (loops - gates)) / 16),
  };
}

// One game, or { skip: reason }. opts.toon = the visitor's account id, opts.heroIds = { "Wizard": "liming" },
// opts.mapName(internalName, title) -> the site's map name.
export function readReplay(bytes, P, opts = {}) {
  const mpq = new Mpq(bytes);
  const header = new Versioned(mpq.userData, P).instance(P.replay_header_typeid);
  const v = header.m_version;
  const patch = `${v.m_major}.${v.m_minor}.${v.m_revision}`;
  if (v.m_baseBuild < OLDEST_BUILD) return { skip: "old" };

  // The mode first, so modes without a real result are skipped before the slow part
  const init = new BitPacked(mpq.read("replay.initData"), P).instance(P.replay_initdata_typeid);
  const amm = init.m_syncLobbyState.m_gameDescription.m_gameOptions.m_ammId;
  const mode = MODES[amm] || "";
  if (!mode || mode === "Versus AI" || mode === "Practice" || mode === "Brawl") return { skip: "mode" };
  // The hero each player picked (lobby id like "Wizard"), by account: the same in every game language, and it
  // doesn't change at the end like D.Va (DVaPilot) or the Lost Vikings (LostVikingsController) do
  const lobbyHero = {};
  for (const slot of init.m_syncLobbyState.m_lobbyState.m_slots || [])
    if (slot.m_toonHandle?.length) lobbyHero[text(slot.m_toonHandle)] = text(slot.m_hero);

  const details = new Versioned(mpq.read("replay.details"), P).instance(P.game_details_typeid);
  const players = details.m_playerList.map((p) => ({ team: p.m_teamId, result: p.m_result, toon: toonOf(p.m_toon) }));
  const me = players.find((p) => p.toon === opts.toon);
  if (!me) return { skip: "not you" };
  if (me.result !== 1 && me.result !== 2) return { skip: "no result" };
  const end = details.m_timeUTC / 1e7 - 11644473600; // Windows file time -> unix seconds

  const byPid = {},
    scores = {},
    bans = { 1: [], 2: [] };
  let mapInternal = "";
  const T = { gates: null, xp: {}, lv: {}, deaths: [], camps: [], lost: [], born: new Map() }; // for the timeline
  for (const e of trackerEvents(mpq.read("replay.tracker.events"), P)) {
    if (e._event === "NNet.Replay.Tracker.SHeroBannedEvent") {
      const hero = text(e.m_hero);
      if (hero && hero !== "NONE") bans[e.m_controllingTeam]?.push(hero); // NONE = a skipped ban
    } else if (e._event === "NNet.Replay.Tracker.SStatGameEvent") {
      const name = text(e.m_eventName);
      if (name === "PlayerInit") {
        const s = kv(e.m_stringData),
          n = kv(e.m_intData);
        byPid[n.PlayerID] = { ...byPid[n.PlayerID], toon: s.ToonHandle };
      } else if (name in TIMELINE) {
        TIMELINE[name](T, e);
      } else if (name === "EndOfGameTalentChoices") {
        const s = kv(e.m_stringData),
          n = kv(e.m_intData);
        mapInternal = s.Map || mapInternal;
        byPid[n.PlayerID] = { ...byPid[n.PlayerID], hero: String(s.Hero || "").replace(/^Hero/, ""), level: n.Level };
      }
    } else if (e._event === "NNet.Replay.Tracker.SUnitBornEvent") {
      const kind = BUILDINGS[text(e.m_unitTypeName)];
      if (kind) T.born.set(e.m_unitTagIndex + "/" + e.m_unitTagRecycle, [kind, e.m_controlPlayerId]);
    } else if (e._event === "NNet.Replay.Tracker.SUnitDiedEvent") {
      const unit = T.born.get(e.m_unitTagIndex + "/" + e.m_unitTagRecycle);
      if (unit) T.lost.push([e._loop, ...unit]);
    } else if (e._event === "NNet.Replay.Tracker.SScoreResultEvent") {
      for (const inst of e.m_instanceList)
        scores[text(inst.m_name)] = inst.m_values.map((x) => (x && x[0] ? x[0].m_value : 0));
    }
  }

  const heroId = (gameId) => opts.heroIds?.[gameId] || opts.heroIds?.[String(gameId).toLowerCase()] || null;
  const pidOf = {};
  for (const [pid, p] of Object.entries(byPid)) if (p.toon) pidOf[p.toon] = Number(pid);
  const awardKeys = Object.keys(scores).filter((k) => k.startsWith("EndOfMatchAward"));
  // A player's score line, like the overlay sends for Jun (score values are in PlayerID order)
  const line = (pid) => {
    const at = (k) => (scores[k] && pid ? Number(scores[k][pid - 1] || 0) : 0);
    const out = {
      k: at("SoloKill"),
      d: at("Deaths"),
      a: at("Assists"),
      hd: at("HeroDamage"),
      siege: at("SiegeDamage"),
      heal: at("Healing"),
      taken: at("DamageTaken"),
      xp: at("ExperienceContribution"),
    };
    const t = [1, 2, 3, 4, 5, 6, 7]
      .map((i) => Math.min(9, Math.max(0, at(`Tier${i}Talent`))))
      .join("")
      .replace(/0+$/, "");
    if (t) out.t = t;
    const dead = Math.round(at("TimeSpentDead"));
    if (dead > 0) out.dead = dead;
    const aw = awardKeys.filter((k) => at(k) === 1).map(awardName);
    if (aw.length) out.aw = aw.slice(0, 3);
    return out;
  };
  for (const p of players) {
    p.pid = pidOf[p.toon];
    const tp = byPid[p.pid] || {};
    p.hero = heroId(lobbyHero[p.toon] || tp.hero);
    p.level = tp.level;
    p.line = scores.SoloKill && p.pid ? line(p.pid) : null;
  }
  if (!me.hero) return { skip: "unknown hero" };

  const mine = players.filter((p) => p.team === me.team),
    other = players.filter((p) => p.team !== me.team);
  const len = Math.floor(header.m_elapsedGameLoops / 16);
  const game = {
    id: `${Math.floor(end - len)}-${me.hero}`,
    hero: me.hero,
    map: opts.mapName ? opts.mapName(mapInternal, text(details.m_title)) : text(details.m_title),
    result: me.result === 1 ? "win" : "loss",
    at: Math.round(end * 1000),
    mode,
    patch,
    len,
    ally: mine.map((p) => p.hero).filter(Boolean),
    enemy: other.map((p) => p.hero).filter(Boolean),
    aban: bans[me.team + 1].map(heroId).filter(Boolean),
    eban: bans[2 - me.team].map(heroId).filter(Boolean),
  };
  if (mine[0]?.level && other[0]?.level) game.lvl = [mine[0].level, other[0].level];
  if (me.line) game.me = me.line;
  // Everyone's lines for the scoreboard and "click a hero to see their build", keyed by hero like Jun's games.
  // ARAM can have the same hero on both teams: then only my own line is kept.
  const heroes = players.map((p) => p.hero);
  if (heroes.every(Boolean) && new Set(heroes).size === heroes.length && players.every((p) => p.line)) {
    game.pl = Object.fromEntries(players.map((p) => [p.hero, p.line]));
    if (game.ally.length === 5 && game.enemy.length === 5) game.hp = 1;
  }
  const byNumber = Object.fromEntries(players.map((p) => [p.pid, p]));
  const tl = timelineOf(T, {
    hero: (pid) => byNumber[pid]?.hero,
    team: (pid) => (byNumber[pid]?.team ?? -1) + 1,
    mine: me.team + 1,
    loops: header.m_elapsedGameLoops,
    end,
  });
  if (tl.xp.length || tl.k.length) {
    game.tl = tl;
    game.htl = 1;
    if (tl.k.some((k) => k.length > 4)) game.hkm = 1;
  }
  return game;
}
