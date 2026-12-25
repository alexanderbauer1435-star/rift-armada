#!/bin/bash
# Alle Prüfungen einer Fassung: node-Tests und Browser-Tests. bash tools/regress.sh [Fassung]
cd "$(dirname "$0")/.." || exit 1
V=${1:-$(cat VERSION)}; F=build/Rift-Armada-$(printf %02d "$V").html
fail=0
run() { echo "== $*"; if ! "$@" > /tmp/ra-regress.log 2>&1; then echo "FEHLER: $*"; tail -15 /tmp/ra-regress.log; fail=1; else grep -E "^(OK|FAIL|ALL OK|FAILS)" /tmp/ra-regress.log | tail -4; fi; }
for t in determinism maps editor explore fort mechanics artillery replay round2 round3 waves tutorial ships22a ships22b ships22c buildings22a buildings22b maps22 play22 crip23 sorties move36 move37 names39 orient40 pers41 chron43 ai46 camp46 sight46 ai52 harvest52 camp53 save54; do run node tests/$t.js; done
run node tests/campaign.js all 900
run node tests/conquest.js 600
for s in artshot shot shot2 shot3 shot4 shot5 shot6 shot7 shot8 interact mp edshot edmp play22 crip23shot dmg24shot ultra24shot ultra24b base24shot load24 desel24 hint24 lod25shot fx25shot abil25shot rift25shot gate25shot boot25 aibrowser25 err26 sort27 daily28 sortcard29 smp30 perf35 gate36 smooth37 fx38 f39 f40 f41 f43 release54; do run node tools/$s.js $F; done
run python3 tools/dupnames.py
run node tests/i18n.js
run node tools/i18n/scan.js $F
exit $fail
