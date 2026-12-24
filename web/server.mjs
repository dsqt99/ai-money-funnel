import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import {
  initDb,
  seedFromCatalogAndOverrides,
  listSources,
  getSourceById,
  getSourceBySlug,
  createSource,
  updateSource,
  updateSourceAffiliateUrlBySlug,
  deleteSource,
  saveResearch,
  listResearchBySource,
  getLatestResearchBySource,
  createPlansBatch,
  listPlans,
  getPlanById,
  updatePlanStatus,
  deletePlan,
  seedInitialCandidates,
  listCandidates,
  getCandidateById,
  upsertCandidate,
  markCandidateStatus,
  deleteCandidate,
} from './db.mjs';
import { scanProductPage, runWebSearch, generateContextAndPlans } from './research.mjs';
import { CURATED_NICHE_CANDIDATES, huntAffiliateCandidates } from './hunter.mjs';
import {
  UUID_RE,
  isBotUserAgent,
  hashClientIp,
  summarizeClicks,
  createUmamiClient,
} from './analytics.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, 'public');
const DATA_DIR = path.resolve(process.env.DATA_DIR || '/data');
const PORT = Number(process.env.PORT || 4010);
const HOST = (process.env.HOST || '0.0.0.0').trim();

const ADMIN_API_KEY = (process.env.ADMIN_API_KEY || '').trim();
const WEBHOOK_SECRET = (process.env.WEBHOOK_SECRET || '').trim();
const N8N_WEBHOOK_URL = (process.env.N8N_WEBHOOK_URL || 'http://n8n-docker-n8n-1:5678/webhook/hhtech-lead').trim();
const N8N_AFF_WEBHOOK_URL = (process.env.N8N_AFF_WEBHOOK_URL || 'http://n8n-docker-n8n-1:5678/webhook/produce-aff-video').trim();
const LITELLM_API_URL = (process.env.LITELLM_API_URL || 'http://vllm-litellm:4000/v1').trim();
const LITELLM_API_KEY = (process.env.LITELLM_API_KEY || '').trim();
const LITELLM_MODEL = (process.env.LITELLM_MODEL || 'Qwen/Qwen4-35B-A3B-FP8').trim();
const ACCESSTRADE_API_TOKEN = (process.env.ACCESSTRADE_API_TOKEN || '').trim();
const IMPACT_ACCOUNT_SID = (process.env.IMPACT_ACCOUNT_SID || '').trim();
const IMPACT_AUTH_TOKEN = (process.env.IMPACT_AUTH_TOKEN || '').trim();
const UMAMI_INTERNAL_URL = (process.env.UMAMI_INTERNAL_URL || '').trim();
const UMAMI_WEBSITE_ID = (process.env.UMAMI_WEBSITE_ID || '').trim();
const UMAMI_API_USERNAME = (process.env.UMAMI_API_USERNAME || 'admin').trim();
const UMAMI_API_PASSWORD = (process.env.UMAMI_API_PASSWORD || '').trim();
const UMAMI_PUBLIC_URL = (process.env.UMAMI_PUBLIC_URL || '').trim();
const SITE_DOMAIN = (process.env.SITE_DOMAIN || 'hhtech.cahy.io.vn').trim();
let IP_HASH_SALT = WEBHOOK_SECRET || ADMIN_API_KEY;
if (!IP_HASH_SALT) {
  console.warn('Generating ephemeral IP_HASH_SALT (WEBHOOK_SECRET/ADMIN_API_KEY not set). Instance-isolated!');
  IP_HASH_SALT = crypto.randomBytes(32).toString('hex');
}
const umamiClient = createUmamiClient({
  internalUrl: UMAMI_INTERNAL_URL,
  websiteId: UMAMI_WEBSITE_ID,
  username: UMAMI_API_USERNAME,
  password: UMAMI_API_PASSWORD,
  siteDomain: SITE_DOMAIN,
});
const ALLOWED_ANALYTICS_DAYS = new Set([1, 7, 30, 90]);
const PLAN_CATALOG_FILE = fs.existsSync('/config/affiliate-video-plan.json')
  ? '/config/affiliate-video-plan.json'
  : path.resolve(__dirname, 'affiliate-video-plan.json');

const MAX_BODY_BYTES = 16384;
const ALLOWED_METHODS = new Set(['GET', 'POST', 'HEAD']);
const ALLOWED_LEAD_TYPES = new Set(['lead_magnet', 'starter_kit', 'b2b_setup']);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SLUG_RE = /^[a-z0-9][a-z0-9-]{1,31}$/;

const STATIC_FILES = {
  '/': { file: 'index.html', type: 'text/html; charset=utf-8' },
  '/index.html': { file: 'index.html', type: 'text/html; charset=utf-8' },
  '/styles.css': { file: 'styles.css', type: 'text/css; charset=utf-8' },
  '/fonts.css': { file: 'fonts.css', type: 'text/css; charset=utf-8' },
  '/app.js': { file: 'app.js', type: 'application/javascript; charset=utf-8' },
  '/scene3d.js': { file: 'scene3d.js', type: 'application/javascript; charset=utf-8' },
  '/vendor/three.module.min.js': { file: 'vendor/three.module.min.js', type: 'application/javascript; charset=utf-8', cache: 'public, max-age=31536000, immutable' },
  '/vendor/three.core.js': { file: 'vendor/three.core.js', type: 'application/javascript; charset=utf-8', cache: 'public, max-age=31536000, immutable' },
  '/favicon.svg': { file: 'favicon.svg', type: 'image/svg+xml' },
  '/privacy': { file: 'privacy.html', type: 'text/html; charset=utf-8' },
  '/privacy.html': { file: 'privacy.html', type: 'text/html; charset=utf-8' },
  '/terms': { file: 'terms.html', type: 'text/html; charset=utf-8' },
  '/terms.html': { file: 'terms.html', type: 'text/html; charset=utf-8' },
  '/legal.css': { file: 'legal.css', type: 'text/css; charset=utf-8' },
  '/plan': { file: 'plan.html', type: 'text/html; charset=utf-8', adminOnly: true, noIndex: true },
  '/plan.html': { file: 'plan.html', type: 'text/html; charset=utf-8', adminOnly: true, noIndex: true },
  '/plan.css': { file: 'plan.css', type: 'text/css; charset=utf-8', adminOnly: true, noIndex: true },
  '/plan.js': { file: 'plan.js', type: 'application/javascript; charset=utf-8', adminOnly: true, noIndex: true },
  '/admin': { file: 'admin.html', type: 'text/html; charset=utf-8', noIndex: true },
  '/admin.html': { file: 'admin.html', type: 'text/html; charset=utf-8', noIndex: true },
  '/admin.css': { file: 'admin.css', type: 'text/css; charset=utf-8' },
  '/admin-v2.css': { file: 'admin-v2.css', type: 'text/css; charset=utf-8' },
  '/admin.js': { file: 'admin.js', type: 'application/javascript; charset=utf-8' },
};

const ASSET_NAME_RE = /^[a-z0-9._-]+$/i;
const ASSET_MOUNTS = [
  { prefix: '/fonts/', dir: path.resolve(PUBLIC_DIR, 'fonts'), ext: '.woff2', type: 'font/woff2', cache: 'public, max-age=31536000, immutable' },
  { prefix: '/assets/logos/', dir: path.resolve(PUBLIC_DIR, 'assets', 'logos'), ext: '.svg', type: 'image/svg+xml', cache: 'public, max-age=86400' },
  { prefix: '/assets/', dir: path.resolve(PUBLIC_DIR, 'assets'), ext: '.png', type: 'image/png', cache: 'public, max-age=86400' },
];

const AFFILIATE_SLUGS = {
  vps: (process.env.AFFILIATE_VPS_URL || '').trim(),
  tradingview: (process.env.AFFILIATE_TRADINGVIEW_URL || '').trim(),
  exchange: (process.env.AFFILIATE_EXCHANGE_URL || '').trim(),
  exness: (process.env.AFFILIATE_EXNESS_URL || '').trim(),
  'prop-firm': (process.env.AFFILIATE_PROP_FIRM_URL || '').trim(),
  make: (process.env.AFFILIATE_MAKE_URL || '').trim(),
  n8n: (process.env.AFFILIATE_N8N_URL || '').trim(),
  elevenlabs: (process.env.AFFILIATE_ELEVENLABS_URL || process.env.AFFILIATE_AI_TOOLS_URL || '').trim(),
  heygen: (process.env.AFFILIATE_HEYGEN_URL || '').trim(),
  'gpu-cloud': (process.env.AFFILIATE_GPU_CLOUD_URL || '').trim(),
  'ai-tools': (process.env.AFFILIATE_AI_TOOLS_URL || process.env.AFFILIATE_ELEVENLABS_URL || '').trim(),
  telegram: (process.env.TELEGRAM_GROUP_URL || '').trim(),
};
const ALLOWED_AFF_SLUGS = new Set(Object.keys(AFFILIATE_SLUGS));

