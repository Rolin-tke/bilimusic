/* BiliMusic 前端逻辑：搜索 / 榜单 / 推荐 / 播放器 / 状态处理 */
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const audio = $('audio');

  const ICON = {
    play: '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>',
    pause: '<svg viewBox="0 0 24 24"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>',
    like: '<svg viewBox="0 0 24 24"><path d="m12 21-1.4-1.3C5.4 15 2 11.9 2 8.1 2 5.4 4.1 3.3 6.8 3.3c1.5 0 3 .7 3.9 1.9l1.3 1.6 1.3-1.6c.9-1.2 2.4-1.9 3.9-1.9 2.7 0 4.8 2.1 4.8 4.8 0 3.8-3.4 6.9-8.6 11.6L12 21z"/></svg>',
    fav: '<svg viewBox="0 0 24 24"><path d="m12 3 2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.8 6.2 20.9l1.1-6.5L2.6 9.8l6.5-.9L12 3z"/></svg>',
  };

  const MODES = [
    { key: 'sequence', label: '顺序循环' },
    { key: 'single', label: '单曲循环' },
    { key: 'shuffle', label: '随机播放' },
  ];

  const state = {
    view: 'search',
    keyword: '',
    page: 1,
    totalPages: 1,
    items: [],
    playlist: [],
    currentIndex: -1,
    currentTrack: null,
    audioTracks: [],
    audioIndex: 0,
    mode: 'sequence',
    history: [],
    recommendBvid: '',
    loadToken: 0,
    switching: false,
    onlyMusic: true,
    parts: null, // 当前选集弹窗上下文 { item, detail }
    detailCache: new Map(), // bvid -> detail（含分P），减少重复请求
  };

  /* ------------------------------ 工具 ------------------------------ */

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    })[c]);
  }

  function formatCount(value) {
    const n = Number(value) || 0;
    if (n >= 1e8) return (n / 1e8).toFixed(1).replace(/\.0$/, '') + '亿';
    if (n >= 1e4) return (n / 1e4).toFixed(1).replace(/\.0$/, '') + '万';
    return String(n);
  }

  function formatTime(seconds) {
    if (!isFinite(seconds) || seconds < 0) return '00:00';
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function normalizeDuration(value) {
    const parts = String(value || '').split(':');
    if (parts.length === 2 && /^\d+$/.test(parts[1])) {
      return `${parts[0]}:${parts[1].padStart(2, '0')}`;
    }
    return value || '--:--';
  }

  function imageUrl(url) {
    return url ? '/api/image?url=' + encodeURIComponent(url) : '';
  }

  function setRangeFill(el, value) {
    el.style.setProperty('--fill', String(value) + '%');
  }

  let toastTimer = null;
  function toast(message, type) {
    const el = $('toast');
    el.textContent = message;
    el.className = 'toast show' + (type ? ' ' + type : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.className = 'toast'; }, 2600);
  }

  async function api(path) {
    let response;
    try {
      response = await fetch(path);
    } catch (err) {
      throw new Error('网络异常，请确认本地服务正在运行');
    }
    const json = await response.json().catch(() => null);
    if (!json) throw new Error('服务返回异常');
    if (json.code !== 0) throw new Error(json.message || '请求失败');
    return json;
  }

  /** 拉取并缓存视频详情（含分P列表） */
  async function getDetailCached(bvid) {
    if (state.detailCache.has(bvid)) return state.detailCache.get(bvid);
    const data = await api(`/api/detail?bvid=${encodeURIComponent(bvid)}`);
    const detail = data.detail;
    state.detailCache.set(bvid, detail);
    if (state.detailCache.size > 80) {
      state.detailCache.delete(state.detailCache.keys().next().value);
    }
    return detail;
  }

  /* ------------------------------ 内容区状态 ------------------------------ */

  function setState(kind, options) {
    const area = $('stateArea');
    const grid = $('grid');
    const opts = options || {};
    if (kind === 'ready') {
      area.hidden = true;
      grid.hidden = false;
      return;
    }
    grid.hidden = true;
    area.hidden = false;
    if (kind === 'loading') {
      area.innerHTML =
        '<div class="spinner"></div><h3>正在加载音乐…</h3><p>正在从 bilibili 获取公开音乐内容</p>';
    } else if (kind === 'empty') {
      area.innerHTML =
        `<div class="state-art">♫</div><h3>${esc(opts.title || '暂无内容')}</h3>` +
        `<p>${esc(opts.message || '换个关键词试试吧')}</p>` +
        `<button class="retry-btn" id="stateAction">${esc(opts.action || '查看点赞榜')}</button>`;
      $('stateAction').onclick = opts.onAction || (() => switchView('likeRank'));
    } else if (kind === 'error') {
      area.innerHTML =
        '<div class="state-art">!</div><h3>加载失败</h3>' +
        `<p>${esc(opts.message || '请稍后重试')}</p>` +
        '<button class="retry-btn" id="stateAction">重新加载</button>';
      $('stateAction').onclick = opts.onRetry || refresh;
    }
  }

  function cardHtml(item, index) {
    const cover = imageUrl(item.cover);
    const isPlaying = !!state.currentTrack && item.bvid === state.currentTrack.bvid && !audio.paused;
    const stats =
      `<span class="stat-like">${ICON.like}${formatCount(item.like)}</span>` +
      `<span class="stat-fav">${ICON.fav}${formatCount(item.favorite)}</span>`;
    // 过滤后卡片的 index 是可见列表下标，点击时必须映射回原始 items 下标
    const realIndex = state.items.indexOf(item);
    const dataIndex = realIndex >= 0 ? realIndex : index;
    return (
      `<article class="music-card${isPlaying ? ' playing' : ''}" style="animation-delay:${Math.min(index, 14) * 22}ms">` +
      `<div class="card-cover" data-action="play" data-index="${dataIndex}" data-bvid="${esc(item.bvid)}">` +
      '<div class="vinyl">' +
      '<div class="vinyl-label">' +
      (cover ? `<img src="${esc(cover)}" alt="" loading="lazy" onerror="this.style.opacity=0" />` : '') +
      '</div>' +
      '<span class="vinyl-hole"></span>' +
      '</div>' +
      `<div class="play-overlay">${ICON.play}</div>` +
      `<span class="card-duration">${esc(normalizeDuration(item.duration))}</span>` +
      '</div>' +
      '<div class="card-body">' +
      `<div class="card-title" data-action="play" data-index="${dataIndex}" data-bvid="${esc(item.bvid)}" title="${esc(item.title)}">${esc(item.title)}</div>` +
      `<div class="card-author">UP · ${esc(item.author || '未知 UP')}</div>` +
      `<div class="card-stats">${stats}</div>` +
      '<div class="card-actions">' +
      `<button class="mini-action" data-action="parts" data-index="${dataIndex}" data-bvid="${esc(item.bvid)}">选集</button>` +
      `<button class="mini-action" data-action="add" data-index="${dataIndex}" data-bvid="${esc(item.bvid)}">+ 列表</button>` +
      `<button class="mini-action" data-action="recommend" data-index="${dataIndex}" data-bvid="${esc(item.bvid)}">相似</button>` +
      '</div></div></article>'
    );
  }

  /** 同步唱片旋转状态：仅当前正在播放的卡片与播放栏唱片旋转 */
  function updatePlayingCards() {
    const bvid = state.currentTrack && state.currentTrack.bvid;
    const active = !!bvid && !audio.paused;
    document.querySelectorAll('.music-card').forEach((card) => {
      const cover = card.querySelector('.card-cover');
      card.classList.toggle('playing', active && !!cover && cover.dataset.bvid === bvid);
    });
    $('npCover').classList.toggle('playing', active);
  }

  function renderCards(items) {
    $('grid').innerHTML = items.map(cardHtml).join('');
    setState('ready');
    updatePlayingCards();
  }

  function visibleItems() {
    return state.onlyMusic ? state.items.filter((item) => item.music) : state.items;
  }

  /** 统一处理筛选后的空结果，允许用户一键关闭「仅音乐」 */
  function showItems(emptyOptions) {
    const options = emptyOptions || {};
    const visible = visibleItems();
    if (visible.length) {
      renderCards(visible);
      return true;
    }
    const filteredOut = state.onlyMusic && state.items.length > 0;
    setState('empty', {
      title: filteredOut ? '没有音乐相关结果' : options.title || '暂无内容',
      message: filteredOut
        ? '当前结果被「仅音乐」筛选排除，可关闭筛选查看全部内容'
        : options.message || '换个关键词试试吧',
      action: filteredOut ? '显示全部结果' : options.action || '查看点赞榜',
      onAction: filteredOut
        ? () => {
            state.onlyMusic = false;
            $('musicFilter').classList.remove('active');
            renderCards(state.items);
          }
        : options.onAction || (() => switchView('likeRank')),
    });
    return false;
  }

  function updatePagination() {
    const visible = state.view === 'search' && state.totalPages > 1;
    $('pagination').hidden = !visible;
    $('pageInfo').textContent = `${state.page} / ${state.totalPages}`;
    $('prevPage').disabled = state.page <= 1;
    $('nextPage').disabled = state.page >= state.totalPages;
  }

  /* ------------------------------ 内容加载 ------------------------------ */

  async function refresh() {
    const token = ++state.loadToken;
    setState('loading');
    $('refreshBtn').classList.add('spinning');

    try {
      if (state.view === 'search') {
        if (!state.keyword) {
          setState('empty', {
            title: '开始发现音乐',
            message: '输入歌曲名、歌手或关键词，例如「周杰伦」「古风」「钢琴曲」',
            action: '看看点赞榜',
            onAction: () => switchView('likeRank'),
          });
          return;
        }
        const data = await api(
          `/api/search?keyword=${encodeURIComponent(state.keyword)}&page=${state.page}`
        );
        if (token !== state.loadToken) return;
        state.items = data.list || [];
        state.totalPages = data.pages || 1;
        showItems({
          title: '没有找到相关音乐',
          message: `没有匹配「${state.keyword}」的结果，试试更简短的关键词或看看排行榜`,
          action: '看看点赞榜',
          onAction: () => switchView('likeRank'),
        });
        updatePagination();
      } else if (state.view === 'likeRank' || state.view === 'favRank') {
        const type = state.view === 'favRank' ? 'fav' : 'like';
        const data = await api(`/api/rank?type=${type}`);
        if (token !== state.loadToken) return;
        state.items = data.list || [];
        showItems({ title: '榜单暂时为空', message: '稍后再试，或先搜索喜欢的音乐' });
      } else if (state.view === 'recommend') {
        const bvid = state.recommendBvid || (state.currentTrack && state.currentTrack.bvid);
        let data;
        if (bvid) {
          $('sourceChip').textContent = '根据当前播放内容';
          data = await api(`/api/related?bvid=${encodeURIComponent(bvid)}`);
          if (token !== state.loadToken) return;
          state.items = data.list || [];
        } else if (state.keyword) {
          $('sourceChip').textContent = '根据最近搜索';
          data = await api(`/api/search?keyword=${encodeURIComponent(state.keyword)}`);
          if (token !== state.loadToken) return;
          state.items = data.list || [];
        } else {
          $('sourceChip').textContent = '热门音乐';
          data = await api('/api/rank?type=like');
          if (token !== state.loadToken) return;
          state.items = (data.list || []).slice(0, 18);
        }
        showItems({
          title: '暂时没有推荐',
          message: '播放一首歌曲后即可获得基于内容的相似推荐',
          action: '去看看点赞榜',
          onAction: () => switchView('likeRank'),
        });
      }
    } catch (err) {
      if (token !== state.loadToken) return;
      setState('error', { message: err.message, onRetry: refresh });
    } finally {
      $('refreshBtn').classList.remove('spinning');
    }
  }

  function switchView(view) {
    state.view = view;
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === view);
    });
    const titles = {
      search: ['发现音乐', state.keyword ? `「${state.keyword}」的搜索结果` : '输入关键词，发现你喜欢的音乐'],
      likeRank: ['点赞榜', '按点赞数排序的热门音乐'],
      favRank: ['收藏榜', '按收藏数排序的热门音乐'],
      recommend: ['猜你喜欢', '基于当前播放或搜索内容的音乐推荐'],
    };
    $('viewTitle').textContent = titles[view][0];
    $('viewSubtitle').textContent = titles[view][1];
    $('sourceChip').textContent = (
      { search: '搜索结果', likeRank: '点赞 TOP 30', favRank: '收藏 TOP 30', recommend: '智能推荐' }
    )[view];
    updatePagination();
    refresh();
  }

  /* ------------------------------ 播放列表 ------------------------------ */

  /** 播放列表去重键：同一视频的不同分P（cid 不同）可共存 */
  function trackKey(item) {
    return `${item.bvid || ''}::${item.cid || ''}`;
  }

  function addToPlaylist(item, notify) {
    const existing = state.playlist.findIndex((t) => trackKey(t) === trackKey(item));
    if (existing >= 0) {
      if (notify) toast('该分段已经在播放列表中');
      return existing;
    }
    state.playlist.push({ ...item });
    renderPlaylist();
    if (notify) toast('已加入播放列表', 'success');
    return state.playlist.length - 1;
  }

  function renderPlaylist() {
    $('playlistCount').textContent = String(state.playlist.length);
    const list = $('playlist');
    if (!state.playlist.length) {
      list.innerHTML = '<div class="playlist-empty">还没有歌曲，点击封面开始播放</div>';
      return;
    }
    list.innerHTML = state.playlist.map((track, index) => {
      const active = index === state.currentIndex;
      const marker = active && !audio.paused ? '♪' : String(index + 1);
      return (
        `<div class="pl-item ${active ? 'active' : ''}" data-index="${index}">` +
        `<span class="pl-index">${marker}</span>` +
        `<span class="pl-title" title="${esc(track.title)}">${esc(track.title)}</span>` +
        `<button class="pl-remove" data-remove="${index}" title="移除">×</button>` +
        '</div>'
      );
    }).join('');
  }

  function playFromCatalog(item) {
    const index = addToPlaylist(item, false);
    playIndex(index);
  }

  $('grid').addEventListener('click', (event) => {
    const target = event.target.closest('[data-action]');
    if (!target) return;
    const index = Number(target.dataset.index);
    // 优先按 bvid 定位，避免任何筛选/分页导致下标错位时点错视频
    const bvid = target.dataset.bvid;
    const item = bvid
      ? state.items.find((x) => x.bvid === bvid) || state.items[index]
      : state.items[index];
    if (!item) return;
    if (target.dataset.action === 'play') {
      playFromCatalog(item);
    } else if (target.dataset.action === 'parts') {
      openParts(item);
    } else if (target.dataset.action === 'add') {
      addToPlaylist(item, true);
    } else if (target.dataset.action === 'recommend') {
      state.recommendBvid = item.bvid;
      switchView('recommend');
      toast('已切换为这首歌的相似推荐');
    }
  });

  $('playlist').addEventListener('click', (event) => {
    const remove = event.target.closest('[data-remove]');
    if (remove) {
      event.stopPropagation();
      const index = Number(remove.dataset.remove);
      const wasCurrent = index === state.currentIndex;
      state.playlist.splice(index, 1);
      if (index < state.currentIndex) state.currentIndex--;
      if (wasCurrent) {
        state.currentIndex = -1;
        state.currentTrack = null;
        audio.pause();
        audio.removeAttribute('src');
        audio.load();
        setPlayerStatus('', '就绪');
        resetNowPlaying();
      }
      renderPlaylist();
      return;
    }
    const item = event.target.closest('[data-index]');
    if (item) playIndex(Number(item.dataset.index));
  });

  $('clearList').onclick = () => {
    if (!state.playlist.length) return;
    state.playlist = [];
    state.currentIndex = -1;
    state.currentTrack = null;
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    setPlayerStatus('', '就绪');
    resetNowPlaying();
    renderPlaylist();
    toast('播放列表已清空');
  };

  /* ------------------------------ 选集 ------------------------------ */

  function closeParts() {
    $('partsModal').hidden = true;
    state.parts = null;
  }

  function openParts(item) {
    state.parts = { item, detail: null, token: Symbol('parts') };
    const token = state.parts.token;
    $('partsModal').hidden = false;
    $('partsHeading').textContent = '视频选集';
    $('partsSubtitle').textContent = item.title || '选择一个分段开始播放';
    $('partsCount').textContent = '';
    $('partsAddAll').hidden = true;
    $('partsBody').innerHTML =
      '<div class="parts-loading"><div class="spinner"></div><span>正在加载分段…</span></div>';

    getDetailCached(item.bvid)
      .then((detail) => {
        if (!state.parts || state.parts.token !== token) return;
        state.parts.detail = detail;
        renderParts();
      })
      .catch((err) => {
        if (!state.parts || state.parts.token !== token) return;
        $('partsBody').innerHTML =
          '<div class="parts-error"><div class="state-art">!</div><h3>分段加载失败</h3>' +
          `<p>${esc(err.message)}</p>` +
          '<button class="retry-btn" id="partsRetry">重新加载</button></div>';
        $('partsRetry').onclick = () => openParts(item);
      });
  }

  /** 用某个分P构造播放曲目：继承封面/UP/统计，替换为该P的标题、cid、时长 */
  function partToTrack(item, page) {
    return {
      bvid: item.bvid,
      cid: String(page.cid),
      title: page.part ? `P${page.page} · ${page.part}` : `P${page.page} · ${item.title}`,
      cover: item.cover,
      author: item.author,
      like: item.like,
      favorite: item.favorite,
      duration: page.duration || item.duration,
      part: page.page,
      source: 'part',
    };
  }

  function renderParts() {
    const ctx = state.parts;
    if (!ctx || !ctx.detail) return;
    const detail = ctx.detail;
    const pages = detail.pages || [];
    $('partsSubtitle').textContent = detail.title || ctx.item.title || '';
    $('partsCount').innerHTML = `共 <b>${pages.length}</b> 个分段`;
    $('partsAddAll').hidden = pages.length < 1;

    if (!pages.length) {
      $('partsBody').innerHTML =
        '<div class="parts-empty"><div class="state-art">♫</div><h3>该视频没有分段</h3>' +
        '<p>这是一个单段视频，可以直接播放</p>' +
        '<button class="retry-btn" id="partsPlayOne">播放这个视频</button></div>';
      $('partsPlayOne').onclick = () => {
        closeParts();
        playFromCatalog(ctx.item);
      };
      return;
    }

    const cur = state.currentTrack;
    $('partsBody').innerHTML =
      '<div class="parts-grid">' +
      pages
        .map((page) => {
          const active =
            !!cur && cur.bvid === ctx.item.bvid && String(cur.cid) === String(page.cid);
          return (
            `<button class="part-item${active ? ' active' : ''}" data-page="${page.page}" ` +
            `title="${esc(page.part || '')}">` +
            `<span class="part-no">P${page.page}</span>` +
            `<span class="part-name">${esc(page.part || `第 ${page.page} 段`)}</span>` +
            (active ? '<span class="part-playing"></span>' : '') +
            `<span class="part-dur">${esc(normalizeDuration(page.duration))}</span>` +
            '</button>'
          );
        })
        .join('') +
      '</div>';

    $('partsBody').querySelectorAll('.part-item').forEach((btn) => {
      btn.onclick = () => {
        const page = pages.find((p) => p.page === Number(btn.dataset.page));
        if (!page) return;
        closeParts();
        const track = partToTrack(ctx.item, page);
        const index = addToPlaylist(track, false);
        playIndex(index);
        toast(`已切换到 P${page.page}`, 'success');
      };
    });
  }

  function addAllParts() {
    const ctx = state.parts;
    if (!ctx || !ctx.detail) return;
    const pages = ctx.detail.pages || [];
    if (!pages.length) return;
    let added = 0;
    pages.forEach((page) => {
      const track = partToTrack(ctx.item, page);
      if (trackKey(track) === trackKey(state.currentTrack || {})) return;
      const before = state.playlist.length;
      addToPlaylist(track, false);
      if (state.playlist.length > before) added++;
    });
    closeParts();
    toast(added ? `已加入 ${added} 个分段到播放列表` : '这些分段都已在播放列表中', 'success');
  }

  $('partsClose').onclick = closeParts;
  $('partsMask').onclick = closeParts;
  $('partsAddAll').onclick = addAllParts;

  /* ------------------------------ 播放器 ------------------------------ */

  function resetNowPlaying() {
    $('npTitle').textContent = '未在播放';
    $('npAuthor').textContent = '选择一首音乐开始';
    $('npCover').innerHTML = '<span>♪</span>';
    $('npCover').classList.remove('has-track');
    $('curTime').textContent = '00:00';
    $('totalTime').textContent = '00:00';
    $('progress').value = 0;
    setRangeFill($('progress'), 0);
    $('npPartsBtn').hidden = true;
    document.title = 'BiliMusic · 哔哩听歌';
    updatePlayingCards();
  }

  function updateNowPlaying(track) {
    $('npTitle').textContent = track.title || '未知歌曲';
    $('npAuthor').textContent = 'UP · ' + (track.author || '未知 UP');
    $('npCover').innerHTML = track.cover
      ? `<img src="${esc(imageUrl(track.cover))}" alt="" />`
      : '<span>♪</span>';
    $('npCover').classList.toggle('has-track', !!track.cover);
    document.title = `${track.title || '音乐'} - BiliMusic`;
    // 若当前曲目有分P信息，显示选集入口
    const pages = (track && state.detailCache.get(track.bvid) || {}).pages;
    const count = pages ? pages.length : 0;
    $('npPartsBtn').hidden = count < 2;
    if (count >= 2) $('npPartsBtn').textContent = `选集 ${count}`;
  }

  function setPlayIcon(playing) {
    $('playIcon').innerHTML = playing ? ICON.pause : ICON.play;
  }

  function setPlayerStatus(kind, text) {
    $('statusDot').className = 'status-dot' + (kind ? ' ' + kind : '');
    $('playerStatus').textContent = text;
  }

  async function playIndex(index) {
    if (index < 0 || index >= state.playlist.length) return;
    state.switching = true;
    const track = state.playlist[index];
    state.currentIndex = index;
    state.currentTrack = track;
    state.audioTracks = [];
    state.audioIndex = 0;
    state.history = state.history.filter((h) => h !== index);

    renderPlaylist();
    updateNowPlaying(track);
    setPlayIcon(false);
    setPlayerStatus('loading', '加载音频…');
    $('curTime').textContent = '00:00';
    $('totalTime').textContent = '00:00';
    $('progress').value = 0;
    setRangeFill($('progress'), 0);
    $('progressBuffer').style.width = '0';

    try {
      // 详情带分P列表：既有 cid 时也要加载，便于播放栏显示选集入口
      let detail = null;
      try {
        detail = await getDetailCached(track.bvid);
      } catch (err) {
        console.warn('[detail] 加载失败，尝试直接播放:', err.message);
      }
      let cid = track.cid;
      if (!cid && detail) {
        cid = detail.cid;
        track.cid = String(cid);
      }
      if (!cid) throw new Error('无法确定播放分段');
      // 详情加载后刷新一次，让选集按钮及时出现
      if (detail) {
        updateNowPlaying(track);
        const pageCount = (detail.pages || []).length;
        if (pageCount >= 2 && !track.part) {
          toast(`该视频有 ${pageCount} 个分段，点击播放栏「选集」可切换`, 'success');
        }
      }
      const play = await api(
        `/api/playurl?bvid=${encodeURIComponent(track.bvid)}&cid=${encodeURIComponent(cid)}`
      );
      state.audioTracks = play.tracks || [];
      if (!state.audioTracks.length) throw new Error('该视频没有可用的音频流');
      state.switching = false;
      loadAudioTrack(0);
      if (state.view === 'recommend' && state.recommendBvid !== track.bvid) {
        state.recommendBvid = track.bvid;
        refresh();
      }
    } catch (err) {
      state.switching = false;
      handlePlayError(err.message);
    }
  }

  function loadAudioTrack(index) {
    const source = state.audioTracks[index];
    if (!source) {
      handlePlayError('没有可用的音频源');
      return;
    }
    state.audioIndex = index;
    const src = '/api/audio?url=' + encodeURIComponent(source.url);
    audio.src = src;
    audio.load();
    const promise = audio.play();
    if (promise && typeof promise.catch === 'function') {
      promise.catch(() => {
        setPlayerStatus('error', '等待播放');
        toast('浏览器阻止了自动播放，请点击播放按钮');
      });
    }
  }

  function handlePlayError(message) {
    setPlayerStatus('error', '播放失败');
    setPlayIcon(false);
    if (state.audioIndex + 1 < state.audioTracks.length) {
      toast('当前音源失败，尝试备用音源…', 'error');
      loadAudioTrack(state.audioIndex + 1);
      return;
    }
    toast('播放失败：' + message, 'error');
  }

  function togglePlay() {
    if (!state.playlist.length) {
      toast('请先选择一首音乐');
      return;
    }
    if (audio.error || !audio.getAttribute('src')) {
      playIndex(state.currentIndex >= 0 ? state.currentIndex : 0);
      return;
    }
    if (audio.paused) {
      const promise = audio.play();
      if (promise && promise.catch) {
        promise.catch(() => toast('播放失败，请重试', 'error'));
      }
    } else {
      audio.pause();
    }
  }

  function nextTrack() {
    if (!state.playlist.length) return;
    let next;
    if (state.mode === 'shuffle') {
      if (state.playlist.length === 1) {
        next = 0;
      } else {
        do {
          next = Math.floor(Math.random() * state.playlist.length);
        } while (next === state.currentIndex);
      }
      if (state.currentIndex >= 0) state.history.push(state.currentIndex);
    } else {
      next = (state.currentIndex + 1) % state.playlist.length;
    }
    playIndex(next);
  }

  function previousTrack() {
    if (!state.playlist.length) return;
    if (audio.currentTime > 3) {
      audio.currentTime = 0;
      return;
    }
    if (state.mode === 'shuffle' && state.history.length) {
      playIndex(state.history.pop());
    } else {
      playIndex((state.currentIndex - 1 + state.playlist.length) % state.playlist.length);
    }
  }

  $('playBtn').onclick = togglePlay;
  $('nextBtn').onclick = nextTrack;
  $('prevBtn').onclick = previousTrack;
  $('npPartsBtn').onclick = () => {
    const track = state.currentTrack;
    if (!track) return;
    const item = {
      bvid: track.bvid,
      title: track.title,
      cover: track.cover,
      author: track.author,
      like: track.like,
      favorite: track.favorite,
    };
    openParts(item);
  };

  function syncModeUI() {
    $('modeLabel').textContent = MODES.find((m) => m.key === state.mode).label;
    $('shuffleBtn').classList.toggle('active', state.mode === 'shuffle');
  }

  $('modeBtn').onclick = () => {
    const index = MODES.findIndex((m) => m.key === state.mode);
    state.mode = MODES[(index + 1) % MODES.length].key;
    syncModeUI();
    toast('播放模式：' + $('modeLabel').textContent);
  };

  $('progress').addEventListener('input', () => {
    if (!audio.duration) return;
    audio.currentTime = (Number($('progress').value) / 1000) * audio.duration;
  });

  audio.addEventListener('loadedmetadata', () => {
    $('totalTime').textContent = formatTime(audio.duration);
    if (!audio.paused) setPlayerStatus('playing', '播放中');
    else if ($('playerStatus').textContent === '加载音频…') setPlayerStatus('', '已就绪');
  });

  audio.addEventListener('timeupdate', () => {
    const duration = audio.duration || 0;
    const current = audio.currentTime || 0;
    $('curTime').textContent = formatTime(current);
    if (duration) {
      const percent = (current / duration) * 100;
      $('progress').value = Math.round((current / duration) * 1000);
      setRangeFill($('progress'), percent);
    }
  });

  audio.addEventListener('progress', () => {
    if (!audio.buffered.length || !audio.duration) return;
    const bufferedEnd = audio.buffered.end(audio.buffered.length - 1);
    $('progressBuffer').style.width = Math.min(100, (bufferedEnd / audio.duration) * 100) + '%';
  });

  audio.addEventListener('playing', () => {
    setPlayIcon(true);
    setPlayerStatus('playing', '播放中');
    renderPlaylist();
    updatePlayingCards();
  });

  audio.addEventListener('pause', () => {
    setPlayIcon(false);
    if (!state.switching) setPlayerStatus('', '已暂停');
    renderPlaylist();
    updatePlayingCards();
  });

  audio.addEventListener('waiting', () => setPlayerStatus('loading', '缓冲中…'));

  audio.addEventListener('ended', () => {
    if (state.mode === 'single') {
      audio.currentTime = 0;
      const promise = audio.play();
      if (promise && promise.catch) promise.catch(() => {});
      return;
    }
    nextTrack();
  });

  audio.addEventListener('error', () => {
    if (state.switching || !audio.getAttribute('src')) return;
    handlePlayError('音频流加载失败，可能是版权或网络限制');
  });

  /* ------------------------------ 音量 ------------------------------ */

  audio.volume = 0.8;
  setRangeFill($('volume'), 80);
  let lastVolume = 0.8;

  $('volume').addEventListener('input', () => {
    const value = Number($('volume').value);
    audio.volume = value / 100;
    if (value > 0) lastVolume = value / 100;
    setRangeFill($('volume'), value);
  });

  $('muteBtn').onclick = () => {
    if (audio.volume > 0) {
      lastVolume = audio.volume;
      audio.volume = 0;
      $('volume').value = 0;
      setRangeFill($('volume'), 0);
    } else {
      audio.volume = lastVolume || 0.8;
      $('volume').value = Math.round(audio.volume * 100);
      setRangeFill($('volume'), Math.round(audio.volume * 100));
    }
  };

  /* ------------------------------ 全局交互 ------------------------------ */

  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.onclick = () => switchView(btn.dataset.view);
  });

  $('searchForm').onsubmit = (event) => {
    event.preventDefault();
    const keyword = $('searchInput').value.trim();
    state.keyword = keyword;
    state.page = 1;
    state.view = 'search';
    state.recommendBvid = '';
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === 'search');
    });
    $('viewTitle').textContent = '发现音乐';
    $('viewSubtitle').textContent = keyword ? `「${keyword}」的搜索结果` : '输入关键词，发现你喜欢的音乐';
    refresh();
  };

  $('musicFilter').onclick = () => {
    state.onlyMusic = !state.onlyMusic;
    $('musicFilter').classList.toggle('active', state.onlyMusic);
    const visible = visibleItems();
    if (visible.length) {
      renderCards(visible);
      toast(state.onlyMusic ? '已开启「仅音乐」筛选' : '已显示全部内容');
    } else {
      refresh();
    }
  };

  $('refreshBtn').onclick = refresh;

  /** 一键随机：把当前列表装入播放列表，切到随机模式并随机起播一首 */
  $('shuffleBtn').onclick = () => {
    const visible = visibleItems();
    if (!visible.length && !state.playlist.length) {
      toast('当前没有可播放的音乐，请先搜索或切换榜单', 'error');
      return;
    }
    visible.forEach((item) => addToPlaylist(item, false));
    state.mode = 'shuffle';
    syncModeUI();
    const total = state.playlist.length;
    let next = 0;
    if (total > 1) {
      do {
        next = Math.floor(Math.random() * total);
      } while (next === state.currentIndex);
    }
    playIndex(next);
    toast(`随机播放已开启 · 共 ${total} 首`, 'success');
  };
  syncModeUI();

  $('prevPage').onclick = () => {
    if (state.page > 1) { state.page--; refresh(); }
  };
  $('nextPage').onclick = () => {
    if (state.page < state.totalPages) { state.page++; refresh(); }
  };

  document.addEventListener('keydown', (event) => {
    if (event.code === 'Escape' && !$('partsModal').hidden) {
      closeParts();
      return;
    }
    if (event.code !== 'Space') return;
    const tag = document.activeElement && document.activeElement.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON') return;
    event.preventDefault();
    togglePlay();
  });

  // 支持通过 URL 参数直接打开搜索或指定页面，例如 ?keyword=周杰伦&view=search
  const params = new URLSearchParams(location.search);
  const initialKeyword = (params.get('keyword') || '').trim();
  const requestedView = params.get('view');
  if (initialKeyword) {
    state.keyword = initialKeyword;
    $('searchInput').value = initialKeyword;
    $('viewTitle').textContent = '发现音乐';
    $('viewSubtitle').textContent = `「${initialKeyword}」的搜索结果`;
    switchView('search');
  } else {
    const valid = ['search', 'likeRank', 'favRank', 'recommend'];
    switchView(valid.includes(requestedView) ? requestedView : 'likeRank');
  }
})();
