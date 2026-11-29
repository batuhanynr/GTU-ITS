#!/usr/bin/env bash

release_repo=batuhanynr/GTU-ITS
registry_image=ghcr.io/batuhanynr/gtu-its
stable_pattern='^v(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$'
candidate_pattern="${stable_pattern%\$}"'-rc\.[1-9][0-9]*$'
commit_pattern='^[0-9a-f]{40}$'
image_pattern='^ghcr\.io/batuhanynr/gtu-its@sha256:[0-9a-f]{64}$'

release_get() {
    curl --fail --silent --show-error --location --proto '=https' --proto-redir '=https' --max-time 30 "$1"
}

release_manifest() {
    local tag=$1 prerelease=$2 metadata
    metadata=$(release_get "https://api.github.com/repos/$release_repo/releases/tags/$tag") || return
    jq -e --arg tag "$tag" --argjson pre "$prerelease" '
        .tag_name == $tag and .draft == false and .prerelease == $pre and
        .immutable == true and .author.login == "github-actions[bot]" and
        any(.assets[]; .name == "gtu-release.json" and .state == "uploaded")
    ' <<< "$metadata" >/dev/null || return
    release_get "https://github.com/$release_repo/releases/download/$tag/gtu-release.json"
}

manifest_image() {
    jq -er --arg tag "$1" --arg commit "$2" --arg pattern "$image_pattern" '
        select(.schema == 1 and .tag == $tag and .commit == $commit)
        | .image | select(type == "string" and test($pattern))
    '
}

verify_release_signature() (
    set -e
    local tag=$1 public_key=$2 proof
    proof=$(mktemp -d)
    trap 'rm -rf -- "$proof"' EXIT
    cat > "$proof/manifest"
    release_get "https://github.com/$release_repo/releases/download/$tag/gtu-release.sig" > "$proof/signature"
    openssl pkeyutl -verify -pubin -inkey "$public_key" -rawin \
        -in "$proof/manifest" -sigfile "$proof/signature" >/dev/null
)

version_is_newer() {
    [[ "$1" != "$2" && "$(printf '%s\n' "$2" "$1" | sort -V | tail -n 1)" == "$1" ]]
}

unpack_frontend() (
    set -e
    local image=$1 destination=$2 container
    container=$(docker create "$image")
    trap 'docker rm "$container" >/dev/null' EXIT
    mkdir -p "$destination"
    docker cp "$container:/app/frontend/." "$destination/"
    chmod 755 "$destination"
    test -s "$destination/index.html"
)

pull_release_image() {
    local image=$1 commit=$2
    docker pull "$image" &&
        [[ "$(docker image inspect --format '{{index .Config.Labels "org.opencontainers.image.revision"}}' "$image")" == "$commit" ]]
}