const PUBLIC_PRODUCT_COPY = {
  tradingview: {
    display_name: 'TradingView Pro',
    tagline: 'Biểu đồ Quant, Pine Script & Webhook realtime cho bot tự động.',
    description: 'Nền tảng phân tích kỹ thuật hàng đầu cho cổ phiếu, VN30F, crypto và vàng. Tích hợp cảnh báo Webhook bắn tín hiệu trực tiếp về Telegram và n8n trong dưới 1 giây.',
    perk_badge: 'Khuyên dùng bởi HHTech',
    use_case: 'Quant Charts & Webhook',
    highlights: ['Cảnh báo Webhook kết nối n8n', 'Deep Backtesting dữ liệu lịch sử', 'Bộ chỉ báo Pine Script cộng đồng'],
    featured: true,
    cta_text: 'Mở TradingView',
  },
  n8n: {
    display_name: 'n8n Workflow Engine',
    tagline: 'Tự động hóa AI Agent, RAG và quy trình đăng đa kênh không giới hạn.',
    description: 'Công cụ điều phối quy trình mã nguồn mở mạnh mẽ nhất cho đội kỹ thuật và doanh nghiệp. Kết nối hàng trăm API, LLM nội bộ và hệ thống dữ liệu chỉ qua giao diện kéo thả.',
    perk_badge: 'Lõi Automation HHTech',
    use_case: 'AI Agent & Workflow',
    highlights: ['Chạy AI Agent nối trực tiếp LLM', 'Webhook & Cron đa bước linh hoạt', 'Hỗ trợ Node code JS/Python tùy biến'],
    featured: true,
    cta_text: 'Khám phá n8n',
  },
  vps: {
    display_name: 'Cloud NVMe VPS Stack',
    tagline: 'Hạ tầng máy chủ 24/7 tối ưu cho bot Python, n8n và container Docker.',
    description: 'Cụm máy chủ NVMe tốc độ cao, ping ổn định tại Việt Nam và quốc tế để vận hành hệ thống tự động hóa, dịch vụ video và bot dữ liệu liên tục không gián đoạn.',
    perk_badge: 'Hạ tầng triển khai 24/7',
    use_case: 'Server & Docker Ops',
    highlights: ['Ổ cứng NVMe băng thông cao', 'Triển khai Docker, n8n, Postiz gọn', 'Uptime ổn định cho bot chạy liên tục'],
    featured: true,
    cta_text: 'Xem cấu hình VPS',
  },
  exchange: {
    display_name: 'Bybit, OKX & Binance API',
    tagline: 'Sổ lệnh WebSocket độ trễ thấp và thanh khoản sâu cho bot giao dịch.',
    description: 'Hệ sinh thái sàn tài sản số lớn nhất hỗ trợ đầy đủ REST & WebSocket API cho thuật toán giao dịch Python, dữ liệu funding rate và chiết khấu phí giao dịch.',
    perk_badge: 'Giảm phí giao dịch qua HHTech',
    use_case: 'Market Data & Execution',
    highlights: ['WebSocket orderbook realtime', 'Hỗ trợ Testnet cho bot Python', 'Ưu đãi giảm phí maker/taker'],
    featured: false,
    cta_text: 'Nhận ưu đãi sàn',
  },
  make: {
    display_name: 'Make.com Cloud',
    tagline: 'Tự động hóa quy trình trực quan không cần cài đặt máy chủ.',
    description: 'Nền tảng kéo thả quy trình trên đám mây dành cho team marketing, vận hành và doanh nghiệp muốn nối CRM, Sheets, Notion và AI nhanh chóng trong vài phút.',
    perk_badge: 'Khởi tạo nhanh trong 5 phút',
    use_case: 'No-Code Cloud Sync',
    highlights: ['Hơn 1.800 ứng dụng dựng sẵn', 'Không cần quản trị Linux/Docker', 'Lập lịch kịch bản đa nhánh dễ hiểu'],
    cta_text: 'Dùng thử Make',
  },
  elevenlabs: {
    display_name: 'ElevenLabs AI Voice',
    tagline: 'Tổng hợp giọng đọc AI truyền cảm chuẩn phòng thu đa ngôn ngữ.',
    description: 'Công nghệ giọng nói AI độ tự nhiên cao giúp sản xuất video Shorts, thuyết minh kỹ thuật và nội dung đào tạo đa ngôn ngữ nhanh gấp nhiều lần thu âm thủ công.',
    perk_badge: 'Giọng đọc AI Studio',
    use_case: 'AI Voice Synthesis',
    highlights: ['Chất âm tự nhiên giàu ngữ điệu', 'API tốc độ cao nối thẳng pipeline', 'Hỗ trợ nhân bản giọng & đa ngôn ngữ'],
    cta_text: 'Nghe thử ElevenLabs',
  },
  heygen: {
    display_name: 'HeyGen AI Video',
    tagline: 'Dịch video giữ khẩu hình và tạo nhân vật thuyết trình AI.',
    description: 'Biến một video kỹ thuật gốc thành nhiều phiên bản ngôn ngữ khác nhau với khẩu hình khớp tự nhiên, tối ưu cho đội ngũ sáng tạo nội dung và đào tạo sản phẩm.',
    perk_badge: 'Video Translation AI',
    use_case: 'Video & Localization',
    highlights: ['Dịch video giữ nguyên tông giọng', 'Avatar AI cho video giải thích', 'Xuất nhanh định dạng dọc và ngang'],
    cta_text: 'Thử HeyGen Studio',
  },
  'gpu-cloud': {
    display_name: 'RunPod AI GPU Cloud',
    tagline: 'Thuê GPU theo giờ chạy vLLM, tạo ảnh và render AI tốc độ cao.',
    description: 'Nền tảng GPU đám mây linh hoạt theo phút giúp bạn chạy mô hình ngôn ngữ lớn, tạo ảnh tốc độ cao hoặc render hàng loạt mà không phải đầu tư phần cứng đắt đỏ.',
    perk_badge: 'Trả tiền theo giây sử dụng',
    use_case: 'LLM & Inference Cloud',
    highlights: ['H100 / A100 / RTX 4090 sẵn sàng', 'Mẫu Docker vLLM triển khai nhanh', 'Bật tắt tức thì tiết kiệm chi phí'],
    cta_text: 'Mở GPU Cloud',
  },
  exness: {
    display_name: 'Exness Raw & Zero',
    tagline: 'Spread sát 0 và khớp lệnh nhanh cho vàng XAUUSD và thuật toán EA.',
    description: 'Môi trường giao dịch ổn định cho trader sử dụng MetaTrader 4/5, Robot EA và chiến lược giao dịch cần chi phí spread thấp cùng tốc độ khớp lệnh tức thì.',
    perk_badge: 'Tài khoản tối ưu spread',
    use_case: 'FX & Commodities',
    highlights: ['Spread thô cực thấp giờ biến động', 'Hỗ trợ đầy đủ MT4/MT5 EA', 'Nạp rút tự động 24/7'],
    featured: false,
    cta_text: 'Mở tài khoản Exness',
  },
  'prop-firm': {
    display_name: 'FTMO Prop Account',
    tagline: 'Quỹ cấp vốn giao dịch quy mô lớn với kỷ luật quản trị rủi ro.',
    description: 'Mô hình thử thách cấp vốn uy tín giúp trader kỷ luật và thuật toán đã kiểm chứng tiếp cận nguồn vốn quản lý lớn mà không rủi ro vốn tự có lớn.',
    perk_badge: 'Thử thách cấp vốn quốc tế',
    use_case: 'Funded Trading',
    highlights: ['Công cụ thống kê hiệu suất chi tiết', 'Hỗ trợ thử thách đa nền tảng', 'Chính sách chia sẻ minh bạch'],
    featured: false,
    cta_text: 'Xem quỹ FTMO',
  },
  firecrawl: {
    display_name: 'Firecrawl API',
    tagline: 'Biến mọi website phức tạp thành Markdown sạch cho AI Agent & RAG.',
    description: 'API thu thập dữ liệu web chuẩn LLM xử lý sẵn JavaScript và cấu trúc trang, giúp RAG Agent và workflow n8n đọc tài liệu chính xác ngay trong 1 lần gọi.',
    perk_badge: 'Chuẩn dữ liệu cho LLM',
    use_case: 'Web-to-Markdown API',
    highlights: ['Trả về Markdown sạch cho LLM', 'Xử lý trang render JavaScript', 'Tích hợp mượt với n8n & Python'],
    cta_text: 'Thử Firecrawl',
  },
  apify: {
    display_name: 'Apify Cloud Scrapers',
    tagline: 'Hơn 4.000 Actor thu thập dữ liệu social, bản đồ và TMĐT chạy sẵn.',
    description: 'Nền tảng tự động hóa trình duyệt và crawl dữ liệu trên mây, giúp lấy dữ liệu thị trường và xuất thẳng sang JSON hoặc webhook n8n không cần bảo trì code.',
    perk_badge: '4.000+ Actor chạy sẵn',
    use_case: 'Data Extraction Cloud',
    highlights: ['Actor dựng sẵn cho nhiều nền tảng', 'Xuất JSON/CSV/Webhook trực tiếp', 'Tự xoay proxy giảm lỗi chặn'],
    cta_text: 'Khám phá Apify',
  },
  'postiz-cloud': {
    display_name: 'Postiz Social Scheduler',
    tagline: 'Lên lịch và xuất bản đồng bộ đa nền tảng từ một bảng điều khiển.',
    description: 'Công cụ quản lý nội dung hiện đại kết nối API chính thức của các mạng xã hội lớn, cho phép lên lịch hàng loạt và đồng bộ qua n8n cực kỳ gọn nhẹ.',
    perk_badge: 'Public API mạnh mẽ',
    use_case: 'Multi-Channel Publishing',
    highlights: ['Hỗ trợ YouTube, FB, IG, Threads, X', 'Public API nối thẳng với n8n', 'Giao diện lịch đăng trực quan'],
    cta_text: 'Dùng Postiz Cloud',
  },
  quantpedia: {
    display_name: 'Quantpedia Research',
    tagline: 'Thư viện hàng trăm chiến lược Quant trích lọc từ nghiên cứu học thuật.',
    description: 'Cơ sở dữ liệu chiến lược định lượng được hệ thống hóa từ các bài báo tài chính uy tín, giúp nhà nghiên cứu tránh bẫy overfit khi xây dựng mô hình backtest.',
    perk_badge: 'Kho dữ liệu Quant học thuật',
    use_case: 'Quant Strategy Library',
    highlights: ['Phân loại theo yếu tố & tài sản', 'Tóm tắt quy tắc rõ ràng dễ code', 'Giảm thời gian thử sai khi backtest'],
    cta_text: 'Xem Quantpedia',
  },
  quantvps: {
    display_name: 'QuantVPS Low-Latency',
    tagline: 'Máy chủ chuyên dụng độ trễ siêu thấp đặt gần sàn giao dịch.',
    description: 'VPS cấu hình chuyên biệt cho thuật toán giao dịch chạy 24/7, giảm thiểu trượt giá và đảm bảo kết nối ổn định trong các phiên biến động mạnh.',
    perk_badge: 'Tối ưu độ trễ cho bot',
    use_case: 'Algo Execution VPS',
    highlights: ['Độ trễ thấp tới máy chủ sàn', 'Chạy mượt Python & NinjaTrader', 'Ổn định 24/7 tránh rớt lệnh'],
    cta_text: 'Xem QuantVPS',
  },
  railway: {
    display_name: 'Railway Cloud Deploy',
    tagline: 'Triển khai container, n8n và dịch vụ Python chỉ với một cú đẩy Git.',
    description: 'Nền tảng đám mây giúp đội phát triển đưa ứng dụng và bot tự động lên chạy thật nhanh chóng mà không cần cấu hình Nginx hay máy chủ Linux phức tạp.',
    perk_badge: 'Tặng $20 credit trải nghiệm',
    use_case: 'Instant Cloud Deploy',
    highlights: ['Deploy từ GitHub trong 60 giây', 'Chạy sẵn Docker, Postgres, Redis', 'Theo dõi log và tài nguyên trực quan'],
    cta_text: 'Nhận credit Railway',
  },
  pickaxe: {
    display_name: 'Pickaxe AI Agent Studio',
    tagline: 'Biến prompt và quy trình AI thành công cụ web bán cho khách không cần code.',
    description: 'Nền tảng tạo, đóng gói và thương mại hóa AI Agent chỉ trong vài phút. Hỗ trợ nhúng vào website, phân quyền người dùng và thu phí định kỳ ngay lập tức.',
    perk_badge: 'Tạo & bán AI Agent không cần code',
    use_case: 'No-Code AI Agent',
    highlights: ['Đóng gói AI Agent thành web app riêng', 'Tích hợp sẵn thu phí và quản lý user', 'Di chuyển nhanh từ Custom GPTs sang bán thật'],
    cta_text: 'Thử Pickaxe Studio',
  },
};

