#!/usr/bin/env bash
set -euo pipefail
release_dir=$(dirname "$0")
source "$release_dir/common.sh"

[[ "${GITHUB_REF:?}" == refs/heads/main ]] || exit 1
commit=${GITHUB_SHA:?}
release_pr=$(gh api "repos/$release_repo/commits/$commit/pulls" |
    jq -c --arg commit "$commit" --arg repo "$release_repo" '
        first(.[] | select(.merged_at != null and .merge_commit_sha == $commit and
            .base.ref == "main" and .head.repo.full_name == $repo and
            (.head.ref | startswith("release/")))) // empty
    ')
[[ -n "$release_pr" ]] || exit 0
candidate=$(jq -r '.head.ref | sub("^release/"; "")' <<< "$release_pr")
[[ "$candidate" =~ $candidate_pattern ]] || exit 1
tag=${candidate%-rc.*}
state=$(gh release view "$tag" --json isDraft --jq .isDraft 2>/dev/null || true)
if [[ "$state" == false ]]; then
    manifest=$(release_manifest "$tag" false)
    verify_release_signature "$tag" "$release_dir/release.pub" <<< "$manifest"
    manifest_image "$tag" "$commit" <<< "$manifest" >/dev/null
    exit 0
fi

candidate_manifest=$("$release_dir/verify-candidate.sh" "$candidate" "$commit")
candidate_commit=$(jq -er .commit <<< "$candidate_manifest")
if [[ "$(jq -r '.head.sha' <<< "$release_pr")" != "$candidate_commit" ]]; then
    echo "The release PR must start from $candidate." >&2
    exit 1
fi

versions=$(gh api --paginate "repos/$release_repo/releases?per_page=100" | jq -r --arg pattern "$stable_pattern" '
    .[] | select(.prerelease == false and .draft == false and .immutable == true and
        .author.login == "github-actions[bot]") | .tag_name | select(test($pattern))
')
latest=$(printf '%s\n' "$versions" | sort -V | tail -n 1)
if [[ -n "$latest" ]] && ! version_is_newer "$tag" "$latest"; then
    echo "$tag must be newer than $latest." >&2
    exit 1
fi

bundle=$(mktemp -d)
trap 'rm -rf -- "$bundle"' EXIT
jq --arg tag "$tag" --arg commit "$commit" '
    . + {candidate: .tag, source_commit: .commit, tag: $tag, commit: $commit}
' <<< "$candidate_manifest" > "$bundle/gtu-release.json"
(
    umask 077
    printf '%s\n' "${RELEASE_SIGNING_KEY:?Missing production signing key}" > "$bundle/key.pem"
    openssl pkeyutl -sign -inkey "$bundle/key.pem" -rawin \
        -in "$bundle/gtu-release.json" -out "$bundle/gtu-release.sig"
    unlink "$bundle/key.pem"
)
openssl pkeyutl -verify -pubin -inkey "$release_dir/release.pub" -rawin \
    -in "$bundle/gtu-release.json" -sigfile "$bundle/gtu-release.sig" >/dev/null

existing_ref=$(git ls-remote --refs origin "refs/tags/$tag")
if [[ -n "$existing_ref" ]]; then
    git fetch --no-tags origin "refs/tags/$tag:refs/tags/$tag"
    [[ "$(git rev-parse "refs/tags/$tag^{commit}")" == "$commit" ]] || exit 1
else
    gh api --method POST "repos/$release_repo/git/refs" -f "ref=refs/tags/$tag" -f "sha=$commit" >/dev/null
fi

if [[ "$state" == true ]]; then
    gh release upload "$tag" "$bundle/gtu-release.json" "$bundle/gtu-release.sig" --clobber
    gh release edit "$tag" --draft=false --latest
else
    gh release create "$tag" "$bundle/gtu-release.json" "$bundle/gtu-release.sig" --verify-tag --latest \
        --title "$tag" --notes "Approved candidate $candidate from $candidate_commit."
fi
