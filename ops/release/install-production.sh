#!/usr/bin/env bash
set -euo pipefail
[[ $EUID == 0 ]] || exit 1
cd "$(dirname "$0")"
test -x /usr/local/sbin/gtu-its-deploy
test -d /srv/gtu-its/releases
for command in curl docker flock jq openssl; do
    command -v "$command" >/dev/null
done

install -d -m 755 /usr/local/lib/gtu-its
install -m 644 common.sh /usr/local/lib/gtu-its/release-common.sh
install -m 644 release.pub /usr/local/lib/gtu-its/release.pub
install -m 750 sync-production.sh /usr/local/sbin/gtu-its-release-sync
install -m 644 gtu-its-release-sync.service gtu-its-release-sync.timer /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now gtu-its-release-sync.timer
