#!/usr/bin/env bash
# diagnose-worker-timeout.sh
# Claude Code "Worker did not become ready within 15 seconds" エラーの診断・修復スクリプト
#
# 使用方法:
#   bash scripts/diagnose-worker-timeout.sh        # 診断のみ
#   bash scripts/diagnose-worker-timeout.sh --fix  # 診断＋自動修復

set -euo pipefail

WORKER_PORT=37777
FIX_MODE=false

# --- 引数パース ---
for arg in "$@"; do
  [[ "$arg" == "--fix" ]] && FIX_MODE=true
done

# --- カラー出力 ---
RED='\033[0;31m'; YELLOW='\033[1;33m'; GREEN='\033[0;32m'; NC='\033[0m'
info()  { echo -e "${GREEN}[INFO]${NC}  $*"; }
warn()  { echo -e "${YELLOW}[WARN]${NC}  $*"; }
error() { echo -e "${RED}[ERROR]${NC} $*"; }

echo "============================================"
echo " Claude Code Worker Timeout 診価・修復"
echo "============================================"
echo

# --- 1. ポート使用状況チェック ---
info "ポート ${WORKER_PORT} の使用プロセスを確認..."
OCCUPIED=false
if command -v ss &>/dev/null; then
  PROC_INFO=$(ss -tlnp | grep ":${WORKER_PORT} " || true)
elif command -v netstat &>/dev/null; then
  PROC_INFO=$(netstat -tlnp 2>/dev/null | grep ":${WORKER_PORT} " || true)
else
  warn "ss・netstat がインストールされていません。手動確認が必要です。"
  PROC_INFO=""
fi

if [[ -n "$PROC_INFO" ]]; then
  OCCUPIED=true
  error "ポート ${WORKER_PORT} が使用されています:"
  echo "  ${PROC_INFO}"

  # PID を抽出（Linux ss/netstat の一般的な出力フォーマット対応）
  PID=$(echo "$PROC_INFO" | grep -oP 'users:\(\("\K[^"]+|(?:LISTEN\s+)\K[0-9]+' | head -1)
  if [[ -z "$PID" ]]; then
    PID=$(echo "$PROC_INFO" | awk '{print $NF}' | grep -oP '[0-9]+' | head -1)
  fi

  if [[ -n "$PID" && "$FIX_MODE" == true ]]; then
    warn "プロセス PID=${PID} を終了しています..."
    if kill -0 "$PID" 2>/dev/null; then
      kill -TERM "$PID"
      sleep 1
      if kill -0 "$PID" 2>/dev/null; then
        kill -9 "$PID"
        warn "SIGKILL で強制終了: PID=${PID}"
      else
        info "SIGTERM で正常終了: PID=${PID}"
      fi
    fi
  elif [[ "$FIX_MODE" != true ]]; then
    warn "--fix フラグを付けて実行すると自動終了します"
  fi
else
  info "ポート ${WORKER_PORT} は空き状態です"
fi

# --- 2. Claude Code キャッシュの検査・クリア ---
echo
info "Claude Code キャッシュを検査..."

CLAUDE_DIRS=()
for d in "${HOME}/.claude" "/home/claude/.claude"; do
  [[ -d "$d" ]] && CLAUDE_DIRS+=("$d")
done

STALE_FILES=()
for d in "${CLAUDE_DIRS[@]:-}"; do
  [[ -z "$d" ]] && continue
  while IFS= read -r -d '' f; do
    STALE_FILES+=("$f")
  done < <(find "$d" -maxdepth 2 \( \
    -name "*.lock" -o -name "*.sock" -o \
    -name "*worker*" -o -name "*${WORKER_PORT}*" \
  \) -print0 2>/dev/null)
done

# /tmp 以下も検査
while IFS= read -r -d '' f; do
  STALE_FILES+=("$f")
done < <(find /tmp -maxdepth 2 \( \
  -name "*claude*worker*" -o -name "*${WORKER_PORT}*" \
\) -print0 2>/dev/null)

if [[ ${#STALE_FILES[@]} -gt 0 ]]; then
  warn "残骸ファイルが見つかりました:"
  printf '  %s\n' "${STALE_FILES[@]}"
  if [[ "$FIX_MODE" == true ]]; then
    info "残骸ファイルを削除しています..."
    rm -f "${STALE_FILES[@]}"
    info "削除完了"
  else
    warn "--fix フラグを付けて実行すると自動削除します"
  fi
else
  info "残骸ファイルは見つかりません"
fi

# --- 3. Claude Code キャッシュディレクトリのクリア ---
if [[ "$FIX_MODE" == true ]]; then
  echo
  info "Claude Code キャッシュをクリアしています..."
  for d in "${CLAUDE_DIRS[@]:-}"; do
    [[ -z "$d" ]] && continue
    for subdir in statsig plans shell-snapshots; do
      [[ -d "${d}/${subdir}" ]] && rm -rf "${d}/${subdir}/"* 2>/dev/null && info "  クリア: ${d}/${subdir}/"
    done
  done
  # stale 診断ログの削除（現在のセッションログは残す）
  find /tmp -maxdepth 1 -name "claude-code-*.diag.log" -delete 2>/dev/null
  info "キャッシュクリア完了"
fi

# --- 4. 最終確認 ---
echo
echo "============================================"
if [[ "$OCCUPIED" == false ]] || [[ "$FIX_MODE" == true ]]; then
  # 再確認
  STILL_OCCUPIED=false
  if command -v ss &>/dev/null; then
    [[ -n "$(ss -tlnp | grep ":${WORKER_PORT} " || true)" ]] && STILL_OCCUPIED=true
  fi
  if [[ "$STILL_OCCUPIED" == false ]]; then
    info "ポート ${WORKER_PORT} は空き状態です。Claude Code を起動できます"
    info "コマンド: claude"
  else
    error "ポート ${WORKER_PORT} がまだ使用されています。手動で確認してください"
  fi
else
  warn "修復は実行されていません。--fix フラグで再実行してください"
fi
echo "============================================"
