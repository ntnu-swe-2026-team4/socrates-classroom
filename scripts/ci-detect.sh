set -eu

: "${GITHUB_OUTPUT:?GITHUB_OUTPUT is required}"

server=true
web=true
e2e=true
formal=true
full_e2e=true

if [ "${EVENT_NAME:-}" = "pull_request" ] && [ "${FORCE_INPUT:-false}" != "true" ]; then
  if ! changed="$(git diff --name-only "origin/${BASE_REF:?BASE_REF is required}...${PR_SHA:?PR_SHA is required}" 2>/dev/null)"; then
    echo "git diff against origin/${BASE_REF} failed; running every runtime job with the full e2e matrix" >&2
    changed=""
  fi
  echo "Changed paths:" >&2
  echo "$changed" >&2
  non_runtime_re='^(docs/|README\.md|CONTRIBUTING\.md|\.github/(PULL_REQUEST_TEMPLATE\.md|pull_request_template\.md|ISSUE_TEMPLATE/|CODEOWNERS)|\.agents/skills/|(.*/)?AGENTS\.md$|scripts/check-formal[^/]*$)'
  server_unaffected_re='^(apps/web/|docs/|README\.md|\.agents/skills/|(.*/)?AGENTS\.md$|scripts/check-formal[^/]*$)'
  formal_re='^(\.agents/skills/verify-[^/]+/|scripts/check-formal[^/]*|packages/gateway/src/routing-ledger\.ts|packages/gateway/src/credentials\.ts|packages/gateway/src/gateway/(ledger|router)\.ts|packages/gateway/src/endpoint/adapter\.ts|packages/classroom/src/orpc/activity\.ts|packages/classroom/src/report[^/]*|\.github/workflows/ci\.yml$)'
  if [ -n "$changed" ]; then
    full_e2e=false
    if printf '%s\n' "$changed" | grep -qE "$formal_re"; then
      formal=true
    else
      formal=false
    fi
    if ! printf '%s\n' "$changed" | grep -qvE "$non_runtime_re"; then
      server=false
      web=false
      e2e=false
    elif ! printf '%s\n' "$changed" | grep -qvE "$server_unaffected_re"; then
      server=false
    fi
  fi
fi

if [ "$full_e2e" = "true" ]; then
  e2e_matrix='{"include":['
  e2e_matrix+='{"browser":"chromium","shard":1,"total":3},'
  e2e_matrix+='{"browser":"chromium","shard":2,"total":3},'
  e2e_matrix+='{"browser":"chromium","shard":3,"total":3},'
  e2e_matrix+='{"browser":"firefox","shard":1,"total":3},'
  e2e_matrix+='{"browser":"firefox","shard":2,"total":3},'
  e2e_matrix+='{"browser":"firefox","shard":3,"total":3},'
  e2e_matrix+='{"browser":"webkit","shard":1,"total":4},'
  e2e_matrix+='{"browser":"webkit","shard":2,"total":4},'
  e2e_matrix+='{"browser":"webkit","shard":3,"total":4},'
  e2e_matrix+='{"browser":"webkit","shard":4,"total":4}'
  e2e_matrix+=']}'
else
  e2e_matrix='{"include":['
  e2e_matrix+='{"browser":"chromium","shard":1,"total":2},'
  e2e_matrix+='{"browser":"chromium","shard":2,"total":2}'
  e2e_matrix+=']}'
fi

{
  echo "server=$server"
  echo "web=$web"
  echo "e2e=$e2e"
  echo "formal=$formal"
  echo "e2e_matrix=$e2e_matrix"
} >> "$GITHUB_OUTPUT"