function cleanDisplayName(rawName, slug) {
  const custom = PUBLIC_PRODUCT_COPY[slug]?.display_name;
  if (custom) return custom;
  return String(rawName || slug)
    .replace(/\((?:partnerstack|rewardful|ib\s*\/\s*affiliate|affiliate|dub|direct)[^)]*\)/gi, '')
    .replace(/\baffiliate\b/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function buildPublicProduct(source, index) {
  const slug = String(source.slug || '').trim().toLowerCase();
  const meta = PUBLIC_PRODUCT_COPY[slug] || {};
  const displayName = cleanDisplayName(source.name, slug);
  return {
    slug,
    display_name: displayName,
    category: source.category || 'AI & Automation',
    tagline: meta.tagline || `Công cụ ${source.category || 'AI & Quant'} được HHTech kiểm chứng và sử dụng thực tế.`,
    description: meta.description || (source.target_audience
      ? `Phù hợp cho ${source.target_audience}. Giải pháp được HHTech đánh giá cao về tính ổn định và hiệu quả triển khai.`
      : `${displayName} là công cụ trọng tâm trong hệ sinh thái kỹ thuật và tự động hóa của HHTech.`),
    perk_badge: meta.perk_badge || 'Đề xuất bởi HHTech',
    use_case: meta.use_case || source.category || 'HHTech Stack',
    highlights: Array.isArray(meta.highlights) && meta.highlights.length > 0
      ? meta.highlights
      : ['Kiểm chứng trực tiếp bởi HHTech', 'Tài liệu API và quy trình rõ ràng', 'Tối ưu cho triển khai thực tế'],
    featured: index < 3,
    go_url: `/go/${slug}`,
    cta_text: meta.cta_text || `Trải nghiệm ${displayName}`,
  };
}

const PUBLIC_CONFIG = {
  brandName: (process.env.BRAND_NAME || 'HHTech').trim(),
  telegramGroupUrl: (process.env.TELEGRAM_GROUP_URL || '').trim(),
  zaloContact: (process.env.ZALO_CONTACT || '').trim(),
  starterKitPrice: (process.env.STARTER_KIT_PRICE || '499.000đ').trim(),
  bankName: (process.env.BANK_NAME || '').trim(),
  bankBin: (process.env.BANK_BIN || '').trim(),
  bankAccount: (process.env.BANK_ACCOUNT || '').trim(),
  bankOwner: (process.env.BANK_OWNER || '').trim(),
  leadMagnetUrl: (process.env.LEAD_MAGNET_URL || '').trim(),
};

fs.mkdirSync(DATA_DIR, { recursive: true });
const LEADS_FILE = path.join(DATA_DIR, 'leads.jsonl');
const CLICKS_FILE = path.join(DATA_DIR, 'clicks.jsonl');
const AFF_LINKS_FILE = path.join(DATA_DIR, 'aff-links.json');

// In-memory sliding-window rate limiters
const leadBuckets = new Map();
const clickBuckets = new Map();
const adminBuckets = new Map();
const adminLoginBuckets = new Map();
const adminWriteBuckets = new Map();
const adminTriggerBuckets = new Map();
const adminResearchBuckets = new Map();
const adminHuntBuckets = new Map();
const umamiSendBuckets = new Map();

// In-memory HttpOnly cookie admin sessions (4-hour TTL)
const ADMIN_COOKIE_NAME = 'hhtech_admin';
const ADMIN_SESSION_TTL_MS = 4 * 60 * 60 * 1000;
const adminSessions = new Map();

function checkRateLimit(buckets, ip, limit, windowMs) {
  const now = Date.now();
  const prev = buckets.get(ip) || [];
  const active = prev.filter((t) => now - t < windowMs);
  if (active.length >= limit) {
    buckets.set(ip, active);
    return false;
  }
  active.push(now);
  buckets.set(ip, active);
  if (buckets.size > 5000) {
    for (const [k, times] of buckets.entries()) {
      if (times.every((t) => now - t >= windowMs)) buckets.delete(k);
    }
  }
  return true;
}

function getClientIp(req) {
  const cf = req.headers['cf-connecting-ip'];
  if (typeof cf === 'string' && cf.trim()) return cf.trim().slice(0, 64);
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) return xff.split(',')[0].trim().slice(0, 64);
  return (req.socket?.remoteAddress || 'unknown').slice(0, 64);
}

const SECURITY_HEADERS = {
  'Content-Security-Policy':
    "default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data: https://img.vietqr.io; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};

function sendJson(res, status, data, extraHeaders = {}) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    ...SECURITY_HEADERS,
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  res.end(body);
}

function sendText(res, status, text) {
  res.writeHead(status, {
    ...SECURITY_HEADERS,
    'Content-Type': 'text/plain; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(text);
}

function readRawBody(req) {
  return new Promise((resolve, reject) => {
    let total = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        reject(Object.assign(new Error('Payload too large'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      resolve(Buffer.concat(chunks).toString('utf8'));
    });
    req.on('error', () => reject(Object.assign(new Error('Stream error'), { status: 400 })));
  });
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let total = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        reject(Object.assign(new Error('Payload too large'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          reject(Object.assign(new Error('Invalid JSON object'), { status: 400 }));
          return;
        }
        resolve(parsed);
      } catch {
        reject(Object.assign(new Error('Malformed JSON'), { status: 400 }));
      }
    });
    req.on('error', () => reject(Object.assign(new Error('Stream error'), { status: 400 })));
  });
}

function sanitizeStr(val, maxLen) {
  if (typeof val !== 'string') return '';
  return val.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, maxLen);
}

function maskValue(str) {
  if (!str) return '';
  const s = String(str);
  if (s.includes('@')) {
    const [local, domain] = s.split('@');
    const prefix = local.slice(0, Math.min(2, local.length));
    return `${prefix}***@${domain || '***'}`;
  }
  if (s.length <= 4) return '****';
  return `***${s.slice(-4)}`;
}

function timingSafeEqualStr(aStr, bStr) {
  if (typeof aStr !== 'string' || typeof bStr !== 'string' || !aStr || !bStr) return false;
  const a = Buffer.from(aStr, 'utf8');
  const b = Buffer.from(bStr, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function timingSafeBearerMatch(authHeader, secret) {
  if (typeof authHeader !== 'string' || !secret) return false;
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) return false;
  return timingSafeEqualStr(match[1].trim(), secret);
}

function parseCookies(cookieHeader) {
  const out = {};
  if (typeof cookieHeader !== 'string' || !cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) out[key] = val;
  }
  return out;
}

function pruneExpiredSessions() {
  const now = Date.now();
  for (const [sid, sess] of adminSessions.entries()) {
    if (!sess || sess.expiresAt <= now) adminSessions.delete(sid);
  }
}

function getSessionIdFromReq(req) {
  const cookies = parseCookies(req.headers.cookie);
  const sid = cookies[ADMIN_COOKIE_NAME] || '';
  return /^[a-f0-9]{48,64}$/i.test(sid) ? sid : '';
}

function isAdminRequest(req) {
  if (!ADMIN_API_KEY) return false;
  if (timingSafeBearerMatch(req.headers.authorization, ADMIN_API_KEY)) return true;
  const sid = getSessionIdFromReq(req);
  if (!sid) return false;
  const sess = adminSessions.get(sid);
  if (!sess) return false;
  if (sess.expiresAt <= Date.now()) {
    adminSessions.delete(sid);
    return false;
  }
  return true;
}

function buildAdminCookieHeader(req, sid, maxAgeSec) {
  const xfProto = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
  const isHttps = xfProto.split(',')[0].trim() === 'https';
  const parts = [
    `${ADMIN_COOKIE_NAME}=${sid}`,
    'HttpOnly',
    'SameSite=Strict',
    'Path=/',
    `Max-Age=${maxAgeSec}`,
  ];
  if (isHttps) parts.push('Secure');
  return parts.join('; ');
}

function isSafeExternalAffiliateUrl(urlStr) {
  if (typeof urlStr !== 'string') return false;
  const trimmed = urlStr.trim();
  if (!trimmed || trimmed.length > 1024) return false;
  let u;
  try {
    u = new URL(trimmed);
  } catch {
    return false;
  }
  if (u.protocol !== 'https:') return false;
  if (u.username || u.password) return false;
  const host = u.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!host || !host.includes('.')) return false;
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return false;
  }
  if (host === '::1' || host === '::' || host.startsWith('::ffff:') || /^f[cd][0-9a-f]{2}:/i.test(host) || /^fe80:/i.test(host)) {
    return false;
  }
  // Block private / loopback / link-local / CGNAT IPv4 literals
  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [a, b] = [Number(ipv4Match[1]), Number(ipv4Match[2])];
    if (a === 127 || a === 10 || a === 0) return false;
    if (a === 169 && b === 254) return false;
    if (a === 172 && b >= 16 && b <= 31) return false;
    if (a === 192 && b === 168) return false;
    if (a === 100 && b >= 64 && b <= 127) return false;
  }
  return true;
}

function readAffOverrides() {
  const resolved = path.resolve(AFF_LINKS_FILE);
  if (!resolved.startsWith(DATA_DIR + path.sep) || !fs.existsSync(resolved)) return {};
  try {
    const raw = fs.readFileSync(resolved, 'utf8');
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const clean = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (ALLOWED_AFF_SLUGS.has(k) && isSafeExternalAffiliateUrl(v)) {
        clean[k] = String(v).trim();
      }
    }
    return clean;
  } catch {
    return {};
  }
}

