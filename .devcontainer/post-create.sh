#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."

DEV_DSN='postgresql://postgres:rcfisawesome@db:5432/postgres'

# Windows/macOS bind mounts arrive with a uid git won't accept as the owner.
git config --global --add safe.directory "$PWD" || true

# .env.local outranks .env, so don't write a second file saying otherwise.
if [ ! -f .env ] && [ ! -f .env.local ]; then
  secret="$(node -e 'console.log(require("crypto").randomBytes(32).toString("base64"))')"
  sed -E \
    -e "s#^DATABASE_URL=.*#DATABASE_URL=\"${DEV_DSN}\"#" \
    -e "s#^BETTER_AUTH_SECRET=.*#BETTER_AUTH_SECRET=\"${secret}\"#" \
    .env.example > .env
  echo "==> wrote .env from .env.example (compose db, fresh BETTER_AUTH_SECRET)"
fi

echo "==> installing dependencies"
bun install --frozen-lockfile

echo "==> migrating postgres"
bun run db:migrate

cat <<'EOF'

Ready.

  bun dev              http://localhost:3000
  bun run db:studio    https://local.drizzle.studio
  bun run test         vitest ("bun test" is Bun's own runner)

Seed the database with sample filters if you want some:

  bun run db:seed

EOF
