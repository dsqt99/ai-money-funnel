import { scanProductPage, extractJsonObject } from './research.mjs';

const EXCLUDED_DOMAINS = ['cursor.com', 'perplexity.ai', 'coolify.io', 'v0.dev', 'v0.app'];

function buildPitchEn(name) {
  return `Hi ${name} team, I run HHTech (https://hhtech.cahy.io.vn), an automated AI Engineering & Quant Trading media network targeting Vietnamese developers, automation builders, and algorithmic traders across 6 channels (YouTube Shorts, Facebook Reels, Instagram Reels, Threads, TikTok, and X). We publish daily 60s technical breakdowns and workflow tutorials with tracked links and pinned comments. I would love to join your affiliate program to feature ${name} in dedicated n8n/Python tutorials and comparison videos.`;
}

function buildPitchVi(name) {
  return `Chào đội ngũ ${name}, mình vận hành hệ thống media HHTech (https://hhtech.cahy.io.vn) chuyên chia sẻ kỹ thuật AI Automation, n8n và Quant Trading bằng Python tới tệp lập trình viên & trader tại Việt Nam qua 6 kênh (YouTube, Facebook, Instagram, Threads, TikTok, X). Mình muốn đăng ký làm đối tác Affiliate để lồng ghép ${name} vào chuỗi video hướng dẫn thực chiến và bài so sánh công cụ hàng tuần.`;
}

