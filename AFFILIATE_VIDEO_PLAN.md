# Kế Hoạch Sản Xuất 20 Video Affiliate & Danh Mục 10 Đối Tác Hoa Hồng Cao (HHTech)

Trang điều khiển trực quan đã được dựng tại **`https://hhtech.cahy.io.vn/plan`** (hoặc `http://127.0.0.1:4010/plan`), hiển thị đầy đủ nơi đăng ký lấy link Affiliate, chỉnh sửa link `/go/<slug>` trực tiếp và bấm sản xuất video lên **6 kênh Postiz** (`Facebook`, `TikTok`, `Threads`, `YouTube`, `X`, `Instagram`).

> **Lưu ý về Perplexity AI:** Perplexity hiện **không có chương trình Affiliate trả hoa hồng công khai** (các đợt refer-a-friend ngắn hạn trước đây đã đóng), nên không đưa vào danh sách cày hoa hồng định kỳ.

---

## 1. Bảng 10 Sản Phẩm Affiliate Kiếm Tiền Cao & Nơi Lấy Link

| Slug (`/go/*`) | Sản phẩm / Đối tác | Mức hoa hồng & Payout | Nhóm Tag Postiz | Nơi đăng ký lấy link Aff chính thức |
| :--- | :--- | :--- | :--- | :--- |
| `/go/exness` | **Exness Partners (IB / Aff)** | Tới **40% RevShare spread trọn đời** (trả mỗi ngày) hoặc CPA cao | `AFF-Exness` | `https://www.exness.com/partners/` |
| `/go/exchange` | **Bybit / OKX / Binance** | **30%–50% phí giao dịch trọn đời** (trả USDT T+1) | `AFF-Exchange` | `https://affiliates.bybit.com` · `https://www.okx.com/affiliates` · `https://www.binance.com/en/affiliate` |
| `/go/prop-firm` | **FTMO Prop Trading** | Tiered Bronze–Platinum (~20%) trên gói thi **$155–$1,080+** | `AFF-PropFirm` | `https://ftmo.com/en/affiliate-programme/` (apply trong `https://trader.ftmo.com`) |
| `/go/make` | **Make.com** | **35% recurring trong 12 tháng** (Wise, min $100) | `AFF-Make-n8n` | `https://www.make.com/en/register` (Profile > Affiliate Program) |
| `/go/n8n` | **n8n Cloud** | **30% recurring trong 12 tháng** (PayPal, min €100) | `AFF-Make-n8n` | `https://n8n.io/partners/affiliate/` (PartnerStack) |
| `/go/tradingview` | **TradingView** | **$10–$200+ / đơn**, cookie **90 ngày** (Net-30 PayPal) | `AFF-TradingView` | `https://www.tradingview.com/gopro/` (hoặc Awin cho publisher) |
| `/go/elevenlabs` | **ElevenLabs** | **22% recurring 12 tháng**, rút từ **$5**, cookie **90 ngày** | `AFF-AITools` | `https://elevenlabs.io` (Avatar > Affiliate Program / PartnerStack) |
| `/go/heygen` | **HeyGen** | **20%–35% recurring** trên gói AI Video / Video Translate | `AFF-AITools` | `https://affiliates.heygen.com` (Rewardful) |
| `/go/vps` | **Vietnix / AZDIGI / Hostinger / Vultr** | Vietnix **17% trọn đời** · AZDIGI **10%** · Hostinger **40%+** · Vultr tới **$100 CPA** | `AFF-VPS` | `https://portal.vietnix.vn/aff.php` · `https://aff.azdigi.com/signup.php` |
| `/go/gpu-cloud` | **RunPod AI GPU Cloud** | RevShare Cloud GPU Pods & Serverless (mở bậc Aff từ 25 ref active) | `AFF-GPUCloud` | `https://www.runpod.io/referral-and-affiliate-program` |

*(Link `/go/ai-tools` vẫn được giữ tương thích ngược cho các bài cũ.)*

---

## 2. Lịch 20 Video Chuẩn Cinema Pro v2 (`style: "cinema"`)

