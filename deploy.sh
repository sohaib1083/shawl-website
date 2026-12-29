#!/bin/bash
# Builds the shop, then publishes the back end (Cloudflare) and the public address (Vercel), which must carry the same build.
cd "$(dirname "$0")" || exit 1; set -e
N=${NODE22:-/home/sohaib/.nvm/versions/node/v22.22.0/bin/node}; W=${WRANGLER:-/home/sohaib/Downloads/multi_purpose/Twist-Treat/payment-server/node_modules/wrangler/bin/wrangler.js}
export CI=1 WRANGLER_SEND_METRICS=false
npm run build
rm -rf front/public; cp -r dist front/public; rm -f front/public/_headers
"$N" "$W" pages deploy dist --project-name zarbaft --branch main --commit-dirty=true
cd front && vercel deploy --prod --yes