export const CURATED_NICHE_CANDIDATES = [
  {
    slug: 'firecrawl',
    name: 'Firecrawl',
    category: 'AI & Automation',
    tag: 'AFF-AI-Agent',
    product_url: 'https://www.firecrawl.dev',
    signup_url: 'https://partners.dub.co/firecrawl',
    network: 'Dub Partners',
    commission: '25% recurring (12 tháng) -> 15% trọn đời',
    payout_model: 'Recurring Revenue Share',
    cookie_window: '60 ngày',
    fit_score: 10,
    niche_reason:
      'Mọi luồng n8n và AI Agent đọc web đều gặp lỗi chặn Cloudflare/JS; Firecrawl chuyển web thành Markdown sạch cho RAG nên tỷ lệ dev VN nâng cấp gói cực cao.',
    video_hooks: [
      'Bot n8n của bạn toàn lỗi 403 khi đọc báo? Đây là API biến mọi website thành Markdown cho AI trong 1 dòng.',
      'Đừng viết regex cào HTML nữa — cách RAG Agent đọc 100 trang web sạch bong không dính rác.',
    ],
    pitch_en: buildPitchEn('Firecrawl'),
    pitch_vi: buildPitchVi('Firecrawl'),
    discovery_source: 'curated',
    auto_aff_url: '',
  },
  {
    slug: 'apify',
    name: 'Apify',
    category: 'AI & Automation',
    tag: 'AFF-Crawler',
    product_url: 'https://apify.com',
    signup_url: 'https://apify.com/partners/affiliates',
    network: 'FirstPromoter',
    commission: '20% (3 tháng đầu) -> 30% recurring (cap tới $2,500-$5,000/khách)',
    payout_model: 'Recurring Revenue Share',
    cookie_window: '30 ngày',
    fit_score: 10,
    niche_reason:
      'Kho 4.000+ Actor crawl TikTok, Facebook, Google Maps, Shopee tích hợp thẳng n8n; dân agency & automation VN cực kỳ cần và gia hạn hàng tháng.',
    video_hooks: [
      'Cách kéo 1.000 bình luận TikTok và data Google Maps về n8n mà không cần viết 1 dòng Selenium.',
      'Tại sao scraper Python tự viết cứ vài tuần lại gãy? Bí mật nằm ở 4.000 Actor chạy sẵn trên cloud.',
    ],
    pitch_en: buildPitchEn('Apify'),
    pitch_vi: buildPitchVi('Apify'),
    discovery_source: 'curated',
    auto_aff_url: '',
  },
  {
    slug: 'postiz-cloud',
    name: 'Postiz Cloud',
    category: 'AI & Automation',
    tag: 'AFF-SocialAuto',
    product_url: 'https://postiz.com',
    signup_url: 'https://partners.dub.co/postiz',
    network: 'Dub Partners',
    commission: '30% recurring trọn đời',
    payout_model: 'Lifetime Recurring',
    cookie_window: '60 ngày',
    fit_score: 10,
    niche_reason:
      'Khớp 100% series Build-in-Public của HHTech: dev rành Docker thì tự host, còn founder/marketing ngại cấu hình OAuth 6 kênh sẽ bấm ngay bản Cloud.',
    video_hooks: [
      'Một video chạy qua n8n tự đăng đồng loạt lên 6 mạng xã hội — tự host miễn phí hay dùng bản Cloud?',
      'Mất 3 ngày xin Meta & TikTok OAuth hay bấm 1 click đăng chéo 6 nền tảng từ cùng 1 lịch?',
    ],
    pitch_en: buildPitchEn('Postiz'),
    pitch_vi: buildPitchVi('Postiz'),
    discovery_source: 'curated',
    auto_aff_url: '',
  },
  {
    slug: 'quantpedia',
    name: 'Quantpedia',
    category: 'Crypto & Quant',
    tag: 'AFF-QuantData',
    product_url: 'https://quantpedia.com',
    signup_url: 'https://quantpedia.com/affiliate-program/',
    network: 'Direct',
    commission: '30% recurring trọn đời',
    payout_model: 'Lifetime Recurring',
    cookie_window: '90 ngày',
    fit_score: 9,
    niche_reason:
      'Đánh thẳng vào tệp khán giả xem video backtesting.py / out-of-sample AUC; ngách kho chiến lược từ paper học thuật tại VN gần như chưa có người làm.',
    video_hooks: [
      '90% chiến lược backtest tự nghĩ ra bị overfit — dân Quant chuyên nghiệp lấy ý tưởng thật từ đâu?',
      'Thay vì đoán bừa chỉ báo RSI/MACD, đây là thư viện trăm chiến lược đã qua kiểm chứng học thuật.',
    ],
    pitch_en: buildPitchEn('Quantpedia'),
    pitch_vi: buildPitchVi('Quantpedia'),
    discovery_source: 'curated',
    auto_aff_url: '',
  },
  {
    slug: 'quantvps',
    name: 'QuantVPS',
    category: 'VPS & GPU Cloud',
    tag: 'AFF-QuantVPS',
    product_url: 'https://www.quantvps.com',
    signup_url: 'https://www.quantvps.com/affiliate',
    network: 'Direct',
    commission: '25% recurring trọn đời',
    payout_model: 'Lifetime Recurring',
    cookie_window: '60 ngày',
    fit_score: 9,
    niche_reason:
      'Ngách hẹp chuyên trị trader chạy bot algo/futures 24/7 sợ ping cao và trượt giá; giá trị đơn cao hơn VPS phổ thông nhiều lần.',
    video_hooks: [
      'Bot giao dịch đúng tín hiệu nhưng vẫn lỗ vì ping VPS thường trễ 200ms — bài toán độ trễ dân Algo hay bỏ qua.',
      'Chạy bot Python/NinjaTrader 24/7 trên máy cá nhân: 1 lần mất điện bằng cả tháng tiền thuê QuantVPS.',
    ],
    pitch_en: buildPitchEn('QuantVPS'),
    pitch_vi: buildPitchVi('QuantVPS'),
    discovery_source: 'curated',
    auto_aff_url: '',
  },
  {
    slug: 'railway',
    name: 'Railway',
    category: 'VPS & GPU Cloud',
    tag: 'AFF-CloudDeploy',
    product_url: 'https://railway.com',
    signup_url: 'https://railway.com/affiliate',
    network: 'Direct / Stripe Connect',
    commission: '15% recurring (12 tháng) + tặng $20 credit cho người dùng mới',
    payout_model: 'Recurring + $20 User Credit',
    cookie_window: '30 ngày',
    fit_score: 9,
    niche_reason:
      'Vibe coder & người mới muốn chạy n8n/bot Python ngay mà ngại SSH Linux sẽ bấm đăng ký cực mạnh nhờ được tặng $20 credit dùng thử.',
    video_hooks: [
      'Không cần biết lệnh Linux vẫn deploy xong n8n và bot Python trong 60 giây kèm $20 credit miễn phí.',
      'Thuê VPS trắng rồi loay hoay Nginx/SSL cả tối vs kéo repo GitHub thả phát chạy luôn.',
    ],
    pitch_en: buildPitchEn('Railway'),
    pitch_vi: buildPitchVi('Railway'),
    discovery_source: 'curated',
    auto_aff_url: '',
  },
];

