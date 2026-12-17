# Hướng Dẫn Cài Đặt — HHTech AI Media Starter Kit

Chào mừng bạn đến với **HHTech AI Media Starter Kit**. Bộ cài đặt này giúp bạn tự dựng trọn bộ hệ thống **n8n + Postiz** trên VPS riêng để tự động cào tin AI/Quant, tạo nội dung/ảnh/video và đăng đồng loạt lên **YouTube, Facebook Page, Threads, TikTok** mà không tốn phí thuê SaaS hàng tháng.

---

## Yêu cầu hạ tầng
* **VPS Linux** (Ubuntu 22.04/24.04), tối thiểu **2 vCPU / 4GB RAM** (khuyên dùng 8GB RAM nếu chạy thêm các service nặng).
* Đã cài **Docker** & **Docker Compose v2**.
* 1 **tên miền (domain)** trỏ về VPS qua **Cloudflare Tunnel** hoặc Nginx/Caddy (bắt buộc có `https://` để kết nối OAuth với Facebook, Threads, YouTube, TikTok).

---

## Bước 1: Tạo file `.env` và sinh mật khẩu bảo mật
Giải nén file zip và chạy lệnh sau trên VPS:

```bash
cp .env.example .env
chmod 600 .env
```

Mở file `.env` và điền:
1. Sinh khóa ngẫu nhiên bằng `openssl rand -hex 32` cho:
   * `JWT_SECRET`
   * `N8N_ENCRYPTION_KEY`
2. Sinh mật khẩu ngẫu nhiên (`openssl rand -hex 16`) cho:
   * `POSTIZ_DB_PASSWORD`
   * `TEMPORAL_DB_PASSWORD`
   * `N8N_DB_PASSWORD`
3. Điền domain HTTPS của bạn:
   * `N8N_URL=https://n8n.yourdomain.com` (trỏ Cloudflare Tunnel về `http://localhost:5678`)
   * `POSTIZ_URL=https://postiz.yourdomain.com` (trỏ Cloudflare Tunnel về `http://localhost:4007`)

---

## Bước 2: Khởi động toàn bộ stack n8n + Postiz
```bash
docker compose up -d
docker compose ps
```
Chờ khoảng 1–2 phút để PostgreSQL, Redis, Temporal và Postiz khởi tạo xong.

---

## Bước 3: Tạo tài khoản Admin trên Postiz & khóa đăng ký
1. Mở `https://postiz.yourdomain.com` và đăng ký tài khoản đầu tiên.
2. Sau khi đăng nhập xong, sửa `DISABLE_REGISTRATION=true` trong `.env` rồi chạy:
   ```bash
   docker compose up -d postiz
   ```
3. Vào **Postiz → Settings → Developers** để copy **API Key**.

---

## Bước 4: Kết nối kênh Social vào Postiz
Trong `.env`, điền `Client ID / Secret` của nền tảng bạn muốn đăng (`YOUTUBE_CLIENT_ID`, `FACEBOOK_APP_ID`, `THREADS_APP_ID`, `TIKTOK_CLIENT_ID`...) với Redirect URI chuẩn:
* YouTube: `https://postiz.yourdomain.com/integrations/social/youtube`
* Facebook: `https://postiz.yourdomain.com/integrations/social/facebook`
* Threads: `https://postiz.yourdomain.com/integrations/social/threads`
* TikTok: `https://postiz.yourdomain.com/integrations/social/tiktok`

Sau khi điền xong vào `.env`, chạy `docker compose up -d postiz` rồi vào giao diện Postiz → **Add Channel** để cấp quyền.

> **Khuyến nghị Production:** Bật **Cloudflare R2** (`STORAGE_PROVIDER=cloudflare`) trong `.env` để TikTok, Instagram và Facebook Reels tải video qua URL công khai ổn định.

---

## Bước 5: Import 2 Workflow vào n8n
Mở `https://n8n.yourdomain.com`:
1. Tạo 1 **Data Table** tên `ai_news_queue` với các cột: `email_id`, `title`, `fb_caption`, `comment_text`, `image_url`, `image_prompt`, `video_url`, `status`, `fb_post_id`.
2. Tạo 2 Credentials:
   * **OpenAI API** (trỏ tới OpenAI hoặc LiteLLM/vLLM của bạn).
   * **Header Auth** tên `Postiz API` với Header Name = `Authorization`, Header Value = `<Postiz API Key>`.
3. Vào **Workflows → Import from File** lần lượt 2 file trong thư mục `workflows/`:
   * `01-quant-ai-ingest-template.json`
   * `02-postiz-multi-platform-publisher.json`
4. Chọn lại **Data Table** và **Credentials** tương ứng trong các node đã đánh dấu `REPLACE_WITH_YOUR_*`, bấm **Test Workflow** để kiểm tra và bật **Active**.
