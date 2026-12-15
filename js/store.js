/* 闻见 · 数据层
 * 默认：浏览器 localStorage —— 打开就能写、能存、刷新不丢。
 * 可选：填入 SUPABASE.url + SUPABASE.key 即切换为云端多用户（别人能看到你的记录）。
 * 两张表：notes(手账) / interactions(赞评藏)。首次使用自动建本地演示数据。
 */
(function () {
  'use strict';

  // ===== 云端配置（留空 = 本地模式）=====
  var SUPABASE = { url: '', key: '' }; // 例：url:'https://xxxx.supabase.co', key:'eyJ...'

  var KEY = {
    notes: 'wenjian_notes_v4',
    interactions: 'wenjian_interactions_v4',
    me: 'wenjian_me_v1',
    follows: 'wenjian_follows_v1'
  };

  function isCloud() { return !!(SUPABASE.url && SUPABASE.key); }

  function read(k, fallback) {
    try {
      var v = localStorage.getItem(k);
      return v ? JSON.parse(v) : fallback;
    } catch (e) { return fallback; }
  }
  function write(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { console.warn('存储失败', e); }
  }

  // ===== 身份 =====
  function getMe() {
    var me = read(KEY.me, null);
    if (!me) {
      var num = String(Date.now()).slice(-4);
      me = { id: 'u_' + num, nickname: '采集者 ' + num, bio: '', avatar: '' };
      write(KEY.me, me);
    }
    return me;
  }
  function setMe(me) { write(KEY.me, me); }

  // ===== 演示种子数据（首次注入，让社区不空）=====
  function seed() {
    if (read(KEY.notes, null)) return;
    var now = Date.now();
    var CASE = window.CASE_IMGS || {};
    var demos = [
      {
        id: 'seed-1', authorId: 'u_demo1', author: 'Seren', badge: '', code: '001', codeCat: '西普',
        perfume: '花香西普', source: '个人调香', perfumer: 'Seren',
        date: '12 月 8 日', noteDate: '2026-12-08', createdAt: now - 3 * 86400000,
        familyLine: '花香 · 苔木（西普）', concentration: 'EDT · 10%', audience: '偏中性',
        rhymes: ['柑橘韵', '甜韵', '鲜韵', '木香', '动物香'], intensity: '中等', trajectoryType: 'evolving',
        stages: [
          { label: '前调', materials: ['柑橘', '柠檬'], text: '柑橘果香，偏柠檬的清新感和果皮的气息' },
          { label: '中调', materials: ['玫瑰', '茉莉'], text: '玫瑰茉莉等复合花香，清甜，温和，略带粉感' },
          { label: '后调', materials: ['广藿', '橡苔', '树苔', '麝香'], text: '广藿，橡苔，树苔，麝香，整体呈温暖木质混合苔青气息，贴肤' }
        ],
        images: [CASE.c04, CASE.c07, CASE.c09, CASE.c08, CASE.c10, CASE.c03, CASE.c02, CASE.c05, CASE.c11, CASE.c01, CASE.c06],
        thumbImgs: [CASE.c04, CASE.c08, CASE.c01],
        coverIndex: 0, visibility: 'public', draft: false,
        baseLikes: 12, baseCollects: 8
      },
      {
        id: 'seed-2', authorId: 'u_demo2', author: '采集者 031', badge: '', code: '031', codeCat: '西普', hiddenFromFeed: true, hiddenFromFeed: true,
        perfume: '花香西普', source: '个人调香', perfumer: 'Seren',
        date: '12 月 7 日', noteDate: '2026-12-07', createdAt: now - 2 * 86400000,
        familyLine: '花香 · 苔木（西普）', concentration: 'EDT · 10%', audience: '偏中性',
        rhymes: ['柑橘韵', '木香'], intensity: '淡', trajectoryType: 'evolving',
        stages: [
          { label: '前调', materials: ['柠檬'], text: '前调像剥开的新鲜柠檬，明亮清爽' },
          { label: '中调', materials: [], text: '花香不重，若有若无' },
          { label: '后调', materials: ['橡苔'], text: '有点像雨后的旧木头，干净又有点凉' }
        ],
        images: [CASE.c01, CASE.c03, CASE.c02],
        coverIndex: 0, visibility: 'public', draft: false,
        baseLikes: 5, baseCollects: 2
      },
      {
        id: 'seed-3', authorId: 'u_demo3', author: '采集者 078', badge: '', code: '078', codeCat: '西普', hiddenFromFeed: true, hiddenFromFeed: true,
        perfume: '花香西普', source: '个人调香', perfumer: 'Seren',
        date: '12 月 5 日', noteDate: '2026-12-05', createdAt: now - 1 * 86400000,
        familyLine: '花香 · 苔木（西普）', concentration: 'EDT · 10%', audience: '偏中性',
        rhymes: ['草香', '木香'], intensity: '中等', trajectoryType: 'evolving',
        stages: [
          { label: '前调', materials: [], text: '我闻到的是割过的草地' },
          { label: '中调', materials: ['苔藓'], text: '混着湿苔藓的味道' },
          { label: '后调', materials: ['广藿'], text: '完全没闻到花香，有趣' }
        ],
        images: [CASE.c06, CASE.c03],
        coverIndex: 0, visibility: 'public', draft: false,
        baseLikes: 3, baseCollects: 1
      }
    ];
    write(KEY.notes, demos);
  }

  // ===== id 回填：旧版 bug 发布的手账 id 为空串 → 会导致下次发布命中编辑分支把上一条改名 =====
  // 必须先于编号回填与一切查找执行；确保 id 唯一
  function backfillIds() {
    var notes = read(KEY.notes, null);
    if (!notes) return;
    var seen = {};
    notes.forEach(function (n) { if (n.id) seen[n.id] = true; });
    var changed = false;
    notes.forEach(function (n) {
      if (!n.id) {
        var nid;
        do { nid = 'n_' + Date.now() + '_' + Math.floor(Math.random() * 1000000); } while (seen[nid]);
        seen[nid] = true;
        n.id = nid;
        changed = true;
      }
    });
    if (changed) write(KEY.notes, notes);
  }

  // ===== 编号回填：无编号的手账（旧版发布）按创建时间顺序补编号 =====
  // 编号序列只数社区流手账（hiddenFromFeed 的同瓶共闻演示条目编号独立，不参与计数）
  function backfillCodes() {
    backfillIds();
    var notes = read(KEY.notes, null);
    if (!notes) return;
    var maxCode = 0, missing = [];
    notes.forEach(function (n) {
      var m = parseInt(n.code, 10);
      if (m > maxCode && !n.hiddenFromFeed) maxCode = m;
      if (!n.code) missing.push(n);
    });
    if (!missing.length) return;
    missing.sort(function (a, b) { return (a.createdAt || 0) - (b.createdAt || 0); });
    missing.forEach(function (n) {
      maxCode += 1;
      n.code = ('00' + maxCode).slice(-3);
      var pm = (n.familyLine || '').match(/（([^）]+)）/);
      n.codeCat = pm ? pm[1] : '';
    });
    write(KEY.notes, notes);
  }

  // ===== 手账 CRUD =====
  function listNotes() {
    seed();
    backfillCodes();
    var notes = read(KEY.notes, []);
    var me = getMe();
    // 社区只展示公开且已发布的记录；草稿、私密一律不进社区（私密仅"我的"可见）
    return notes.filter(function (n) {
      return n.visibility === 'public' && !n.draft;
    }).sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); });
  }
  function getNote(id) {
    seed();
    backfillCodes();
    var me = getMe();
    var all = read(KEY.notes, []);
    var n = all.find(function (x) { return x.id === id; });
    if (!n) return null;
    // 公开可看；私密/草稿仅作者可看
    if (n.visibility === 'public' && !n.draft) return n;
    return n.authorId === me.id ? n : null;
  }
  function saveNote(note) {
    seed();
    backfillCodes();
    var notes = read(KEY.notes, []);
    var me = getMe();
    // 空/缺 id 一律视为新建（防旧数据空 id 被编辑分支误命中改名）
    var idx = note.id ? notes.findIndex(function (n) { return n.id === note.id; }) : -1;
    if (idx >= 0) {
      // 仅作者可改
      if (notes[idx].authorId !== me.id) return { code: -2, msg: '无权限' };
      notes[idx] = Object.assign({}, notes[idx], note, { updatedAt: Date.now() });
    } else {
      var id = 'n_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
      // 自动编号：按社区流手账最大编号递增（hiddenFromFeed 演示条目不参与），三位数补零
      var maxCode = 0;
      notes.forEach(function (n) {
        var m = parseInt(n.code, 10);
        if (m > maxCode && !n.hiddenFromFeed) maxCode = m;
      });
      var nextCode = ('00' + (maxCode + 1)).slice(-3);
      // codeCat：从 familyLine 提取——括号内短名（如"苔木（西普）"→"西普"），无括号取" · "后段；跨族组合型无后缀
      var cat = '';
      var fl = note.familyLine || '';
      var pm = fl.match(/（([^）]+)）/);
      if (pm) cat = pm[1];
      else {
        var parts = fl.split(' · ');
        cat = parts.length > 1 ? parts[1] : '';
      }
      notes.push(Object.assign({
        id: id,
        authorId: me.id, author: me.nickname, createdAt: Date.now()
      }, note, { id: id, code: nextCode, codeCat: cat }));
    }
    write(KEY.notes, notes);
    return { code: 0, id: note.id };
  }
  function deleteNote(id) {
    var notes = read(KEY.notes, []);
    var me = getMe();
    var idx = notes.findIndex(function (n) { return n.id === id; });
    if (idx < 0) return { code: -1 };
    if (notes[idx].authorId !== me.id) return { code: -2, msg: '无权限' };
    notes.splice(idx, 1);
    write(KEY.notes, notes);
    return { code: 0 };
  }
  function myNotes() {
    var me = getMe();
    return read(KEY.notes, []).filter(function (n) { return n.authorId === me.id; })
      .sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); });
  }

  // ===== 互动（赞/收藏/评论）=====
  function getInteractions() { return read(KEY.interactions, {}); }
  function toggle(type, noteId, content) {
    var all = getInteractions();
    var me = getMe();
    var key = noteId;
    if (!all[key]) all[key] = { likes: [], collects: [], comments: [] };
    var box = all[key];
    var list = type === 'like' ? box.likes : type === 'collect' ? box.collects : box.comments;
    var i = list.indexOf(me.id);
    if (type === 'comment') {
      if (!content) return { code: -1, msg: '内容为空' };
      box.comments.push({ id: 'c_' + Date.now(), by: me.id, author: me.nickname, text: content, at: Date.now() });
    } else if (i >= 0) { list.splice(i, 1); }
    else { list.push(me.id); }
    write(KEY.interactions, all);
    return { code: 0, active: type === 'comment' ? true : i < 0 };
  }
  function stats(noteId) {
    var box = getInteractions()[noteId] || { likes: [], collects: [], comments: [] };
    return { likes: box.likes.length, collects: box.collects.length, comments: box.comments || [] };
  }
  function isLiked(noteId) { return (getInteractions()[noteId] || { likes: [] }).likes.indexOf(getMe().id) >= 0; }
  function isCollected(noteId) { return (getInteractions()[noteId] || { collects: [] }).collects.indexOf(getMe().id) >= 0; }

  // ===== 通知（实时推导：别人赞/评/藏我的手账）=====
  function getNotifications() {
    var all = getInteractions(), me = getMe();
    var myNotes = read(KEY.notes, []).filter(function (n) { return n.authorId === me.id && !n.draft; });
    var nameOf = {};
    read(KEY.notes, []).forEach(function (n) { nameOf[n.authorId] = n.author; });
    var list = [];
    myNotes.forEach(function (n) {
      var box = all[n.id]; if (!box) return;
      (box.likes || []).forEach(function (uid) {
        if (uid !== me.id) list.push({ type: 'like', who: nameOf[uid] || '有人', noteId: n.id, perfume: n.perfume, at: n.createdAt || 0 });
      });
      (box.collects || []).forEach(function (uid) {
        if (uid !== me.id) list.push({ type: 'collect', who: nameOf[uid] || '有人', noteId: n.id, perfume: n.perfume, at: (n.createdAt || 0) + 1 });
      });
      (box.comments || []).forEach(function (c) {
        if (c.by !== me.id) list.push({ type: 'comment', who: c.author, text: c.text, noteId: n.id, perfume: n.perfume, at: c.at || 0 });
      });
    });
    return list.sort(function (a, b) { return (b.at || 0) - (a.at || 0); });
  }

  // ===== 关注 =====
  function getFollows() { return read(KEY.follows, []); }
  function toggleFollow(uid) {
    var me = getMe(), f = getFollows(), i = f.indexOf(uid);
    if (i >= 0) f.splice(i, 1); else f.push(uid);
    write(KEY.follows, f);
    return i < 0;
  }
  function isFollowing(uid) { return getFollows().indexOf(uid) >= 0; }

  // ===== 云端预留（填 SUPABASE 配置后启用）=====
  // 当前为本地模式；如需多用户共享，在 SUPABASE 填入项目 URL 与 anon key，
  // 并在 Supabase 建两张表 notes / interactions（字段与本地对象一致），即可把下面函数改为 REST 调用。
  function mode() { return isCloud() ? 'cloud' : 'local'; }

  window.Store = {
    mode: mode,
    getMe: getMe, setMe: setMe,
    listNotes: listNotes, getNote: getNote, saveNote: saveNote, deleteNote: deleteNote, myNotes: myNotes,
    toggle: toggle, stats: stats, isLiked: isLiked, isCollected: isCollected, getInteractions: getInteractions,
    getNotifications: getNotifications,
    getFollows: getFollows, toggleFollow: toggleFollow, isFollowing: isFollowing,
    seed: seed
  };
})();
