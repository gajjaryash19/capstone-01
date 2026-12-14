#!/bin/sh
set -eu

ENV_FILE="/usr/share/nginx/html/env-config.js"

escape_js() {
  printf '%s' "$1" | tr -d '\r\n' | sed 's/\\/\\\\/g; s/"/\\"/g'
}

has_value=0
for var_name in \
  VITE_API_BASE_URL \
  VITE_SUPABASE_URL \
  VITE_SUPABASE_PUBLISHABLE_KEY \
  VITE_SUPABASE_ANON_KEY \
  VYORA_PROD
do
  eval "var_val=\${$var_name:-}"
  if [ -n "$var_val" ]; then
    has_value=1
    break
  fi
done

if [ "$has_value" -eq 0 ]; then
  exit 0
fi

{
  printf 'globalThis.__VYORA_ENV__ = {\n'
  if [ -n "${VITE_API_BASE_URL:-}" ]; then
    printf '  "VITE_API_BASE_URL": "%s",\n' "$(escape_js "$VITE_API_BASE_URL")"
  fi
  if [ -n "${VITE_SUPABASE_URL:-}" ]; then
    printf '  "VITE_SUPABASE_URL": "%s",\n' "$(escape_js "$VITE_SUPABASE_URL")"
  fi
  if [ -n "${VITE_SUPABASE_PUBLISHABLE_KEY:-}" ]; then
    printf '  "VITE_SUPABASE_PUBLISHABLE_KEY": "%s",\n' "$(escape_js "$VITE_SUPABASE_PUBLISHABLE_KEY")"
  fi
  if [ -n "${VITE_SUPABASE_ANON_KEY:-}" ]; then
    printf '  "VITE_SUPABASE_ANON_KEY": "%s",\n' "$(escape_js "$VITE_SUPABASE_ANON_KEY")"
  fi
  if [ -n "${VYORA_PROD:-}" ]; then
    if [ "$VYORA_PROD" = "true" ] || [ "$VYORA_PROD" = "1" ]; then
      printf '  "PROD": true\n'
    else
      printf '  "PROD": false\n'
    fi
  fi
  printf '};\n'
} > "$ENV_FILE"
