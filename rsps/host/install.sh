#!/bin/bash
# Turns a fresh Ubuntu server into the home of a private DominionPS: only people with a key get in. Opening it again repairs or updates it.
# It gets this branch and the base game; the base game fetches RuneScape's own files by itself, onto this server only.
set -euo pipefail
H=${DOMINION_HOME:-/opt/dominion}; REPO=chrisdainesminted/estate; BRANCH=claude/inspiring-ptolemy-3cmzpg; NODE=v22.24.0
say() { printf '\n\033[33m  %s\033[0m\n' "$1"; }
stop() { printf '\n\033[31m  %s\033[0m\n' "$1"; exit 1; }
[ "$(id -u)" = 0 ] || stop "Put sudo in front of it."

units() {
  local heap; heap=$(awk '/MemTotal/ {m=int($2/1024/2); print (m>6144?6144:m)}' /proc/meminfo)
  unit() { printf '%s\n' "[Unit]" "Description=DominionPS: $2" "After=network-online.target" "Wants=network-online.target" "[Service]" "User=dominion" "Environment=DOMINION_HOME=$H PATH=$H/node/bin:/usr/bin:/bin NODE_NO_WARNINGS=1" "NoNewPrivileges=yes" "ProtectSystem=strict" "ProtectHome=yes" "PrivateTmp=yes" "ReadWritePaths=$H" "$3" > "/etc/systemd/system/dominion-$1.service"; }
  local on=$'Restart=always\nRestartSec=5\n[Install]\nWantedBy=multi-user.target\n'
  # A stop saves everybody first, so it gets the time for that.
  unit world "the world" "WorkingDirectory=$H/tsps/server
Environment=HOST=127.0.0.1 WEBSOCKET_BIND_HOST=127.0.0.1 QUEST_HELPER_AUTOSTART=0 BOT_RUNTIME_EVENT_LOGGING=0 BOT_RUNTIME_TELEMETRY_ENABLED=0 BOT_TASK_PROFILER_ENABLED=0 TASK_SLOW_WARN_ENABLED=0
ExecStart=$H/node/bin/node ../scripts/run-with-env.mjs - --max-old-space-size=$heap --max-semi-space-size=16 ./dist/Server.js 1
KillMode=mixed
TimeoutStopSec=90
$on"
  unit page "the page" "WorkingDirectory=$H/tsps/client
Environment=HOST=127.0.0.1 PORT=3000
ExecStart=$H/node/bin/node scripts/serve-build.mjs
$on"
  unit door "the door" "AmbientCapabilities=CAP_NET_BIND_SERVICE
ExecStart=$H/node/bin/node $H/ours/rsps/host/door.mjs
$on"
  unit backup "a copy of all players" "Type=oneshot
ExecStart=$H/node/bin/node $H/ours/rsps/host/dominion.mjs backup"
  printf '%s\n' "[Unit]" "Description=DominionPS: a copy of all players every day" "[Timer]" "OnCalendar=*-*-* 09:00:00 UTC" "Persistent=true" "[Install]" "WantedBy=timers.target" > /etc/systemd/system/dominion-backup.timer
  install -m 755 "$H/ours/rsps/host/dominion.sh" /usr/local/bin/dominion
  systemctl daemon-reload
}
# All in one piece, so that half a download does nothing.
main() {
if [ "${1:-}" = units ]; then units; exit; fi

. /etc/os-release; [ "$ID" = ubuntu ] || stop "This needs an Ubuntu server. This one is $PRETTY_NAME."
[ "$(awk '/MemTotal/ {print int($2/1024)}' /proc/meminfo)" -ge 5500 ] || stop "This server has too little memory. It needs 6 GB or more."
[ "$(df -Pm /opt | awk 'NR==2 {print $4}')" -ge 9000 ] || [ -d "$H/tsps" ] || stop "This server has too little room. It needs 9 GB free."
case $(uname -m) in
  aarch64) KIND=linux-arm64; SUM=2c80687029b236cb3db838be270e061391b6cee0bf32ac9aa303a3f15c405152;;
  x86_64) KIND=linux-x64; SUM=d97f6cf3dcda8aac8401ffc168b0e6b6debb387a10816752e40e4bc88de33fa2;;
  *) stop "This kind of processor isn't known: $(uname -m).";;
esac

say "Getting ready"
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq; apt-get install -y -qq curl tar xz-utils openssl ca-certificates unzip >/dev/null
id dominion >/dev/null 2>&1 || useradd --system --home-dir "$H" --shell /usr/sbin/nologin dominion
mkdir -p "$H"; chown dominion: "$H"; chmod 750 "$H"
as() { runuser -u dominion -- env HOME="$H" DOMINION_HOME="$H" NODE_NO_WARNINGS=1 PATH="$H/node/bin:/usr/bin:/bin" "$@"; }
if [ "$(cat "$H/node/ready.txt" 2>/dev/null)" != $NODE ]; then
  as curl -fsSL --retry 4 -o "$H/node.tar.xz" "https://nodejs.org/dist/$NODE/node-$NODE-$KIND.tar.xz"
  echo "$SUM  $H/node.tar.xz" | sha256sum -c --quiet || stop "Node.js did not arrive whole. Run this again."
  rm -rf "$H/node"; as mkdir "$H/node"; as tar -xJf "$H/node.tar.xz" --strip-components=1 -C "$H/node"; as sh -c "echo $NODE > '$H/node/ready.txt'; rm '$H/node.tar.xz'"
fi
if [ ! -s "$H/address.txt" ]; then
  A=${DOMINION_ADDRESS:-$(curl -4fsS -m 20 https://api.ipify.org || true)}
  [[ $A =~ ^[A-Za-z0-9.-]+$ ]] || stop "This server's public address wasn't found. Run it again with DOMINION_ADDRESS=the address in front of bash."
  as sh -c "echo '$A' > '$H/address.txt'"
fi
# Made once: the keys of all friends know it by its print.
[ -s "$H/cert.pem" ] || as sh -c "umask 077; openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes -days 36500 -subj /CN=server -keyout '$H/key.pem' -out '$H/cert.pem' 2>/dev/null"

if [ ! -d "$H/ours/rsps/host" ]; then
  as curl -fsSL --retry 4 -o "$H/first.tar.gz" "https://codeload.github.com/$REPO/tar.gz/${DOMINION_VERSION:-refs/heads/$BRANCH}"
  as mkdir -p "$H/ours"; as tar -xzf "$H/first.tar.gz" --strip-components=1 -C "$H/ours"; as rm "$H/first.tar.gz"
fi
say "Opening the door's port. All others stay as they are"
if command -v iptables >/dev/null && ! iptables -C INPUT -p tcp --dport 443 -j ACCEPT 2>/dev/null; then
  iptables -I INPUT -p tcp --dport 443 -j ACCEPT; if command -v netfilter-persistent >/dev/null; then netfilter-persistent save >/dev/null 2>&1; fi
fi
units
say "Getting the game. This takes about 15 minutes"
dominion update
systemctl enable -q dominion-world dominion-page dominion-door dominion-backup.timer
systemctl start dominion-backup.timer
say "Done. Your own key:"
if as node "$H/ours/rsps/host/dominion.mjs" keys | grep -q "(owner)"; then echo "  You have one already. For a new one: sudo dominion key --owner yourname"; else dominion key --owner "${DOMINION_OWNER:-Owner}"; fi
echo "  For a friend: sudo dominion key their name"
}
main "$@" </dev/null