export const HUNT_TOPICS = {
  all: {
    label: 'Tất cả AI Agent & Quant Niche',
    watchCategories: ['ai', 'saas', 'finance', 'hosting'],
    hnQuery: 'AI agent scraping workflow automation quant',
  },
  ai_agent: {
    label: 'AI Agent, RAG & Crawl/Automation',
    watchCategories: ['ai', 'saas'],
    hnQuery: 'AI agent MCP RAG scraper API',
  },
  quant: {
    label: 'Quant Trading, Backtest & Financial API',
    watchCategories: ['finance', 'cryptocurrency'],
    hnQuery: 'backtesting quant trading financial market data API',
  },
  devtools: {
    label: 'Deploy 1-Click, Cloud & DevTools',
    watchCategories: ['saas', 'hosting', 'vpn'],
    hnQuery: 'developer tool cloud deploy database proxy',
  },
  creator_ai: {
    label: 'AI Video, Voice & Social SaaS',
    watchCategories: ['ai', 'saas'],
    hnQuery: 'AI video voice transcription creator SaaS',
  },
};

async function fetchAffiliateWatchCategory(categorySlug) {
  try {
    const url = `https://r.jina.ai/https://affiliate.watch/category/${encodeURIComponent(categorySlug)}`;
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'HHTechHunterBot/1.0 (+https://hhtech.cahy.io.vn)',
        Accept: 'text/plain, text/markdown',
      },
      signal: AbortSignal.timeout(14000),
    });
    if (!res.ok) return [];
    const md = await res.text();
    const lines = md.split('\n').filter((l) => l.trim().startsWith('|') && !l.includes('| ---') && !l.includes('| Name |'));
    const parsed = [];
    for (const line of lines) {
      const cells = line.split('|').map((c) => c.trim());
      if (cells.length < 7) continue;
      const nameCell = cells[1] || '';
      const commissionCell = cells[2] || '';
      const websiteCell = cells[3] || '';
      const catCell = cells[4] || '';
      const ratingCell = cells[5] || '';
      const payoutCell = cells[6] || '';

      const nameMatch = nameCell.match(/\[([^\]]+)\]\((https:\/\/affiliate\.watch\/[^)]+)\)\s*$/);
      const webMatch = websiteCell.match(/(https?:\/\/[^\s)\]]+)/);
      if (!nameMatch || !webMatch) continue;
      const name = nameMatch[1].trim();
      const watchUrl = nameMatch[2].trim();
      const websiteUrl = webMatch[1].trim();
      if (!name || isExcludedUrl(websiteUrl)) continue;

      parsed.push({
        title: `${name} Affiliate Program`,
        name,
        url: websiteUrl,
        watchUrl,
        commission: commissionCell,
        snippet: `Commission: ${commissionCell} | Directory Cat: ${catCell} | Rating: ${ratingCell} | Payout: ${payoutCell} | Details: ${watchUrl}`,
        provider: `AffiliateWatch:${categorySlug}`,
      });
    }
    return parsed;
  } catch {
    return [];
  }
}