| Ngày | Plan ID | Tag | Tiêu đề Video | Link đích (`/go/*`) |
| :--- | :--- | :--- | :--- | :--- |
| Ngày 1 | `aff-vps-01` | `AFF-VPS` | 3.5 triệu thuê SaaS vs 150k tự host AI trên 1 VPS *(Đã xuất video mẫu)* | `/go/vps` |
| Ngày 2 | `aff-tv-01` | `AFF-TradingView` | Nối TradingView Webhook vào n8n bắn cảnh báo VN30F1M | `/go/tradingview` |
| Ngày 3 | `aff-ex-01` | `AFF-Exchange` | Tại sao dân Quant Python chọn API WebSocket Bybit, OKX & Binance | `/go/exchange` |
| Ngày 4 | `aff-ai-01` | `AFF-AITools` | Giọng AI tiếng Việt tự host vs ElevenLabs cho kênh Shorts | `/go/elevenlabs` |
| Ngày 5 | `aff-hh-01` | `HHTech-Funnel` | Hậu trường hệ thống tự cào tin Quant và đăng 6 kênh mỗi tối | `hhtech.cahy.io.vn` |
| Ngày 6 | `aff-vps-02` | `AFF-VPS` | VPS bao nhiêu RAM để chạy mượt n8n + Postiz + PostgreSQL? | `/go/vps` |
| Ngày 7 | `aff-tv-02` | `AFF-TradingView` | Viết indicator lọc nhiễu bằng Pine Script và AI tóm tắt lệnh | `/go/tradingview` |
| Ngày 8 | `aff-ex-02` | `AFF-Exchange` | Theo dõi Funding Rate và thanh khoản phái sinh tự động bằng n8n | `/go/exchange` |
| Ngày 9 | `aff-ai-02` | `AFF-Make-n8n` | Không rành Docker vẫn chạy AI Automation? Khi nào dùng n8n Cloud | `/go/n8n` |
| Ngày 10 | `aff-hh-02` | `HHTech-Funnel` | Team Chứng khoán tốn 15 triệu/tháng edit video? Hoàn vốn sau 2 ngày | `hhtech.cahy.io.vn?offer=b2b_setup` |
| Ngày 11 | `aff-vps-03` | `AFF-VPS` | 3 bước khóa cổng VPS và trỏ Cloudflare Tunnel 0đ khi tự host AI | `/go/vps` |
| Ngày 12 | `aff-tv-03` | `AFF-TradingView` | 3 sai lầm khi backtest trên TradingView làm lệch kết quả thật | `/go/tradingview` |
| Ngày 13 | `aff-ex-03` | `AFF-Exchange` | Trượt giá và phí Maker/Taker âm thầm ăn mòn lợi nhuận bot Quant | `/go/exchange` |
| Ngày 14 | `aff-ai-03` | `AFF-AITools` | Nhân bản 1 video AI sang kênh tiếng Anh (RPM x8) bằng lồng tiếng AI | `/go/elevenlabs` |
| Ngày 15 | `aff-hh-03` | `HHTech-Funnel` | Đóng gói pipeline n8n + Postiz thành dịch vụ Setup B2B 8-15 triệu | `hhtech.cahy.io.vn` |
| Ngày 16 | `aff-exness-01` | `AFF-Exness` | Bot Quant vàng XAUUSD: vì sao chênh lệch 1 pip spread quyết định lãi lỗ cả năm | `/go/exness` |
| Ngày 17 | `aff-prop-01` | `AFF-PropFirm` | Vốn nhỏ 5 triệu vẫn đánh tài khoản 100.000 USD bằng luật quản trị rủi ro Quant | `/go/prop-firm` |
| Ngày 18 | `aff-make-01` | `AFF-Make-n8n` | Make.com vs n8n: Chọn công cụ nào để làm AI Automation kiếm tiền nhanh nhất | `/go/make` |
| Ngày 19 | `aff-heygen-01` | `AFF-AITools` | Nhân bản 1 video AI sang 3 ngôn ngữ RPM cao gấp 8 lần không cần quay lại | `/go/heygen` |
| Ngày 20 | `aff-gpu-01` | `AFF-GPUCloud` | Thuê GPU Cloud theo giờ chạy vLLM & Z-Image rẻ hơn mua card 50 triệu như thế nào | `/go/gpu-cloud` |
