# HHTech AI Media — Sales Playbook & Checklist Go-Live

Tài liệu này gom trọn **bảng giá 3 tầng**, **kịch bản chốt đơn qua Zalo/Telegram** và **checklist 3 phút để bật kiếm tiền ngay**.

---

## 1. Bảng Giá & Phễu Sản Phẩm (Tối ưu thị trường Việt Nam)

| Tầng | Sản phẩm / Dịch vụ | Giá | Giao nhận & Biên lợi nhuận |
| :--- | :--- | :--- | :--- |
| **Tầng 1** | **Quà 0đ (Lead Magnet):** Template n8n + nhóm Telegram | **0đ** | Tự động thu Zalo/Telegram + Email vào phễu |
| **Tầng 2** | **HHTech Starter Kit:** Docker `n8n + Postiz` + 2 workflow JSON + Hướng dẫn A–Z | **499.000đ** | Gửi file `dist/hhtech-ai-media-starter-kit.zip` (vốn gần 0đ) |
| **Upsell** | **Gói Cài Đặt Hộ 1-1** (cho người mua Starter Kit ngại setup VPS) | **2.900.000đ** | UltraViewer/SSH cài trên VPS của khách trong 60 phút |
| **Tầng 3** | **Setup B2B Trọn Gói (Done-For-You)** | **8 – 15 triệu** | Cài n8n + Postiz + tùy chỉnh nguồn tin/video theo ngành + bảo hành 30 ngày |
| **Recurring** | **Gói Bảo Trì & Cập Nhật Prompt/API** | **2 triệu / tháng** | Duy trì luồng chạy, đổi template video, xử lý token/API |

---

## 2. Kịch Bản Chốt Khách Qua Zalo / Telegram

### A. Tệp 1: Team Chứng khoán / Crypto / Forex / BĐS (Dễ chốt gói 8–15 triệu nhất)
> "Chào anh/chị, mình là Hải bên HHTech. Thấy team mình đăng nhận định thị trường hàng ngày rất đều nhưng khâu cắt dựng video + up lên từng kênh (YT Shorts, FB Reels, TikTok, Threads) chắc mất nhiều nhân lực.
>
> Bên mình đang chạy sẵn hệ thống tự động 100%: mỗi sáng tự đọc tin thị trường/on-chain → AI viết kịch bản chuẩn compliance → tự render motion video → tự đẩy đồng loạt 4–5 nền tảng.
>
> Anh/chị xem demo kênh bên mình đang chạy tự động ở đây nhé: `[link kênh YouTube/FB]`. Nếu team muốn dựng 1 bộ chạy riêng trên VPS của team (không tốn phí thuê tool tháng), bên mình nhận setup trọn gói dùng vĩnh viễn chỉ bằng 1 tháng lương nhân sự. Anh/chị cần mình gửi kiến trúc + báo giá chi tiết không?"

### B. Tệp 2: Chủ shop / Agency nhỏ muốn phủ đều đa kênh (Chốt gói 5–10 triệu hoặc 2.9 triệu cài hộ)
> "Chào bạn, bên mình có bộ **n8n + Postiz** cài trực tiếp lên VPS riêng giúp 1 bài viết/video tự động phân phối lên YouTube, Facebook Page, Threads, TikTok (không bị giới hạn số bài như Buffer/Hootsuite).
>
> Hiện có 2 lựa chọn:
> - Nếu bạn có kỹ thuật tự cài: dùng bộ **Starter Kit (499k)** có sẵn file Docker + workflow mẫu.
> - Nếu muốn chạy ngay không phải đụng code: bên mình cài trọn gói từ A–Z trên VPS của bạn và bàn giao cách dùng trong 1 buổi."

### C. Tệp 3: Người vừa mua Starter Kit (499k) — Upsell sang Cài hộ (2.9 triệu)
> "Cảm ơn bạn đã đặt **HHTech Starter Kit** (mã đơn `[orderCode]`). Mình gửi bạn file zip + hướng dẫn chi tiết ở đây nhé.
>
> Trong quá trình cài đặt VPS, trỏ Cloudflare Tunnel hay xin key Google/Meta/TikTok nếu bạn bận không muốn tự debug, bên mình có gói **cài hộ trọn gói 2.900k** (làm xong trong 1 tiếng, trừ thẳng 499k bạn vừa mua — chỉ còn 2.400k). Cần hỗ trợ cứ nhắn mình nhé!"

---

## 3. Checklist 3 Phút Để Go-Live Thực Chiến

1. **Mở domain cho trang Landing Page (`hhtech-funnel` đang chạy ở port `4010`):**
   * Vào Cloudflare Zero Trust → **Tunnels** → thêm Public Hostname: `hhtech.cahy.io.vn` trỏ về `http://localhost:4010`.
2. **Điền thông tin nhận tiền & Affiliate thật vào `/home/cahy/dsqt/ai-money-funnel/.env`:**
   * `TELEGRAM_GROUP_URL`: link nhóm Telegram cộng đồng của bạn.
   * `ZALO_CONTACT`: số Zalo hoặc link `https://zalo.me/...`.
   * `BANK_NAME`, `BANK_ACCOUNT`, `BANK_OWNER`: để trang xác nhận hiện QR/STK cho khách chuyển khoản Starter Kit ngay.
   * `AFFILIATE_VPS_URL`, `AFFILIATE_TRADINGVIEW_URL`, `AFFILIATE_EXCHANGE_URL`, `AFFILIATE_AI_TOOLS_URL`: thay bằng link ref của bạn.
   * Sau khi sửa `.env`, chạy:
     ```bash
     cd /home/cahy/dsqt/ai-money-funnel && docker compose up -d
     ```
3. **Bật thông báo Telegram tức thì khi có khách đặt đơn:**
   * Mở n8n → workflow **`HHTech Funnel -> Lead & Order Notifier`** → node **`Verify Secret & Format Alert`** → điền `TELEGRAM_CHAT_ID` của bạn rồi bấm **Save**.
4. **Bật luồng Build-in-Public (30% nội dung kéo khách):**
   * Sau khi `https://hhtech.cahy.io.vn` chạy xong, vào n8n mở workflow **`HHTech Build-in-Public -> 30% Funnel Content`** → bấm **Test Workflow** kiểm tra 1 bài mẫu → bật **Active**.
5. **Gửi file Starter Kit cho khách:**
   * File đã đóng gói sạch (đã lọc toàn bộ secret/tên miền cá nhân) nằm tại: `/home/cahy/dsqt/ai-money-funnel/dist/hhtech-ai-media-starter-kit.zip`.
