#!/usr/bin/env bash
# Fails unless the release tag still points at the commit this run is for.
# A re-run, or a run still in flight when the tag was moved, keeps the old
# GITHUB_SHA; it must not publish or release the old commit.
set -euo pipefail

tag="refs/tags/$GITHUB_REF_NAME"
remote=$(git ls-remote origin "$tag" "$tag^{}")
# Annotated tags list the peeled commit as "<tag>^{}"; lightweight ones don't
target=$(awk -v t="$tag^{}" '$2 == t { print $1 }' <<<"$remote")
[ -n "$target" ] || target=$(awk -v t="$tag" '$2 == t { print $1 }' <<<"$remote")

if [ -z "$target" ]; then
  echo "::error::Tag $GITHUB_REF_NAME no longer exists on origin"
  exit 1
fi
if [ "$target" != "$GITHUB_SHA" ]; then
  echo "::error::Tag $GITHUB_REF_NAME now points to $target, but this run is for $GITHUB_SHA. Don't re-run this run; use the run started by the tag move."
  exit 1
fi
echo "Tag $GITHUB_REF_NAME points to $GITHUB_SHA"
