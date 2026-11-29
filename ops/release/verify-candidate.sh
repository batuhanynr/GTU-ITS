#!/usr/bin/env bash
set -euo pipefail
source "$(dirname "$0")/common.sh"

tag=${1:?Pass the candidate tag}
commit=${2:?Pass the release commit}
head=${3:?Pass the release branch commit}
[[ "$tag" =~ $candidate_pattern && "$commit" =~ $commit_pattern ]] || exit 1
git fetch --no-tags origin "refs/tags/$tag:refs/tags/$tag"
candidate_commit=$(git rev-parse "refs/tags/$tag^{commit}")
if [[ "$head" != "$candidate_commit" ]]; then
    echo "The release PR must start from $tag." >&2
    exit 1
fi
if [[ "$(git rev-parse "$candidate_commit^{tree}")" != "$(git rev-parse "$commit^{tree}")" ]]; then
    echo "The release tree differs from $tag. Cut a new candidate." >&2
    exit 1
fi

manifest=$(release_manifest "$tag" true)
manifest_image "$tag" "$candidate_commit" <<< "$manifest" >/dev/null
deployed=$(release_get https://gtu-its.com.tr/gtu-release.json)
if [[ "$deployed" != "$manifest" ]]; then
    echo "Staging must be running $tag before promotion." >&2
    exit 1
fi
release_get https://gtu-its.com.tr/api/health | jq -e '.status == "ok"' >/dev/null
printf '%s\n' "$manifest"
