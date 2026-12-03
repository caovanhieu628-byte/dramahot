#!/usr/bin/env bash
# DramaHOT 内网穿透：把本机的 3000 端口映射到公网地址。
#
# 为什么用它：公司防火墙拦的是「外面连进来」，但「本机连出去」是通的
# （实测 Cloudflare/ngrok 被封，localhost.run 与 pinggy 可达）。
# 通过 SSH 反向隧道，公网用户就能访问到你本机跑的完整站点——
# 不需要买服务器、不用改一行代码、数据库还是本机那个。
#
# 用法：
#   bash scripts/tunnel.sh            # 默认用 pinggy（速度更快）
#   bash scripts/tunnel.sh lhr        # 改用 localhost.run
#
# 注意：
#   1. 隧道活着，链接才有效；退出脚本链接即失效。
#   2. 免费版地址是随机分配的，重开会变；付费才有固定域名。
#   3. 本机的 Web/API/PostgreSQL 必须都在运行，否则公网打开是 502。

set -u

MODE="${1:-pinggy}"
LOCAL="127.0.0.1:3000"

echo "== DramaHOT 隧道 =="
echo "本地目标: http://$LOCAL"

# 先确认本机站点在跑，不然隧道建了也是 502
if ! curl -s -o /dev/null --max-time 5 "http://$LOCAL/"; then
  echo "[错误] 本机 http://$LOCAL 没有响应。"
  echo "       请先启动 PostgreSQL、API 和 Web 三个服务再建隧道。"
  exit 1
fi
echo "本机站点 OK，开始建立隧道..."

SSH_OPTS=(
  -o StrictHostKeyChecking=no
  -o UserKnownHostsFile=/dev/null
  -o ServerAliveInterval=30
  -o ServerAliveCountMax=3
  -o ExitOnForwardFailure=yes
)

case "$MODE" in
  pinggy)
    echo "服务: pinggy（走 443 端口，免费版单次 60 分钟后需重连）"
    echo "----------------------------------------"
    exec ssh "${SSH_OPTS[@]}" -p 443 -R0:"$LOCAL" a.pinggy.io
    ;;
  lhr|localhost.run)
    echo "服务: localhost.run"
    echo "----------------------------------------"
    exec ssh "${SSH_OPTS[@]}" -R 80:"$LOCAL" nokey@localhost.run
    ;;
  *)
    echo "[错误] 未知模式: $MODE（可用: pinggy / lhr）"
    exit 1
    ;;
esac
