# Verification — best-flight-game-20261126-0057

- Competition: "Make the best flight game", slug `best-flight-game-20261126-0057`
- Prize: $500 (top 50 share; 1st $100). Deadline: 28 Nov 2026 07:57 WIB
  (2026-11-28T00:57:00Z).
- API check 27 Nov 2026 (GET /api/competitions/best-flight-game-20261126-0057):
  `opensAt` / `publishedAt` = 2026-11-26T00:57:00Z — in the past.
  `entryFeeUsd` = null, `entryFeesUsd` = "0.00" — FREE, no paid skip.
- Kit: downloaded from https://make.fun/c/best-flight-game-20261126-0057/kit
  to `~/workspace/makefun/.tmp-bundle/kit-best-flight-game/`
  (sha256 of tarball: 2d52b747e071ab228081f1d077beb31852545c46fd7b1d3c8d50c775b9acab60).
  `vendor/makefun-game.ts` copied unchanged (sha256 dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129,
  matches the kit file).
- Account: @rapid-pika-70 only. Wallet 8QhbYm7kNGpZ2FsrtVL1unDtK2KE7pcKcfXRfnZKu4jr
  (`.makefun/owner.json`). Never @romi-prayoga.
- Repo: public GitHub `Shanumameyra/best-flight-game`, MIT license
  (contains `SPDX-License-Identifier: MIT`), About homepage
  https://make.fun/bounty/best-flight-game-20261126-0057, topic `makefun`.
- Hand-in check: `MAKEFUN_OUTPUT_DIR=/tmp/out1 node main.ts` and a second run to
  `/tmp/out2` produce byte-identical output (`diff -r` clean). Dossier
  566,541 bytes (cap 1.5 MiB). Output total 1,016K (cap 64 MiB).
  4 screenshots, 1280x720, each under 256 KiB (87,595 / 106,370 / 101,956 /
  75,532 bytes). No network references in game/ (no http/https, fetch,
  WebSocket, eval); all art and sound are original and self-contained.
- Read-only simulation: main.ts writes the harness output path first and only
  reads the repo; a run from a read-only copy of the repo exits 0 (see PLAYTEST.md).
