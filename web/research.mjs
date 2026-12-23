const ALLOWED_SCENE_KINDS = new Set(['hook', 'chart', 'comparison', 'stat', 'point', 'outro']);
const ALLOWED_FORMATS = new Set(['video_cinema', 'post_article', 'thread_series']);

function unescapeEntities(str) {
  return String(str || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&#(\d+);/g, (_, num) => {
      const n = Number(num);
      return Number.isFinite(n) ? String.fromCharCode(n) : '';
    });
}

function stripTags(html) {
  return unescapeEntities(
    String(html || '')
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/\s+/g, ' ')
    .trim();
}

export async function scanProductPage(url, isSafeUrlFn) {
  if (!url || !isSafeUrlFn(url)) {
    return { pageUrl: url || '', excerpt: '' };
  }

  // Primary: clean Markdown extraction via Jina Reader
  try {
    const jinaUrl = `https://r.jina.ai/${url}`;
    const res = await fetch(jinaUrl, {
      headers: {
        'User-Agent': 'HHTechResearchBot/1.0 (+https://hhtech.cahy.io.vn)',
        Accept: 'text/plain, text/markdown',
      },
      signal: AbortSignal.timeout(12000),
    });
    if (res.ok) {
      const md = (await res.text()).replace(/\r/g, '').trim();
      if (md.length > 120) {
        return { pageUrl: url, excerpt: md.slice(0, 10000) };
      }
    }
  } catch {
    // Fall through to safe direct fetch
  }

  // Fallback: direct HTTPS fetch with strict manual redirect SSRF guard
  try {
    let target = url;
    let res = await fetch(target, {
      headers: { 'User-Agent': 'HHTechResearchBot/1.0 (+https://hhtech.cahy.io.vn)' },
      redirect: 'manual',
      signal: AbortSignal.timeout(8000),
    });
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get('location') || '';
      const resolved = new URL(loc, target).toString();
      if (isSafeUrlFn(resolved)) {
        target = resolved;
        res = await fetch(target, {
          headers: { 'User-Agent': 'HHTechResearchBot/1.0 (+https://hhtech.cahy.io.vn)' },
          redirect: 'manual',
          signal: AbortSignal.timeout(8000),
        });
      }
    }
    if (res.ok) {
      const rawHtml = await res.text();
      const text = stripTags(rawHtml);
      return { pageUrl: target, excerpt: text.slice(0, 6000) };
    }
  } catch {
    // Return empty excerpt cleanly so WebSearch + LLM can continue
  }

  return { pageUrl: url, excerpt: '' };
}

function parseBingRssItems(xml, providerLabel) {
  const results = [];
  const itemRe = /<item>([\s\S]*?)<\/item>/gi;
  let match;
  while ((match = itemRe.exec(xml)) !== null) {
    const block = match[1];
    const titleMatch = block.match(/<title>([\s\S]*?)<\/title>/i);
    const linkMatch = block.match(/<link>([\s\S]*?)<\/link>/i);
    const descMatch = block.match(/<description>([\s\S]*?)<\/description>/i);

    const title = stripTags(titleMatch ? titleMatch[1] : '');
    const link = unescapeEntities(linkMatch ? linkMatch[1] : '').trim();
    const snippet = stripTags(descMatch ? descMatch[1] : '');
    if (title && /^https?:\/\//i.test(link)) {
      results.push({
        title: title.slice(0, 180),
        url: link,
        snippet: snippet.slice(0, 320),
        provider: providerLabel,
      });
    }
  }
  return results;
}

export async function fetchBingRss(query) {
  try {
    const url = `https://www.bing.com/search?q=${encodeURIComponent(query)}&format=rss`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'HHTechResearchBot/1.0 (+https://hhtech.cahy.io.vn)' },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return [];
    const xml = await res.text();
    return parseBingRssItems(xml, 'Bing');
  } catch {
    return [];
  }
}

