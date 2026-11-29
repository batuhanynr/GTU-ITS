#!/usr/bin/env bash
set -Eeuo pipefail
source /usr/local/lib/gtu-its/release-common.sh

root=/srv/gtu-its
exec 9>/run/lock/gtu-its-release-sync.lock
flock -n 9 || exit 0

metadata=$(curl --silent --show-error --max-time 30 --write-out '\n%{http_code}' \
    "https://api.github.com/repos/$release_repo/releases/latest")
status=${metadata##*$'\n'}
[[ "$status" != 404 ]] || exit 0
[[ "$status" == 200 ]] || exit 1
tag=$(jq -er .tag_name <<< "${metadata%$'\n'*}")
[[ "$tag" =~ $stable_pattern ]] || exit 0
if [[ -f "$root/current/gtu-release.json" ]]; then
    previous=$(jq -er .tag "$root/current/gtu-release.json")
    [[ "$previous" =~ $stable_pattern ]] || exit 1
    version_is_newer "$tag" "$previous" || exit 0
fi

manifest=$(release_manifest "$tag" false)
verify_release_signature "$tag" /usr/local/lib/gtu-its/release.pub <<< "$manifest"
commit=$(jq -er .commit <<< "$manifest")
source_commit=$(jq -er .source_commit <<< "$manifest")
candidate=$(jq -er .candidate <<< "$manifest")
[[ "$commit" =~ $commit_pattern && "$source_commit" =~ $commit_pattern ]] || exit 1
[[ "$candidate" =~ $candidate_pattern && "${candidate%-rc.*}" == "$tag" ]] || exit 1
image=$(manifest_image "$tag" "$commit" <<< "$manifest")

release_get "https://api.github.com/repos/$release_repo/git/ref/tags/$tag" |
    jq -e --arg commit "$commit" '.object.type == "commit" and .object.sha == $commit' >/dev/null
release_get "https://api.github.com/repos/$release_repo/compare/$commit...main?per_page=1" |
    jq -e '.status == "identical" or .status == "ahead"' >/dev/null

pull_release_image "$image" "$source_commit"
destination="$root/releases/$commit"
if [[ -e "$destination" ]]; then
    cmp -s "$destination/gtu-release.json" <<< "$manifest"
    test -s "$destination/frontend/index.html"
else
    incoming=$(mktemp -d "$root/releases/.incoming.XXXXXX")
    trap 'rm -rf -- "$incoming"' EXIT
    unpack_frontend "$image" "$incoming/frontend"
    printf '%s\n' "$manifest" > "$incoming/gtu-release.json"
    chmod 755 "$incoming"
    mv -T -- "$incoming" "$destination"
    trap - EXIT
fi

docker tag "$image" "gtu-its-api:$commit"
/usr/local/sbin/gtu-its-deploy "$commit"
printf 'Deployed %s (%s) from %s\n' "$tag" "$commit" "$image"
