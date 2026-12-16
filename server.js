'use strict';

/**
 * BiliMusic 本地服务
 * ------------------------------------------------------------
 * 负责：B 站公开接口代理、buvid 反爬处理、音频流/封面代理（带 Referer）、
 *       排行榜聚合、静态资源托管。不依赖任何第三方 npm 包。
 */

const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = Number(process.env.PORT || 3000);
const PUBLIC_DIR = path.join(__dirname, 'public');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
const REFERER = 'https://www.bilibili.com/';

let buvid3 = '';
let buvid4 = '';
let uuid = '';
let buvidFetchedAt = 0;
let wbiMixin = '';
let wbiFetchedAt = 0;

const MIXIN_TAB = [
  46, 47, 18, 2, 53, 8, 23, 32, 15, 50, 10, 31, 58, 3, 45, 35, 27, 43, 5, 49,
  33, 9, 42, 19, 29, 28, 14, 39, 12, 38, 41, 13, 37, 48, 7, 16, 24, 55, 40, 61,
  26, 17, 0, 1, 60, 51, 30, 4, 22, 25, 54, 21, 56, 59, 6, 63, 57, 62, 11, 36,
  20, 34, 44, 52,
];

/* ------------------------------ 基础 HTTP ------------------------------ */

function rawGet(url, headers = {}, redirects = 0) {
  return new Promise((resolve, reject) => {
    let parsed;
    try {
      parsed = new URL(url);
    } catch (err) {
      return reject(err);
    }
    const agent = parsed.protocol === 'http:' ? http : https;
    const req = agent.request(
      parsed,
      {
        method: 'GET',
        headers: {
          'User-Agent': UA,
          Accept: '*/*',
          'Accept-Encoding': 'identity',
          Connection: 'close',
          ...headers,
        },
      },
      (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && redirects < 4) {
          res.resume();
          const next = new URL(res.headers.location, url).toString();
          return rawGet(next, headers, redirects + 1).then(resolve, reject);
        }
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () =>
          resolve({ status: res.statusCode || 0, headers: res.headers, body: Buffer.concat(chunks) })
        );
        res.on('error', reject);
      }
    );
    req.on('error', reject);
    req.setTimeout(15000, () => req.destroy(new Error('请求超时')));
    req.end();
  });
}

/** 流式转发（用于音频，支持 Range 断点续播） */
function pipeGet(url, reqHeaders, res, redirects = 0) {
  return new Promise((resolve, reject) => {
    let parsed;
    try {
      parsed = new URL(url);
    } catch (err) {
      return reject(err);
    }
    const agent = parsed.protocol === 'http:' ? http : https;
    const headers = {
      'User-Agent': UA,
      Referer: REFERER,
      Origin: 'https://www.bilibili.com',
      Accept: '*/*',
      'Accept-Encoding': 'identity',
      ...reqHeaders,
    };
    delete headers.host;
    delete headers.cookie;

    const upstream = agent.request(parsed, { method: 'GET', headers }, (up) => {
      if (up.statusCode >= 300 && up.statusCode < 400 && up.headers.location && redirects < 4) {
        up.resume();
        const next = new URL(up.headers.location, url).toString();
        return pipeGet(next, reqHeaders, res, redirects + 1).then(resolve, reject);
      }
      const passThrough = ['content-type', 'content-length', 'content-range', 'accept-ranges', 'etag', 'last-modified'];
      passThrough.forEach((h) => {
        if (up.headers[h]) res.setHeader(h, up.headers[h]);
      });
      res.statusCode = up.statusCode || 502;
      res.setHeader('Cache-Control', 'no-cache');
      up.pipe(res);
      up.on('end', resolve);
      up.on('error', reject);
    });
    upstream.on('error', reject);
    upstream.setTimeout(30000, () => upstream.destroy(new Error('音频源超时')));
    upstream.end();
  });
}

/* ------------------------------ B 站接口 ------------------------------ */

function cookieHeader(full = false) {
  const base = `buvid3=${buvid3}; buvid4=${buvid4};`;
  if (!full) return base;
  return [
    `buvid3=${buvid3}`,
    `buvid4=${buvid4}`,
    'b_nut=100',
    `_uuid=${uuid}`,
    'CURRENT_FNVAL=4048',
    'CURRENT_QUALITY=64',
    'i-wanna-go-back=-1',
  ].join('; ') + ';';
}

function randomUuid() {
  const h = (n) =>
    Array.from({ length: n }, () => Math.floor(Math.random() * 16).toString(16).toUpperCase()).join('');
  return `${h(8)}-${h(4)}-${h(4)}-${h(4)}-${h(12)}infoc`;
}

