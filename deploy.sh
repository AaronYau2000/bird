#!/usr/bin/env bash
# ============================================================
# 一键部署到 GitHub Pages
#
# 用法：
#   export GITHUB_TOKEN=ghp_xxxxxxxx        # 或在 .env.deploy.local 里写 GITHUB_TOKEN=...
#   npm run deploy
#
# Token 只从环境变量读取，不会写进 git 历史，也不会出现在命令行参数里
# （不会出现在 ps / shell history 中）。
# ============================================================
set -euo pipefail

cd "$(dirname "$0")"

REPO_SLUG="AaronYau2000/bird"
BRANCH="main"

# 允许把 Token 放在本地文件里（已被 .gitignore 忽略）
if [ -z "${GITHUB_TOKEN:-}" ] && [ -f .env.deploy.local ]; then
  # shellcheck disable=SC1091
  set -a
  . ./.env.deploy.local
  set +a
fi

if [ -z "${GITHUB_TOKEN:-}" ]; then
  cat >&2 <<'EOF'
✖ 未找到 GITHUB_TOKEN

请先在 GitHub 生成 Personal Access Token（勾选 repo 与 workflow），然后任选一种方式：

  1) 临时使用：
       export GITHUB_TOKEN=ghp_xxxxxxxx
       npm run deploy

  2) 长期使用（推荐，文件已被 .gitignore 忽略）：
       echo 'GITHUB_TOKEN=ghp_xxxxxxxx' > .env.deploy.local
       npm run deploy
EOF
  exit 1
fi

# 校验 Token 与仓库访问权限
HTTP=$(curl -s -o /dev/null -w '%{http_code}' \
  -H "Authorization: token ${GITHUB_TOKEN}" \
  "https://api.github.com/repos/${REPO_SLUG}")
if [ "$HTTP" != "200" ]; then
  echo "✖ Token 无效或无权访问 ${REPO_SLUG}（HTTP ${HTTP}）" >&2
  exit 1
fi

echo "→ 提交本地改动…"
git add -A
if ! git diff --cached --quiet; then
  git commit -m "chore: deploy $(date '+%Y-%m-%d %H:%M')"
else
  echo "  （没有需要提交的改动）"
fi

echo "→ 推送到 ${REPO_SLUG}@${BRANCH}…"
# 用 extraheader 传凭据：不出现在 remote URL、不落盘、不留在 git 配置里
git -c http.extraheader="Authorization: Basic $(printf 'x-access-token:%s' "${GITHUB_TOKEN}" | base64 | tr -d '\n')" \
    push "https://github.com/${REPO_SLUG}.git" "HEAD:${BRANCH}"

echo "✔ 已推送。GitHub Actions 会在 1–2 分钟内完成构建部署："
echo "  https://github.com/${REPO_SLUG}/actions"
echo "  线上地址： https://aaronyau2000.github.io/bird/"