async function fetchHackerNews(query) {
  try {
    const url = `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(query)}&hitsPerPage=4`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'HHTechResearchBot/1.0 (+https://hhtech.cahy.io.vn)' },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return [];
    const data = await res.json();
    const hits = Array.isArray(data?.hits) ? data.hits : [];
    const out = [];
    for (const h of hits) {
      const title = String(h.title || h.story_title || '').trim();
      const targetUrl = String(h.url || h.story_url || `https://news.ycombinator.com/item?id=${h.objectID}`).trim();
      if (title && /^https?:\/\//i.test(targetUrl)) {
        out.push({
          title: title.slice(0, 180),
          url: targetUrl,
          snippet: `${h.points || 0} points · ${h.num_comments || 0} comments on Hacker News`,
          provider: 'HN',
        });
      }
    }
    return out;
  } catch {
    return [];
  }
}

export async function runWebSearch(sourceName, category = '', extraQuery = '') {
  const cleanName = String(sourceName || '').trim();
  const cleanExtra = String(extraQuery || '').trim();
  const q1 = `${cleanName} pricing features review 2025 2026 ${cleanExtra}`.trim();
  const q2 = `${cleanName} đánh giá hướng dẫn Việt Nam ${cleanExtra}`.trim();
  const hnQuery = `${cleanName} ${category}`.trim();

  const [r1, r2, rHn] = await Promise.all([
    fetchBingRss(q1),
    fetchBingRss(q2),
    fetchHackerNews(hnQuery),
  ]);

  const dedup = new Map();
  for (const item of [...r1, ...r2, ...rHn]) {
    if (!dedup.has(item.url)) {
      dedup.set(item.url, item);
    }
    if (dedup.size >= 10) break;
  }

  return {
    queries: [q1, q2],
    results: Array.from(dedup.values()),
  };
}

export function extractJsonObject(rawText) {
  let clean = String(rawText || '')
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .trim();
  clean = clean.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();

  const tryParse = (txt) => {
    try {
      return JSON.parse(txt);
    } catch {
      const repaired = txt.replace(/,\s*([}\]])/g, '$1');
      return JSON.parse(repaired);
    }
  };

  try {
    return tryParse(clean);
  } catch {
    const start = clean.indexOf('{');
    const end = clean.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return tryParse(clean.slice(start, end + 1));
    }
    throw new Error('Mô hình AI không trả về JSON hợp lệ');
  }
}

function normalizeSceneMix(mix) {
  if (!Array.isArray(mix)) return ['hook', 'comparison', 'chart', 'outro'];
  const valid = mix
    .map((x) => String(x || '').trim().toLowerCase())
    .filter((x) => ALLOWED_SCENE_KINDS.has(x));
  return valid.length >= 3 ? valid.slice(0, 6) : ['hook', 'comparison', 'chart', 'outro'];
}