async function ensureBuvid(force = false) {
  const fresh = Date.now() - buvidFetchedAt < 10 * 60 * 1000;
  if (!force && buvid3 && fresh) return;
  try {
    const res = await rawGet('https://api.bilibili.com/x/frontend/finger/spi', {
      Referer: REFERER,
    });
    const data = JSON.parse(res.body.toString('utf8'));
    if (data.code === 0 && data.data) {
      buvid3 = data.data.b_3 || buvid3;
      buvid4 = data.data.b_4 || buvid4;
      buvidFetchedAt = Date.now();
    }
  } catch (err) {
    console.warn('[buvid] 获取失败，使用本地生成值:', err.message);
  }
  if (!buvid3) {
    buvid3 = `${Math.random().toString(36).slice(2).toUpperCase()}infoc`;
    buvidFetchedAt = Date.now();
  }
  if (!uuid) uuid = randomUuid();
}

async function getWbiMixin(force = false) {
  if (wbiMixin && !force && Date.now() - wbiFetchedAt < 30 * 60 * 1000) return wbiMixin;
  const res = await rawGet('https://api.bilibili.com/x/web-interface/nav', {
    Referer: REFERER,
    Cookie: cookieHeader(),
  });
  const json = JSON.parse(res.body.toString('utf8'));
  const wbi = (json.data && json.data.wbi_img) || {};
  const imgKey = String(wbi.img_url || '').split('/').pop().split('.')[0];
  const subKey = String(wbi.sub_url || '').split('/').pop().split('.')[0];
  const orig = imgKey + subKey;
  wbiMixin = MIXIN_TAB.map((i) => orig[i] || '').join('').slice(0, 32);
  wbiFetchedAt = Date.now();
  return wbiMixin;
}

function buildWbiUrl(endpoint, params) {
  const all = { ...params, wts: Math.floor(Date.now() / 1000) };
  const filtered = {};
  Object.entries(all).forEach(([key, value]) => {
    if (/^[0-9A-Za-z_.-]+$/.test(key) && value !== undefined && value !== null && value !== '') {
      filtered[key] = String(value);
    }
  });
  const query = Object.keys(filtered)
    .sort()
    .map((key) => `${key}=${encodeURIComponent(filtered[key])}`)
    .join('&');
  const wRid = crypto.createHash('md5').update(query + wbiMixin).digest('hex');
  return `${endpoint}?${query}&w_rid=${wRid}`;
}

async function biliApi(endpoint, params = {}, retry = true, options = {}) {
  await ensureBuvid();
  let url;
  if (options.wbi) {
    await getWbiMixin();
    url = buildWbiUrl(endpoint, params);
  } else {
    const parsed = new URL(endpoint);
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') parsed.searchParams.set(key, String(value));
    });
    url = parsed.toString();
  }
  const requestHeaders = { Referer: options.referer || REFERER };
  // 播放地址接口携带 buvid Cookie 容易触发风控，实测无 Cookie + WBI 签名最稳定。
  if (!options.noCookie) requestHeaders.Cookie = cookieHeader(!!options.fullCookie);
  const res = await rawGet(url, requestHeaders);
  let json;
  try {
    json = JSON.parse(res.body.toString('utf8'));
  } catch (err) {
    console.warn('[biliApi] 非 JSON 响应', res.status, res.body.toString('utf8').slice(0, 120).replace(/\s+/g, ' '));
    throw new Error(`接口返回格式异常（HTTP ${res.status}，可能触发风控）`);
  }
  if ((res.status === 412 || json.code === -412) && retry) {
    await ensureBuvid(true);
    if (options.wbi) await getWbiMixin(true);
    return biliApi(endpoint, params, false, options);
  }
  return json;
}

/* ------------------------------ 数据整理 ------------------------------ */