function writeAffOverrides(overrides) {
  const clean = {};
  for (const [k, v] of Object.entries(overrides || {})) {
    if (ALLOWED_AFF_SLUGS.has(k) && isSafeExternalAffiliateUrl(v)) {
      clean[k] = String(v).trim();
    }
  }
  const tmpFile = path.resolve(DATA_DIR, `aff-links.${process.pid}.tmp`);
  const targetFile = path.resolve(AFF_LINKS_FILE);
  if (!tmpFile.startsWith(DATA_DIR + path.sep) || !targetFile.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid storage path');
  }
  fs.writeFileSync(tmpFile, JSON.stringify(clean, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpFile, targetFile);
  return clean;
}

function getEffectiveAffLinks() {
  const overrides = readAffOverrides();
  const effective = { ...AFFILIATE_SLUGS };
  for (const [slug, url] of Object.entries(overrides)) {
    if (ALLOWED_AFF_SLUGS.has(slug) && isSafeExternalAffiliateUrl(url)) {
      effective[slug] = url;
    }
  }
  return effective;
}

function readPlanCatalog() {
  const fallback = {
    version: '2.0',
    base_funnel_url: 'https://hhtech.cahy.io.vn',
    connected_channels: ['facebook', 'tiktok', 'threads', 'youtube', 'x', 'instagram'],
    notes: [],
    catalog: [],
    channels: [],
    plans: [],
  };
  try {
    if (!fs.existsSync(PLAN_CATALOG_FILE)) return fallback;
    const parsed = JSON.parse(fs.readFileSync(PLAN_CATALOG_FILE, 'utf8'));
    return {
      version: parsed.version || '2.0',
      base_funnel_url: parsed.base_funnel_url || 'https://hhtech.cahy.io.vn',
      connected_channels: Array.isArray(parsed.connected_channels) ? parsed.connected_channels : fallback.connected_channels,
      notes: Array.isArray(parsed.notes) ? parsed.notes : [],
      catalog: Array.isArray(parsed.catalog) ? parsed.catalog : [],
      channels: Array.isArray(parsed.channels) ? parsed.channels : [],
      plans: Array.isArray(parsed.plans) ? parsed.plans : [],
    };
  } catch {
    return fallback;
  }
}

function isUrlConfigured(slug, effectiveUrl, defaultUrl, overrides) {
  if (!effectiveUrl) return false;
  if (Object.prototype.hasOwnProperty.call(overrides, slug)) return true;
  if (defaultUrl && effectiveUrl !== defaultUrl) return true;
  return /[?&=](ref|via|aff|code|r|partner|utm_)|\/ref\/|\/invite\//i.test(effectiveUrl);
}

function appendJsonl(filePath, record) {
  const line = `${JSON.stringify(record)}\n`;
  fs.appendFileSync(filePath, line, { encoding: 'utf8', mode: 0o600 });
}

function readJsonl(filePath) {
  if (!fs.existsSync(filePath)) return [];
  const raw = fs.readFileSync(filePath, 'utf8');
  const items = [];
  for (const line of raw.split('\n')) {
    if (!line.trim()) continue;
    try {
      items.push(JSON.parse(line));
    } catch {
      // skip malformed line
    }
  }
  return items;
}

function safeParseJson(str, fallback) {
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}

function getClickStats() {
  const clicks = readJsonl(CLICKS_FILE);
  const clicksBySlug = {};
  const humanClicksBySlug = {};
  const botClicksBySlug = {};
  const clicksByUtmSource = {};
  let humanClicks = 0;
  let botClicks = 0;
  for (const c of clicks) {
    const isBot = c.bot === true;
    if (isBot) botClicks += 1;
    else humanClicks += 1;
    if (c.slug) {
      clicksBySlug[c.slug] = (clicksBySlug[c.slug] || 0) + 1;
      if (isBot) botClicksBySlug[c.slug] = (botClicksBySlug[c.slug] || 0) + 1;
      else humanClicksBySlug[c.slug] = (humanClicksBySlug[c.slug] || 0) + 1;
    }
    const src = c.utm_source || '(direct)';
    clicksByUtmSource[src] = (clicksByUtmSource[src] || 0) + 1;
  }
  return {
    totalClicks: clicks.length,
    humanClicks,
    botClicks,
    clicksBySlug,
    humanClicksBySlug,
    botClicksBySlug,
    clicksByUtmSource,
  };
}

initDb(DATA_DIR);
seedFromCatalogAndOverrides(readPlanCatalog(), AFFILIATE_SLUGS, readAffOverrides());
seedInitialCandidates(CURATED_NICHE_CANDIDATES);

function isValidHttpUrl(urlStr) {
  try {
    const u = new URL(urlStr);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

async function notifyN8n(lead) {
  if (!isValidHttpUrl(N8N_WEBHOOK_URL)) return;
  try {
    const headers = { 'Content-Type': 'application/json' };
    if (WEBHOOK_SECRET) {
      headers['x-funnel-secret'] = WEBHOOK_SECRET;
    }
    const resp = await fetch(N8N_WEBHOOK_URL, {
      method: 'POST',
      headers,
      body: JSON.stringify(lead),
      signal: AbortSignal.timeout(8000),
    });
    console.log(`Lead forwarded orderCode=${lead.orderCode} type=${lead.type} status=${resp.status}`);
  } catch (err) {
    console.error(`Lead forward error orderCode=${lead.orderCode}: ${err.message}`);
  }
}

const server = http.createServer(async (req, res) => {
  if (!ALLOWED_METHODS.has(req.method || '')) {
    sendText(res, 405, 'Method Not Allowed');
    return;
  }

  const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
  const pathname = reqUrl.pathname;
  const ip = getClientIp(req);

  if (req.method === 'GET' && pathname === '/health') {
    sendJson(res, 200, { ok: true });
    return;
  }

  if (req.method === 'GET' && pathname === '/api/public-config') {
    sendJson(res, 200, PUBLIC_CONFIG);
    return;
  }

  if (req.method === 'GET' && pathname === '/api/public-products') {
    if (!checkRateLimit(clickBuckets, ip, 120, 60 * 1000)) {
      sendJson(res, 429, { ok: false, error: 'Too Many Requests' });
      return;
    }
    const linkedSources = listSources().filter(
      (s) =>
        s.status === 'active' &&
        SLUG_RE.test(s.slug || '') &&
        isSafeExternalAffiliateUrl(String(s.affiliate_url || '').trim())
    );

    const sorted = [...linkedSources].sort((a, b) => Number(b.id) - Number(a.id));
    const products = sorted.map((s, idx) => buildPublicProduct(s, idx));
    const categories = Array.from(new Set(products.map((p) => p.category)));
    sendJson(res, 200, {
      ok: true,
      brand: PUBLIC_CONFIG.brandName || 'HHTech',
      total: products.length,
      linked_count: products.length,
      categories,
      products,
    });
    return;
  }

  if (req.method === 'GET' && pathname === '/api/plan-catalog') {
    if (!checkRateLimit(adminBuckets, ip, 120, 60 * 1000)) {
      sendJson(res, 429, { ok: false, error: 'Too Many Requests' });
      return;
    }
    if (!isAdminRequest(req)) {
      sendJson(res, 401, { ok: false, error: 'Unauthorized' });
      return;
    }
    const plan = readPlanCatalog();
    const overrides = readAffOverrides();
    const effective = getEffectiveAffLinks();
    const dbSources = listSources();
    const metaBySlug = new Map(plan.catalog.map((c) => [c.slug, c]));

    const catalog = dbSources
      .filter((s) => s.status === 'active')
      .map((s) => {
        const meta = metaBySlug.get(s.slug) || {};
        const effectiveTarget = s.affiliate_url || effective[s.slug] || s.product_url || '';
        const hasRealLink =
          Boolean(s.affiliate_url) ||
          isUrlConfigured(s.slug, effectiveTarget, s.product_url || meta.default_target_url || '', overrides);
        return {
          slug: s.slug,
          name: s.name,
          category: s.category,
          tag: s.tag,
          color: s.color,
          tier: s.tier,
          commission: s.commission,
          payout_model: s.payout_model,
          cookie_window: s.cookie_window,
          est_monthly_vnd: s.est_monthly_vnd,
          why_high_paying: s.why_high_paying,
          signup_url: s.signup_url || s.product_url || '',
          alt_signup_urls: meta.alt_signup_urls || [],
          signup_steps: s.signup_steps || '',
          default_target_url: s.product_url || meta.default_target_url || '',
          configured: hasRealLink,
        };
      });

    const dbPlans = listPlans({ format: 'video_cinema' }).map((p, idx) => ({
      plan_id: p.plan_code,
      day_offset: idx + 1,
      tag: p.tag,
      slug: p.slug,
      theme: 'cyber',
      badge: p.tag,
      title: p.title,
      hook: p.hook,
      scene_mix: safeParseJson(p.scene_mix_json, ['hook', 'comparison', 'chart', 'stat', 'point', 'outro']),
      goal: p.angle || `Chốt chuyển đổi qua /go/${p.slug}`,
      cta_url: `hhtech.cahy.io.vn/go/${p.slug}`,
      cta_label: p.cta_label || 'XEM LINK ĐỐI TÁC Ở BÌNH LUẬN',
    }));

    const existingPlanCodes = new Set(dbPlans.map((p) => p.plan_id));
    const extraBuiltinPlans = plan.plans.filter((p) => !existingPlanCodes.has(p.plan_id));
    const mergedPlans = [...dbPlans, ...extraBuiltinPlans];

    const seenTags = new Set(plan.channels.map((c) => c.tag));
    const mergedChannels = [...plan.channels];
    for (const s of dbSources) {
      if (s.tag && !seenTags.has(s.tag)) {
        seenTags.add(s.tag);
        mergedChannels.push({
          tag: s.tag,
          color: s.color || '#22D3EE',
          slug: s.slug,
          partner: s.name,
          theme: 'cyber',
        });
      }
    }

    sendJson(res, 200, {
      ok: true,
      version: plan.version,
      base_funnel_url: plan.base_funnel_url,
      connected_channels: plan.connected_channels,
      notes: plan.notes,
      catalog,
      channels: mergedChannels,
      plans: mergedPlans,
    });
    return;
  }

  if (req.method === 'GET' && pathname === '/api/admin/session') {
    sendJson(res, 200, {
      ok: true,
      authenticated: isAdminRequest(req),
      adminEnabled: Boolean(ADMIN_API_KEY),
    });
    return;
  }

  if (req.method === 'POST' && pathname === '/api/admin/login') {
    if (!checkRateLimit(adminLoginBuckets, ip, 10, 15 * 60 * 1000)) {
      sendJson(res, 429, { ok: false, error: 'Quá nhiều lần thử đăng nhập, vui lòng đợi ít phút.' });
      return;
    }
    if (!ADMIN_API_KEY) {
      sendJson(res, 503, { ok: false, error: 'Chưa cấu hình ADMIN_API_KEY trên máy chủ.' });
      return;
    }
    let body;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      sendJson(res, err.status || 400, { ok: false, error: err.message });
      return;
    }
    const candidate = typeof body.apiKey === 'string' ? body.apiKey.trim() : '';
    if (!timingSafeEqualStr(candidate, ADMIN_API_KEY)) {
      sendJson(res, 401, { ok: false, error: 'Admin API Key không chính xác.' });
      return;
    }
    pruneExpiredSessions();
    const sid = crypto.randomBytes(24).toString('hex');
    adminSessions.set(sid, { expiresAt: Date.now() + ADMIN_SESSION_TTL_MS });
    sendJson(
      res,
      200,
      { ok: true, authenticated: true },
      { 'Set-Cookie': buildAdminCookieHeader(req, sid, Math.floor(ADMIN_SESSION_TTL_MS / 1000)) }
    );
    return;
  }

  if (req.method === 'POST' && pathname === '/api/admin/logout') {
    const sid = getSessionIdFromReq(req);
    if (sid) adminSessions.delete(sid);
    sendJson(
      res,
      200,
      { ok: true, authenticated: false },
      { 'Set-Cookie': buildAdminCookieHeader(req, '', 0) }
    );
    return;
  }

  if (req.method === 'GET' && pathname === '/api/admin/aff-links') {
    if (!checkRateLimit(adminBuckets, ip, 120, 60 * 1000)) {
      sendJson(res, 429, { ok: false, error: 'Too Many Requests' });
      return;
    }
    if (!isAdminRequest(req)) {
      sendJson(res, 401, { ok: false, error: 'Unauthorized' });
      return;
    }
    const overrides = readAffOverrides();
    const links = { ...getEffectiveAffLinks() };
    for (const src of listSources()) {
      const target = src.affiliate_url || src.product_url || '';
      if (target) links[src.slug] = target;
      if (src.affiliate_url) overrides[src.slug] = src.affiliate_url;
    }
    const { totalClicks, clicksBySlug, clicksByUtmSource } = getClickStats();
    sendJson(res, 200, {
      ok: true,
      links,
      overrides,
      totalClicks,
      clicksBySlug,
      clicksByUtmSource,
    });
    return;
  }

  if (req.method === 'POST' && pathname === '/api/admin/aff-links') {
    if (!checkRateLimit(adminWriteBuckets, ip, 30, 15 * 60 * 1000)) {
      sendJson(res, 429, { ok: false, error: 'Quá nhiều lần lưu liên tiếp, thử lại sau ít phút.' });
      return;
    }
    if (!isAdminRequest(req)) {
      sendJson(res, 401, { ok: false, error: 'Unauthorized' });
      return;
    }
    let body;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      sendJson(res, err.status || 400, { ok: false, error: err.message });
      return;
    }
    const slug = sanitizeStr(body.slug, 32).toLowerCase();
    const rawUrl = typeof body.url === 'string' ? body.url.trim() : '';
    const dbSource = getSourceBySlug(slug);
    if (!ALLOWED_AFF_SLUGS.has(slug) && !dbSource) {
      sendJson(res, 400, { ok: false, error: 'Slug đối tác không tồn tại trong hệ thống.' });
      return;
    }
    if (rawUrl && !isSafeExternalAffiliateUrl(rawUrl)) {
      sendJson(res, 400, { ok: false, error: 'URL phải dùng HTTPS công khai hợp lệ (không chấp nhận localhost, IP nội bộ hoặc script URL).' });
      return;
    }
    if (dbSource) {
      updateSourceAffiliateUrlBySlug(slug, rawUrl);
    }
    const currentOverrides = readAffOverrides();
    if (!rawUrl) {
      delete currentOverrides[slug];
    } else if (ALLOWED_AFF_SLUGS.has(slug)) {
      currentOverrides[slug] = rawUrl;
    }
    if (ALLOWED_AFF_SLUGS.has(slug)) {
      writeAffOverrides(currentOverrides);
    }
    const effective = getEffectiveAffLinks();
    const finalUrl = rawUrl || dbSource?.product_url || effective[slug] || '';
    sendJson(res, 200, {
      ok: true,
      slug,
      url: finalUrl,
      overridden: Boolean(rawUrl),
    });
    return;
  }

  if (req.method === 'GET' && pathname === '/api/admin/sources') {
    if (!checkRateLimit(adminBuckets, ip, 120, 60 * 1000)) {
      sendJson(res, 429, { ok: false, error: 'Too Many Requests' });
      return;
    }
    if (!isAdminRequest(req)) {
      sendJson(res, 401, { ok: false, error: 'Unauthorized' });
      return;
    }
    const { totalClicks, humanClicks, botClicks, humanClicksBySlug, botClicksBySlug } = getClickStats();
    const sources = listSources().map((s) => ({
      ...s,
      clicks: humanClicksBySlug[s.slug] || 0,
      bot_clicks: botClicksBySlug[s.slug] || 0,
    }));
    sendJson(res, 200, { ok: true, totalClicks, humanClicks, botClicks, sources });
    return;
  }

  if (req.method === 'POST' && pathname === '/api/admin/sources') {
    if (!checkRateLimit(adminWriteBuckets, ip, 30, 15 * 60 * 1000)) {
      sendJson(res, 429, { ok: false, error: 'Thao tác quá nhanh, vui lòng thử lại sau ít phút.' });
      return;
    }
    if (!isAdminRequest(req)) {
      sendJson(res, 401, { ok: false, error: 'Unauthorized' });
      return;
    }
    let body;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      sendJson(res, err.status || 400, { ok: false, error: err.message });
      return;
    }

    const name = sanitizeStr(body.name, 100);
    const slug = sanitizeStr(body.slug, 32).toLowerCase();
    const category = sanitizeStr(body.category || 'AI & Automation', 48);
    const tag = sanitizeStr(body.tag || 'AFF-Custom', 32);
    const tier = sanitizeStr(body.tier || 'High-Ticket', 32);
    const commission = sanitizeStr(body.commission || '', 180);
    const productUrl = typeof body.product_url === 'string' ? body.product_url.trim() : '';
    const signupUrl = typeof body.signup_url === 'string' ? body.signup_url.trim() : '';
    const affiliateUrl = typeof body.affiliate_url === 'string' ? body.affiliate_url.trim() : '';
    const targetAudience = sanitizeStr(body.target_audience || '', 200);
    const notes = sanitizeStr(body.notes || '', 600);

    if (name.length < 2) {
      sendJson(res, 400, { ok: false, error: 'Tên sản phẩm Affiliate phải có ít nhất 2 ký tự.' });
      return;
    }
    if (!SLUG_RE.test(slug)) {
      sendJson(res, 400, { ok: false, error: 'Slug phải dài 2–32 ký tự (chữ thường a-z, số 0-9 và dấu gạch ngang).' });
      return;
    }
    if (getSourceBySlug(slug)) {
      sendJson(res, 409, { ok: false, error: `Slug /go/${slug} đã tồn tại trong cơ sở dữ liệu.` });
      return;
    }
    for (const [label, u] of [
      ['URL sản phẩm', productUrl],
      ['URL lấy link Aff', signupUrl],
      ['Link Affiliate cá nhân', affiliateUrl],
    ]) {
      if (u && !isSafeExternalAffiliateUrl(u)) {
        sendJson(res, 400, { ok: false, error: `${label} phải dùng HTTPS công khai hợp lệ.` });
        return;
      }
    }
    if (!productUrl && !affiliateUrl) {
      sendJson(res, 400, { ok: false, error: 'Cần nhập ít nhất URL sản phẩm hoặc Link Affiliate cá nhân.' });
      return;
    }

    const created = createSource({
      slug,
      name,
      category,
      tag,
      tier,
      commission,
      product_url: productUrl,
      signup_url: signupUrl || productUrl,
      affiliate_url: affiliateUrl,
      target_audience: targetAudience,
      notes,
    });
    sendJson(res, 201, { ok: true, source: { ...created, clicks: 0, research_count: 0, plan_count: 0 } });
    return;
  }

  if (req.method === 'POST' && pathname === '/api/admin/sources/update') {
    if (!checkRateLimit(adminWriteBuckets, ip, 30, 15 * 60 * 1000)) {
      sendJson(res, 429, { ok: false, error: 'Thao tác quá nhanh, vui lòng thử lại sau ít phút.' });
      return;
    }
    if (!isAdminRequest(req)) {
      sendJson(res, 401, { ok: false, error: 'Unauthorized' });
      return;
    }
    let body;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      sendJson(res, err.status || 400, { ok: false, error: err.message });
      return;
    }
    const id = Number(body.id);
    if (!Number.isInteger(id) || id <= 0) {
      sendJson(res, 400, { ok: false, error: 'ID nguồn không hợp lệ.' });
      return;
    }
    const existing = getSourceById(id);
    if (!existing) {
      sendJson(res, 404, { ok: false, error: 'Không tìm thấy nguồn Affiliate.' });
      return;
    }

    const patch = {};
    if (body.name !== undefined) {
      const nm = sanitizeStr(body.name, 100);
      if (nm.length < 2) {
        sendJson(res, 400, { ok: false, error: 'Tên nguồn phải có ít nhất 2 ký tự.' });
        return;
      }
      patch.name = nm;
    }
    if (body.category !== undefined) patch.category = sanitizeStr(body.category, 48);
    if (body.tag !== undefined) patch.tag = sanitizeStr(body.tag, 32);
    if (body.tier !== undefined) patch.tier = sanitizeStr(body.tier, 32);
    if (body.commission !== undefined) patch.commission = sanitizeStr(body.commission, 180);
    if (body.target_audience !== undefined) patch.target_audience = sanitizeStr(body.target_audience, 200);
    if (body.notes !== undefined) patch.notes = sanitizeStr(body.notes, 600);
    if (body.status !== undefined && (body.status === 'active' || body.status === 'paused')) {
      patch.status = body.status;
    }
    for (const urlField of ['product_url', 'signup_url', 'affiliate_url']) {
      if (body[urlField] !== undefined) {
        const u = typeof body[urlField] === 'string' ? body[urlField].trim() : '';
        if (u && !isSafeExternalAffiliateUrl(u)) {
          sendJson(res, 400, { ok: false, error: `${urlField} phải dùng HTTPS công khai hợp lệ.` });
          return;
        }
        patch[urlField] = u;
      }
    }

    const updated = updateSource(id, patch);
    if (patch.affiliate_url !== undefined && ALLOWED_AFF_SLUGS.has(existing.slug)) {
      const ov = readAffOverrides();
      if (patch.affiliate_url) ov[existing.slug] = patch.affiliate_url;
      else delete ov[existing.slug];
      writeAffOverrides(ov);
    }
    sendJson(res, 200, { ok: true, source: updated });
    return;
  }

  if (req.method === 'POST' && pathname === '/api/admin/sources/delete') {
    if (!checkRateLimit(adminWriteBuckets, ip, 30, 15 * 60 * 1000)) {
      sendJson(res, 429, { ok: false, error: 'Too Many Requests' });
      return;
    }
    if (!isAdminRequest(req)) {
      sendJson(res, 401, { ok: false, error: 'Unauthorized' });
      return;
    }
    let body;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      sendJson(res, err.status || 400, { ok: false, error: err.message });
      return;
    }
    const id = Number(body.id);
    if (!Number.isInteger(id) || id <= 0) {
      sendJson(res, 400, { ok: false, error: 'ID nguồn không hợp lệ.' });
      return;
    }
    const existing = getSourceById(id);
    if (!existing) {
      sendJson(res, 404, { ok: false, error: 'Không tìm thấy nguồn để xóa.' });
      return;
    }
    const ok = deleteSource(id);
    if (ok && ALLOWED_AFF_SLUGS.has(existing.slug)) {
      const ov = readAffOverrides();
      if (ov[existing.slug]) {
        delete ov[existing.slug];
        writeAffOverrides(ov);
      }
    }
    sendJson(res, 200, { ok });
    return;
  }

  if (req.method === 'POST' && pathname === '/api/admin/sources/research') {
    if (!checkRateLimit(adminResearchBuckets, ip, 10, 10 * 60 * 1000)) {
      sendJson(res, 429, { ok: false, error: 'Bạn vừa quét AI liên tiếp, vui lòng đợi ít phút.' });
      return;
    }
    if (!isAdminRequest(req)) {
      sendJson(res, 401, { ok: false, error: 'Unauthorized' });
      return;
    }
    let body;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      sendJson(res, err.status || 400, { ok: false, error: err.message });
      return;
    }
    const sourceId = Number(body.source_id);
    if (!Number.isInteger(sourceId) || sourceId <= 0) {
      sendJson(res, 400, { ok: false, error: 'source_id không hợp lệ.' });
      return;
    }
    const source = getSourceById(sourceId);
    if (!source) {
      sendJson(res, 404, { ok: false, error: 'Không tìm thấy nguồn Affiliate.' });
      return;
    }
    const extraQuery = sanitizeStr(body.extra_query || '', 120);
    const focusAngle = sanitizeStr(body.focus_angle || '', 180);
    const planCount = Math.max(1, Math.min(6, Number(body.plan_count) || 3));
    const formats = Array.isArray(body.formats) ? body.formats : ['video_cinema', 'post_article'];
    const targetScanUrl = source.product_url || source.signup_url || '';

    try {
      const [pageRes, searchRes] = await Promise.all([
        scanProductPage(targetScanUrl, isSafeExternalAffiliateUrl),
        runWebSearch(source.name, source.category, extraQuery),
      ]);

      const { contextSummary, plans } = await generateContextAndPlans({
        source,
        pageExcerpt: pageRes.excerpt,
        searchResults: searchRes.results,
        focusAngle,
        planCount,
        formats,
        litellmUrl: LITELLM_API_URL,
        litellmKey: LITELLM_API_KEY,
        litellmModel: LITELLM_MODEL,
        baseFunnelUrl: 'https://hhtech.cahy.io.vn',
      });

      const savedResearch = saveResearch({
        source_id: source.id,
        query: searchRes.queries.join(' | '),
        page_url: pageRes.pageUrl,
        page_excerpt: pageRes.excerpt,
        search_results: searchRes.results,
        context_summary: contextSummary,
      });

      const createdPlans = createPlansBatch(source.id, savedResearch.id, plans);

      sendJson(res, 201, {
        ok: true,
        research: {
          ...savedResearch,
          search_results: safeParseJson(savedResearch.search_results_json, []),
        },
        plans: createdPlans.map((p) => ({
          ...p,
          scene_mix: safeParseJson(p.scene_mix_json, []),
          outline: safeParseJson(p.outline_json, []),
        })),
      });
    } catch (err) {
      console.error(`Research error source_id=${sourceId}: ${err.message}`);
      sendJson(res, 502, { ok: false, error: 'Quét dữ liệu hoặc tổng hợp AI chưa thành công, vui lòng thử lại.' });
    }
    return;
  }

  if (req.method === 'GET' && pathname === '/api/admin/research') {
    if (!checkRateLimit(adminBuckets, ip, 120, 60 * 1000)) {
      sendJson(res, 429, { ok: false, error: 'Too Many Requests' });
      return;
    }
    if (!isAdminRequest(req)) {
      sendJson(res, 401, { ok: false, error: 'Unauthorized' });
      return;
    }
    const sourceIdParam = reqUrl.searchParams.get('source_id');
    const sourceId = sourceIdParam ? Number(sourceIdParam) : null;
    const rows = listResearchBySource(sourceId, 15).map((r) => ({
      ...r,
      search_results: safeParseJson(r.search_results_json, []),
    }));
    sendJson(res, 200, { ok: true, research: rows });
    return;
  }

  if (req.method === 'GET' && pathname === '/api/admin/plans') {
    if (!checkRateLimit(adminBuckets, ip, 120, 60 * 1000)) {
      sendJson(res, 429, { ok: false, error: 'Too Many Requests' });
      return;
    }
    if (!isAdminRequest(req)) {
      sendJson(res, 401, { ok: false, error: 'Unauthorized' });
      return;
    }
    const filters = {
      source_id: reqUrl.searchParams.get('source_id') || '',
      format: reqUrl.searchParams.get('format') || '',
      status: reqUrl.searchParams.get('status') || '',
    };
    const rows = listPlans(filters).map((p) => ({
      ...p,
      scene_mix: safeParseJson(p.scene_mix_json, []),
      outline: safeParseJson(p.outline_json, []),
    }));
    sendJson(res, 200, { ok: true, plans: rows });
    return;
  }

  if (req.method === 'POST' && pathname === '/api/admin/plans/status') {
    if (!checkRateLimit(adminWriteBuckets, ip, 30, 15 * 60 * 1000)) {
      sendJson(res, 429, { ok: false, error: 'Too Many Requests' });
      return;
    }
    if (!isAdminRequest(req)) {
      sendJson(res, 401, { ok: false, error: 'Unauthorized' });
      return;
    }
    let body;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      sendJson(res, err.status || 400, { ok: false, error: err.message });
      return;
    }
    const id = Number(body.id);
    const status = sanitizeStr(body.status, 24);
    const updated = Number.isInteger(id) && id > 0 ? updatePlanStatus(id, status) : null;
    if (!updated) {
      sendJson(res, 400, { ok: false, error: 'Không thể cập nhật trạng thái plan.' });
      return;
    }
    sendJson(res, 200, { ok: true, plan: updated });
    return;
  }

  if (req.method === 'POST' && pathname === '/api/admin/plans/delete') {
    if (!checkRateLimit(adminWriteBuckets, ip, 30, 15 * 60 * 1000)) {
      sendJson(res, 429, { ok: false, error: 'Too Many Requests' });
      return;
    }
    if (!isAdminRequest(req)) {
      sendJson(res, 401, { ok: false, error: 'Unauthorized' });
      return;
    }
    let body;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      sendJson(res, err.status || 400, { ok: false, error: err.message });
      return;
    }
    const id = Number(body.id);
    if (!Number.isInteger(id) || id <= 0) {
      sendJson(res, 400, { ok: false, error: 'ID plan không hợp lệ.' });
      return;
    }
    const ok = deletePlan(id);
    sendJson(res, ok ? 200 : 404, { ok });
    return;
  }

  if (req.method === 'POST' && pathname === '/api/admin/plans/produce') {
    if (!checkRateLimit(adminTriggerBuckets, ip, 10, 10 * 60 * 1000)) {
      sendJson(res, 429, { ok: false, error: 'Bạn đã gửi quá nhiều lệnh render liên tiếp, vui lòng đợi vài phút.' });
      return;
    }
    if (!isAdminRequest(req)) {
      sendJson(res, 401, { ok: false, error: 'Unauthorized' });
      return;
    }
    let body;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      sendJson(res, err.status || 400, { ok: false, error: err.message });
      return;
    }
    const id = Number(body.plan_id);
    if (!Number.isInteger(id) || id <= 0) {
      sendJson(res, 400, { ok: false, error: 'ID plan không hợp lệ.' });
      return;
    }
    const plan = getPlanById(id);
    if (!plan) {
      sendJson(res, 404, { ok: false, error: 'Không tìm thấy plan.' });
      return;
    }
    if (!isValidHttpUrl(N8N_AFF_WEBHOOK_URL)) {
      sendJson(res, 503, { ok: false, error: 'Webhook n8n chưa được cấu hình hợp lệ.' });
      return;
    }
    const latestResearch = getLatestResearchBySource(plan.source_id);
    const dynamicPayload = {
      plan_id: plan.plan_code,
      title: plan.title,
      hook: plan.hook,
      slug: plan.slug,
      tag: plan.tag || 'AFF-Custom',
      badge: (plan.tag || 'HHTECH AFF').toUpperCase(),
      theme: 'cyber',
      scene_mix: safeParseJson(plan.scene_mix_json, ['hook', 'comparison', 'chart', 'stat', 'point', 'outro']),
      goal: plan.angle || `Chốt chuyển đổi ${plan.source_name} qua /go/${plan.slug}`,
      cta_url: `hhtech.cahy.io.vn/go/${plan.slug}`,
      cta_label: plan.cta_label || 'XEM LINK ĐỐI TÁC Ở BÌNH LUẬN',
      context_summary: latestResearch?.context_summary || '',
    };

    try {
      const resp = await fetch(N8N_AFF_WEBHOOK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(dynamicPayload),
        signal: AbortSignal.timeout(10000),
      });
      if (!resp.ok) {
        console.error(`Produce plan upstream HTTP ${resp.status} plan_id=${plan.plan_code}`);
        sendJson(res, 502, { ok: false, error: 'Không thể kích hoạt luồng render n8n lúc này.' });
        return;
      }
      updatePlanStatus(plan.id, 'rendering');
      sendJson(res, 202, {
        ok: true,
        plan_id: plan.plan_code,
        status: resp.status,
        message: `Đã gửi lệnh dựng video ${plan.plan_code} sang n8n -> Cinema Pro v2 -> Postiz (6 kênh).`,
      });
    } catch (err) {
      console.error(`Produce plan error id=${id}: ${err.message}`);
      sendJson(res, 502, { ok: false, error: 'Kết nối tới n8n bị gián đoạn khi kích hoạt render.' });
    }
    return;
  }

  if (req.method === 'GET' && pathname === '/api/admin/candidates') {
    if (!checkRateLimit(adminBuckets, ip, 120, 60 * 1000)) {
      sendJson(res, 429, { ok: false, error: 'Too Many Requests' });
      return;
    }
    if (!isAdminRequest(req)) {
      sendJson(res, 401, { ok: false, error: 'Unauthorized' });
      return;
    }
    const statusFilter = sanitizeStr(reqUrl.searchParams.get('status') || 'all', 16).toLowerCase();
    const allRows = listCandidates({ status: 'all' });
    const counts = { new: 0, approved: 0, dismissed: 0 };
    for (const r of allRows) {
      if (r.status in counts) counts[r.status] += 1;
    }
    const filtered = statusFilter && statusFilter !== 'all'
      ? allRows.filter((r) => r.status === statusFilter)
      : allRows;
    sendJson(res, 200, {
      ok: true,
      candidates: filtered.map((c) => ({
        ...c,
        video_hooks: safeParseJson(c.video_hooks_json, []),
      })),
      counts,
      integrations: {
        accesstrade: Boolean(ACCESSTRADE_API_TOKEN),
        impact: Boolean(IMPACT_ACCOUNT_SID && IMPACT_AUTH_TOKEN),
      },
    });
    return;
  }

  if (req.method === 'POST' && pathname === '/api/admin/candidates/hunt') {
    if (!checkRateLimit(adminHuntBuckets, ip, 10, 15 * 60 * 1000)) {
      sendJson(res, 429, { ok: false, error: 'Bạn đã chạy săn kèo quá nhiều lần liên tiếp, thử lại sau ít phút.' });
      return;
    }
    if (!isAdminRequest(req)) {
      sendJson(res, 401, { ok: false, error: 'Unauthorized' });
      return;
    }
    let body = {};
    try {
      body = await readJsonBody(req);
    } catch (err) {
      sendJson(res, err.status || 400, { ok: false, error: err.message });
      return;
    }
    const topic = sanitizeStr(body.topic || 'all', 32) || 'all';
    const customQuery = sanitizeStr(body.custom_query || '', 120);
    const maxResults = Math.max(1, Math.min(8, Number(body.max_results) || 5));

    const existingSlugs = new Set([
      ...listSources().map((s) => s.slug),
      ...listCandidates().map((c) => c.slug),
    ]);

    try {
      const huntRes = await huntAffiliateCandidates({
        topic,
        customQuery,
        maxResults,
        existingSlugs,
        litellmUrl: LITELLM_API_URL,
        litellmKey: LITELLM_API_KEY,
        litellmModel: LITELLM_MODEL,
        accesstradeToken: ACCESSTRADE_API_TOKEN,
        impactSid: IMPACT_ACCOUNT_SID,
        impactToken: IMPACT_AUTH_TOKEN,
        isSafeUrlFn: isSafeExternalAffiliateUrl,
      });

      const combined = [...huntRes.api_candidates, ...huntRes.verified_candidates];
      const added = [];
      for (const cand of combined) {
        const saved = upsertCandidate(cand);
        if (saved) {
          added.push({
            ...saved,
            video_hooks: safeParseJson(saved.video_hooks_json, []),
          });
        }
      }
      const totalNew = listCandidates({ status: 'new' }).length;

      sendJson(res, 200, {
        ok: true,
        topic: huntRes.topic,
        raw_hits: huntRes.raw_hits,
        added_count: added.length,
        added,
        total_new: totalNew,
        errors: huntRes.errors,
      });
    } catch (err) {
      console.error(`Affiliate hunt error: ${err.message}`);
      sendJson(res, 502, { ok: false, error: 'Quét tìm kèo mới gặp lỗi kết nối AI/Search.' });
    }
    return;
  }

  if (req.method === 'POST' && pathname === '/api/admin/candidates/approve') {
    if (!checkRateLimit(adminWriteBuckets, ip, 20, 15 * 60 * 1000)) {
      sendJson(res, 429, { ok: false, error: 'Too Many Requests' });
      return;
    }
    if (!isAdminRequest(req)) {
      sendJson(res, 401, { ok: false, error: 'Unauthorized' });
      return;
    }
    let body;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      sendJson(res, err.status || 400, { ok: false, error: err.message });
      return;
    }
    const id = Number(body.id);
    if (!Number.isInteger(id) || id <= 0) {
      sendJson(res, 400, { ok: false, error: 'ID kèo không hợp lệ.' });
      return;
    }
    const candidate = getCandidateById(id);
    if (!candidate) {
      sendJson(res, 404, { ok: false, error: 'Không tìm thấy kèo ứng viên.' });
      return;
    }
    const providedAffUrl = typeof body.affiliate_url === 'string' ? body.affiliate_url.trim() : '';
    const finalAffUrl = providedAffUrl || String(candidate.auto_aff_url || '').trim();
    if (finalAffUrl && !isSafeExternalAffiliateUrl(finalAffUrl)) {
      sendJson(res, 400, { ok: false, error: 'Link Affiliate cá nhân phải dùng HTTPS công khai hợp lệ.' });
      return;
    }

    let source = getSourceBySlug(candidate.slug);
    const notesText = [candidate.niche_reason, candidate.pitch_vi].filter(Boolean).join('\n\n').slice(0, 800);
    if (source) {
      source = updateSource(source.id, {
        name: candidate.name,
        category: candidate.category,
        tag: candidate.tag,
        commission: candidate.commission,
        payout_model: candidate.payout_model,
        cookie_window: candidate.cookie_window,
        why_high_paying: candidate.niche_reason,
        signup_url: candidate.signup_url,
        product_url: candidate.product_url,
        ...(finalAffUrl ? { affiliate_url: finalAffUrl } : {}),
        notes: notesText,
      });
    } else {
      source = createSource({
        slug: candidate.slug,
        name: candidate.name,
        category: candidate.category,
        tag: candidate.tag,
        commission: candidate.commission,
        payout_model: candidate.payout_model,
        cookie_window: candidate.cookie_window,
        why_high_paying: candidate.niche_reason,
        signup_url: candidate.signup_url,
        product_url: candidate.product_url,
        affiliate_url: finalAffUrl,
        target_audience: 'Dev AI, Automation n8n & Quant Trader VN',
        notes: notesText,
      });
    }

    markCandidateStatus(candidate.id, 'approved', source.id);

    let plansCreated = [];
    let researchWarning = '';
    if (body.auto_research !== false && LITELLM_API_URL) {
      try {
        const [pageRes, searchRes] = await Promise.all([
          scanProductPage(source.product_url, isSafeExternalAffiliateUrl),
          runWebSearch(source.name, source.category, ''),
        ]);
        const { contextSummary, plans } = await generateContextAndPlans({
          source,
          pageExcerpt: pageRes.excerpt,
          searchResults: searchRes.results,
          focusAngle: candidate.niche_reason || '',
          planCount: 3,
          formats: ['video_cinema', 'post_article'],
          litellmUrl: LITELLM_API_URL,
          litellmKey: LITELLM_API_KEY,
          litellmModel: LITELLM_MODEL,
        });
        const savedResearch = saveResearch({
          source_id: source.id,
          query: searchRes.queries.join(' | '),
          page_url: pageRes.pageUrl,
          page_excerpt: pageRes.excerpt,
          search_results: searchRes.results,
          context_summary: contextSummary,
        });
        plansCreated = createPlansBatch(source.id, savedResearch.id, plans);
      } catch (err) {
        researchWarning = `Đã nạp nguồn vào DB nhưng bước tự quét AI tạm lỗi: ${err.message}`;
      }
    }

    sendJson(res, 200, {
      ok: true,
      source,
      plans_created: plansCreated.length,
      research_warning: researchWarning,
    });
    return;
  }

  if (req.method === 'POST' && pathname === '/api/admin/candidates/dismiss') {
    if (!checkRateLimit(adminWriteBuckets, ip, 30, 15 * 60 * 1000)) {
      sendJson(res, 429, { ok: false, error: 'Too Many Requests' });
      return;
    }
    if (!isAdminRequest(req)) {
      sendJson(res, 401, { ok: false, error: 'Unauthorized' });
      return;
    }
    let body;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      sendJson(res, err.status || 400, { ok: false, error: err.message });
      return;
    }
    const id = Number(body.id);
    const action = sanitizeStr(body.action || 'dismiss', 16).toLowerCase();
    if (!Number.isInteger(id) || id <= 0) {
      sendJson(res, 400, { ok: false, error: 'ID kèo không hợp lệ.' });
      return;
    }
    if (action === 'delete') {
      const ok = deleteCandidate(id);
      sendJson(res, ok ? 200 : 404, { ok });
      return;
    }
    const targetStatus = action === 'restore' ? 'new' : 'dismissed';
    const updated = markCandidateStatus(id, targetStatus, null);
    sendJson(res, updated ? 200 : 404, { ok: Boolean(updated), candidate: updated });
    return;
  }

  if (req.method === 'POST' && pathname === '/api/admin/trigger-video') {
    if (!checkRateLimit(adminTriggerBuckets, ip, 10, 10 * 60 * 1000)) {
      sendJson(res, 429, { ok: false, error: 'Bạn đã gửi quá nhiều lệnh render liên tiếp, vui lòng đợi vài phút.' });
      return;
    }
    if (!isAdminRequest(req)) {
      sendJson(res, 401, { ok: false, error: 'Unauthorized' });
      return;
    }
    let body;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      sendJson(res, err.status || 400, { ok: false, error: err.message });
      return;
    }
    const planId = sanitizeStr(body.plan_id, 48);
    const planData = readPlanCatalog();
    const dbPlans = listPlans();
    const matchedDb = dbPlans.find((p) => p.plan_code === planId);
    const isBuiltin = planData.plans.some((p) => p.plan_id === planId);
    if (!planId || (!matchedDb && !isBuiltin)) {
      sendJson(res, 400, { ok: false, error: 'Mã plan_id không hợp lệ.' });
      return;
    }
    if (!isValidHttpUrl(N8N_AFF_WEBHOOK_URL)) {
      sendJson(res, 503, { ok: false, error: 'Webhook n8n chưa được cấu hình hợp lệ.' });
      return;
    }
    let outboundPayload = { plan_id: planId };
    if (matchedDb) {
      const latestResearch = getLatestResearchBySource(matchedDb.source_id);
      outboundPayload = {
        plan_id: matchedDb.plan_code,
        title: matchedDb.title,
        hook: matchedDb.hook,
        slug: matchedDb.slug,
        tag: matchedDb.tag || 'AFF-Custom',
        badge: (matchedDb.tag || 'HHTECH AFF').toUpperCase(),
        theme: 'cyber',
        scene_mix: safeParseJson(matchedDb.scene_mix_json, ['hook', 'comparison', 'chart', 'stat', 'point', 'outro']),
        goal: matchedDb.angle || `Chốt chuyển đổi ${matchedDb.source_name} qua /go/${matchedDb.slug}`,
        cta_url: `hhtech.cahy.io.vn/go/${matchedDb.slug}`,
        cta_label: matchedDb.cta_label || 'XEM LINK ĐỐI TÁC Ở BÌNH LUẬN',
        context_summary: latestResearch?.context_summary || '',
      };
    }
    try {
      const resp = await fetch(N8N_AFF_WEBHOOK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(outboundPayload),
        signal: AbortSignal.timeout(10000),
      });
      if (!resp.ok) {
        console.error(`Trigger video upstream HTTP ${resp.status} plan_id=${planId}`);
        sendJson(res, 502, { ok: false, error: 'Không thể kích hoạt luồng render n8n lúc này.' });
        return;
      }
      if (matchedDb) updatePlanStatus(matchedDb.id, 'rendering');
      sendJson(res, 202, {
        ok: true,
        plan_id: planId,
        status: resp.status,
        message: `Đã gửi lệnh sản xuất video ${planId} sang n8n -> Cinema Pro v2 -> Postiz (6 kênh).`,
      });
    } catch (err) {
      console.error(`Trigger video error plan_id=${planId}: ${err.message}`);
      sendJson(res, 502, { ok: false, error: 'Kết nối tới n8n bị gián đoạn khi kích hoạt render.' });
    }
    return;
  }

  if (req.method === 'POST' && pathname === '/api/lead') {
    if (!checkRateLimit(leadBuckets, ip, 20, 15 * 60 * 1000)) {
      sendJson(res, 429, { ok: false, error: 'Bạn thao tác quá nhanh, vui lòng thử lại sau ít phút.' });
      return;
    }

    let body;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      sendJson(res, err.status || 400, { ok: false, error: err.message });
      return;
    }

    const type = sanitizeStr(body.type, 32);
    const name = sanitizeStr(body.name, 80);
    const contact = sanitizeStr(body.contact, 80);
    const email = sanitizeStr(body.email || '', 120);
    const niche = sanitizeStr(body.niche || '', 80);
    const note = sanitizeStr(body.note || '', 500);
    const rawUtm = body.utm && typeof body.utm === 'object' ? body.utm : {};
    const utm = {
      source: sanitizeStr(rawUtm.source || '', 64),
      medium: sanitizeStr(rawUtm.medium || '', 64),
      campaign: sanitizeStr(rawUtm.campaign || '', 64),
    };

    if (!ALLOWED_LEAD_TYPES.has(type)) {
      sendJson(res, 400, { ok: false, error: 'Loại đăng ký không hợp lệ.' });
      return;
    }
    if (name.length < 2) {
      sendJson(res, 400, { ok: false, error: 'Vui lòng nhập họ tên (tối thiểu 2 ký tự).' });
      return;
    }
    if (contact.length < 4) {
      sendJson(res, 400, { ok: false, error: 'Vui lòng nhập Zalo / Telegram / SĐT liên hệ.' });
      return;
    }
    if (email && !EMAIL_RE.test(email)) {
      sendJson(res, 400, { ok: false, error: 'Email không đúng định dạng.' });
      return;
    }

    const orderCode = `HHT-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const leadRecord = {
      ts: new Date().toISOString(),
      orderCode,
      type,
      name,
      contact,
      email,
      niche,
      note,
      utm,
    };

    appendJsonl(LEADS_FILE, leadRecord);
    void notifyN8n(leadRecord);

    const messages = {
      lead_magnet: 'Đã ghi nhận thông tin! Bạn có thể tham gia nhóm nhận template ngay bên dưới.',
      starter_kit: `Đã tạo mã đơn ${orderCode}. Vui lòng chuyển khoản đúng nội dung để nhận Starter Kit tự động.`,
      b2b_setup: `Đã ghi nhận yêu cầu ${orderCode}. Team HHTech sẽ liên hệ tư vấn & demo cho bạn qua Zalo/Telegram.`,
    };

    sendJson(res, 201, {
      ok: true,
      orderCode,
      type,
      message: messages[type],
    });
    return;
  }

  if ((req.method === 'GET' || req.method === 'HEAD') && pathname === '/u/script.js') {
    if (!checkRateLimit(clickBuckets, ip, 120, 60 * 1000)) {
      sendText(res, 429, 'Too Many Requests');
      return;
    }
    const script = await umamiClient.proxyScript();
    const buf = Buffer.from(script.body, 'utf8');
    res.writeHead(200, {
      ...SECURITY_HEADERS,
      'Content-Type': 'application/javascript; charset=utf-8',
      'Content-Length': String(buf.length),
      'Cache-Control': 'public, max-age=300',
    });
    if (req.method === 'HEAD') res.end();
    else res.end(buf);
    return;
  }

  if (req.method === 'POST' && pathname === '/u/api/send') {
    if (!checkRateLimit(umamiSendBuckets, ip, 120, 60 * 1000)) {
      sendJson(res, 429, { ok: false, error: 'Too Many Requests' });
      return;
    }
    let rawBody;
    try {
      rawBody = await readRawBody(req);
    } catch (err) {
      sendJson(res, err.status || 400, { ok: false, error: err.message });
      return;
    }
    const upstream = await umamiClient.proxySend(rawBody, req.headers, ip);
    if (upstream.status === 204) {
      res.writeHead(204, { ...SECURITY_HEADERS, 'Cache-Control': 'no-store' });
      res.end();
      return;
    }
    const out = Buffer.from(upstream.body || '', 'utf8');
    res.writeHead(upstream.status, {
      ...SECURITY_HEADERS,
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Length': String(out.length),
      'Cache-Control': 'no-store',
    });
    res.end(out);
    return;
  }

  if (req.method === 'GET' && pathname === '/api/admin/analytics') {
    if (!checkRateLimit(adminBuckets, ip, 120, 60 * 1000)) {
      sendJson(res, 429, { ok: false, error: 'Too Many Requests' });
      return;
    }
    if (!ADMIN_API_KEY) {
      sendJson(res, 503, { ok: false, error: 'Admin analytics disabled' });
      return;
    }
    if (!isAdminRequest(req)) {
      sendJson(res, 401, { ok: false, error: 'Unauthorized' });
      return;
    }
    const rawDays = Number(reqUrl.searchParams.get('days') || '7');
    const days = ALLOWED_ANALYTICS_DAYS.has(rawDays) ? rawDays : 7;
    const clicks = summarizeClicks(readJsonl(CLICKS_FILE), days);
    const umami = await umamiClient.getSummary(days);
    const umamiPublicUrl = isValidHttpUrl(UMAMI_PUBLIC_URL) ? UMAMI_PUBLIC_URL : '';
    sendJson(res, 200, { ok: true, rangeDays: days, clicks, umami, umamiPublicUrl });
    return;
  }

  if (req.method === 'GET' && pathname.startsWith('/go/')) {
    if (!checkRateLimit(clickBuckets, ip, 60, 60 * 1000)) {
      sendText(res, 429, 'Too Many Requests');
      return;
    }

    const slug = pathname.slice(4).toLowerCase();
    if (!SLUG_RE.test(slug)) {
      sendText(res, 404, 'Not Found');
      return;
    }
    const dbSource = getSourceBySlug(slug);
    const overrides = readAffOverrides();
    let candidateTarget = '';
    if (slug === 'telegram') {
      candidateTarget = PUBLIC_CONFIG.telegramGroupUrl || '';
    } else if (dbSource && isSafeExternalAffiliateUrl(dbSource.affiliate_url)) {
      candidateTarget = dbSource.affiliate_url.trim();
    } else if (isSafeExternalAffiliateUrl(overrides[slug])) {
      candidateTarget = overrides[slug].trim();
    } else if (isSafeExternalAffiliateUrl(AFFILIATE_SLUGS[slug])) {
      candidateTarget = AFFILIATE_SLUGS[slug].trim();
    }
    if (!candidateTarget || !isSafeExternalAffiliateUrl(candidateTarget)) {
      res.writeHead(302, {
        ...SECURITY_HEADERS,
        Location: '/#products',
        'Cache-Control': 'no-store',
      });
      res.end();
      return;
    }
    const target = candidateTarget;
    const utm_source = sanitizeStr(reqUrl.searchParams.get('utm_source') || '', 64);
    const utm_medium = sanitizeStr(reqUrl.searchParams.get('utm_medium') || '', 64);
    const utm_campaign = sanitizeStr(reqUrl.searchParams.get('utm_campaign') || '', 64);
    const ref = sanitizeStr(req.headers.referer || '', 120);
    const ua = sanitizeStr(req.headers['user-agent'] || '', 240);
    const bot = isBotUserAgent(ua);
    const ip_hash = hashClientIp(ip, IP_HASH_SALT);

    appendJsonl(CLICKS_FILE, {
      ts: new Date().toISOString(),
      slug,
      utm_source,
      utm_medium,
      utm_campaign,
      ref,
      ua,
      ip_hash,
      bot,
    });

    if (!bot && umamiClient.isEnabled()) {
      umamiClient.trackServerEvent({
        urlPath: `${reqUrl.pathname}${reqUrl.search}`,
        referrer: ref,
        userAgent: ua,
        acceptLanguage: req.headers['accept-language'] || '',
        clientIp: ip,
        hostname: req.headers.host || SITE_DOMAIN,
        eventName: 'aff_click',
        eventData: {
          slug,
          source: utm_source || 'direct',
          medium: utm_medium || 'direct',
          campaign: utm_campaign || '',
        },
      });
    }

    res.writeHead(302, {
      ...SECURITY_HEADERS,
      Location: target,
      'Cache-Control': 'no-store',
    });
    res.end();
    return;
  }

  if (req.method === 'GET' && pathname === '/api/stats') {
    if (!checkRateLimit(adminBuckets, ip, 120, 60 * 1000)) {
      sendJson(res, 429, { ok: false, error: 'Too Many Requests' });
      return;
    }
    if (!ADMIN_API_KEY) {
      sendJson(res, 503, { ok: false, error: 'Admin stats disabled' });
      return;
    }
    if (!isAdminRequest(req)) {
      sendJson(res, 401, { ok: false, error: 'Unauthorized' });
      return;
    }

    const leads = readJsonl(LEADS_FILE);
    const clicks = readJsonl(CLICKS_FILE);

    const leadsByType = { lead_magnet: 0, starter_kit: 0, b2b_setup: 0 };
    for (const l of leads) {
      if (l.type in leadsByType) leadsByType[l.type] += 1;
    }

    const clicksBySlug = {};
    const humanClicksBySlug = {};
    const botClicksBySlug = {};
    const clicksByUtmSource = {};
    let humanClicks = 0;
    let botClicks = 0;
    for (const c of clicks) {
      const isBot = c.bot === true;
      if (isBot) botClicks += 1;
      else humanClicks += 1;
      if (c.slug) {
        clicksBySlug[c.slug] = (clicksBySlug[c.slug] || 0) + 1;
        if (isBot) botClicksBySlug[c.slug] = (botClicksBySlug[c.slug] || 0) + 1;
        else humanClicksBySlug[c.slug] = (humanClicksBySlug[c.slug] || 0) + 1;
      }
      const src = c.utm_source || '(direct)';
      clicksByUtmSource[src] = (clicksByUtmSource[src] || 0) + 1;
    }

    const recentLeads = leads
      .slice(-20)
      .reverse()
      .map((l) => ({
        ts: l.ts,
        orderCode: l.orderCode,
        type: l.type,
        name: l.name,
        contact: maskValue(l.contact),
        email: maskValue(l.email),
        niche: l.niche,
        utm: l.utm,
      }));

    sendJson(res, 200, {
      ok: true,
      totalLeads: leads.length,
      leadsByType,
      totalClicks: clicks.length,
      humanClicks,
      botClicks,
      clicksBySlug,
      humanClicksBySlug,
      botClicksBySlug,
      clicksByUtmSource,
      recentLeads,
    });
    return;
  }

  if ((req.method === 'GET' || req.method === 'HEAD') && pathname in STATIC_FILES) {
    const entry = STATIC_FILES[pathname];
    if (entry.adminOnly && !isAdminRequest(req)) {
      if (pathname === '/plan' || pathname === '/plan.html') {
        res.writeHead(302, {
          ...SECURITY_HEADERS,
          Location: '/admin?next=/plan',
          'Cache-Control': 'no-store',
          'X-Robots-Tag': 'noindex, nofollow',
        });
        res.end();
        return;
      }
      sendText(res, 401, 'Unauthorized');
      return;
    }
    const fileName = entry.file;
    const contentType = entry.type;
    const resolved = path.resolve(PUBLIC_DIR, fileName);
    if (!resolved.startsWith(PUBLIC_DIR + path.sep)) {
      sendText(res, 403, 'Forbidden');
      return;
    }
    let content = fs.readFileSync(resolved);
    if ((pathname === '/' || pathname === '/index.html') && umamiClient.isEnabled() && UUID_RE.test(UMAMI_WEBSITE_ID)) {
      const trackerTag = `  <script defer src="/u/script.js" data-host-url="/u" data-website-id="${UMAMI_WEBSITE_ID}"></script>\n  </body>`;
      const html = content.toString('utf8').replace('</body>', trackerTag);
      content = Buffer.from(html, 'utf8');
    }
    const headers = {
      ...SECURITY_HEADERS,
      'Content-Type': contentType,
      'Content-Length': String(content.length),
      'Cache-Control': entry.noIndex ? 'no-store' : (entry.cache || 'no-cache'),
    };
    if (entry.noIndex) {
      headers['X-Robots-Tag'] = 'noindex, nofollow';
    }
    res.writeHead(200, headers);
    if (req.method === 'HEAD') {
      res.end();
    } else {
      res.end(content);
    }
    return;
  }

  if (req.method === 'GET' || req.method === 'HEAD') {
    for (const mount of ASSET_MOUNTS) {
      if (!pathname.startsWith(mount.prefix)) continue;
      const rawName = pathname.slice(mount.prefix.length);
      const safeName = path.basename(rawName);
      if (!rawName || rawName !== safeName || !ASSET_NAME_RE.test(safeName) || !safeName.endsWith(mount.ext)) {
        sendText(res, 404, 'Not Found');
        return;
      }
      const resolved = path.resolve(mount.dir, safeName);
      if (!resolved.startsWith(mount.dir + path.sep) || !fs.existsSync(resolved)) {
        sendText(res, 404, 'Not Found');
        return;
      }
      const content = fs.readFileSync(resolved);
      res.writeHead(200, {
        ...SECURITY_HEADERS,
        'Content-Type': mount.type,
        'Content-Length': String(content.length),
        'Cache-Control': mount.cache,
      });
      if (req.method === 'HEAD') {
        res.end();
      } else {
        res.end(content);
      }
      return;
    }
  }

  sendText(res, 404, 'Not Found');
});

server.listen(PORT, HOST, () => {
  console.log(`hhtech-funnel listening on ${HOST}:${PORT}`);
});
