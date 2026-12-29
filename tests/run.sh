#!/bin/bash
# Runs all tests against throwaway local copies of the shop. Usage: tests/run.sh [api shop admin alerts screens]
cd "$(dirname "$0")/.." || exit 1
npm run build >/dev/null || { echo 'build failed'; exit 1; } # always test the current code
N=${NODE22:-/home/sohaib/.nvm/versions/node/v22.22.0/bin/node}; W=${WRANGLER:-/home/sohaib/Downloads/multi_purpose/Twist-Treat/payment-server/node_modules/wrangler/bin/wrangler.js}
D=$(mktemp -d); export CI=1 WRANGLER_SEND_METRICS=false PW=test-pass-local OUT=${OUT:-$D}; printf "ADMIN_PASSWORD=$PW\nFRONT_KEY=test-front\nPUSH_TEST=http://127.0.0.1:\n" > .dev.vars
"$N" -e 'const {privateKey}=require("crypto").generateKeyPairSync("ec",{namedCurve:"P-256"});const {x,y,d}=privateKey.export({format:"jwk"});console.log("VAPID_KEY="+JSON.stringify({x,y,d}))' >> .dev.vars
for m in migrations/*.sql; do "$N" "$W" d1 execute zarbaft --local --persist-to "$D/base" --file="$m" >/dev/null 2>"$D/mig.log" || { cat "$D/mig.log"; exit 1; }; done
# one order from before the shop was renamed
"$N" "$W" d1 execute zarbaft --local --persist-to "$D/base" --command "INSERT INTO orders(id,created,status,name,phone,city,address,note,pay,items,subtotal,delivery,total,token) VALUES('ZB-T3STAB',1577836800000,'delivered','Old Customer','923001112233','Lahore','1 Mall Road','','cod','[{\"id\":\"gone-shawl\",\"name\":\"Old Shawl\",\"price\":7900,\"qty\":1}]',7900,300,8200,'0123456789abcdef0123456789abcdef')" >/dev/null 2>"$D/mig.log" || { cat "$D/mig.log"; exit 1; }
part() { local n=$1 port=$2 pid rc; cp -r "$D/base" "$D/$port"
  setsid "$N" "$W" pages dev dist --port "$port" --inspector-port $((port+1000)) --binding SMTP_TEST=127.0.0.1:$((port+2000)) --persist-to "$D/$port" >"$D/$port.log" 2>&1 & pid=$!
  for _ in $(seq 60); do curl -sf -o /dev/null "http://127.0.0.1:$port/api/store" && break; kill -0 $pid 2>/dev/null && ! grep -q "failed to start" "$D/$port.log" || { echo "$n: server did not start"; tail -5 "$D/$port.log"; kill -- "-$pid" 2>/dev/null; return 1; }; sleep .3; done
  PORT=$port BASE="http://127.0.0.1:$port" timeout 100 /usr/bin/python3 -u "tests/$n.py" & py=$!; trap 'kill $py; kill -- "-$pid"' TERM INT; wait $py; rc=$?
  kill -- "-$pid" 2>/dev/null; [ $rc = 0 ] || { echo "$n failed, server log:"; grep -iE "error|✘" "$D/$port.log" | head -8; }; return $rc; }
port=8811; pids=(); for n in ${@:-api shop admin alerts screens}; do part "$n" $port & pids+=($!); port=$((port+1)); done
trap 'kill "${pids[@]}" 2>/dev/null; wait; rm -rf "$D"; exit 1' TERM INT # stopped early: leave nothing running
rc=0; for p in "${pids[@]}"; do wait "$p" || rc=1; done; rm -rf "$D"; exit $rc
