#!/bin/sh
# Tell Bing (and the other IndexNow engines) that roengine.com's pages changed — run after the owner clicks Deploy.
# Sends only public URLs from sitemap.xml. Key file: /8ca6125028b766b494208a35e4253072.txt (must be live first).
KEY=8ca6125028b766b494208a35e4253072
cd "$(dirname "$0")/.."
URLS=$(grep -o '<loc>[^<]*' sitemap.xml | sed 's/<loc>//' | sed 's/.*/"&"/' | paste -sd, -)
curl -s -o /dev/null -w "IndexNow HTTP %{http_code}\n" -X POST https://api.indexnow.org/indexnow \
  -H 'Content-Type: application/json; charset=utf-8' \
  -d "{\"host\":\"roengine.com\",\"key\":\"$KEY\",\"keyLocation\":\"https://roengine.com/$KEY.txt\",\"urlList\":[$URLS]}"
