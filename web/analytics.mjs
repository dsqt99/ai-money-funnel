import crypto from 'node:crypto';

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const BOT_UA_RE =
  /bot|crawl|spider|slurp|mediapartners|facebookexternalhit|facebot|telegrambot|twitterbot|whatsapp|discordbot|linkedinbot|slackbot|pinterest|skypeuripreview|applebot|bingpreview|duckduckbot|yandex|baiduspider|semrush|ahrefs|mj12bot|dotbot|petalbot|bytespider|gptbot|claudebot|anthropic-ai|oai-searchbot|headlesschrome|phantomjs|python-requests|python-urllib|go-http-client|axios\/|node-fetch|undici|wget|curl\/|libwww|scrapy|httpclient|okhttp|uptime|healthcheck|pingdom|statuscake|zalopreview/i;

const ICT_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const SCRIPT_CACHE_TTL_MS = 5 * 60 * 1000;
const TOKEN_CACHE_TTL_MS = 12 * 60 * 60 * 1000;

function sanitizeHeaderValue(val, maxLen = 240) {
  if (typeof val !== 'string') return '';
  return val.replace(/[\r\n\u0000-\u001f\u007f]/g, ' ').trim().slice(0, maxLen);
}

function isValidHttpBaseUrl(urlStr) {
  try {
    const u = new URL(urlStr);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isBotUserAgent(ua) {
  if (!ua || typeof ua !== 'string' || !ua.trim()) return true;
  return BOT_UA_RE.test(ua);
}

export function hashClientIp(ip, salt) {
  return crypto
    .createHmac('sha256', String(salt || ''))
    .update(String(ip || 'unknown'))
    .digest('hex')
    .slice(0, 16);
}

export function summarizeUserAgent(ua) {
  if (!ua || typeof ua !== 'string' || !ua.trim()) return 'Bot';
  if (isBotUserAgent(ua)) return 'Bot';

  let browser = 'Browser';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/OPR\/|Opera/i.test(ua)) browser = 'Opera';
  else if (/Zalo/i.test(ua)) browser = 'Zalo';
  else if (/FBAN|FBAV/i.test(ua)) browser = 'Facebook';
  else if (/Instagram/i.test(ua)) browser = 'Instagram';
  else if (/TikTok|musical_ly|BytedanceWebview/i.test(ua)) browser = 'TikTok';
  else if (/CriOS|Chrome\//i.test(ua)) browser = 'Chrome';
  else if (/FxiOS|Firefox\//i.test(ua)) browser = 'Firefox';
  else if (/Safari\//i.test(ua)) browser = 'Safari';

  let os = 'Desktop';
  if (/Android/i.test(ua)) os = 'Android';
  else if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS';
  else if (/Mac OS X|Macintosh/i.test(ua)) os = 'macOS';
  else if (/Windows/i.test(ua)) os = 'Windows';
  else if (/Linux/i.test(ua)) os = 'Linux';

  return `${browser} · ${os}`.slice(0, 48);
}

function toIctDateKey(ms) {
  const d = new Date(ms + ICT_OFFSET_MS);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function toIctHourKey(ms) {
  const d = new Date(ms + ICT_OFFSET_MS);
  const h = String(d.getUTCHours()).padStart(2, '0');
  return `${toIctDateKey(ms)} ${h}:00`;
}

export function summarizeClicks(clicks, rangeDays = 7) {
  const safeClicks = Array.isArray(clicks) ? clicks : [];
  const days = [1, 7, 30, 90].includes(Number(rangeDays)) ? Number(rangeDays) : 7;
  const nowMs = Date.now();
  const todayKey = toIctDateKey(nowMs);
  const cutoffMs = nowMs - days * DAY_MS;
  const cutoff7Ms = nowMs - 7 * DAY_MS;
  const cutoff30Ms = nowMs - 30 * DAY_MS;

  let todayHumanClicks = 0;
  let last7dHumanClicks = 0;
  let last30dHumanClicks = 0;
  let allTimeHumanClicks = 0;
  let allTimeBotClicks = 0;

  let humanClicks = 0;
  let botClicks = 0;
  let legacyHumanWithoutHash = 0;
  const uniqueHashes = new Set();

  const slugMap = new Map();
  const sourceMap = new Map();
  const campaignMap = new Map();
  const seriesMap = new Map();

  if (days === 1) {
    const startHourMs = nowMs - 23 * HOUR_MS;
    for (let i = 0; i < 24; i += 1) {
      const t = startHourMs + i * HOUR_MS;
      const key = toIctHourKey(t);
      const label = key.slice(11, 16);
      seriesMap.set(key, { key, label, human: 0, bot: 0 });
    }
  } else {
    for (let i = days - 1; i >= 0; i -= 1) {
      const t = nowMs - i * DAY_MS;
      const key = toIctDateKey(t);
      const label = key.slice(5);
      seriesMap.set(key, { key, label, human: 0, bot: 0 });
    }
  }

  for (const c of safeClicks) {
    if (!c || typeof c !== 'object') continue;
    const isBot = c.bot === true;
    const tsMs = Date.parse(c.ts || '');
    const validTs = Number.isFinite(tsMs);

    if (isBot) {
      allTimeBotClicks += 1;
    } else {
      allTimeHumanClicks += 1;
      if (validTs) {
        if (toIctDateKey(tsMs) === todayKey) todayHumanClicks += 1;
        if (tsMs >= cutoff7Ms) last7dHumanClicks += 1;
        if (tsMs >= cutoff30Ms) last30dHumanClicks += 1;
      }
    }

    if (!validTs || tsMs < cutoffMs) continue;

    if (isBot) {
      botClicks += 1;
    } else {
      humanClicks += 1;
      if (c.ip_hash && typeof c.ip_hash === 'string') {
        uniqueHashes.add(c.ip_hash);
      } else {
        legacyHumanWithoutHash += 1;
      }
    }

    const slug = String(c.slug || '(unknown)').toLowerCase();
    if (!slugMap.has(slug)) {
      slugMap.set(slug, {
        slug,
        humanClicks: 0,
        botClicks: 0,
        totalClicks: 0,
        hashes: new Set(),
        legacyNoHash: 0,
        lastClickAt: '',
      });
    }
    const se = slugMap.get(slug);
    se.totalClicks += 1;
    if (isBot) {
      se.botClicks += 1;
    } else {
      se.humanClicks += 1;
      if (c.ip_hash && typeof c.ip_hash === 'string') se.hashes.add(c.ip_hash);
      else se.legacyNoHash += 1;
    }
    if (!se.lastClickAt || String(c.ts || '') > se.lastClickAt) {
      se.lastClickAt = String(c.ts || '');
    }

    const source = String(c.utm_source || '(direct)').trim() || '(direct)';
    if (!sourceMap.has(source)) {
      sourceMap.set(source, { source, humanClicks: 0, botClicks: 0 });
    }
    const srcEntry = sourceMap.get(source);
    if (isBot) srcEntry.botClicks += 1;
    else srcEntry.humanClicks += 1;

    if (!isBot) {
      const campaign = String(c.utm_campaign || '(none)').trim() || '(none)';
      campaignMap.set(campaign, (campaignMap.get(campaign) || 0) + 1);
    }

    const bucketKey = days === 1 ? toIctHourKey(tsMs) : toIctDateKey(tsMs);
    const bucket = seriesMap.get(bucketKey);
    if (bucket) {
      if (isBot) bucket.bot += 1;
      else bucket.human += 1;
    }
  }

  const bySlug = Array.from(slugMap.values())
    .map((e) => ({
      slug: e.slug,
      humanClicks: e.humanClicks,
      botClicks: e.botClicks,
      totalClicks: e.totalClicks,
      uniqueClickers: e.hashes.size + e.legacyNoHash,
      lastClickAt: e.lastClickAt,
    }))
    .sort((a, b) => b.humanClicks - a.humanClicks || b.totalClicks - a.totalClicks);

  const bySource = Array.from(sourceMap.values()).sort(
    (a, b) => b.humanClicks - a.humanClicks || b.botClicks - a.botClicks
  );

  const byCampaign = Array.from(campaignMap.entries())
    .map(([campaign, count]) => ({ campaign, humanClicks: count }))
    .sort((a, b) => b.humanClicks - a.humanClicks)
    .slice(0, 15);

  const dailySeries = Array.from(seriesMap.values()).map(({ label, human, bot }) => ({
    label,
    human,
    bot,
  }));

  const recentClicks = safeClicks
    .slice(-50)
    .reverse()
    .map((c) => {
      const bot = c?.bot === true;
      return {
        ts: String(c?.ts || ''),
        slug: String(c?.slug || ''),
        utm_source: String(c?.utm_source || ''),
        utm_medium: String(c?.utm_medium || ''),
        utm_campaign: String(c?.utm_campaign || ''),
        ref: String(c?.ref || ''),
        bot,
        uaSummary: bot ? 'Bot' : c?.ua ? summarizeUserAgent(c.ua) : 'Legacy',
      };
    });

  return {
    rangeDays: days,
    humanClicks,
    botClicks,
    totalClicks: humanClicks + botClicks,
    uniqueHumanClickers: uniqueHashes.size + legacyHumanWithoutHash,
    todayHumanClicks,
    last7dHumanClicks,
    last30dHumanClicks,
    allTimeHumanClicks,
    allTimeBotClicks,
    bySlug,
    bySource,
    byCampaign,
    dailySeries,
    recentClicks,
  };
}

function readStatNumber(val) {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (val && typeof val === 'object' && typeof val.value === 'number' && Number.isFinite(val.value)) {
    return val.value;
  }
  return 0;
}

function normalizeMetricsList(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => ({
      x: String(item?.x ?? '(direct)'),
      y: Number(item?.y || 0),
    }))
    .filter((item) => item.y > 0)
    .slice(0, 10);
}

function normalizeActiveCount(raw) {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (raw && typeof raw === 'object') {
    if (typeof raw.visitors === 'number' && Number.isFinite(raw.visitors)) return raw.visitors;
    if (typeof raw.x === 'number' && Number.isFinite(raw.x)) return raw.x;
  }
  if (Array.isArray(raw) && raw[0] && typeof raw[0].x === 'number') return raw[0].x;
  return 0;
}

function extractPrimaryLanguage(acceptLanguage) {
  const clean = sanitizeHeaderValue(acceptLanguage, 64);
  if (!clean) return 'vi-VN';
  const first = clean.split(',')[0].split(';')[0].trim();
  return /^[a-z]{2,3}(-[a-z0-9]{2,8})?$/i.test(first) ? first : 'vi-VN';
}

export function createUmamiClient({
  internalUrl = '',
  websiteId = '',
  username = 'admin',
  password = '',
  siteDomain = 'hhtech.cahy.io.vn',
} = {}) {
  const baseUrl = String(internalUrl || '').trim().replace(/\/+$/, '');
  const webId = String(websiteId || '').trim();
  const apiUser = String(username || 'admin').trim();
  const apiPass = String(password || '').trim();
  const domain = String(siteDomain || 'hhtech.cahy.io.vn').trim();

  const enabled = isValidHttpBaseUrl(baseUrl) && UUID_RE.test(webId);
  const apiConfigured = enabled && Boolean(apiUser) && Boolean(apiPass);

  let scriptCache = { body: '', fetchedAt: 0 };
  let tokenCache = { token: '', obtainedAt: 0 };

  function isEnabled() {
    return enabled;
  }

  async function proxyScript() {
    if (!enabled) {
      return { ok: true, body: '/* umami disabled */\n', fromCache: false };
    }
    const now = Date.now();
    if (scriptCache.body && now - scriptCache.fetchedAt < SCRIPT_CACHE_TTL_MS) {
      return { ok: true, body: scriptCache.body, fromCache: true };
    }
    try {
      const resp = await fetch(`${baseUrl}/script.js`, {
        method: 'GET',
        signal: AbortSignal.timeout(4000),
      });
      if (!resp.ok) {
        return { ok: false, body: '/* umami unavailable */\n', fromCache: false };
      }
      const text = await resp.text();
      scriptCache = { body: text, fetchedAt: now };
      return { ok: true, body: text, fromCache: false };
    } catch {
      if (scriptCache.body) {
        return { ok: true, body: scriptCache.body, fromCache: true };
      }
      return { ok: false, body: '/* umami unavailable */\n', fromCache: false };
    }
  }

  async function proxySend(rawBody, reqHeaders = {}, clientIp = '') {
    if (!enabled) {
      return { status: 204, body: '' };
    }
    try {
      const parsed = JSON.parse(rawBody);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return { status: 400, body: JSON.stringify({ error: 'Invalid payload' }) };
      }
      const headers = {
        'Content-Type': 'application/json',
        'User-Agent': sanitizeHeaderValue(reqHeaders['user-agent'], 240) || 'Mozilla/5.0',
      };
      const lang = sanitizeHeaderValue(reqHeaders['accept-language'], 120);
      if (lang) headers['Accept-Language'] = lang;
      if (clientIp) headers['X-Forwarded-For'] = sanitizeHeaderValue(clientIp, 64);

      const resp = await fetch(`${baseUrl}/api/send`, {
        method: 'POST',
        headers,
        body: JSON.stringify(parsed),
        signal: AbortSignal.timeout(4000),
      });
      const text = await resp.text();
      return { status: resp.status, body: text };
    } catch {
      return { status: 502, body: JSON.stringify({ error: 'Analytics upstream unavailable' }) };
    }
  }

  function trackServerEvent({
    urlPath = '/',
    referrer = '',
    userAgent = '',
    acceptLanguage = '',
    clientIp = '',
    hostname = '',
    eventName = 'aff_click',
    eventData = {},
  } = {}) {
    if (!enabled) return;

    const cleanHost = sanitizeHeaderValue(hostname || domain, 120).split(':')[0] || domain;
    const cleanUa = sanitizeHeaderValue(userAgent, 240);
    if (!cleanUa || isBotUserAgent(cleanUa)) return;

    const headers = {
      'Content-Type': 'application/json',
      'User-Agent': cleanUa,
    };
    const cleanLang = sanitizeHeaderValue(acceptLanguage, 120);
    if (cleanLang) headers['Accept-Language'] = cleanLang;
    if (clientIp) headers['X-Forwarded-For'] = sanitizeHeaderValue(clientIp, 64);

    const payload = {
      type: 'event',
      payload: {
        website: webId,
        hostname: cleanHost,
        language: extractPrimaryLanguage(cleanLang),
        referrer: sanitizeHeaderValue(referrer, 240),
        screen: '1920x1080',
        title: 'Affiliate Redirect',
        url: String(urlPath || '/').slice(0, 240),
        name: String(eventName || 'aff_click').slice(0, 50),
        data: eventData && typeof eventData === 'object' ? eventData : {},
      },
    };

    fetch(`${baseUrl}/api/send`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(3000),
    })
      .then((resp) => {
        if (!resp.ok) {
          console.warn(`Umami trackServerEvent status=${resp.status} event=${eventName}`);
        }
      })
      .catch((err) => {
        console.warn(`Umami trackServerEvent error: ${err.message}`);
      });
  }

  async function getAuthToken(forceRefresh = false) {
    if (!apiConfigured) return '';
    const now = Date.now();
    if (!forceRefresh && tokenCache.token && now - tokenCache.obtainedAt < TOKEN_CACHE_TTL_MS) {
      return tokenCache.token;
    }
    const resp = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: apiUser, password: apiPass }),
      signal: AbortSignal.timeout(4000),
    });
    if (!resp.ok) {
      throw new Error(`Umami auth failed (${resp.status})`);
    }
    const json = await resp.json();
    const token = typeof json?.token === 'string' ? json.token : '';
    if (!token) throw new Error('Umami auth returned no token');
    tokenCache = { token, obtainedAt: now };
    return token;
  }

  async function apiGet(apiPath, allowRetry = true) {
    const token = await getAuthToken(false);
    const resp = await fetch(`${baseUrl}${apiPath}`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(4000),
    });
    if (resp.status === 401 && allowRetry) {
      tokenCache = { token: '', obtainedAt: 0 };
      const freshToken = await getAuthToken(true);
      const retry = await fetch(`${baseUrl}${apiPath}`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${freshToken}`,
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(4000),
      });
      if (!retry.ok) throw new Error(`Umami GET ${retry.status}`);
      return retry.json();
    }
    if (!resp.ok) {
      throw new Error(`Umami GET ${resp.status}`);
    }
    return resp.json();
  }

  async function getSummary(rangeDays = 7) {
    if (!apiConfigured) {
      return { configured: false, connected: false };
    }
    const days = [1, 7, 30, 90].includes(Number(rangeDays)) ? Number(rangeDays) : 7;
    const endAt = Date.now();
    const startAt = endAt - days * DAY_MS;
    const unit = days <= 1 ? 'hour' : 'day';
    const qs = `startAt=${startAt}&endAt=${endAt}`;

    try {
      await getAuthToken(false);
    } catch {
      return { configured: true, connected: false, error: 'Không thể đăng nhập Umami API.' };
    }

    const [activeR, statsR, pvR, refR, pathR, eventR, countryR, deviceR] = await Promise.allSettled([
      apiGet(`/api/websites/${webId}/active`),
      apiGet(`/api/websites/${webId}/stats?${qs}`),
      apiGet(`/api/websites/${webId}/pageviews?${qs}&unit=${unit}&timezone=Asia%2FHo_Chi_Minh`),
      apiGet(`/api/websites/${webId}/metrics?${qs}&type=referrer&limit=10`),
      apiGet(`/api/websites/${webId}/metrics?${qs}&type=path&limit=10`),
      apiGet(`/api/websites/${webId}/metrics?${qs}&type=event&limit=10`),
      apiGet(`/api/websites/${webId}/metrics?${qs}&type=country&limit=10`),
      apiGet(`/api/websites/${webId}/metrics?${qs}&type=device&limit=10`),
    ]);

    let pagesRaw = pathR.status === 'fulfilled' ? pathR.value : [];
    if (pathR.status === 'rejected' || !Array.isArray(pagesRaw) || pagesRaw.length === 0) {
      try {
        const urlFallback = await apiGet(`/api/websites/${webId}/metrics?${qs}&type=url&limit=10`);
        if (Array.isArray(urlFallback) && urlFallback.length > 0) {
          pagesRaw = urlFallback;
        }
      } catch {
        // ignore fallback failure
      }
    }

    const anyOk = [activeR, statsR, pvR, refR, eventR].some((r) => r.status === 'fulfilled');
    if (!anyOk) {
      return { configured: true, connected: false, error: 'Umami không phản hồi dữ liệu.' };
    }

    const stats = statsR.status === 'fulfilled' ? statsR.value : {};
    const pvJson = pvR.status === 'fulfilled' ? pvR.value : {};
    const rawSeries = Array.isArray(pvJson?.pageviews) ? pvJson.pageviews : [];
    const pageviewsSeries = rawSeries.map((pt) => ({
      x: String(pt?.x || ''),
      y: Number(pt?.y || 0),
    }));

    return {
      configured: true,
      connected: true,
      activeVisitors: activeR.status === 'fulfilled' ? normalizeActiveCount(activeR.value) : 0,
      pageviews: readStatNumber(stats?.pageviews),
      visitors: readStatNumber(stats?.visitors),
      visits: readStatNumber(stats?.visits),
      bounces: readStatNumber(stats?.bounces),
      totaltime: readStatNumber(stats?.totaltime),
      pageviewsSeries,
      referrers: refR.status === 'fulfilled' ? normalizeMetricsList(refR.value) : [],
      pages: normalizeMetricsList(pagesRaw),
      events: eventR.status === 'fulfilled' ? normalizeMetricsList(eventR.value) : [],
      countries: countryR.status === 'fulfilled' ? normalizeMetricsList(countryR.value) : [],
      devices: deviceR.status === 'fulfilled' ? normalizeMetricsList(deviceR.value) : [],
    };
  }

  return {
    isEnabled,
    proxyScript,
    proxySend,
    trackServerEvent,
    getSummary,
  };
}