export async function generateContextAndPlans({
  source,
  pageExcerpt,
  searchResults,
  focusAngle = '',
  planCount = 3,
  formats = ['video_cinema', 'post_article'],
  litellmUrl,
  litellmKey,
  litellmModel,
  baseFunnelUrl = 'https://hhtech.cahy.io.vn',
}) {
  const safeCount = Math.max(1, Math.min(6, Number(planCount) || 3));
  const safeFormats = (Array.isArray(formats) ? formats : ['video_cinema', 'post_article']).filter((f) =>
    ALLOWED_FORMATS.has(f)
  );
  const formatList = safeFormats.length > 0 ? safeFormats : ['video_cinema', 'post_article'];
  const trackedShortLink = `${String(baseFunnelUrl).replace(/\/$/, '')}/go/${source.slug}`;

  const searchDigest = (searchResults || [])
    .slice(0, 8)
    .map((r, i) => `${i + 1}. [${r.provider}] ${r.title} (${r.url}) — ${r.snippet}`)
    .join('\n');

  const systemPrompt = `Bạn là Giám đốc Chiến lược Nội dung & Affiliate AI/Quant của HHTech tại Việt Nam.
Nhiệm vụ của bạn từ dữ liệu trang sản phẩm và kết quả WebSearch bên dưới:
1. Tổng hợp bản **context_summary** (bằng tiếng Việt, súc tích, thực chiến, cấu trúc rõ 5 mục: USP nổi bật | Kèo so sánh đắt giá nhất (đối thủ đắt tiền / cách làm cũ vs sản phẩm này) | Giá & Hoa hồng/Ưu đãi thật | Ai nên dùng & Ai không nên dùng | Góc video so sánh dễ kéo click nhất).
2. Đề xuất ĐÚNG ${safeCount} kế hoạch nội dung cụ thể (**plans**), luân phiên theo các định dạng yêu cầu (${formatList.join(', ')}), ĐẶC BIỆT mọi plan video PHẢI dài **20–26 giây (ĐÚNG 4 cảnh)**, đi theo hướng **SO SÁNH TRỰC DIỆN (A vs B)** dễ hiểu cho đại chúng (tránh giải thích kỹ thuật khô khan), **KHÔNG nhét URL vào caption_draft** (chỉ đặt link Affiliate sạch **${trackedShortLink}** vào \`comment_draft\`).

QUY TẮC BẮT BUỘC:
- \`hook\`: Câu mở đầu 1.5 giây Scroll-Stopper cực gắt, tối đa 10 từ, đánh thẳng vào chênh lệch tiền/thời gian hoặc cảnh báo sai lầm (vd: 'Đừng trả 3 triệu/tháng khi tool này chỉ 0đ', '3 tiếng làm tay vs 30 giây bằng AI'). TUYỆT ĐỐI CẤM mở kiểu 'Hôm nay mình giới thiệu...' hay giải thích khái niệm.
- \`format\`: Chỉ dùng một trong [${formatList.map((f) => `"${f}"`).join(', ')}].
- \`scene_mix\`: Mảng **4 loại cảnh** gọn sắc cho video 20–26s trong CinemaQuant: [\`hook\`, \`comparison\`, \`chart\`, \`outro\`] (hoặc thay \`chart\` bằng \`stat\`).
- \`outline\`: Mảng 4 gạch đầu dòng cụ thể cho video 20–26s (Cảnh 1: Hook A vs B 9-12 từ -> Cảnh 2: Đối chiếu giá/tốc độ đời thường -> Cảnh 3: Biểu đồ/Stat chứng minh -> Cảnh 4: Câu hỏi mồi comment + Link dưới bình luận).
- \`caption_draft\`: Caption tiếng Việt ngắn gọn 2 câu + **1 câu hỏi tranh luận mồi comment**, **KHÔNG chứa URL**, không nhồi hashtag rác, không tiền tố [plan-...].
- \`comment_draft\`: Bình luận ghim tự nhiên hướng dẫn bấm **${trackedShortLink}**.
- \`cta_label\`: Nhãn in hoa ngắn gọn <= 8 từ hiển thị ở thẻ kết video.
- Tuyệt đối KHÔNG dùng dấu ngoặc kép (\`"\`) bên trong giá trị chuỗi tiếng Việt (hãy dùng dấu nháy đơn \`'\` nếu cần).

Trả về DUY NHẤT JSON hợp lệ theo đúng mẫu:
{
  "context_summary": "1. USP nổi bật: ...\\n2. Nỗi đau khách VN: ...",
  "plans": [
    {
      "format": "video_cinema",
      "title": "...",
      "hook": "...",
      "angle": "...",
      "scene_mix": ["hook", "comparison", "chart", "outro"],
      "outline": ["...", "...", "...", "..."],
      "caption_draft": "Câu so sánh ngắn. Câu hỏi mồi comment?",
      "comment_draft": "... ${trackedShortLink}",
      "cta_label": "TRẢI NGHIỆM CHÍNH THỨC TẠI ĐÂY"
    }
  ]
}`;

  const userPrompt = [
    `Sản phẩm Affiliate: ${source.name} (slug: ${source.slug}, category: ${source.category}, tag: ${source.tag})`,
    `Hoa hồng: ${source.commission || 'Chưa ghi nhận'}`,
    `Tệp khách hàng mục tiêu: ${source.target_audience || 'Dev, Trader Quant, Builder AI & Agency tại Việt Nam'}`,
    `Ghi chú nội bộ: ${source.notes || 'Không có'}`,
    `Góc khai thác ưu tiên: ${focusAngle || 'So sánh trực diện A vs B (Giá / Thời gian / Kết quả thực tế), dễ hiểu cho người mới, hook 1.5s gây chú ý mạnh'}`,
    `URL sản phẩm gốc: ${source.product_url || 'N/A'}`,
    `--- TRÍCH ĐOẠN TRANG SẢN PHẨM ---`,
    pageExcerpt ? pageExcerpt.slice(0, 6500) : '(Không trích xuất được nội dung trực tiếp từ trang đích; hãy dựa vào kết quả WebSearch bên dưới.)',
    `--- KẾT QUẢ WEBSEARCH ---`,
    searchDigest || '(Không có kết quả WebSearch bổ sung.)',
  ].join('\n');

  const base = String(litellmUrl || 'http://vllm-litellm:4000/v1').replace(/\/$/, '');
  const headers = { 'Content-Type': 'application/json' };
  if (litellmKey) {
    headers.Authorization = `Bearer ${litellmKey}`;
  }

  const resp = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: litellmModel || 'Qwen/Qwen4-35B-A3B-FP8',
      temperature: 0.4,
      max_tokens: 3400,
      chat_template_kwargs: { enable_thinking: false },
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    }),
    signal: AbortSignal.timeout(75000),
  });

  if (!resp.ok) {
    const errSnippet = (await resp.text()).slice(0, 240);
    throw new Error(`AI Gateway HTTP ${resp.status}: ${errSnippet}`);
  }

  const payload = await resp.json();
  const content = payload?.choices?.[0]?.message?.content || '';
  const parsed = extractJsonObject(content);

  const contextSummary = String(parsed.context_summary || '').trim() || 'Đã tổng hợp dữ liệu sản phẩm và ngữ cảnh WebSearch.';
  const rawPlans = Array.isArray(parsed.plans) ? parsed.plans : [];

  const plans = rawPlans.slice(0, safeCount).map((p, idx) => {
    const fmt = ALLOWED_FORMATS.has(p?.format) ? p.format : formatList[idx % formatList.length];
    let caption = String(p?.caption_draft || '').trim();
    if (!caption.includes(trackedShortLink)) {
      caption = `${caption ? caption + '\n\n' : ''}Chi tiết xem tại: ${trackedShortLink}`;
    }
    let comment = String(p?.comment_draft || '').trim();
    if (!comment.includes(trackedShortLink)) {
      comment = `${comment ? comment + '\n' : ''}Truy cập link đối tác tại đây: ${trackedShortLink}`;
    }
    const outline = Array.isArray(p?.outline)
      ? p.outline.map((x) => String(x || '').trim()).filter(Boolean).slice(0, 8)
      : [];

    return {
      format: fmt,
      title: String(p?.title || `${source.name} Plan #${idx + 1}`).trim(),
      hook: String(p?.hook || `Cách tận dụng ${source.name} hiệu quả nhất`).trim(),
      angle: String(p?.angle || focusAngle || source.category).trim(),
      scene_mix: normalizeSceneMix(p?.scene_mix),
      outline,
      caption_draft: caption,
      comment_draft: comment,
      cta_label: String(p?.cta_label || 'XEM LINK ĐỐI TÁC Ở BÌNH LUẬN').trim(),
    };
  });

  if (plans.length === 0) {
    throw new Error('Mô hình AI không sinh được kế hoạch bài viết nào');
  }

  return { contextSummary, plans };
}
