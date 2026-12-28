#!/bin/bash
# Runs all tests against throwaway local copies of the shop. Usage: tests/run.sh [api shop admin]
cd "$(dirname "$0")/.." || exit 1
N=${NODE22:-/home/sohaib/.nvm/versions/node/v22.22.0/bin/node}; W=${WRANGLER:-/home/sohaib/Downloads/multi_purpose/Twist-Treat/payment-server/node_modules/wrangler/bin/wrangler.js}
D=$(mktemp -d); export CI=1 WRANGLER_SEND_METRICS=false PW=test-pass-local OUT=${OUT:-$D}; echo "ADMIN_PASSWORD=$PW" > .dev.vars
for m in migrations/*.sql; do "$N" "$W" d1 execute zarbaft --local --persist-to "$D/base" --file="$m" >/dev/null 2>"$D/mig.log" || { cat "$D/mig.log"; exit 1; }; done
part() { local n=$1 port=$2 pid rc; cp -r "$D/base" "$D/$port"
  setsid "$N" "$W" pages dev dist --port "$port" --inspector-port $((port+1000)) --persist-to "$D/$port" >"$D/$port.log" 2>&1 & pid=$!
  for _ in $(seq 60); do curl -sf -o /dev/null "http://127.0.0.1:$port/api/store" && break; kill -0 $pid 2>/dev/null && ! grep -q "failed to start" "$D/$port.log" || { echo "$n: server did not start"; tail -5 "$D/$port.log"; kill -- "-$pid" 2>/dev/null; return 1; }; sleep .3; done
  BASE="http://127.0.0.1:$port" timeout 170 /usr/bin/python3 "tests/$n.py"; rc=$?
  kill -- "-$pid" 2>/dev/null; [ $rc = 0 ] || { echo "$n failed, server log:"; grep -iE "error|✘" "$D/$port.log" | head -8; }; return $rc; }
port=8811; pids=(); for n in ${@:-api shop admin}; do part "$n" $port & pids+=($!); port=$((port+1)); done
rc=0; for p in "${pids[@]}"; do wait "$p" || rc=1; done; rm -rf "$D"; exit $rc
