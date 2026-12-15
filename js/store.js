/* 闻见 · 数据层
 * 公共社区模式：Supabase 云端共享 —— 大家发的手账/赞/评互相可见。
 * 私密与草稿只存本地不上云；云端不可用时自动回退本地，页面永远可用。
 */
(function () {
  'use strict';

  // ===== 云端配置（公共社区）=====
  var SUPABASE = {
    url: 'https://mvjvvktibuukoeoceovw.supabase.co',
    key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im12anZ2a3RpYnV1a29lb2Nlb3Z3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTczMTcwNzYsImV4cCI6MjExMjg5MzA3Nn0.c2yxmE8GcyPLQIBE31ZlI901otKr9lKq6uqZWegNOnY'
  };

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

  // ===== 账号注册表（名字唯一占用 + 恢复码找回）=====
  var KEY_ACC = 'wenjian_accounts';
  var ACC = { ready: false, list: [] };
  function genCode() {
    var c = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', s = '';
    for (var i = 0; i < 6; i++) s += c[Math.floor(Math.random() * c.length)];
    return s;
  }
  function accPull() {
    if (!isCloud()) return Promise.resolve();
    return sbFetch(KEY_ACC + '?select=id,name,code').then(function (r) {
      return r.ok ? r.json() : [];
    }).then(function (rows) {
      if (!Array.isArray(rows)) { ACC.ready = false; return; }
      ACC.ready = true; ACC.list = rows;
    }).catch(function () { ACC.ready = false; });
  }
  // 名字是否已被别人占用（云端不可用时放行，本地模式不受影响）
  function accNameTaken(name, selfId) {
    var s = String(name || '').trim().toLowerCase();
    if (!s) return false;
    return ACC.list.some(function (a) {
      return String(a.name || '').trim().toLowerCase() === s && a.id !== selfId;
    });
  }
  // 认领名字：注册到云端（表未建/断网时静默降级）
  function accRegister(me) {
    if (!isCloud() || !ACC.ready) return Promise.resolve(null);
    var name = String(me.nickname || '').trim();
    var dup = accNameTaken(name, me.id);
    if (dup) return Promise.resolve({ code: -1, msg: '这个名字已被占用' });
    var exist = null;
    ACC.list.forEach(function (a) { if (a.id === me.id) exist = a; });
    var row = { id: me.id, name: name, code: (me.code || (exist && exist.code) || genCode()).toUpperCase() };
    if (exist) row.code = exist.code;
    // 已登记且名字/恢复码都没变 → 无需再发请求
    if (exist && exist.name === row.name && String(exist.code || '').toUpperCase() === row.code) return Promise.resolve(row);
    return sbFetch(KEY_ACC + '?on_conflict=id', {
      method: 'POST',
      headers: Object.assign(sbHeaders(), { Prefer: 'resolution=merge-duplicates' }),
      body: JSON.stringify(row)
    }).then(function (r) {
      if (!r.ok) return null;
      if (!exist) ACC.list.push(row);
      return row;
    }).catch(function () { return null; });
  }
  // 找回登录：恢复码必填，名字可选校验
  function accRecover(name, code) {
    var test = String(code || '').trim().toUpperCase();
    if (!test) return Promise.resolve({ code: -1, msg: '请输入恢复码' });
    return sbFetch(KEY_ACC + '?select=id,name,code').then(function (r) {
      return r.ok ? r.json() : [];
    }).then(function (rows) {
      if (!Array.isArray(rows)) return { code: -2, msg: '云端暂不可用，稍后再试' };
      var nm = String(name || '').trim().toLowerCase();
      var hit = null;
      rows.forEach(function (a) {
        if (String(a.code || '').toUpperCase() !== test) return;
        if (nm && String(a.name || '').trim().toLowerCase() !== nm) return;
        hit = a;
      });
      if (!hit) return { code: -1, msg: '名字或恢复码不对' };
      return { code: 0, account: hit };
    }).catch(function () { return { code: -2, msg: '云端暂不可用，稍后再试' }; });
  }

  // ===== 身份（名字即账号）=====
  // 账号 id 由名字哈希派生：同一名字在任何设备都得到同一 id，
  // 因此同名即同号——改名等于换账号，旧名字下的手账归旧名字。
  function hashName(name) {
    var s = String(name || '').trim().toLowerCase();
    if (!s) return '';
    var h = 5381;
    for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
    return 'u_n' + h.toString(36);
  }
  // 归户修复：旧版手账/评论的 authorId 是设备随机号，按作者名改成名字哈希 id（本地+云端）
  function repairAuthorIds() {
    var notes = read(KEY.notes, []);
    var dirtyCloud = [];
    notes.forEach(function (n) {
      var cid = hashName(n.author);
      if (cid && n.authorId !== cid) {
        n.authorId = cid;
        if (n.visibility === 'public' && !n.draft) dirtyCloud.push(n);
      }
    });
    var inters = read(KEY.interactions, {});
    var interChanged = false;
    Object.keys(inters).forEach(function (k) {
      (inters[k].comments || []).forEach(function (c) {
        var cid = hashName(c.author);
        if (cid && c.by !== cid) { c.by = cid; interChanged = true; }
      });
    });
    if (interChanged) write(KEY.interactions, inters);
    if (dirtyCloud.length || interChanged) write(KEY.notes, notes);
    if (isCloud() && dirtyCloud.length) {
      dirtyCloud.forEach(function (n) { try { sbUpsertNote(n); } catch (e) {} });
    }
  }
  function getMe() {
    var me = read(KEY.me, null);
    if (!me) {
      var num = String(Date.now()).slice(-4);
      me = { id: hashName('采集者 ' + num), nickname: '采集者 ' + num, bio: '', avatar: '', code: genCode() };
      write(KEY.me, me);
    } else {
      // 名字即账号：id 始终跟随当前名字（旧设备随机 id 自动升级）
      var cid = hashName(me.nickname);
      if (cid && me.id !== cid) { me.id = cid; write(KEY.me, me); }
      if (!me.code) { me.code = genCode(); write(KEY.me, me); }
    }
    return me;
  }
  // 改名跟随：本机旧身份名下的手账归到新名字（否则旧手账变成孤儿、连删除按钮都没有）
  function reattribute(oldId, newId, newName) {
    if (!oldId || oldId === newId) return;
    var notes = read(KEY.notes, []);
    var dirty = [];
    notes.forEach(function (n) {
      if (n.authorId === oldId) {
        n.authorId = newId; n.author = newName;
        if (n.perfumer === oldId || !n.perfumer) n.perfumer = newName;
        if (n.visibility === 'public' && !n.draft) dirty.push(n);
      }
    });
    write(KEY.notes, notes);
    if (isCloud() && dirty.length) {
      dirty.forEach(function (n) { try { sbUpsertNote(n); } catch (e) {} });
    }
  }
  function setMe(me) {
    var old = read(KEY.me, null);
    var oldId = old && old.id;
    var cid = hashName(me.nickname);
    if (cid) me.id = cid;
    write(KEY.me, me);
    reattribute(oldId, me.id, me.nickname);
    repairAuthorIds();
  }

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
    var notes = mergedNotes();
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
    var all = mergedNotes();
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
    // 公共社区：公开非草稿 → 云端 upsert（私密/草稿只存本地）
    var saved = notes.find(function (n) { return n.id === (note.id || ''); }) || notes[notes.length - 1];
    if (isCloud() && saved && saved.visibility === 'public' && !saved.draft) {
      try { sbUpsertNote(saved); } catch (e) { console.warn('云端推送失败（本地已保存）', e); }
    }
    return { code: 0, id: note.id };
  }
  function deleteNote(id) {
    var notes = read(KEY.notes, []);
    var me = getMe();
    var idx = notes.findIndex(function (n) { return n.id === id; });
    if (idx < 0) return { code: -1 };
    if (notes[idx].authorId !== me.id) return { code: -2, msg: '无权限' };
    var wasPublic = notes[idx].visibility === 'public' && !notes[idx].draft;
    notes.splice(idx, 1);
    write(KEY.notes, notes);
    if (wasPublic) {
      pushTombstone(id); // 墓碑：即使被旧设备回灌也全端隐藏
      if (isCloud()) { try { sbDeleteNoteRow(id); } catch (e) {} }
    }
    return { code: 0 };
  }
  function myNotes() {
    var me = getMe();
    return mergedNotes().filter(function (n) { return n.authorId === me.id; })
      .sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); });
  }

  // ===== 互动（赞/收藏/评论）=====
  function getInteractions() { return mergedInter(); }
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
    // 公共社区：云端互动合并推送（云端盒子 ∪ 本地盒子）
    if (isCloud() && SB.ready) {
      try {
        var merged = mergeBoxes(SB.inter[key], all[key]);
        SB.inter[key] = merged;
        sbUpsertInter(key, merged);
      } catch (e) { console.warn('云端互动同步失败（本地已保存）', e); }
    }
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
    var myNotes = mergedNotes().filter(function (n) { return n.authorId === me.id && !n.draft; });
    var nameOf = {};
    mergedNotes().forEach(function (n) { nameOf[n.authorId] = n.author; });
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

  // ===== 云端同步核心（表不存在/断网时自动回退本地）=====
  var SB = { ready: false, notes: [], inter: {}, tomb: [], lastPull: 0, seedPushed: false };
  var TOMB_ID = 'wenjian_tombstones'; // 墓碑：已删除手账名单（互动表里的一行，无需建新表）
  function localTombs() { return read(TOMB_ID, []); }
  function allTombs() {
    var out = localTombs().slice();
    (SB.tomb || []).forEach(function (id) { if (out.indexOf(id) < 0) out.push(id); });
    return out;
  }
  function pushTombstone(id) {
    var t = allTombs();
    if (t.indexOf(id) < 0) t.push(id);
    try { write(TOMB_ID, t); } catch (e) {}
    SB.tomb = t;
    if (isCloud()) {
      try {
        sbFetch('wenjian_interactions?on_conflict=id', {
          method: 'POST',
          headers: Object.assign(sbHeaders(), { Prefer: 'resolution=merge-duplicates' }),
          body: JSON.stringify({ id: TOMB_ID, payload: { deleted: t } })
        }).catch(function () {});
      } catch (e) {}
    }
  }
  function sbHeaders() {
    return { apikey: SUPABASE.key, Authorization: 'Bearer ' + SUPABASE.key, 'Content-Type': 'application/json' };
  }
  function sbFetch(p, opts) {
    if (typeof fetch !== 'function') return Promise.reject(new Error('no fetch'));
    return fetch(SUPABASE.url + '/rest/v1/' + p, Object.assign({ headers: sbHeaders() }, opts || {}));
  }
  function sbPull(force) {
    if (!isCloud()) return Promise.resolve();
    var now = Date.now();
    if (!force && now - SB.lastPull < 10000) return Promise.resolve();
    SB.lastPull = now;
    return Promise.all([
      sbFetch('wenjian_notes?select=id,payload').then(function (r) { return r.ok ? r.json() : []; }),
      sbFetch('wenjian_interactions?select=id,payload').then(function (r) { return r.ok ? r.json() : []; })
    ]).then(function (res) {
      if (!Array.isArray(res[0]) || !Array.isArray(res[1])) { SB.ready = false; return; }
      SB.ready = true;
      var newNotes = res[0].map(function (row) { return row.payload; }).filter(Boolean);
      var im = {};
      res[1].forEach(function (row) {
        if (row.id === TOMB_ID) { SB.tomb = (row.payload && row.payload.deleted) || []; return; }
        if (row.payload) im[row.id] = row.payload;
      });
      // 墓碑过滤：云端已删的手账即使被旧设备回灌/本地残存，也一律不可见
      var tombs = allTombs();
      newNotes = newNotes.filter(function (n) { return n && tombs.indexOf(n.id) < 0; });
      // 数据有变化才重渲染（避免闪烁与循环）
      var changed = JSON.stringify([newNotes, im]) !== JSON.stringify([SB.notes, SB.inter]);
      SB.notes = newNotes; SB.inter = im;
      // 名字即账号：云端旧数据的随机 authorId 按作者名归户（修复后推回云端）
      var dirty = [];
      SB.notes.forEach(function (n) {
        var cid = n && n.author ? hashName(n.author) : '';
        if (cid && n.authorId !== cid) { n.authorId = cid; dirty.push(n); }
      });
      if (dirty.length) Promise.all(dirty.map(function (n) { return sbUpsertNote(n); }));
      Object.keys(SB.inter).forEach(function (k) {
        var box = SB.inter[k]; var touched = false;
        (box.comments || []).forEach(function (c) {
          var cid = hashName(c.author);
          if (cid && c.by !== cid) { c.by = cid; touched = true; }
        });
        if (touched) sbUpsertInter(k, box);
      });
      repairAuthorIds();
      if (changed && window.App && window.App.rerender) window.App.rerender();
    }).catch(function () { SB.ready = false; });
  }
  function sbUpsertNote(n) {
    // 乐观更新：先写内存缓存再发请求，渲染永远用最新状态
    var at = -1;
    for (var i = 0; i < SB.notes.length; i++) { if (SB.notes[i].id === n.id) { at = i; break; } }
    if (at >= 0) SB.notes[at] = n; else SB.notes.push(n);
    return sbFetch('wenjian_notes?on_conflict=id', {
      method: 'POST',
      headers: Object.assign(sbHeaders(), { Prefer: 'resolution=merge-duplicates' }),
      body: JSON.stringify({ id: n.id, payload: n })
    }).catch(function () {});
  }
  function sbDeleteNoteRow(id) {
    // 乐观更新：先从内存缓存移除再发请求
    SB.notes = SB.notes.filter(function (n) { return n.id !== id; });
    return sbFetch('wenjian_notes?id=eq.' + encodeURIComponent(id), { method: 'DELETE' }).catch(function () {});
  }
  function sbUpsertInter(id, payload) {
    return sbFetch('wenjian_interactions?on_conflict=id', {
      method: 'POST',
      headers: Object.assign(sbHeaders(), { Prefer: 'resolution=merge-duplicates' }),
      body: JSON.stringify({ id: id, payload: payload })
    }).catch(function () {});
  }
  function sbSeedPush() {
    // 首次上云：把本地公开手账（含演示案例）补推云端。**每台设备一生只做一次**
    // （标记持久化）——否则已删的云端记录会被持有本地副本的设备反复复活
    if (SB.seedPushed || read('wenjian_seedpushed', false)) return Promise.resolve();
    if (!SB.ready) return Promise.resolve();
    var cloudIds = {};
    SB.notes.forEach(function (n) { cloudIds[n.id] = true; });
    var tombs = allTombs();
    var local = read(KEY.notes, []).filter(function (n) { return n.visibility === 'public' && !n.draft && !cloudIds[n.id] && tombs.indexOf(n.id) < 0; });
    SB.seedPushed = true;
    write('wenjian_seedpushed', true);
    if (!local.length) return Promise.resolve();
    var all = getInteractions();
    return Promise.all(local.map(function (n) { return sbUpsertNote(n); })).then(function () {
      var jobs = [];
      local.forEach(function (n) { if (all[n.id]) jobs.push(sbUpsertInter(n.id, all[n.id])); });
      return Promise.all(jobs);
    }).then(function () { return sbPull(true); }).then(function () { if (window.App && window.App.rerender) window.App.rerender(); });
  }
  // 合并：云端优先，本地按 id 去重补充；墓碑名单里的手账全端隐藏
  function mergedNotes() {
    var tombs = allTombs();
    var map = {};
    read(KEY.notes, []).forEach(function (n) { if (n.id && tombs.indexOf(n.id) < 0) map[n.id] = n; });
    SB.notes.forEach(function (n) { if (n && n.id && tombs.indexOf(n.id) < 0) map[n.id] = n; });
    return Object.keys(map).map(function (k) { return map[k]; });
  }
  function mergeBoxes(a, b) {
    a = a || {}; b = b || {};
    function union(x, y) { var out = (x || []).slice(); (y || []).forEach(function (v) { if (out.indexOf(v) < 0) out.push(v); }); return out; }
    var cm = {};
    (a.comments || []).concat(b.comments || []).forEach(function (c) { if (!cm[c.id]) cm[c.id] = c; });
    return {
      likes: union(a.likes, b.likes),
      collects: union(a.collects, b.collects),
      comments: Object.keys(cm).map(function (k) { return cm[k]; })
    };
  }
  function mergedInter() {
    var local = read(KEY.interactions, {});
    if (!SB.ready) return local;
    var out = {}, ids = {};
    Object.keys(local).forEach(function (k) { ids[k] = 1; });
    Object.keys(SB.inter).forEach(function (k) { ids[k] = 1; });
    Object.keys(ids).forEach(function (k) { out[k] = mergeBoxes(SB.inter[k], local[k]); });
    return out;
  }

  function mode() { return isCloud() && SB.ready ? 'cloud' : 'local'; }

  window.Store = {
    mode: mode,
    getMe: getMe, setMe: setMe, repairIdentity: repairAuthorIds,
    accPull: accPull, accRegister: accRegister, accNameTaken: accNameTaken, accRecover: accRecover,
    _accList: function () { return ACC.list; }, _accReady: function () { return ACC.ready; },
    recoverAccount: function (name, code) {
      return accRecover(name, code).then(function (res) {
        if (res.code !== 0) return res;
        var a = res.account;
        var me = {
          id: a.id || hashName(a.name),
          nickname: a.name,
          bio: '', avatar: '',
          code: String(a.code || '').toUpperCase()
        };
        setMe(me);
        return { code: 0, me: me };
      });
    },
    listNotes: listNotes, getNote: getNote, saveNote: saveNote, deleteNote: deleteNote, myNotes: myNotes,
    toggle: toggle, stats: stats, isLiked: isLiked, isCollected: isCollected, getInteractions: getInteractions,
    getNotifications: getNotifications,
    getFollows: getFollows, toggleFollow: toggleFollow, isFollowing: isFollowing,
    seed: seed,
    refreshRemote: function () {
      return sbPull(false).then(function () { return sbSeedPush(); }).then(function () {
        return accPull();
      }).then(function () {
        // 启动认领：把当前名字注册到云端（别人就占不了这个名字）
        function claim() { return accRegister(getMe()); }
        return claim().then(function (row) {
          if (row && row.code === -1) {
            // 自动生成的名字撞了：换个随机名重试一次
            var me = getMe();
            me.nickname = '采集者 ' + Math.floor(1000 + Math.random() * 9000);
            me.id = hashName(me.nickname);
            write(KEY.me, me);
            return claim();
          }
          return row;
        }).then(function (row) {
          // 以云端登记的恢复码为准（同名多设备共享同一码）
          if (row && row.code) {
            var me = getMe();
            if (me.code !== row.code) { me.code = row.code; write(KEY.me, me); }
          }
        });
      });
    }
  };
})();
