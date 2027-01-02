#!/bin/bash
# The `dominion` command on the server: link, new-link, friends, remove NUMBER, update, backup, status, log.
set -euo pipefail
H=${DOMINION_HOME:-/opt/dominion}
[ "$(id -u)" = 0 ] || exec sudo -- "$0" "$@"
as() { runuser -u dominion -- env HOME="$H" DOMINION_HOME="$H" NODE_NO_WARNINGS=1 ${DOMINION_VERSION:+DOMINION_VERSION="$DOMINION_VERSION"} PATH="$H/node/bin:/usr/bin:/bin" "$@"; }
ours() { as node "$H/ours/rsps/host/dominion.mjs" "$@"; }
ALL="dominion-world dominion-page dominion-door"
case "${1:-status}" in
  update)
    ours backup
    systemctl stop $ALL || true
    # Whatever happens, the world goes on again.
    trap 'systemctl start $ALL' EXIT
    code=75; for _ in 1 2 3; do code=0; ours get || code=$?; [ $code = 75 ] || break; done
    [ $code = 0 ] || { echo "  The update didn't work. The players are safe."; exit 1; }
    DOMINION_HOME="$H" bash "$H/ours/rsps/host/install.sh" units;;
  status) for one in $ALL; do printf '  %-16s %s\n' "$one" "$(systemctl is-active $one || true)"; done; ours friends;;
  log) journalctl -u dominion-world -u dominion-door -n "${2:-80}" --no-pager;;
  *) ours "$@";;
esac