function sanitizeSlug(raw) {
  return String(raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
}

function isExcludedUrl(urlStr) {
  const lower = String(urlStr || '').toLowerCase();
  return EXCLUDED_DOMAINS.some((d) => lower.includes(d));
}

async function fetchHnShowStories(query) {
  try {
    const url = `https://hn.algolia.com/api/v1/search_by_date?tags=show_hn&numericFilters=points%3E20&hitsPerPage=6&query=${encodeURIComponent(query)}`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'HHTechHunterBot/1.0 (+https://hhtech.cahy.io.vn)' },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return [];
    const data = await res.json();
    const hits = Array.isArray(data?.hits) ? data.hits : [];
    return hits
      .map((h) => ({
        title: String(h.title || '').slice(0, 180),
        url: String(h.url || `https://news.ycombinator.com/item?id=${h.objectID}`),
        snippet: `Show HN · ${h.points || 0} points · ${h.num_comments || 0} comments`,
        provider: 'HN_Show',
      }))
      .filter((x) => /^https?:\/\//i.test(x.url) && !isExcludedUrl(x.url));
  } catch {
    return [];
  }
}

export async function syncOfficialNetworkApis({
  accesstradeToken = '',
  impactSid = '',
  impactToken = '',
  existingSlugs = new Set(),
  isSafeUrlFn,
}) {
  const synced = [];
  const errors = [];

  if (accesstradeToken) {
    try {
      const resp = await fetch('https://api.accesstrade.vn/v1/campaigns?approval=successful&limit=15', {
        headers: {
          Authorization: `Token ${accesstradeToken}`,
          'Content-Type': 'application/json',
        },
        signal: AbortSignal.timeout(8000),
      });
      if (!resp.ok) {
        errors.push(`ACCESSTRADE campaigns HTTP ${resp.status}`);
      } else {
        const json = await resp.json();
        const rows = Array.isArray(json?.data) ? json.data : [];
        for (const c of rows.slice(0, 5)) {
          const name = String(c.name || c.merchant || '').trim();
          const slug = sanitizeSlug(`at-${c.merchant || name}`);
          if (!slug || existingSlugs.has(slug)) continue;
          const destUrl = String(c.url || '').trim();
          let autoAffUrl = '';
          if (destUrl && isSafeUrlFn(destUrl)) {
            try {
              const lResp = await fetch('https://api.accesstrade.vn/v1/product_link/create', {
                method: 'POST',
                headers: {
                  Authorization: `Token ${accesstradeToken}`,
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                  campaign_id: String(c.id),
                  urls: [destUrl],
                  utm_source: 'hhtech',
                  utm_medium: 'hunter',
                }),
                signal: AbortSignal.timeout(8000),
              });
              if (lResp.ok) {
                const lJson = await lResp.json();
                const first = lJson?.data?.success_link?.[0];
                autoAffUrl = String(first?.short_link || first?.aff_link || '').trim();
              }
            } catch {
              // keep candidate even if link creation times out
            }
          }
          if (!isSafeUrlFn(destUrl)) continue;
          synced.push({
            slug,
            name: name || slug,
            category: 'AI & Automation',
            tag: 'AFF-AccessTrade',
            product_url: destUrl,
            signup_url: 'https://pub2.accesstrade.vn/campaigns',
            network: 'ACCESSTRADE VN (API)',
            commission: String(c.commission_policy || c.max_com || 'Theo chiến dịch ACCESSTRADE'),
            payout_model: 'CPA / CPS (ACCESSTRADE)',
            cookie_window: String(c.cookie_duration ? `${c.cookie_duration} ngày` : '30 ngày'),
            fit_score: 8,
            niche_reason: 'Chiến dịch đã được duyệt sẵn trên ACCESSTRADE VN và có sẵn Tracking Link tạo tự động qua API.',
            video_hooks: [
              `Giải pháp ${name} đang có ưu đãi trực tiếp cho người dùng Việt Nam — kiểm tra chi tiết bên dưới.`,
            ],
            pitch_en: buildPitchEn(name),
            pitch_vi: buildPitchVi(name),
            discovery_source: 'accesstrade_api',
            auto_aff_url: isSafeUrlFn(autoAffUrl) ? autoAffUrl : '',
          });
        }
      }
    } catch (err) {
      errors.push(`ACCESSTRADE sync error: ${err.message}`);
    }
  }

  if (impactSid && impactToken) {
    try {
      const basic = Buffer.from(`${impactSid}:${impactToken}`, 'utf8').toString('base64');
      const resp = await fetch(`https://api.impact.com/Mediapartners/${encodeURIComponent(impactSid)}/Campaigns?PageSize=15`, {
        headers: {
          Authorization: `Basic ${basic}`,
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(8000),
      });
      if (!resp.ok) {
        errors.push(`Impact campaigns HTTP ${resp.status}`);
      } else {
        const json = await resp.json();
        const rows = Array.isArray(json?.Campaigns) ? json.Campaigns : [];
        for (const c of rows.slice(0, 5)) {
          if (String(c.ContractStatus || '').toUpperCase() !== 'ACTIVE') continue;
          const name = String(c.CampaignName || c.AdvertiserName || '').trim();
          const slug = sanitizeSlug(`imp-${name}`);
          if (!slug || existingSlugs.has(slug)) continue;
          const destUrl = String(c.CampaignUrl || '').trim();
          if (!isSafeUrlFn(destUrl)) continue;
          let autoAffUrl = String(c.TrackingLink || '').trim();
          if (!autoAffUrl && c.CampaignId) {
            try {
              const lResp = await fetch(
                `https://api.impact.com/Mediapartners/${encodeURIComponent(impactSid)}/Programs/${encodeURIComponent(c.CampaignId)}/TrackingLinks`,
                {
                  method: 'POST',
                  headers: {
                    Authorization: `Basic ${basic}`,
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                  },
                  body: JSON.stringify({ DeepLink: destUrl, Type: 'vanity' }),
                  signal: AbortSignal.timeout(8000),
                }
              );
              if (lResp.ok) {
                const lJson = await lResp.json();
                autoAffUrl = String(lJson?.TrackingURL || '').trim();
              }
            } catch {
              // ignore tracking link error
            }
          }
          synced.push({
            slug,
            name: name || slug,
            category: 'AI & Automation',
            tag: 'AFF-Impact',
            product_url: destUrl,
            signup_url: 'https://app.impact.com',
            network: 'Impact.com (API)',
            commission: 'Theo hợp đồng Impact Active',
            payout_model: 'Impact Partner API',
            cookie_window: '30 ngày',
            fit_score: 8,
            niche_reason: 'Chiến dịch đang Active trong tài khoản Impact Publisher và đã lấy Tracking Link qua API.',
            video_hooks: [
              `Cách ứng dụng ${name} vào quy trình AI & tự động hóa — link chính thức gắn ở bình luận.`,
            ],
            pitch_en: buildPitchEn(name),
            pitch_vi: buildPitchVi(name),
            discovery_source: 'impact_api',
            auto_aff_url: isSafeUrlFn(autoAffUrl) ? autoAffUrl : '',
          });
        }
      }
    } catch (err) {
      errors.push(`Impact sync error: ${err.message}`);
    }
  }

  return { synced, errors };
}

export async function huntAffiliateCandidates({
  topic = 'all',
  customQuery = '',
  maxResults = 5,
  existingSlugs = new Set(),
  litellmUrl,
  litellmKey,
  litellmModel,
  accesstradeToken = '',
  impactSid = '',
  impactToken = '',
  isSafeUrlFn,
}) {
  const safeMax = Math.max(1, Math.min(8, Number(maxResults) || 5));
  const topicCfg = HUNT_TOPICS[topic] || HUNT_TOPICS.all;
  const cleanCustom = String(customQuery || '').trim();
  const errors = [];

  const watchCats = cleanCustom
    ? ['ai', 'saas', 'finance', 'hosting', 'cryptocurrency']
    : topicCfg.watchCategories;
  const hnQuery = cleanCustom || topicCfg.hnQuery;

  const [apiSyncRes, hnHits, ...watchBatches] = await Promise.all([
    syncOfficialNetworkApis({
      accesstradeToken,
      impactSid,
      impactToken,
      existingSlugs,
      isSafeUrlFn,
    }),
    fetchHnShowStories(hnQuery),
    ...watchCats.map((cat) => fetchAffiliateWatchCategory(cat)),
  ]);
  errors.push(...apiSyncRes.errors);

  const kwTokens = cleanCustom
    ? cleanCustom.toLowerCase().split(/\s+/).filter((w) => w.length >= 2)
    : [];

  const dedupHits = new Map();
  const allWatchRows = watchBatches.flat().filter((item) => {
    if (!item?.url || isExcludedUrl(item.url)) return false;
    const candSlug = sanitizeSlug(item.name || '');
    if (candSlug && existingSlugs.has(candSlug)) return false;
    if (kwTokens.length > 0) {
      const hay = `${item.name} ${item.snippet} ${item.url}`.toLowerCase();
      return kwTokens.some((tok) => hay.includes(tok));
    }
    return true;
  });

  // Prefer recurring / partner programs first, excluding already-present items
  allWatchRows.sort((a, b) => {
    const aRec = /recurring|revshare|lifetime|year/i.test(a.commission || '') ? 1 : 0;
    const bRec = /recurring|revshare|lifetime|year/i.test(b.commission || '') ? 1 : 0;
    return bRec - aRec;
  });

  for (const item of [...allWatchRows.slice(0, 22), ...hnHits]) {
    if (!item?.url || isExcludedUrl(item.url)) continue;
    if (!dedupHits.has(item.url)) {
      dedupHits.set(item.url, item);
    }
    if (dedupHits.size >= 26) break;
  }

  const rawHits = Array.from(dedupHits.values());

  // Probe up to 2 affiliate.watch detail pages (or product pages) for extra signup details
  const probeTargets = rawHits
    .filter((h) => h.watchUrl)
    .slice(0, 2)
    .map((h) => h.watchUrl);

  const probeResults = await Promise.allSettled(
    probeTargets.map((u) => scanProductPage(u, isSafeUrlFn))
  );
  const probedExcerpts = probeResults
    .filter((r) => r.status === 'fulfilled' && r.value?.excerpt)
    .map((r) => `URL: ${r.value.pageUrl}\n${r.value.excerpt.slice(0, 1800)}`)
    .join('\n\n---\n\n');

  const existingList = Array.from(existingSlugs).slice(0, 60).join(', ');
  const rawDigest = rawHits
    .map((h, i) => `${i + 1}. [${h.provider}] ${h.title}\n   URL: ${h.url}\n   Snippet: ${h.snippet}`)
    .join('\n');

  const systemPrompt = `Bạn là Chuyên gia Nghiên cứu Affiliate B2B SaaS, AI & Quant cho hệ thống media HHTech (https://hhtech.cahy.io.vn) tại Việt Nam.
Dựa vào kết quả tìm kiếm web và nội dung trang đối tác vừa quét, hãy lọc ra tối đa ${safeMax} CHƯƠNG TRÌNH AFFILIATE NGÁCH THẬT SỰ HỮU ÍCH, có TRẢ HOA HỒNG TIỀN MẶT (recurring càng tốt) cho khán giả là Lập trình viên AI, Automation (n8n/Python), hoặc Quant Trader.

QUY TẮC BẮT BUỘC:
1. TUYỆT ĐỐI LOẠI BỎ các công cụ KHÔNG có chương trình affiliate trả tiền mặt công khai (Cursor, Perplexity, Coolify, v0) và loại các slug đã có sẵn trong danh sách sau: [${existingList}].
2. Không chọn bài blog tổng hợp (kiểu "top 10 affiliate programs"); hãy trích đúng TÊN CÔNG CỤ / SẢN PHẨM cụ thể được nhắc tới kèm trang chủ HTTPS và link trang đăng ký đối tác HTTPS thật nếu biết. Nếu URL tìm thấy là bài tổng hợp, hãy rút trích các công cụ cụ thể nằm trong bài/snippet đó.
3. Chấm \`fit_score\` từ 1 đến 10 cho tệp AI/Quant VN. Chỉ giữ các kèo thực sự đáng làm content (\`fit_score >= 6\`, \`has_cash_program: true\`).
4. Mỗi kèo gợi ý 2 câu \`video_hooks\` (tiếng Việt, sắc gọn <= 18 từ, đánh thẳng nỗi đau dev/trader) và 1 đoạn \`pitch_en\` + \`pitch_vi\` giới thiệu HHTech (6 kênh YouTube/FB/IG/Threads/TikTok/X, website https://hhtech.cahy.io.vn) để xin duyệt nhanh.
5. \`slug\`: chữ thường không dấu gạch nối \`a-z0-9-\` tối đa 28 ký tự.
6. \`category\`: CHỈ chọn 1 trong ["AI & Automation", "Crypto & Quant", "Forex & Prop", "VPS & GPU Cloud"].

Trả về DUY NHẤT JSON hợp lệ:
{
  "candidates": [
    {
      "name": "...",
      "slug": "...",
      "category": "AI & Automation",
      "tag": "AFF-...",
      "product_url": "https://...",
      "signup_url": "https://...",
      "network": "Dub Partners | PartnerStack | FirstPromoter | Rewardful | Impact | Direct",
      "commission": "25% recurring...",
      "payout_model": "Recurring Revenue Share",
      "cookie_window": "60 ngày",
      "fit_score": 8,
      "has_cash_program": true,
      "niche_reason": "Lý do ngắn gọn bằng tiếng Việt...",
      "video_hooks": ["Hook 1...", "Hook 2..."],
      "pitch_en": "...",
      "pitch_vi": "..."
    }
  ]
}`;

  const userPrompt = [
    `Chủ đề săn kèo: ${cleanCustom || topicCfg.label}`,
    `--- KẾT QUẢ TÌM KIẾM WEB & SHOW HN ---`,
    rawDigest || '(Không có kết quả thô từ web search.)',
    `--- TRÍCH ĐOẠN TRANG ĐỐI TÁC ---`,
    probedExcerpts || '(Không có excerpt bổ sung.)',
  ].join('\n\n');

  let verifiedCandidates = [];
  if (rawHits.length > 0 && litellmUrl) {
    try {
      const base = String(litellmUrl).replace(/\/$/, '');
      const headers = { 'Content-Type': 'application/json' };
      if (litellmKey) headers.Authorization = `Bearer ${litellmKey}`;

      const resp = await fetch(`${base}/chat/completions`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model: litellmModel || 'Qwen/Qwen4-35B-A3B-FP8',
          temperature: 0.3,
          max_tokens: 2600,
          chat_template_kwargs: { enable_thinking: false },
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
        signal: AbortSignal.timeout(70000),
      });

      if (!resp.ok) {
        errors.push(`AI Gateway HTTP ${resp.status}`);
      } else {
        const payload = await resp.json();
        const content = payload?.choices?.[0]?.message?.content || '';
        const parsed = extractJsonObject(content);
        const list = Array.isArray(parsed?.candidates) ? parsed.candidates : [];

        const allowedCats = new Set(['AI & Automation', 'Crypto & Quant', 'Forex & Prop', 'VPS & GPU Cloud']);
        const seenLocal = new Set(existingSlugs);

        for (const item of list) {
          if (!item || item.has_cash_program === false) continue;
          const fit = Number(item.fit_score) || 0;
          if (fit < 6) continue;
          const slug = sanitizeSlug(item.slug || item.name);
          if (!slug || seenLocal.has(slug)) continue;
          const prodUrl = String(item.product_url || '').trim();
          const signUrl = String(item.signup_url || prodUrl || '').trim();
          if (!isSafeUrlFn(prodUrl) || !isSafeUrlFn(signUrl)) continue;
          if (isExcludedUrl(prodUrl) || isExcludedUrl(signUrl)) continue;

          seenLocal.add(slug);
          const name = String(item.name || slug).trim();
          verifiedCandidates.push({
            slug,
            name,
            category: allowedCats.has(item.category) ? item.category : 'AI & Automation',
            tag: String(item.tag || 'AFF-Hunter').slice(0, 32),
            product_url: prodUrl,
            signup_url: signUrl,
            network: String(item.network || 'Direct').trim(),
            commission: String(item.commission || 'Recurring / Partner Share').trim(),
            payout_model: String(item.payout_model || 'Recurring Share').trim(),
            cookie_window: String(item.cookie_window || '30-60 ngày').trim(),
            fit_score: Math.max(6, Math.min(10, Math.round(fit))),
            niche_reason: String(item.niche_reason || '').trim(),
            video_hooks: Array.isArray(item.video_hooks)
              ? item.video_hooks.map((h) => String(h || '').trim()).filter(Boolean).slice(0, 3)
              : [],
            pitch_en: String(item.pitch_en || '').trim() || buildPitchEn(name),
            pitch_vi: String(item.pitch_vi || '').trim() || buildPitchVi(name),
            discovery_source: cleanCustom ? `hunt:${cleanCustom.slice(0, 32)}` : `hunt:${topic}`,
            auto_aff_url: '',
          });
          if (verifiedCandidates.length >= safeMax) break;
        }
      }
    } catch (err) {
      errors.push(`Hunter AI extraction error: ${err.message}`);
    }
  }

  return {
    topic: cleanCustom || topic,
    raw_hits: rawHits.length,
    verified_candidates: verifiedCandidates,
    api_candidates: apiSyncRes.synced,
    errors,
  };
}
