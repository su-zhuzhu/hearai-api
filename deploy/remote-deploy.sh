#!/usr/bin/env bash
# 在 ECS 上由 GitHub Actions 通过 SSH 调用,不建议日常手动执行(手动请直接用 pm2)
set -euo pipefail

APP_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$APP_DIR"

# ---- 1. 依赖:仅当 package-lock.json 变化时才 npm ci ----
# 注意:用完整 npm ci(含 devDependencies),因为 prisma CLI 在 devDeps 里,
# migrate deploy 加载 prisma.config.ts 也依赖它
LOCK_FILE=".deploy/lock_hash"
LOCK_CUR="$(sha256sum package-lock.json | awk '{print $1}')"
if [ ! -f "$LOCK_FILE" ] || [ "$(cat "$LOCK_FILE")" != "$LOCK_CUR" ]; then
  echo "==> package-lock.json changed, running npm ci"
  npm ci
  mkdir -p .deploy
  echo "$LOCK_CUR" > "$LOCK_FILE"
else
  echo "==> lockfile unchanged, skip npm ci"
fi

# ---- 2. 数据库迁移 ----
echo "==> prisma migrate deploy"
npx prisma migrate deploy

# ---- 3. pm2 启动 / 平滑重启 ----
echo "==> pm2 startOrRestart"
pm2 startOrRestart ecosystem.config.js
pm2 save || true
pm2 list

echo "==> deploy done: $(date)"
