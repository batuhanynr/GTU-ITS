#!/usr/bin/env bash
set -Eeuo pipefail
umask 077
cd "$HOME"
source "$HOME/bin/gtu-release-common"
exec 9>.deploy-lock
flock -n 9 || exit 0

latest_candidate() {
    local tag revision
    git -C source fetch --quiet --prune --no-tags origin \
        refs/heads/staging:refs/remotes/origin/staging 'refs/tags/v*:refs/tags/v*' || return 1
    while IFS= read -r tag; do
        [[ "$tag" =~ $candidate_pattern ]] || continue
        revision=$(git -C source rev-parse --verify "refs/tags/$tag^{commit}") || continue
        if git -C source merge-base --is-ancestor "$revision" refs/remotes/origin/staging; then
            printf '%s %s\n' "$tag" "$revision"
            return
        fi
    done < <(git -C source tag --list 'v*-rc.*' --sort=-version:refname)
}

selection=$(latest_candidate)
[[ -n "$selection" ]] || exit 0
read -r tag revision <<< "$selection"
active=$(readlink current || true)
active_name=${active##*/}
active_revision=${active_name##*-}
active_tag=${active_name%-*}
if [[ "$active_tag" =~ $candidate_pattern ]]; then
    version_is_newer "$tag" "$active_tag" || exit 0
fi
git -C source cat-file -e "$revision:ops/staging/compose.yml" || exit 0

# The tag push must pass CI for the exact commit it points to.
result=$(curl --fail --silent --show-error --max-time 20 \
    "https://api.github.com/repos/batuhanynr/GTU-ITS/actions/workflows/ci.yml/runs?branch=$tag&event=push&head_sha=$revision&per_page=1" |
    jq -r --arg sha "$revision" --arg tag "$tag" \
        '.workflow_runs[0] | if .head_branch == $tag and .head_sha == $sha and .status == "completed" then .conclusion else "pending" end')
if [[ "$result" != success ]]; then
    printf 'Skipping %s (%s, CI: %s)\n' "$tag" "$revision" "$result"
    exit 0
fi

api_image() {
    local release=$1 name=${1##*/}
    if [[ -f "$release/gtu-release.json" ]]; then
        manifest_image "${name%-*}" "${name##*-}" < "$release/gtu-release.json"
    else
        printf 'gtu-its-staging-api:%s\n' "${name##*-}"
    fi
}

compose() {
    local release=$1
    shift
    local name=${release##*/}
    local image
    image=$(api_image "$release") || return
    REVISION=${name##*-} API_IMAGE=$image docker compose --project-name gtu-its-staging --env-file "$HOME/staging.env" \
        --file "$HOME/$release/ops/staging/compose.yml" "$@"
}

candidate="releases/$tag-$revision"
manifest=$(release_manifest "$tag" true)
image=$(manifest_image "$tag" "$revision" <<< "$manifest")
pull_release_image "$image" "$revision"

mkdir -p "$candidate"
git -C source archive "$revision" ops/staging frontend-new/nginx.staging.conf |
    tar --same-permissions -x -C "$candidate"
unpack_frontend "$image" "$candidate/frontend"
printf '%s\n' "$manifest" > "$candidate/gtu-release.json"
chmod 644 "$candidate/gtu-release.json"

# Check again before switching containers.
updated_selection=$(latest_candidate)
[[ "$selection" == "$updated_selection" ]] || exit 0

compose "$candidate" up --detach --wait --wait-timeout 90 db
compose "$candidate" run --rm --no-deps api ./node_modules/.bin/prisma migrate deploy
if ! compose "$candidate" up --detach --no-build --wait --wait-timeout 90 api web ||
   ! curl --fail --silent --show-error --retry 6 --retry-all-errors --retry-delay 1 --max-time 5 \
       http://127.0.0.1:18126/api/health | jq -e '.status == "ok"' >/dev/null ||
   ! curl --fail --silent --show-error --max-time 5 http://127.0.0.1:18126/ >/dev/null; then
    if [[ -n "$active" ]]; then
        compose "$active" up --detach --no-build --wait --wait-timeout 90 api web
    else
        compose "$candidate" stop api web
    fi
    exit 1
fi

ln -sfn "$candidate" .current-next
mv -Tf .current-next current
printf 'Deployed %s (%s) to staging\n' "$tag" "$revision"

# Keep the active and previous releases on this dedicated daemon.
previous_image=$(api_image "$active")
for release in releases/*; do
    [[ "$release" == "$candidate" || "$release" == "$active" ]] && continue
    name=${release##*/}
    image_revision=${name##*-}
    [[ "$image_revision" =~ ^[0-9a-f]{40}$ ]] || continue
    [[ "$name" == "$image_revision" || "${name%-*}" =~ $candidate_pattern ]] || continue
    stale_image=$(api_image "$release")
    if [[ "$stale_image" != "$image" && "$stale_image" != "$previous_image" ]]; then
        docker image rm "$stale_image" >/dev/null 2>&1 || true
    fi
    if [[ "$image_revision" != "$active_revision" ]]; then
        docker image rm "gtu-its-staging-web:$image_revision" >/dev/null 2>&1 || true
    fi
    rm -rf -- "$release"
done
