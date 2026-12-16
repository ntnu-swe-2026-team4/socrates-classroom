set -eu

: "${GITHUB_OUTPUT:?GITHUB_OUTPUT is required}"

server=true
web=true
e2e=true

if [ "${EVENT_NAME:-}" = "pull_request" ] && [ "${FORCE_INPUT:-false}" != "true" ]; then
  if ! changed="$(git diff --name-only "origin/${BASE_REF:?BASE_REF is required}...${PR_SHA:?PR_SHA is required}" 2>/dev/null)"; then
    echo "git diff against origin/${BASE_REF} failed; running every runtime job" >&2
    changed=""
  fi
  echo "Changed paths:" >&2
  echo "$changed" >&2
  non_runtime_re='^(docs/|README\.md|CONTRIBUTING\.md|\.github/(PULL_REQUEST_TEMPLATE\.md|pull_request_template\.md|ISSUE_TEMPLATE/|CODEOWNERS)|\.agents/skills/|(.*/)?AGENTS\.md$)'
  server_unaffected_re='^(apps/web/|docs/|README\.md)'
  if [ -n "$changed" ]; then
    if ! printf '%s\n' "$changed" | grep -qvE "$non_runtime_re"; then
      server=false
      web=false
      e2e=false
    elif ! printf '%s\n' "$changed" | grep -qvE "$server_unaffected_re"; then
      server=false
    fi
  fi
fi

{
  echo "server=$server"
  echo "web=$web"
  echo "e2e=$e2e"
} >> "$GITHUB_OUTPUT"
