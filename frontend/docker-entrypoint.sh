#!/bin/sh
# Resolve every A record of the Compose service "backend" and refuse to
# start nginx unless at least three replicas are in DNS.
set -eu

if [ "$#" -eq 0 ]; then
  set -- nginx -g 'daemon off;'
fi

attempts=30
i=0
count=0
servers=/etc/nginx/upstream-servers.conf

while [ "$i" -lt "$attempts" ]; do
  ips=$(dig +short +time=1 +tries=1 backend A @127.0.0.11 \
    | grep -E '^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$' \
    | sort -u || true)
  count=0
  if [ -n "$ips" ]; then
    count=$(printf '%s\n' "$ips" | wc -l | tr -d ' ')
  fi
  if [ "$count" -ge 3 ]; then
    : > "$servers"
    for ip in $ips; do
      printf 'server %s:8080;\n' "$ip" >> "$servers"
    done
    break
  fi
  i=$((i + 1))
  echo "waiting for 3 backend addresses at 127.0.0.11, found ${count}" >&2
  sleep 1
done

if [ "$count" -lt 3 ]; then
  echo "backend DNS at 127.0.0.11 returned ${count} addresses; need at least 3" >&2
  exit 1
fi

exec "$@"
