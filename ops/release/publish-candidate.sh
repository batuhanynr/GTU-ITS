#!/usr/bin/env bash
set -euo pipefail
source "$(dirname "$0")/common.sh"

tag=${GITHUB_REF_NAME:?}
commit=${GITHUB_SHA:?}
[[ "$tag" =~ $candidate_pattern && "$commit" =~ $commit_pattern ]] || exit 1
git fetch --no-tags origin refs/heads/staging:refs/remotes/origin/staging
git merge-base --is-ancestor "$commit" refs/remotes/origin/staging

state=$(gh release view "$tag" --json isDraft --jq .isDraft 2>/dev/null || true)
if [[ "$state" == false ]]; then
    release_manifest "$tag" true | manifest_image "$tag" "$commit" >/dev/null
    exit 0
fi

test -s backend/.release-frontend/index.html
bundle=$(mktemp -d)
printf '%s' "$GH_TOKEN" | docker login ghcr.io -u "$GITHUB_ACTOR" --password-stdin
docker buildx create --driver docker-container --use
docker buildx build --platform linux/amd64,linux/arm64 --target release \
    --label "org.opencontainers.image.source=https://github.com/$release_repo" \
    --label "org.opencontainers.image.revision=$commit" \
    --tag "$registry_image:$tag" --metadata-file "$bundle/build.json" --push backend

digest=$(jq -er '."containerimage.digest" | select(test("^sha256:[0-9a-f]{64}$"))' "$bundle/build.json")
jq -n --arg tag "$tag" --arg commit "$commit" --arg image "$registry_image@$digest" \
    '{schema: 1, tag: $tag, commit: $commit, image: $image}' > "$bundle/gtu-release.json"

if [[ "$state" == true ]]; then
    gh release upload "$tag" "$bundle/gtu-release.json" --clobber
    gh release edit "$tag" --draft=false --prerelease
else
    gh release create "$tag" "$bundle/gtu-release.json" --verify-tag --prerelease \
        --title "$tag" --notes "Release candidate built from $commit."
fi