function cleanText(value) {
  return String(value == null ? '' : value)
    .replace(/<[^>]*>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .trim();
}

function absoluteCover(url) {
  if (!url) return '';
  if (url.startsWith('//')) return `https:${url}`;
  if (url.startsWith('http://')) return `https://${url.slice(7)}`;
  return url;
}

function formatDuration(seconds) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

const MUSIC_WORDS = /音乐|歌曲|歌单|BGM|OST|MV|翻唱|歌词|纯音|无损|Hi-?Res|演奏|钢琴|吉他|伴奏|专辑|旋律|演唱会|歌声|audio|song|music/i;
const NON_MUSIC_WORDS = /教程|解说|故事|剧情|讲解|新闻|游戏实况|鬼畜|影视剪辑/i;

function isMusicRelated(title, tag, category) {
  const text = `${title || ''} ${tag || ''}`;
  if (/音乐/.test(category || '')) return true;
  if (MUSIC_WORDS.test(text) && !NON_MUSIC_WORDS.test(text)) return true;
  return false;
}

function normalizeSearchItem(item) {
  const title = cleanText(item.title);
  const tag = cleanText(item.tag || item.description || '').slice(0, 120);
  return {
    bvid: item.bvid || '',
    aid: item.aid || 0,
    cid: item.cid || null,
    title,
    cover: absoluteCover(item.pic || item.cover),
    author: cleanText(item.author) || '未知 UP',
    mid: item.mid || 0,
    like: Number(item.like || 0),
    favorite: Number(item.favorites || 0),
    view: Number(item.play || 0),
    duration: item.duration || '00:00',
    pubdate: Number(item.pubdate || 0),
    tag,
    category: cleanText(item.typename || ''),
    music: isMusicRelated(title, tag, item.typename),
    source: 'search',
  };
}

function normalizeArc(item) {
  const title = cleanText(item.title);
  const tag = cleanText(item.desc || item.rcmd_reason || '').slice(0, 120);
  const category = cleanText(item.tname || '');
  return {
    bvid: item.bvid || '',
    aid: item.aid || 0,
    cid: item.cid || null,
    title,
    cover: absoluteCover(item.pic || item.first_frame),
    author: cleanText(item.owner && item.owner.name) || '未知 UP',
    mid: (item.owner && item.owner.mid) || 0,
    like: Number((item.stat && item.stat.like) || 0),
    favorite: Number((item.stat && item.stat.favorite) || 0),
    view: Number((item.stat && item.stat.view) || 0),
    duration: formatDuration(item.duration),
    pubdate: Number(item.pubdate || 0),
    tag: tag,
    category,
    music: isMusicRelated(title, tag, category),
    source: 'related',
  };
}

/* ------------------------------ 内存缓存 ------------------------------ */

const cache = new Map();
async function cached(key, ttlMs, loader) {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.time < ttlMs) return hit.value;
  const value = await loader();
  cache.set(key, { time: Date.now(), value });
  if (cache.size > 120) cache.delete(cache.keys().next().value);
  return value;
}

/* ------------------------------ 业务接口 ------------------------------ */

async function searchVideos(keyword, page, order) {
  const json = await biliApi('https://api.bilibili.com/x/web-interface/search/type', {
    search_type: 'video',
    keyword,
    page,
    order: order || 'totalrank',
  });
  if (json.code !== 0) throw new Error(json.message || '搜索失败');
  const data = json.data || {};
  const result = Array.isArray(data.result) ? data.result : [];
  return {
    list: result.map(normalizeSearchItem),
    page: Number(data.page || page),
    total: Number(data.numResults || 0),
    pages: Number(data.numPages || 1),
  };
}

async function getRanking(type) {
  return cached(`rank:${type}`, 10 * 60 * 1000, async () => {
    const keywords = ['音乐', '歌曲', 'MV'];
    const lists = await Promise.all(
      keywords.map(async (kw) => {
        try {
          const r = await searchVideos(kw, 1, 'totalrank');
          return r.list;
        } catch (err) {
          console.warn('[rank] 关键词失败:', kw, err.message);
          return [];
        }
      })
    );
    const seen = new Set();
    const merged = [];
    lists.flat().forEach((item) => {
      if (!item.bvid || seen.has(item.bvid)) return;
      seen.add(item.bvid);
      merged.push(item);
    });
    const key = type === 'fav' ? 'favorite' : 'like';
    return merged.sort((a, b) => b[key] - a[key]).slice(0, 30);
  });
}

async function getDetail(bvid) {
  return cached(`detail:${bvid}`, 30 * 60 * 1000, async () => {
    const json = await biliApi('https://api.bilibili.com/x/web-interface/view', { bvid });
    if (json.code !== 0 || !json.data) throw new Error(json.message || '视频不存在');
    const d = json.data;
    return {
      bvid: d.bvid,
      cid: d.cid,
      aid: d.aid,
      title: cleanText(d.title),
      cover: absoluteCover(d.pic),
      author: cleanText((d.owner && d.owner.name) || ''),
      duration: formatDuration(d.duration),
      pages: (d.pages || []).map((p) => ({
        cid: p.cid,
        page: p.page,
        part: cleanText(p.part),
        duration: formatDuration(p.duration),
      })),
    };
  });
}

