# CI/CD (GitHub Actions)

Hai workflow trong `.github/workflows/`, làm theo mẫu của GrabCode.

## `ci` — tự chạy
Chạy với mỗi pull request và mỗi lần push vào `main`. PR mới đẩy lên sẽ hủy lần chạy cũ của chính PR đó.

| Job | Làm gì |
|---|---|
| `check` | `node --check` cho `web/*.mjs` và `web/public/*.js`; `docker compose config -q` kiểm `docker-compose.yml` |
| `e2e` | cài Playwright trong `tests/e2e`, chạy 12 ca smoke (trang chủ + admin ở 1440/768/390), tải ảnh chụp lên artifact `e2e-screenshots` |

Server không có dependency; Playwright chỉ nằm trong `tests/e2e`. Node 22 vì `web/db.mjs` dùng `node:sqlite`.

Nên bật **Settings → Branches → Branch protection** cho `main`, đánh dấu `check` và `e2e` là bắt buộc.

## `deploy` — chạy tay
**Actions → deploy → Run workflow**, chọn nhánh hoặc gõ branch/tag/SHA vào `ref`. Cố ý không tự chạy khi push để anh quyết định lúc nào lên bản thật.

Workflow đẩy đúng commit đã chọn (`git archive` → `ssh tar -x`) chỉ gồm `web/`, `docker-compose.yml`, `affiliate-video-plan.json`. VPS không cần git hay deploy key. `.env` và volume `funnel-data` (SQLite) không bị đụng. Sau đó chạy `docker compose up -d --force-recreate hhtech-funnel` (cần recreate vì `server.mjs` giữ danh sách file tĩnh trong bộ nhớ) và chờ `/health` trả 200.

Thiếu secret bắt buộc thì workflow **thành công nhưng không làm gì** và ghi chú lý do.

### Secrets (Settings → Secrets and variables → Actions)
Bắt buộc:

| Secret | Ý nghĩa |
|---|---|
| `DEPLOY_SSH_HOST` | IP hoặc tên máy VPS |
| `DEPLOY_SSH_USER` | user đăng nhập, thuộc nhóm `docker` |
| `DEPLOY_SSH_KEY` | private key (OpenSSH/PEM) của user đó |
| `DEPLOY_APP_DIR` | thư mục dự án trên VPS, có `docker-compose.yml` và `.env`, ví dụ `/home/cahy/dsqt/ai-money-funnel` |

Tùy chọn: `DEPLOY_SSH_PORT` (mặc định 22), `DEPLOY_SSH_KNOWN_HOSTS` (kết quả `ssh-keyscan -H <host>` lấy từ máy tin cậy; không có thì tin lần đầu), `DEPLOY_DOMAIN` (ví dụ `hhtech.cahy.io.vn`, thêm bước kiểm `https://<domain>/health`), `DEPLOY_HTTP_PORT` (mặc định 4010).

### Chuẩn bị VPS một lần
1. Tạo cặp khóa riêng cho deploy: `ssh-keygen -t ed25519 -f deploy_key -N ""`. Thêm `deploy_key.pub` vào `~/.ssh/authorized_keys` của user trên VPS; dán `deploy_key` vào secret `DEPLOY_SSH_KEY`.
2. Trong `DEPLOY_APP_DIR` phải có sẵn `.env` (copy từ `.env.example`, điền `ADMIN_API_KEY`, `WEBHOOK_SECRET`, thông tin liên hệ/chuyển khoản). Workflow dừng với lỗi rõ ràng nếu thiếu `.env`.
3. Các network ngoài trong `docker-compose.yml` (`n8n-docker_n8n99net`, `vllm-docker_vllm_default`) phải đã tồn tại trên VPS như hiện tại.

### Quay lại bản cũ
Chạy lại **deploy** với `ref` là SHA hoặc tag của bản trước (ví dụ `0dd168b`).
