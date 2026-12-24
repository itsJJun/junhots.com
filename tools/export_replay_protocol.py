"""Writes public/replay/protocol.json: the replay format tables the site's replay reader (public/replay/reader.js) uses.

Only needed if visitors' new replays stop reading after a HotS patch (Blizzard changed the replay format).
    pip install heroprotocol
    python tools/export_replay_protocol.py
heroprotocol needs Python 3.12 or older (it imports `imp`).
"""
import json
from pathlib import Path

from heroprotocol.versions import latest

p = latest()


def conv(t):
    name, args = t
    args = list(args)
    if name == "_choice":
        args = [list(args[0]), {str(k): list(v) for k, v in args[1].items()}]
    elif name == "_struct":
        args = [[list(f) for f in args[0]]]
    elif name in ("_int", "_blob", "_bitarray"):
        args = [list(args[0])]
    elif name == "_array":
        args = [list(args[0]), args[1]]
    return [name, args]


out = {
    "build": int(p.__name__.split("protocol")[-1]) if "protocol" in p.__name__ else 0,
    "typeinfos": [conv(t) for t in p.typeinfos],
    "tracker_event_types": {str(k): list(v) for k, v in p.tracker_event_types.items()},
    "tracker_eventid_typeid": p.tracker_eventid_typeid,
    "svaruint32_typeid": p.svaruint32_typeid,
    "replay_header_typeid": p.replay_header_typeid,
    "game_details_typeid": p.game_details_typeid,
    "replay_initdata_typeid": p.replay_initdata_typeid,
}
dest = Path(__file__).resolve().parent.parent / "public" / "replay" / "protocol.json"
dest.write_text(json.dumps(out, separators=(",", ":")))
print("written", dest, p.__name__)