async function getPlayUrl(bvid, cid) {
  const requestOptions = {
    referer: `https://www.bilibili.com/video/${bvid}/`,
    fullCookie: true,
    noCookie: true,
  };
  const params = { bvid, cid, qn: 64, fnval: 16, fourk: 0 };

  let json;
  try {
    json = await biliApi('https://api.bilibili.com/x/player/wbi/playurl', params, true, {
      ...requestOptions,
      wbi: true,
    });
  } catch (err) {
    console.warn('[playurl] WBI 接口失败，尝试普通接口:', err.message);
    json = await biliApi('https://api.bilibili.com/x/player/playurl', params, false, requestOptions);
  }
  if (json.code !== 0 || !json.data) throw new Error(json.message || '无法获取播放地址');
  const data = json.data;
  const tracks = [];

  const audios = (data.dash && data.dash.audio) || [];
  audios.forEach((a) => {
    const url = a.baseUrl || a.base_url || (a.backupUrl && a.backupUrl[0]);
    if (url) {
      tracks.push({
        url,
        type: 'audio',
        bitrate: Number(a.bandwidth || a.bitrate || 0),
        codec: a.codecs || 'mp4a',
        size: Number(a.bandwidth || 0),
      });
    }
  });
  tracks.sort((a, b) => b.bitrate - a.bitrate);

  const durl = data.durl || [];
  durl.forEach((d) => {
    if (d.url) tracks.push({ url: d.url, type: 'video', bitrate: 0, codec: 'mp4', size: Number(d.size || 0) });
  });

  if (!tracks.length) throw new Error('该视频暂无可播放的音频流');
  return { tracks: tracks.slice(0, 4), duration: Number(data.dash && data.dash.duration || 0) };
}

async function getRelated(bvid) {
  return cached(`related:${bvid}`, 5 * 60 * 1000, async () => {
    const json = await biliApi('https://api.bilibili.com/x/web-interface/archive/related', { bvid });
    if (json.code !== 0) throw new Error(json.message || '推荐获取失败');
    const data = Array.isArray(json.data) ? json.data : [];
    return data.slice(0, 24).map(normalizeArc).filter((item) => item.bvid);
  });
}

/* ------------------------------ 路由 ------------------------------ */

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

function sendJson(res, status, payload) {
  const body = Buffer.from(JSON.stringify(payload));
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': body.length,
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*',
  });
  res.end(body);
}

function serveStatic(res, pathname) {
  let rel = decodeURIComponent(pathname === '/' ? '/index.html' : pathname);
  if (rel.includes('..')) return sendJson(res, 403, { code: -403, message: '禁止访问' });
  const file = path.join(PUBLIC_DIR, rel);
  fs.stat(file, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('404 Not Found');
    }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
    });
    fs.createReadStream(file).pipe(res);
  });
}

async function handleApi(req, res, url) {
  const route = url.pathname;
  const q = url.searchParams;

  try {
    if (route === '/api/health') {
      return sendJson(res, 200, { code: 0, buvid: !!buvid3 });
    }

    if (route === '/api/search') {
      const keyword = (q.get('keyword') || '').trim();
      if (!keyword) return sendJson(res, 200, { code: 0, list: [], page: 1, total: 0, pages: 1 });
      const result = await searchVideos(keyword, Math.max(1, Number(q.get('page') || 1)), q.get('order') || 'totalrank');
      return sendJson(res, 200, { code: 0, ...result });
    }

    if (route === '/api/rank') {
      const type = q.get('type') === 'fav' ? 'fav' : 'like';
      const list = await getRanking(type);
      return sendJson(res, 200, { code: 0, list });
    }

    if (route === '/api/detail') {
      const bvid = q.get('bvid') || '';
      if (!bvid) return sendJson(res, 400, { code: -400, message: '缺少 bvid' });
      const detail = await getDetail(bvid);
      return sendJson(res, 200, { code: 0, detail });
    }

    if (route === '/api/playurl') {
      const bvid = q.get('bvid') || '';
      const cid = q.get('cid') || '';
      if (!bvid || !cid) return sendJson(res, 400, { code: -400, message: '缺少播放参数' });
      const result = await getPlayUrl(bvid, cid);
      return sendJson(res, 200, { code: 0, ...result });
    }

    if (route === '/api/related') {
      const bvid = q.get('bvid') || '';
      if (!bvid) return sendJson(res, 400, { code: -400, message: '缺少 bvid' });
      const list = await getRelated(bvid);
      return sendJson(res, 200, { code: 0, list });
    }

    if (route === '/api/audio' || route === '/api/image') {
      const target = q.get('url') || '';
      if (!/^https?:\/\//.test(target)) return sendJson(res, 400, { code: -400, message: '无效资源地址' });
      const headers = {};
      if (req.headers.range) headers.Range = req.headers.range;
      if (route === '/api/image') {
        headers['Referer'] = REFERER;
        if (req.headers.range) headers.Range = req.headers.range;
      }
      await pipeGet(target, headers, res);
      return;
    }

    return sendJson(res, 404, { code: -404, message: '接口不存在' });
  } catch (err) {
    console.error('[api]', route, err.message);
    if (!res.headersSent) sendJson(res, 200, { code: -1, message: err.message || '服务异常' });
    else res.end();
  }
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return sendJson(res, 405, { code: -405, message: '仅支持 GET' });
  }
  if (url.pathname.startsWith('/api/')) return handleApi(req, res, url);
  serveStatic(res, url.pathname);
});

server.listen(PORT, () => {
  console.log(`BiliMusic 已启动: http://localhost:${PORT}`);
  ensureBuvid().catch(() => {});
});
