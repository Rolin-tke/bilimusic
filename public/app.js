/* BiliMusic 前端逻辑：搜索 / 榜单 / 推荐 / 播放器 / 状态处理 / 多语言 */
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

  /* ------------------------------ 多语言 ------------------------------ */

  const I18N = {
    zh: {
      'doc.title': 'BiliMusic · 哔哩听歌',
      'brand.subtitle': '哔哩听歌 · 桌面版',
      'nav.group': '音乐空间',
      'nav.discover': '发现音乐',
      'nav.like': '点赞榜',
      'nav.favorite': '收藏榜',
      'nav.recommend': '猜你喜欢',
      'search.placeholder': '搜索歌曲、歌手、MV、歌单…',
      'search.button': '搜索',
      'playlist.title': '播放列表',
      'playlist.clear': '清空',
      'playlist.empty': '还没有歌曲，点击封面开始播放',
      'playlist.remove': '移除',
      'sidebar.foot': '数据源 · bilibili 公开视频',
      'filter.music': '仅音乐',
      'filter.on': '已开启「仅音乐」筛选',
      'filter.off': '已显示全部内容',
      'shuffle.button': '随机',
      'refresh.title': '刷新当前内容',
      'page.prev': '上一页',
      'page.next': '下一页',
      'np.empty.title': '未在播放',
      'np.empty.author': '选择一首音乐开始',
      'up.prefix': 'UP · ',
      'up.unknown': '未知 UP',
      'track.unknown': '未知歌曲',
      'parts.button': '选集',
      'parts.title': '视频选集',
      'parts.subtitle': '选择一个分段开始播放',
      'parts.close': '关闭',
      'parts.addAll': '＋ 全部加入播放列表',
      'parts.loading': '正在加载分段…',
      'parts.count': '共 <b>{n}</b> 个分段',
      'parts.empty.title': '该视频没有分段',
      'parts.empty.msg': '这是一个单段视频，可以直接播放',
      'parts.empty.action': '播放这个视频',
      'parts.fallback': '第 {n} 段',
      'parts.switched': '已切换到 P{n}',
      'parts.allAdded': '已加入 {n} 个分段到播放列表',
      'parts.allExists': '这些分段都已在播放列表中',
      'parts.failed': '分段加载失败',
      'parts.duplicate': '该分段已经在播放列表中',
      'parts.hint': '该视频有 {n} 个分段，点击播放栏「选集」可切换',
      'mode.title': '切换播放模式',
      'mode.sequence': '顺序循环',
      'mode.single': '单曲循环',
      'mode.shuffle': '随机播放',
      'mode.changed': '播放模式：{mode}',
      'card.parts': '选集',
      'card.add': '+ 列表',
      'card.similar': '相似',
      'added': '已加入播放列表',
      'recommend.switched': '已切换为这首歌的相似推荐',
      'playlist.cleared': '播放列表已清空',
      'status.ready': '就绪',
      'status.loading': '加载音频…',
      'status.buffering': '缓冲中…',
      'status.playing': '播放中',
      'status.paused': '已暂停',
      'status.waiting': '等待播放',
      'status.failed': '播放失败',
      'state.loading.title': '正在加载音乐…',
      'state.loading.msg': '正在从 bilibili 获取公开音乐内容',
      'state.empty.title': '暂无内容',
      'state.empty.msg': '换个关键词试试吧',
      'state.empty.action': '查看点赞榜',
      'state.error.title': '加载失败',
      'state.error.msg': '请稍后重试',
      'state.error.action': '重新加载',
      'state.filtered.title': '没有音乐相关结果',
      'state.filtered.msg': '当前结果被「仅音乐」筛选排除，可关闭筛选查看全部内容',
      'state.filtered.action': '显示全部结果',
      'view.search.title': '发现音乐',
      'view.search.subtitle': '「{kw}」的搜索结果',
      'view.search.subtitle.empty': '输入关键词，发现你喜欢的音乐',
      'view.like.title': '点赞榜',
      'view.like.subtitle': '按点赞数排序的热门音乐',
      'view.fav.title': '收藏榜',
      'view.fav.subtitle': '按收藏数排序的热门音乐',
      'view.recommend.title': '猜你喜欢',
      'view.recommend.subtitle': '基于当前播放或搜索内容的音乐推荐',
      'chip.search': '搜索结果',
      'chip.like': '点赞 TOP 30',
      'chip.fav': '收藏 TOP 30',
      'chip.recommend': '智能推荐',
      'chip.current': '根据当前播放内容',
      'chip.recent': '根据最近搜索',
      'chip.hot': '热门音乐',
      'empty.discover.title': '开始发现音乐',
      'empty.discover.msg': '输入歌曲名、歌手或关键词，例如「周杰伦」「古风」「钢琴曲」',
      'empty.discover.action': '看看点赞榜',
      'empty.search.title': '没有找到相关音乐',
      'empty.search.msg': '没有匹配「{kw}」的结果，试试更简短的关键词或看看排行榜',
      'empty.search.action': '看看点赞榜',
      'empty.rank.title': '榜单暂时为空',
      'empty.rank.msg': '稍后再试，或先搜索喜欢的音乐',
      'empty.recommend.title': '暂时没有推荐',
      'empty.recommend.msg': '播放一首歌曲后即可获得基于内容的相似推荐',
      'empty.recommend.action': '去看看点赞榜',
      'error.network': '网络异常，请确认本地服务正在运行',
      'error.badResponse': '服务返回异常',
      'error.request': '请求失败',
      'error.noCid': '无法确定播放分段',
      'error.noAudio': '该视频没有可用的音频流',
      'error.noSource': '没有可用的音频源',
      'error.stream': '音频流加载失败，可能是版权或网络限制',
      'error.blocked': '浏览器阻止了自动播放，请点击播放按钮',
      'toast.noMusic': '请先选择一首音乐',
      'toast.noContent': '当前没有可播放的音乐，请先搜索或切换榜单',
      'toast.shuffleOn': '随机播放已开启 · 共 {n} 首',
      'toast.backup': '当前音源失败，尝试备用音源…',
      'toast.retry': '播放失败，请重试',
      'toast.playFailed': '播放失败：{msg}',
      'title.playing': '{title} - BiliMusic',
      'player.play': '播放/暂停',
      'player.prev': '上一首',
      'player.next': '下一首',
      'player.mute': '静音',
      'player.progress': '播放进度',
      'player.volume': '音量',
    },
    en: {
      'doc.title': 'BiliMusic · Music Player',
      'brand.subtitle': 'Music player · Desktop',
      'nav.group': 'MUSIC SPACE',
      'nav.discover': 'Discover',
      'nav.like': 'Top Liked',
      'nav.favorite': 'Top Favorites',
      'nav.recommend': 'For You',
      'search.placeholder': 'Search songs, artists, MV, playlists…',
      'search.button': 'Search',
      'playlist.title': 'Playlist',
      'playlist.clear': 'Clear',
      'playlist.empty': 'No songs yet. Click a cover to start playing',
      'playlist.remove': 'Remove',
      'sidebar.foot': 'Source · public bilibili videos',
      'filter.music': 'Music only',
      'filter.on': 'Music-only filter enabled',
      'filter.off': 'Showing all results',
      'shuffle.button': 'Shuffle',
      'refresh.title': 'Refresh current content',
      'page.prev': 'Previous',
      'page.next': 'Next',
      'np.empty.title': 'Not playing',
      'np.empty.author': 'Pick a song to start',
      'up.prefix': 'UP · ',
      'up.unknown': 'Unknown uploader',
      'track.unknown': 'Unknown track',
      'parts.button': 'Parts',
      'parts.title': 'Video Parts',
      'parts.subtitle': 'Choose a part to start playing',
      'parts.close': 'Close',
      'parts.addAll': '+ Add all to playlist',
      'parts.loading': 'Loading parts…',
      'parts.count': '<b>{n}</b> parts',
      'parts.empty.title': 'This video has no parts',
      'parts.empty.msg': 'This is a single-part video. You can play it directly.',
      'parts.empty.action': 'Play this video',
      'parts.fallback': 'Part {n}',
      'parts.switched': 'Switched to P{n}',
      'parts.allAdded': 'Added {n} parts to the playlist',
      'parts.allExists': 'All parts are already in the playlist',
      'parts.failed': 'Failed to load parts',
      'parts.duplicate': 'This part is already in the playlist',
      'parts.hint': 'This video has {n} parts. Click "Parts" in the player to switch.',
      'mode.title': 'Change playback mode',
      'mode.sequence': 'Sequence',
      'mode.single': 'Repeat one',
      'mode.shuffle': 'Shuffle',
      'mode.changed': 'Playback mode: {mode}',
      'card.parts': 'Parts',
      'card.add': '+ Queue',
      'card.similar': 'Similar',
      'added': 'Added to playlist',
      'recommend.switched': 'Switched to recommendations for this track',
      'playlist.cleared': 'Playlist cleared',
      'status.ready': 'Ready',
      'status.loading': 'Loading audio…',
      'status.buffering': 'Buffering…',
      'status.playing': 'Playing',
      'status.paused': 'Paused',
      'status.waiting': 'Waiting to play',
      'status.failed': 'Playback failed',
      'state.loading.title': 'Loading music…',
      'state.loading.msg': 'Fetching public music from bilibili',
      'state.empty.title': 'Nothing here yet',
      'state.empty.msg': 'Try another keyword',
      'state.empty.action': 'View Top Liked',
      'state.error.title': 'Failed to load',
      'state.error.msg': 'Please try again later',
      'state.error.action': 'Reload',
      'state.filtered.title': 'No music results',
      'state.filtered.msg': 'Results are hidden by the "Music only" filter. Turn it off to see everything.',
      'state.filtered.action': 'Show all results',
      'view.search.title': 'Discover',
      'view.search.subtitle': 'Results for "{kw}"',
      'view.search.subtitle.empty': 'Enter a keyword to discover music',
      'view.like.title': 'Top Liked',
      'view.like.subtitle': 'Popular music sorted by likes',
      'view.fav.title': 'Top Favorites',
      'view.fav.subtitle': 'Popular music sorted by favorites',
      'view.recommend.title': 'For You',
      'view.recommend.subtitle': 'Recommendations based on playback or search',
      'chip.search': 'Search results',
      'chip.like': 'TOP 30 likes',
      'chip.fav': 'TOP 30 favorites',
      'chip.recommend': 'Smart picks',
      'chip.current': 'Based on now playing',
      'chip.recent': 'Based on recent search',
      'chip.hot': 'Trending music',
      'empty.discover.title': 'Start discovering music',
      'empty.discover.msg': 'Enter a song, artist or keyword, e.g. "Jay Chou", "folk", "piano"',
      'empty.discover.action': 'Browse Top Liked',
      'empty.search.title': 'No matching music found',
      'empty.search.msg': 'No results for "{kw}". Try a shorter keyword or browse the charts.',
      'empty.search.action': 'Browse Top Liked',
      'empty.rank.title': 'The chart is empty for now',
      'empty.rank.msg': 'Try again later, or search for music first',
      'empty.recommend.title': 'No recommendations yet',
      'empty.recommend.msg': 'Play a song to get similar recommendations',
      'empty.recommend.action': 'Go to Top Liked',
      'error.network': 'Network error. Make sure the local server is running.',
      'error.badResponse': 'Invalid server response',
      'error.request': 'Request failed',
      'error.noCid': 'Could not determine the part to play',
      'error.noAudio': 'No audio stream available for this video',
      'error.noSource': 'No audio source available',
      'error.stream': 'Audio stream failed to load; it may be restricted',
      'error.blocked': 'Autoplay blocked. Click the play button.',
      'toast.noMusic': 'Please select a song first',
      'toast.noContent': 'No playable music. Search or switch to a chart first.',
      'toast.shuffleOn': 'Shuffle on · {n} tracks',
      'toast.backup': 'Source failed, trying backup…',
      'toast.retry': 'Playback failed, please retry',
      'toast.playFailed': 'Playback failed: {msg}',
      'title.playing': '{title} - BiliMusic',
      'player.play': 'Play / Pause',
      'player.prev': 'Previous track',
      'player.next': 'Next track',
      'player.mute': 'Mute',
      'player.progress': 'Playback progress',
      'player.volume': 'Volume',
    },
    de: {
      'doc.title': 'BiliMusic · Musikplayer',
      'brand.subtitle': 'Musikplayer · Desktop',
      'nav.group': 'MUSIKBEREICH',
      'nav.discover': 'Entdecken',
      'nav.like': 'Top Likes',
      'nav.favorite': 'Top Favoriten',
      'nav.recommend': 'Für dich',
      'search.placeholder': 'Songs, Interpreten, MV, Playlists suchen…',
      'search.button': 'Suchen',
      'playlist.title': 'Wiedergabeliste',
      'playlist.clear': 'Leeren',
      'playlist.empty': 'Noch keine Songs. Klicke auf ein Cover, um abzuspielen.',
      'playlist.remove': 'Entfernen',
      'sidebar.foot': 'Quelle · öffentliche Bilibili-Videos',
      'filter.music': 'Nur Musik',
      'filter.on': 'Filter „Nur Musik“ aktiviert',
      'filter.off': 'Alle Ergebnisse werden angezeigt',
      'shuffle.button': 'Zufall',
      'refresh.title': 'Aktuelle Inhalte aktualisieren',
      'page.prev': 'Zurück',
      'page.next': 'Weiter',
      'np.empty.title': 'Keine Wiedergabe',
      'np.empty.author': 'Wähle einen Song zum Starten',
      'up.prefix': 'UP · ',
      'up.unknown': 'Unbekannter Uploader',
      'track.unknown': 'Unbekannter Titel',
      'parts.button': 'Teile',
      'parts.title': 'Video-Teile',
      'parts.subtitle': 'Wähle einen Teil zum Abspielen',
      'parts.close': 'Schließen',
      'parts.addAll': '＋ Alle zur Wiedergabeliste hinzufügen',
      'parts.loading': 'Teile werden geladen…',
      'parts.count': '<b>{n}</b> Teile',
      'parts.empty.title': 'Dieses Video hat keine Teile',
      'parts.empty.msg': 'Dies ist ein Video mit einem Teil. Du kannst es direkt abspielen.',
      'parts.empty.action': 'Dieses Video abspielen',
      'parts.fallback': 'Teil {n}',
      'parts.switched': 'Zu P{n} gewechselt',
      'parts.allAdded': '{n} Teile zur Wiedergabeliste hinzugefügt',
      'parts.allExists': 'Alle Teile sind bereits in der Wiedergabeliste',
      'parts.failed': 'Teile konnten nicht geladen werden',
      'parts.duplicate': 'Dieser Teil ist bereits in der Wiedergabeliste',
      'parts.hint': 'Dieses Video hat {n} Teile. Klicke im Player auf „Teile“ zum Wechseln.',
      'mode.title': 'Wiedergabemodus ändern',
      'mode.sequence': 'Reihenfolge',
      'mode.single': 'Einzelwiederholung',
      'mode.shuffle': 'Zufallswiedergabe',
      'mode.changed': 'Wiedergabemodus: {mode}',
      'card.parts': 'Teile',
      'card.add': '+ Liste',
      'card.similar': 'Ähnlich',
      'added': 'Zur Wiedergabeliste hinzugefügt',
      'recommend.switched': 'Empfehlungen für diesen Titel aktiviert',
      'playlist.cleared': 'Wiedergabeliste geleert',
      'status.ready': 'Bereit',
      'status.loading': 'Audio wird geladen…',
      'status.buffering': 'Puffert…',
      'status.playing': 'Wiedergabe',
      'status.paused': 'Pausiert',
      'status.waiting': 'Wartet auf Wiedergabe',
      'status.failed': 'Wiedergabe fehlgeschlagen',
      'state.loading.title': 'Musik wird geladen…',
      'state.loading.msg': 'Öffentliche Musik von Bilibili wird abgerufen',
      'state.empty.title': 'Noch keine Inhalte',
      'state.empty.msg': 'Versuche einen anderen Suchbegriff',
      'state.empty.action': 'Top Likes ansehen',
      'state.error.title': 'Laden fehlgeschlagen',
      'state.error.msg': 'Bitte später erneut versuchen',
      'state.error.action': 'Erneut laden',
      'state.filtered.title': 'Keine Musik-Ergebnisse',
      'state.filtered.msg': 'Ergebnisse wurden durch den Filter „Nur Musik“ ausgeblendet. Deaktiviere ihn, um alle zu sehen.',
      'state.filtered.action': 'Alle Ergebnisse anzeigen',
      'view.search.title': 'Entdecken',
      'view.search.subtitle': 'Ergebnisse für „{kw}“',
      'view.search.subtitle.empty': 'Gib einen Suchbegriff ein, um Musik zu entdecken',
      'view.like.title': 'Top Likes',
      'view.like.subtitle': 'Beliebte Musik nach Likes sortiert',
      'view.fav.title': 'Top Favoriten',
      'view.fav.subtitle': 'Beliebte Musik nach Favoriten sortiert',
      'view.recommend.title': 'Für dich',
      'view.recommend.subtitle': 'Empfehlungen basierend auf Wiedergabe oder Suche',
      'chip.search': 'Suchergebnisse',
      'chip.like': 'TOP 30 Likes',
      'chip.fav': 'TOP 30 Favoriten',
      'chip.recommend': 'Intelligente Empfehlungen',
      'chip.current': 'Basierend auf aktueller Wiedergabe',
      'chip.recent': 'Basierend auf letzter Suche',
      'chip.hot': 'Beliebte Musik',
      'empty.discover.title': 'Musik entdecken',
      'empty.discover.msg': 'Gib Song, Interpret oder Stichwort ein, z. B. „Jay Chou“, „Folk“, „Klavier“',
      'empty.discover.action': 'Top Likes ansehen',
      'empty.search.title': 'Keine passende Musik gefunden',
      'empty.search.msg': 'Keine Ergebnisse für „{kw}“. Versuche einen kürzeren Begriff oder sieh dir die Charts an.',
      'empty.search.action': 'Top Likes ansehen',
      'empty.rank.title': 'Charts sind derzeit leer',
      'empty.rank.msg': 'Versuche es später erneut oder suche zuerst nach Musik',
      'empty.recommend.title': 'Noch keine Empfehlungen',
      'empty.recommend.msg': 'Spiele einen Song ab, um ähnliche Empfehlungen zu erhalten',
      'empty.recommend.action': 'Zu den Top Likes',
      'error.network': 'Netzwerkfehler. Stelle sicher, dass der lokale Server läuft.',
      'error.badResponse': 'Ungültige Serverantwort',
      'error.request': 'Anfrage fehlgeschlagen',
      'error.noCid': 'Teil konnte nicht bestimmt werden',
      'error.noAudio': 'Für dieses Video ist kein Audiostream verfügbar',
      'error.noSource': 'Keine Audioquelle verfügbar',
      'error.stream': 'Audiostream konnte nicht geladen werden – möglicherweise eingeschränkt',
      'error.blocked': 'Autoplay blockiert. Klicke auf den Wiedergabebutton.',
      'toast.noMusic': 'Bitte zuerst einen Song auswählen',
      'toast.noContent': 'Keine abspielbare Musik. Suche oder wechsle zu einer Chart.',
      'toast.shuffleOn': 'Zufallswiedergabe an · {n} Titel',
      'toast.backup': 'Quelle fehlgeschlagen, versuche Ersatzquelle…',
      'toast.retry': 'Wiedergabe fehlgeschlagen, bitte erneut versuchen',
      'toast.playFailed': 'Wiedergabe fehlgeschlagen: {msg}',
      'title.playing': '{title} - BiliMusic',
      'player.play': 'Abspielen / Pause',
      'player.prev': 'Vorheriger Titel',
      'player.next': 'Nächster Titel',
      'player.mute': 'Stummschalten',
      'player.progress': 'Wiedergabefortschritt',
      'player.volume': 'Lautstärke',
    },
  };

  let lang = 'zh';
  try {
    const saved = localStorage.getItem('bili_lang');
    if (I18N[saved]) lang = saved;
  } catch (e) { /* localStorage 不可用时默认中文 */ }

  function t(key, vars) {
    let str = (I18N[lang] && I18N[lang][key]) || I18N.zh[key] || key;
    if (vars) {
      Object.keys(vars).forEach((k) => { str = str.split('{' + k + '}').join(String(vars[k])); });
    }
    return str;
  }

  function applyStaticI18n() {
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : lang;
    document.querySelectorAll('.lang-switch button').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.lang === lang);
    });
    document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
    document.querySelectorAll('[data-i18n-title]').forEach((el) => { el.title = t(el.dataset.i18nTitle); });
    document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => { el.placeholder = t(el.dataset.i18nPlaceholder); });
    document.querySelectorAll('[data-i18n-aria]').forEach((el) => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
  }

  const MODES = [
    { key: 'sequence', labelKey: 'mode.sequence' },
    { key: 'single', labelKey: 'mode.single' },
    { key: 'shuffle', labelKey: 'mode.shuffle' },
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
    parts: null,
    detailCache: new Map(),
  };
  let statusKey = 'status.ready';

  /* ------------------------------ 工具 ------------------------------ */

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    })[c]);
  }

  function formatCount(value) {
    const n = Number(value) || 0;
    const short = (v) => v.toFixed(1).replace(/\.0$/, '');
    if (lang === 'zh') {
      if (n >= 1e8) return short(n / 1e8) + '亿';
      if (n >= 1e4) return short(n / 1e4) + '万';
      return String(n);
    }
    if (lang === 'de') {
      if (n >= 1e9) return short(n / 1e9) + ' Mrd.';
      if (n >= 1e6) return short(n / 1e6) + ' Mio.';
      if (n >= 1e3) return short(n / 1e3) + ' Tsd.';
      return String(n);
    }
    if (n >= 1e9) return short(n / 1e9) + 'B';
    if (n >= 1e6) return short(n / 1e6) + 'M';
    if (n >= 1e3) return short(n / 1e3) + 'K';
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
      throw new Error(t('error.network'));
    }
    const json = await response.json().catch(() => null);
    if (!json) throw new Error(t('error.badResponse'));
    if (json.code !== 0) throw new Error(json.message || t('error.request'));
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
        '<div class="spinner"></div><h3>' + esc(t('state.loading.title')) + '</h3><p>' +
        esc(t('state.loading.msg')) + '</p>';
    } else if (kind === 'empty') {
      area.innerHTML =
        `<div class="state-art">♫</div><h3>${esc(opts.title || t('state.empty.title'))}</h3>` +
        `<p>${esc(opts.message || t('state.empty.msg'))}</p>` +
        `<button class="retry-btn" id="stateAction">${esc(opts.action || t('state.empty.action'))}</button>`;
      $('stateAction').onclick = opts.onAction || (() => switchView('likeRank'));
    } else if (kind === 'error') {
      area.innerHTML =
        '<div class="state-art">!</div><h3>' + esc(t('state.error.title')) + '</h3>' +
        `<p>${esc(opts.message || t('state.error.msg'))}</p>` +
        `<button class="retry-btn" id="stateAction">${esc(t('state.error.action'))}</button>`;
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
      `<div class="card-author">${esc(t('up.prefix'))}${esc(item.author || t('up.unknown'))}</div>` +
      `<div class="card-stats">${stats}</div>` +
      '<div class="card-actions">' +
      `<button class="mini-action" data-action="parts" data-index="${dataIndex}" data-bvid="${esc(item.bvid)}">${esc(t('card.parts'))}</button>` +
      `<button class="mini-action" data-action="add" data-index="${dataIndex}" data-bvid="${esc(item.bvid)}">${esc(t('card.add'))}</button>` +
      `<button class="mini-action" data-action="recommend" data-index="${dataIndex}" data-bvid="${esc(item.bvid)}">${esc(t('card.similar'))}</button>` +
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
      title: filteredOut ? t('state.filtered.title') : t(options.title || 'state.empty.title'),
      message: filteredOut
        ? t('state.filtered.msg')
        : t(options.message || 'state.empty.msg', options.vars),
      action: filteredOut ? t('state.filtered.action') : t(options.action || 'state.empty.action'),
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

  /* ------------------------------ 标题区 ------------------------------ */

  function updateHead() {
    const kw = state.keyword;
    const texts = {
      search: [t('view.search.title'), kw ? t('view.search.subtitle', { kw }) : t('view.search.subtitle.empty')],
      likeRank: [t('view.like.title'), t('view.like.subtitle')],
      favRank: [t('view.fav.title'), t('view.fav.subtitle')],
      recommend: [t('view.recommend.title'), t('view.recommend.subtitle')],
    };
    const pair = texts[state.view] || texts.search;
    $('viewTitle').textContent = pair[0];
    $('viewSubtitle').textContent = pair[1];
    const chipKeys = { search: 'chip.search', likeRank: 'chip.like', favRank: 'chip.fav' };
    if (chipKeys[state.view]) $('sourceChip').textContent = t(chipKeys[state.view]);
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
            title: t('empty.discover.title'),
            message: t('empty.discover.msg'),
            action: t('empty.discover.action'),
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
          title: 'empty.search.title',
          message: 'empty.search.msg',
          vars: { kw: state.keyword },
          action: 'empty.search.action',
          onAction: () => switchView('likeRank'),
        });
        updatePagination();
      } else if (state.view === 'likeRank' || state.view === 'favRank') {
        const type = state.view === 'favRank' ? 'fav' : 'like';
        const data = await api(`/api/rank?type=${type}`);
        if (token !== state.loadToken) return;
        state.items = data.list || [];
        showItems({ title: 'empty.rank.title', message: 'empty.rank.msg' });
      } else if (state.view === 'recommend') {
        const bvid = state.recommendBvid || (state.currentTrack && state.currentTrack.bvid);
        let data;
        if (bvid) {
          $('sourceChip').textContent = t('chip.current');
          data = await api(`/api/related?bvid=${encodeURIComponent(bvid)}`);
          if (token !== state.loadToken) return;
          state.items = data.list || [];
        } else if (state.keyword) {
          $('sourceChip').textContent = t('chip.recent');
          data = await api(`/api/search?keyword=${encodeURIComponent(state.keyword)}`);
          if (token !== state.loadToken) return;
          state.items = data.list || [];
        } else {
          $('sourceChip').textContent = t('chip.hot');
          data = await api('/api/rank?type=like');
          if (token !== state.loadToken) return;
          state.items = (data.list || []).slice(0, 18);
        }
        showItems({
          title: 'empty.recommend.title',
          message: 'empty.recommend.msg',
          action: 'empty.recommend.action',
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
    updateHead();
    updatePagination();
    refresh();
  }

  /* ------------------------------ 播放列表 ------------------------------ */

  /** 播放列表去重键：同一视频的不同分P（cid 不同）可共存 */
  function trackKey(item) {
    return `${item.bvid || ''}::${item.cid || ''}`;
  }

  function addToPlaylist(item, notify) {
    const existing = state.playlist.findIndex((t2) => trackKey(t2) === trackKey(item));
    if (existing >= 0) {
      if (notify) toast(t('parts.duplicate'));
      return existing;
    }
    state.playlist.push({ ...item });
    renderPlaylist();
    if (notify) toast(t('added'), 'success');
    return state.playlist.length - 1;
  }

  function renderPlaylist() {
    $('playlistCount').textContent = String(state.playlist.length);
    const list = $('playlist');
    if (!state.playlist.length) {
      list.innerHTML = `<div class="playlist-empty">${esc(t('playlist.empty'))}</div>`;
      return;
    }
    list.innerHTML = state.playlist.map((track, index) => {
      const active = index === state.currentIndex;
      const marker = active && !audio.paused ? '♪' : String(index + 1);
      return (
        `<div class="pl-item ${active ? 'active' : ''}" data-index="${index}">` +
        `<span class="pl-index">${marker}</span>` +
        `<span class="pl-title" title="${esc(track.title)}">${esc(track.title)}</span>` +
        `<button class="pl-remove" data-remove="${index}" title="${esc(t('playlist.remove'))}">×</button>` +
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
      toast(t('recommend.switched'));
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
        setPlayerStatus('', 'status.ready');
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
    setPlayerStatus('', 'status.ready');
    resetNowPlaying();
    renderPlaylist();
    toast(t('playlist.cleared'));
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
    $('partsHeading').textContent = t('parts.title');
    $('partsSubtitle').textContent = item.title || t('parts.subtitle');
    $('partsCount').textContent = '';
    $('partsAddAll').hidden = true;
    $('partsBody').innerHTML =
      '<div class="parts-loading"><div class="spinner"></div><span>' +
      esc(t('parts.loading')) + '</span></div>';

    getDetailCached(item.bvid)
      .then((detail) => {
        if (!state.parts || state.parts.token !== token) return;
        state.parts.detail = detail;
        renderParts();
      })
      .catch((err) => {
        if (!state.parts || state.parts.token !== token) return;
        $('partsBody').innerHTML =
          '<div class="parts-error"><div class="state-art">!</div><h3>' +
          esc(t('parts.failed')) + '</h3>' +
          `<p>${esc(err.message)}</p>` +
          `<button class="retry-btn" id="partsRetry">${esc(t('state.error.action'))}</button></div>`;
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
    $('partsCount').innerHTML = t('parts.count', { n: pages.length });
    $('partsAddAll').hidden = pages.length < 1;

    if (!pages.length) {
      $('partsBody').innerHTML =
        '<div class="parts-empty"><div class="state-art">♫</div><h3>' +
        esc(t('parts.empty.title')) + '</h3>' +
        `<p>${esc(t('parts.empty.msg'))}</p>` +
        `<button class="retry-btn" id="partsPlayOne">${esc(t('parts.empty.action'))}</button></div>`;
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
            `<span class="part-name">${esc(page.part || t('parts.fallback', { n: page.page }))}</span>` +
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
        toast(t('parts.switched', { n: page.page }), 'success');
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
    toast(added ? t('parts.allAdded', { n: added }) : t('parts.allExists'), 'success');
  }

  $('partsClose').onclick = closeParts;
  $('partsMask').onclick = closeParts;
  $('partsAddAll').onclick = addAllParts;

  /* ------------------------------ 播放器 ------------------------------ */

  function resetNowPlaying() {
    $('npTitle').textContent = t('np.empty.title');
    $('npAuthor').textContent = t('np.empty.author');
    $('npCover').innerHTML = '<span>♪</span>';
    $('npCover').classList.remove('has-track');
    $('curTime').textContent = '00:00';
    $('totalTime').textContent = '00:00';
    $('progress').value = 0;
    setRangeFill($('progress'), 0);
    $('npPartsBtn').hidden = true;
    document.title = t('doc.title');
    updatePlayingCards();
  }

  function updateNowPlaying(track) {
    $('npTitle').textContent = track.title || t('track.unknown');
    $('npAuthor').textContent = t('up.prefix') + (track.author || t('up.unknown'));
    $('npCover').innerHTML = track.cover
      ? `<img src="${esc(imageUrl(track.cover))}" alt="" />`
      : '<span>♪</span>';
    $('npCover').classList.toggle('has-track', !!track.cover);
    document.title = t('title.playing', { title: track.title || t('track.unknown') });
    // 若当前曲目有分P信息，显示选集入口
    const pages = (track && state.detailCache.get(track.bvid) || {}).pages;
    const count = pages ? pages.length : 0;
    $('npPartsBtn').hidden = count < 2;
    if (count >= 2) $('npPartsBtn').textContent = `${t('parts.button')} ${count}`;
  }

  function setPlayIcon(playing) {
    $('playIcon').innerHTML = playing ? ICON.pause : ICON.play;
  }

  function setPlayerStatus(kind, key) {
    statusKey = key;
    $('statusDot').className = 'status-dot' + (kind ? ' ' + kind : '');
    $('playerStatus').textContent = t(key);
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
    setPlayerStatus('loading', 'status.loading');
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
      if (!cid) throw new Error(t('error.noCid'));
      // 详情加载后刷新一次，让选集按钮及时出现
      if (detail) {
        updateNowPlaying(track);
        const pageCount = (detail.pages || []).length;
        if (pageCount >= 2 && !track.part) {
          toast(t('parts.hint', { n: pageCount }), 'success');
        }
      }
      const play = await api(
        `/api/playurl?bvid=${encodeURIComponent(track.bvid)}&cid=${encodeURIComponent(cid)}`
      );
      state.audioTracks = play.tracks || [];
      if (!state.audioTracks.length) throw new Error(t('error.noAudio'));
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
      handlePlayError(t('error.noSource'));
      return;
    }
    state.audioIndex = index;
    const src = '/api/audio?url=' + encodeURIComponent(source.url);
    audio.src = src;
    audio.load();
    const promise = audio.play();
    if (promise && typeof promise.catch === 'function') {
      promise.catch(() => {
        setPlayerStatus('error', 'status.waiting');
        toast(t('error.blocked'));
      });
    }
  }

  function handlePlayError(message) {
    setPlayerStatus('error', 'status.failed');
    setPlayIcon(false);
    if (state.audioIndex + 1 < state.audioTracks.length) {
      toast(t('toast.backup'), 'error');
      loadAudioTrack(state.audioIndex + 1);
      return;
    }
    toast(t('toast.playFailed', { msg: message }), 'error');
  }

  function togglePlay() {
    if (!state.playlist.length) {
      toast(t('toast.noMusic'));
      return;
    }
    if (audio.error || !audio.getAttribute('src')) {
      playIndex(state.currentIndex >= 0 ? state.currentIndex : 0);
      return;
    }
    if (audio.paused) {
      const promise = audio.play();
      if (promise && promise.catch) {
        promise.catch(() => toast(t('toast.retry'), 'error'));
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
    const mode = MODES.find((m) => m.key === state.mode) || MODES[0];
    $('modeLabel').textContent = t(mode.labelKey);
    $('shuffleBtn').classList.toggle('active', state.mode === 'shuffle');
  }

  $('modeBtn').onclick = () => {
    const index = MODES.findIndex((m) => m.key === state.mode);
    state.mode = MODES[(index + 1) % MODES.length].key;
    syncModeUI();
    toast(t('mode.changed', { mode: $('modeLabel').textContent }));
  };

  $('progress').addEventListener('input', () => {
    if (!audio.duration) return;
    audio.currentTime = (Number($('progress').value) / 1000) * audio.duration;
  });

  audio.addEventListener('loadedmetadata', () => {
    $('totalTime').textContent = formatTime(audio.duration);
    if (!audio.paused) setPlayerStatus('playing', 'status.playing');
    else if ($('playerStatus').textContent === t('status.loading')) setPlayerStatus('', 'status.ready');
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
    setPlayerStatus('playing', 'status.playing');
    renderPlaylist();
    updatePlayingCards();
  });

  audio.addEventListener('pause', () => {
    setPlayIcon(false);
    if (!state.switching) setPlayerStatus('', 'status.paused');
    renderPlaylist();
    updatePlayingCards();
  });

  audio.addEventListener('waiting', () => setPlayerStatus('loading', 'status.buffering'));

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
    handlePlayError(t('error.stream'));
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

  function applyLanguage(nextLang) {
    lang = I18N[nextLang] ? nextLang : 'zh';
    try { localStorage.setItem('bili_lang', lang); } catch (e) { /* 忽略 */ }
    applyStaticI18n();
    document.querySelectorAll('.lang-switch button').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.lang === lang);
    });
    $('playerStatus').textContent = t(statusKey);
    syncModeUI();
    updateHead();
    renderPlaylist();
    if (state.currentTrack) updateNowPlaying(state.currentTrack);
    else resetNowPlaying();
    if (!$('partsModal').hidden && state.parts && state.parts.detail) renderParts();
    // 立即重绘当前卡片，不必等接口返回后再更新文案
    if (!$('grid').hidden && state.items.length) {
      const visible = visibleItems();
      if (visible.length) renderCards(visible);
    }
    refresh();
  }

  $('langSwitch').addEventListener('click', (event) => {
    const btn = event.target.closest('[data-lang]');
    if (btn && btn.dataset.lang !== lang) applyLanguage(btn.dataset.lang);
  });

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
    updateHead();
    refresh();
  };

  $('musicFilter').onclick = () => {
    state.onlyMusic = !state.onlyMusic;
    $('musicFilter').classList.toggle('active', state.onlyMusic);
    const visible = visibleItems();
    if (visible.length) {
      renderCards(visible);
      toast(state.onlyMusic ? t('filter.on') : t('filter.off'));
    } else {
      refresh();
    }
  };

  $('refreshBtn').onclick = refresh;

  /** 一键随机：把当前列表装入播放列表，切到随机模式并随机起播一首 */
  $('shuffleBtn').onclick = () => {
    const visible = visibleItems();
    if (!visible.length && !state.playlist.length) {
      toast(t('toast.noContent'), 'error');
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
    toast(t('toast.shuffleOn', { n: total }), 'success');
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
  applyStaticI18n();
  if (initialKeyword) {
    state.keyword = initialKeyword;
    $('searchInput').value = initialKeyword;
    switchView('search');
  } else {
    const valid = ['search', 'likeRank', 'favRank', 'recommend'];
    switchView(valid.includes(requestedView) ? requestedView : 'likeRank');
  }
})();
