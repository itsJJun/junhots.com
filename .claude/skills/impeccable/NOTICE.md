# Notice

This folder includes material from **Impeccable** by Paul Bakaus: https://github.com/pbakaus/impeccable
(Apache License 2.0, full text in `LICENSE`; upstream's own third-party notices in `UPSTREAM-NOTICE.md`).

Changes made for junhots.com (as Apache 2.0 section 4 asks):
- First taken from upstream commit `be9e2608003a9eb5248ce021c92789c014fd3360` (2026-12-01, version
  4.12.1). Updated to commit `637e3adaa1adc72a38bbb80c82e1f200f239ceec` (2026-12-15, version 4.13.16,
  engine 0.1.51) on 2026-12-16.
- `reference/*.md`: 20 files copied unchanged from upstream's `.claude/skills/impeccable/reference/`.
- `scripts/`: the engine launcher (`impeccable`, `impeccable.cmd`), `VERSION`,
  `engine-checksums.txt` and `command-metadata.json`, copied unchanged. The engine binary itself is
  not in this repo; the launcher downloads it.
- `SKILL.md`: written for junhots.com; not upstream's.
- `.impeccable/config.json` at the repo root: detector waivers for this site's own fonts and the
  Twitch button shine, and telemetry off.
- Left out: upstream's `SKILL.md`, the live-mode browser scripts and font index in `scripts/`, the
  design hook, the sub-agents, and the references for live mode, variant generation, hooks, doctor,
  foundations, init/document/extract, new work and redesign, overdrive, animation, native
  iOS/Android, onboarding, shaping, routing, visualize and the critique runner (`critique.md`, which
  needs sub-agents and critique storage). The iOS/Android files that upstream's notice credits to
  ehmo are not included.
