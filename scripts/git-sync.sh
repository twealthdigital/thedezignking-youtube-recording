#!/usr/bin/env bash
# Pull & push workflow helper for origin/main with automatic pre-push video compression.
#
# Usage:
#   scripts/git-sync.sh pull                   # Pull latest main cleanly (rebase + autostash)
#   scripts/git-sync.sh push ["commit msg"]    # Compress videos, commit changes, rebase & push to main
#   scripts/git-sync.sh auth [TOKEN]           # Save GitHub PAT in ~/.git-credentials (never in repo)
#
# You can also pass GITHUB_TOKEN in the environment:
#   GITHUB_TOKEN=github_pat_... scripts/git-sync.sh push "Add class 1 part 2"

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT_DIR"

# Always enable versioned git hooks (.githooks/pre-push)
git config --local core.hooksPath .githooks

CMD="${1:-help}"
shift || true

run_git_with_auth() {
  if [ -n "${GITHUB_TOKEN:-}" ]; then
    local askpass
    askpass=$(mktemp /tmp/git_askpass.XXXXXX)
    cat > "$askpass" <<'EOF'
#!/usr/bin/env sh
case "$1" in
  *Username*) printf 'x-access-token\n' ;;
  *Password*) printf '%s\n' "$GITHUB_TOKEN" ;;
esac
EOF
    chmod 700 "$askpass"
    GIT_TERMINAL_PROMPT=0 GIT_ASKPASS="$askpass" git "$@"
    local rc=$?
    rm -f "$askpass"
    return $rc
  else
    git "$@"
  fi
}

case "$CMD" in
  auth)
    TOKEN="${1:-${GITHUB_TOKEN:-}}"
    if [ -z "$TOKEN" ]; then
      printf "Enter GitHub Personal Access Token: " >&2
      read -rs TOKEN
      echo "" >&2
    fi
    if [ -z "$TOKEN" ]; then
      echo "Error: token is required." >&2
      exit 1
    fi
    CRED_FILE="${HOME}/.git-credentials"
    touch "$CRED_FILE"
    chmod 600 "$CRED_FILE"
    grep -v 'github.com$' "$CRED_FILE" > "${CRED_FILE}.tmp" || true
    printf 'https://x-access-token:%s@github.com\n' "$TOKEN" >> "${CRED_FILE}.tmp"
    mv "${CRED_FILE}.tmp" "$CRED_FILE"
    chmod 600 "$CRED_FILE"
    git config --local credential.helper "store --file=$CRED_FILE"
    echo "Git credentials stored in $CRED_FILE (outside repository)."
    ;;

  pull)
    echo "Pulling latest origin/main..."
    run_git_with_auth pull --rebase --autostash origin main
    ;;

  push)
    MSG="${1:-Update class recordings}"
    echo "Checking and compressing oversized videos before commit/push..."
    bash "$ROOT_DIR/scripts/compress-video.sh"

    if [ -n "$(git status --porcelain)" ]; then
      git add -A
      git commit -m "$MSG"
    else
      echo "No uncommitted changes; checking existing commits to push..."
    fi

    echo "Syncing with origin/main..."
    run_git_with_auth pull --rebase origin main
    echo "Pushing to origin/main..."
    run_git_with_auth push origin main
    ;;

  *)
    sed -n '2,10p' "$0" | sed 's/^# \{0,1\}//'
    exit 0
    ;;
esac
