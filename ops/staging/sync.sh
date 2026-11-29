#!/usr/bin/env bash
set -Eeuo pipefail
umask 077
cd "$HOME"
exec 9>.deploy-lock
flock -n 9 || exit 0

tag_pattern='^v(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)-rc\.[1-9][0-9]*$'

latest_candidate() {
    local tag revision
    git -C source fetch --quiet --prune --no-tags origin \
        refs/heads/staging:refs/remotes/origin/staging 'refs/tags/v*:refs/tags/v*' || return 1
    while IFS= read -r tag; do
        [[ "$tag" =~ $tag_pattern ]] || continue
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
if [[ "$active_tag" =~ $tag_pattern ]]; then
    [[ "$active_tag" != "$tag" ]] || exit 0
    [[ "$(printf '%s\n' "$active_tag" "$tag" | sort -V | tail -n 1)" == "$tag" ]] || exit 0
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

compose() {
    local release=$1
    shift
    local name=${release##*/}
    REVISION=${name##*-} docker compose --project-name gtu-its-staging --env-file "$HOME/staging.env" \
        --file "$HOME/$release/ops/staging/compose.yml" "$@"
}

candidate="releases/$tag-$revision"
mkdir -p "$candidate"
# Keep checked-in modes so the non-root API process can read its files.
git -C source archive "$revision" | tar --same-permissions -x -C "$candidate"
# Build one image at a time within the staging account's memory limit.
compose "$candidate" build api
compose "$candidate" build web

# A newer release candidate may have arrived during the build.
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
for release in releases/*; do
    [[ "$release" == "$candidate" || "$release" == "$active" ]] && continue
    name=${release##*/}
    image_revision=${name##*-}
    [[ "$image_revision" =~ ^[0-9a-f]{40}$ ]] || continue
    [[ "$name" == "$image_revision" || "${name%-*}" =~ $tag_pattern ]] || continue
    if [[ "$image_revision" != "$revision" && "$image_revision" != "$active_revision" ]]; then
        docker image rm "gtu-its-staging-api:$image_revision" "gtu-its-staging-web:$image_revision" >/dev/null 2>&1 || true
    fi
    rm -rf -- "$release"
done
docker builder prune --filter until=168h --force >/dev/null
