/* 闻见 · 网页应用主逻辑（替代小程序）
 * 依赖：palette.js（色标）、store.js（数据）
 */
(function () {
  'use strict';
  var S = window.Store, P = window.PALETTE;
  if (!S || !P) { alert('资源加载失败，请刷新重试'); return; }

  var app = document.getElementById('app');
  var route = window.location.hash.replace('#', '') || 'community';
  var state = { filter: 'all', searchQ: '', searchType: 'scent', wizard: null };

  // ============ 工具 ============
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function nav(to) { window.location.hash = to; }
  function fmtTime(ts) {
    if (!ts) return '';
    var d = new Date(ts), now = new Date();
    var diff = (now - d) / 1000;
    if (diff < 60) return '刚刚';
    if (diff < 3600) return Math.floor(diff / 60) + ' 分钟前';
    if (diff < 86400) return Math.floor(diff / 3600) + ' 小时前';
    return (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日';
  }
  function rhymeColor(name) {
    return P.ALL_RHYME[name] || P.FRUITY_SUB[name] || '#E6E3C8';
  }
  function toast(msg) {
    var t = document.createElement('div');
    t.className = 'toast'; t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(function () { t.classList.add('show'); }, 10);
    setTimeout(function () { t.classList.remove('show'); setTimeout(function(){t.remove();},300); }, 1800);
  }

  // ============ 路由 ============
  function render() {
    route = window.location.hash.replace('#', '') || 'community';
    // 公共社区：拉取云端最新（store 内部 10s 节流；云端为空时自动推送本地演示案例）
    if (window.Store && window.Store.refreshRemote && route === 'community') window.Store.refreshRemote();
    window.scrollTo(0, 0);
    var html = '';
    if (route === 'community') html = viewCommunity();
    else if (route.indexOf('detail/') === 0) html = viewDetail(route.split('/')[1]);
    else if (route === 'record') html = viewRecord();
    else if (route === 'wizard' || route.indexOf('wizard?') === 0) html = (window.Wizard && window.Wizard.view) ? window.Wizard.view(state) : header('写记录', '#record') + '<div class="page">' + empty('向导模块未加载') + '</div>';
    else if (route === 'mine') html = viewMine();
    else if (route === 'my-notes') html = viewMyNotes();
    else if (route === 'favorites') html = viewFavorites();
    else if (route === 'drafts') html = viewDrafts();
    else if (route === 'same-bottle') html = viewSameBottle();
    else if (route.indexOf('same-bottle/') === 0) html = viewSameBottle(route.slice('same-bottle/'.length));
    else if (route === 'search') html = viewSearch();
    else if (route === 'profile') html = viewProfile();
    else if (route === 'knowledge') html = viewKnowledge();
    else if (route === 'notifications') html = viewNotifications();
    else if (route === 'following') html = viewFollowing();
    else html = viewCommunity();
    app.innerHTML = html;
    bind();
  }
  window.addEventListener('hashchange', render);

  // ============ 底栏 ============
  function tabbar(active) {
    var items = [
      { k: 'community', t: '社区', ic: '⌂' },
      { k: 'record', t: '记录', ic: '✎' },
      { k: 'mine', t: '我的', ic: '◯' }
    ];
    return '<nav class="tabbar">' + items.map(function (i) {
      return '<a href="#' + i.k + '" class="' + (active === i.k ? 'on' : '') + '"><span class="ic">' + i.ic + '</span><span>' + i.t + '</span></a>';
    }).join('') + '</nav>';
  }
  function header(title, back) {
    return '<header class="hd">' + (back ? '<a class="back" href="' + back + '">‹</a>' : '') +
      '<span class="b title">' + esc(title) + '</span><span class="hd-r"></span></header>';
  }

  // ============ 社区 ============
  function viewCommunity() {
    var notes = S.listNotes().filter(function (n) { return !n.draft && !n.hiddenFromFeed; });
    var filtered = applyFilter(notes);
    var filters = { all: '全部', floral: '花香', nonfloral: '非花香', citrus: '柑橘韵', sweet: '甜韵', wood: '木香' };
    return '<div class="page">' +
      '<div class="brandhead"><span class="name b">闻见</span><span class="date b">' + new Date().toLocaleDateString('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' }) + '</span></div>' +
      '<div class="top"><a class="searchbtn" href="#search">⌕ <span>搜香水 / 感官词 / 人</span></a></div>' +
      '<div class="filters">' + Object.keys(filters).map(function (k) {
        return '<a data-filter="' + k + '" class="chip ' + (state.filter === k ? 'on' : '') + '">' + filters[k] + '</a>';
      }).join('') + '</div>' +
      '<a class="kbanner card" href="#knowledge"><span class="kicon b">闻</span><span><b class="b">闻小见 · 科普角</b><small class="b">香调轮 / 叶心农香韵 / 香气强度</small></span><span class="arw">›</span></a>' +
      (function () {
        var gs = sameGroups();
        if (gs.length) {
          var g = gs[0];
          var authors = [];
          g.notes.forEach(function (n) { if (authors.indexOf(n.author) < 0) authors.push(n.author); });
          return '<a class="samebottle card" href="#same-bottle/' + encodeURIComponent(g.perfume) + '"><b class="b">同瓶共闻</b><small class="b">同一瓶「' + esc(g.perfume) + '」，' + authors.length + ' 人 ' + g.notes.length + ' 种不同的闻见</small><span class="arw">›</span></a>';
        }
        return '<a class="samebottle card" href="#same-bottle"><b class="b">同瓶共闻</b><small class="b">同一瓶香的第二条闻见，会自动聚到这里</small><span class="arw">›</span></a>';
      })() +
      '<div class="section-title b">公开手账 · 最新</div>' +
      '<div id="noteList">' + (filtered.length ? filtered.map(noteCard).join('') : empty('这个筛选下还没有手账')) + '</div>' +
      '</div>' + tabbar('community');
  }
  function applyFilter(notes) {
    var k = state.filter;
    if (k === 'all') return notes;
    if (k === 'floral') return notes.filter(function (n) { return n.rhymes.some(function (r) { return ['甜韵', '鲜韵', '清韵', '幽韵'].indexOf(r) >= 0; }); });
    if (k === 'nonfloral') return notes.filter(function (n) { return n.rhymes.some(function (r) { return ['木香', '动物香', '草香'].indexOf(r) >= 0; }); });
    return notes.filter(function (n) { return n.rhymes.indexOf(k) >= 0; });
  }
  function empty(t) { return '<div class="empty">' + esc(t) + '</div>'; }

  // ============ 香韵标签语义色 class（4.5/4.2）============
  function rhymeClass(r) {
    var m = { '柑橘韵':'citrus','甜韵':'sweet','清甜韵':'sweet','鲜韵':'fresh','清韵':'fresh',
      '木香':'wood','苔木':'wood','动物香':'animal','麝香':'animal','草香':'grass','青滋香':'green',
      '琥珀香':'amberc','果香':'fruity' };
    return m[r] || '';
  }
  // 香韵标签：主韵正常、辅韵浅底（深浅=层级 4.2⑥）
  function rhymesHTML(n) {
    return (n.rhymes || []).map(function (r, i) {
      var cls = rhymeClass(r);
      var style = cls ? '' : ' style="background:' + rhymeColor(r) + '"';
      var dim = i > 0 ? ' dim' : '';
      return '<span class="rh b' + dim + (cls ? ' ' + cls : '') + '"' + style + '>' + esc(r) + '</span>';
    }).join('');
  }
  // 亮度判断（色带段内字色）
  function isDark(hex) {
    var h = hex.replace('#','');
    var r = parseInt(h.substr(0,2),16)/255, g = parseInt(h.substr(2,2),16)/255, b = parseInt(h.substr(4,2),16)/255;
    return (0.2126*r + 0.7152*g + 0.0722*b) < 0.45;
  }
  // ============ 色带（4.6：取色源=叶心农香韵/代表物，绝不是 Edwards 族）============
  function stripHTML(n) {
    if (n.trajectoryType === 'linear') {
      var st0 = (n.stages || [])[0] || {};
      var c = (st0.materials && st0.materials[0]) ? P.colorOfMaterial(st0.materials[0]) : rhymeColor((n.rhymes || [])[0]);
      return '<div class="strip"><div class="seg ' + (isDark(c) ? 'dark' : '') + '" style="flex:1;background:' + (P.sheenGradient ? P.sheenGradient(c) : c) + '">' + esc((n.core || '始终如一').slice(0, 12)) + '</div></div>';
    }
    // 有变化：三段渐变，flex 比例按代表物数量分，段内文字=代表物名
    var segs = (n.stages || []).map(function (s, i) {
      var mats = s.materials || [];
      var nMat = Math.max(mats.length, 1);
      var bg;
      if (mats.length >= 2) {
        var cols = mats.slice(0, 4).map(function (m) { return P.colorOfMaterial(m); });
        bg = 'linear-gradient(90deg,' + cols.join(',') + ')';
      } else if (mats.length === 1) {
        bg = P.colorOfMaterial(mats[0]);
      } else {
        bg = rhymeColor(n.rhymes[i] || n.rhymes[0]);
      }
      var label = mats.length ? mats.slice(0, 3).join('+') : s.label;
      return '<div class="seg ' + (isDark(bg.slice(0,7)) ? 'dark' : bg.indexOf('gradient') >= 0 ? 'mid' : '') + '" style="flex:' + nMat + ';background:' + bg + '">' + esc(label) + '</div>';
    });
    return '<div class="strip">' + segs.join('') + '</div>';
  }
  // 三段原文（展开态/详情共用）；线性香无阶段标签——不渲染 sn
  function stagesHTML(n) {
    return (n.stages || []).filter(function (s) { return s.text || (s.materials && s.materials.length); }).map(function (s) {
      var sn = s.label ? '<span class="sn b">' + esc(s.label) + '</span>' : '';
      return '<div class="stage"><div class="sh">' + sn + '<span class="mats">' +
        (s.materials || []).map(function (m) { return '<span class="mat b">' + esc(m) + '</span>'; }).join('') + '</span></div>' +
        '<div class="raw b">' + esc(s.text || '') + '</div></div>';
    }).join('');
  }
  // 卡片身体（默认态 vs 展开态共用，4.5 逐元素）
  function cardBody(n, expanded) {
    var imgs = n.images || [];
    var st = S.stats(n.id);
    var code = n.code || '';
    var imgsHTML = '';
    if (imgs.length) {
      var t3 = n.thumbImgs || imgs;
      var thumb = '<div class="thumb"><img src="' + esc(t3[0]) + '" alt="" data-zoom>' +
        (t3[1] ? '<img src="' + esc(t3[1]) + '" alt="" data-zoom>' : '') +
        (t3[2] ? '<img class="tilt" src="' + esc(t3[2]) + '" alt="" data-zoom>' : '') + '</div>';
      var grid9 = '<div class="grid9"' + (expanded ? '' : ' style="display:none"') + '>' +
        imgs.slice(0, 9).map(function (im) { return '<img src="' + esc(im) + '" alt="" data-zoom>'; }).join('') + '</div>';
      imgsHTML = expanded ? grid9 : thumb + grid9;
    }
    return imgsHTML +
      '<div class="sname">' + esc(n.perfume) + '</div>' +
      '<div class="origin"><span class="src">' + esc(n.source || '个人调香') + '</span><span class="perf">' + esc(n.perfumer || n.author) + '</span></div>' +
      '<div class="famline"><span class="ln"></span><span class="txt">' + esc(n.familyLine || '未归类') + '</span><span class="ln"></span></div>' +
      '<div class="specs"><span class="spec"><span class="k">浓度</span>' + esc(n.concentration || '—') + '</span><span class="spec"><span class="k">人群</span>' + esc(n.audience || '—') + '</span></div>' +
      '<div class="rhymes">' + rhymesHTML(n) + '</div>' +
      stripHTML(n) +
      '<div class="attrs"><span class="shi">香势 ' + esc(n.intensity || '—') + '</span><span class="state">' + (n.trajectoryType === 'linear' ? '线性香' : '有变化') + '</span></div>' +
      (expanded ? stagesHTML(n)
        : '<div class="foldbtn" data-fold="' + esc(n.id) + '">展开看完整描述 ▼</div><div class="stages-fold" style="display:none">' + stagesHTML(n) + '</div>') +
      '<div class="meta"><span>' + (code ? '闻见 ' + esc(code) : '闻见') + (n.codeCat ? ' · ' + esc(n.codeCat) : '') + '</span><span>' + esc(n.date || '') + '</span></div>';
  }

  // ============ 手账卡片（社区流：默认态干净，原位展开三段）============
  function noteCard(n) {
    var st = S.stats(n.id);
    return '<article class="note card" data-id="' + esc(n.id) + '"><div class="cloud"></div><div class="inner">' +
      cardBody(n, false) +
      '</div><div class="acts"><a class="act like ' + (S.isLiked(n.id) ? 'on' : '') + '" data-act="like" data-id="' + esc(n.id) + '">' + (S.isLiked(n.id) ? '♥' : '♡') + ' 赞 ' + ((n.baseLikes || 0) + st.likes) + '</a>' +
        '<a class="act" href="#detail/' + esc(n.id) + '">评 ' + st.comments.length + '</a>' +
        '<a class="act collect ' + (S.isCollected(n.id) ? 'on' : '') + '" data-act="collect" data-id="' + esc(n.id) + '">' + (S.isCollected(n.id) ? '★' : '☆') + ' 收藏 ' + ((n.baseCollects || 0) + st.collects) + '</a>' +
        '<a class="act" data-act="export" data-id="' + esc(n.id) + '">🖼 海报</a>' +
        (n.authorId === S.getMe().id ? '<a class="act" data-act="del" data-id="' + esc(n.id) + '">🗑 删除</a>' : '') + '</div>' +
      '</article>';
  }

  // ============ 详情 ============
  function viewDetail(id) {
    var n = S.getNote(id);
    if (!n) return header('手账详情', '#community') + '<div class="page">' + empty('这条手账不存在或无权查看') + '</div>';
    var st = S.stats(n.id);
    var mine = n.authorId === S.getMe().id;
    return header('手账详情', '#community') + '<div class="page detail">' +
      '<article class="note card"><div class="cloud"></div><div class="inner">' +
        cardBody(n, true) +
      '</div>' +
      '<div class="acts"><a class="act like ' + (S.isLiked(n.id) ? 'on' : '') + '" data-act="like" data-id="' + esc(n.id) + '">' + (S.isLiked(n.id) ? '♥' : '♡') + ' 赞 ' + ((n.baseLikes || 0) + st.likes) + '</a>' +
        '<span class="act">评 ' + st.comments.length + '</span>' +
        '<a class="act collect ' + (S.isCollected(n.id) ? 'on' : '') + '" data-act="collect" data-id="' + esc(n.id) + '">' + (S.isCollected(n.id) ? '★' : '☆') + ' 收藏 ' + ((n.baseCollects || 0) + st.collects) + '</a>' +
        '<a class="act ' + (S.isFollowing(n.authorId) ? 'on' : '') + '" data-act="follow" data-id="' + esc(n.authorId) + '">' + (S.isFollowing(n.authorId) ? '✓ 已关注' : '＋ 关注 TA') + '</a></div>' +
      '</article>' +
      (function () {
        var same = S.listNotes().filter(function (x) { return (x.perfume || '').trim() === (n.perfume || '').trim(); });
        if (same.length < 2) return '';
        return '<a class="samebottle card" href="#same-bottle/' + encodeURIComponent((n.perfume || '').trim()) + '"><b class="b">同瓶共闻</b><small class="b">' + same.length + ' 条闻见记录了「' + esc(n.perfume) + '」——对照着看看</small><span class="arw">›</span></a>';
      })() +
      (mine ? '<div class="row-btns"><a class="btn ghost" href="#wizard?edit=' + esc(n.id) + '">编辑</a><a class="btn danger" data-act="del" data-id="' + esc(n.id) + '">删除</a></div>' : '<div class="row-btns"><a class="btn ghost" data-act="followrow" data-id="' + esc(n.authorId) + '">' + (S.isFollowing(n.authorId) ? '✓ 已关注作者' : '＋ 关注作者') + '</a></div>') +
      '<a class="btn big export-btn" data-act="export" data-id="' + esc(n.id) + '">🖼 导出为海报（1080×1440 PNG）</a>' +
      '<div class="comments"><div class="ct b">评论 · ' + st.comments.length + '</div>' +
        (st.comments.length ? st.comments.map(function (c) { return '<div class="cm"><b class="b">' + esc(c.author) + '</b><span class="b">' + esc(c.text) + '</span></div>'; }).join('') : '<div class="b cempty">还没有评论，来说说你的闻见</div>') +
        '<div class="cbox"><input id="commentInput" placeholder="写下你的闻见…" maxlength="200"><button class="btn" data-act="comment" data-id="' + esc(n.id) + '">发送</button></div>' +
      '</div>' +
      '</div>';
  }
  function colorOfMat(m) { return P.colorOfMaterial ? P.colorOfMaterial(m) : '#D3D1C7'; }

  // ============ 记录入口 ============
  function viewRecord() {
    var drafts = S.myNotes().filter(function (n) { return n.draft; }).length;
    return header('记录') + '<div class="page">' +
      '<div class="hero card"><div class="b htitle">记下一次闻见</div><div class="b hsub">六步，把闻到的变成看见的</div><a class="btn big" href="#wizard">开始记录 →</a></div>' +
      '<div class="card"><div class="b stitle">六步流程</div>' + ['选香水', '香调轮', '香韵环', '香势', '香型轨迹', '描述与图片'].map(function (s, i) {
        return '<div class="step"><span class="n">' + (i + 1) + '</span><span class="b">' + s + '</span></div>';
      }).join('') + '</div>' +
      '<a class="card rowlink" href="#drafts"><b class="b">草稿箱</b><small class="b">' + drafts + ' 条 · 写到一半退出不丢</small><span class="arw">›</span></a>' +
      '</div>' + tabbar('record');
  }

  // ============ 我的 ============
  function viewMine() {
    var me = S.getMe();
    var my = S.myNotes().filter(function (n) { return !n.draft; });
    var fav = Object.keys(S.getInteractions()).filter(function (k) { return S.isCollected(k); }).length;
    var notifCount = S.getNotifications().length;
    var av = me.avatar ? '<img class="avatar" src="' + me.avatar + '" alt="">' : '<div class="avatar b">' + esc(me.nickname.slice(0, 1)) + '</div>';
    return header('我的') + '<div class="page">' +
      '<a class="profile card rowlink" href="#profile">' + av + '<div><div class="b nick">' + esc(me.nickname) + '</div><div class="b bio">' + esc(me.bio || '把闻到的变成看见的') + '</div></div><span class="arw">›</span></a>' +
      '<div class="stats card"><div><b>' + my.length + '</b><span class="b">手账</span></div><div><b>' + fav + '</b><span class="b">收藏</span></div><div><b>' + S.getFollows().length + '</b><span class="b">关注</span></div></div>' +
      '<div class="card menu">' +
        '<a href="#my-notes" class="mi"><b>✎ 我的手账</b><span class="arw">›</span></a>' +
        '<a href="#drafts" class="mi"><b>◷ 草稿箱</b><span class="arw">›</span></a>' +
        '<a href="#favorites" class="mi"><b>☆ 我的收藏</b><span class="arw">›</span></a>' +
        '<a href="#notifications" class="mi"><b>◔ 通知</b><span class="mbadge">' + notifCount + '</span><span class="arw">›</span></a>' +
        '<a href="#following" class="mi"><b>♡ 我关注的</b><span class="arw">›</span></a>' +
      '</div>' +
      '<div class="mode-note b">当前：' + (S.mode() === 'cloud' ? '云端共享' : '本地存储（仅此设备可见）') + ' · 可配置云端让其他人看到你的记录</div>' +
      '</div>' + tabbar('mine');
  }

  function viewMyNotes() { return listPage('我的手账', '#mine', S.myNotes().filter(function (n) { return !n.draft; }), '还没有发布的手账'); }
  function viewDrafts() { return listPage('草稿箱', '#mine', S.myNotes().filter(function (n) { return n.draft; }), '草稿箱是空的'); }
  function viewFavorites() {
    var ids = Object.keys(S.getInteractions()).filter(function (k) { return S.isCollected(k); });
    var notes = ids.map(S.getNote).filter(Boolean);
    return listPage('我的收藏', '#mine', notes, '还没有收藏的手账');
  }
  function listPage(title, back, notes, emptyMsg) {
    return header(title, back) + '<div class="page">' + (notes.length ? notes.map(noteCard).join('') : empty(emptyMsg)) + '</div>';
  }

  // ============ 同瓶共闻（动态聚合：同一香水名 ≥2 条公开手账 = 一个共闻群）============
  function sameGroups() {
    var map = {};
    S.listNotes().forEach(function (n) {
      var key = (n.perfume || '').trim();
      if (!key) return;
      if (!map[key]) map[key] = [];
      map[key].push(n);
    });
    var groups = [];
    Object.keys(map).forEach(function (k) {
      if (map[k].length >= 2) {
        var sorted = map[k].slice().sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); });
        groups.push({ perfume: k, notes: sorted, latest: sorted[0].createdAt || 0 });
      }
    });
    return groups.sort(function (a, b) { return b.latest - a.latest; });
  }
  function viewSameBottle(perfume) {
    // 无参数：共闻群列表页
    if (!perfume) {
      var groups = sameGroups();
      return header('同瓶共闻', '#community') + '<div class="page">' +
        '<div class="tip b">同一瓶香水，被不同的人闻见、记下——聚在这里对照着看。发布同一瓶香的第二条闻见，就会自动聚合。</div>' +
        (groups.length ? groups.map(function (g) {
          var authors = [];
          g.notes.forEach(function (n) { if (authors.indexOf(n.author) < 0) authors.push(n.author); });
          var src = (g.notes[0].source || '个人调香');
          return '<a class="bottle card rowlink" href="#same-bottle/' + encodeURIComponent(g.perfume) + '">' +
            '<div class="binfo"><div class="b bname">' + esc(g.perfume) + '</div>' +
            '<div class="b bsrc">' + esc(src) + ' · ' + esc(authors.slice(0, 2).join('、')) + (authors.length > 2 ? ' 等' : '') + '</div>' +
            '<div class="b bcnt">' + authors.length + ' 人闻过 · ' + g.notes.length + ' 种闻见</div></div>' +
            '<span class="arw">›</span></a>';
        }).join('') : empty('还没有共闻群——同一瓶香被记录两次后，这里会自动出现')) +
        '</div>';
    }
    // 有参数：单个共闻群
    var p = decodeURIComponent(perfume);
    var notes = S.listNotes().filter(function (n) { return (n.perfume || '').trim() === p; })
      .sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); });
    if (!notes.length) return header('同瓶共闻', '#same-bottle') + '<div class="page">' + empty('这瓶香还没有共闻记录') + '</div>';
    var authors = [];
    notes.forEach(function (n) { if (authors.indexOf(n.author) < 0) authors.push(n.author); });
    var src = (notes[0].source || '个人调香');
    return header('同瓶共闻', '#same-bottle') + '<div class="page">' +
      '<div class="bottle card"><div class="b bname">' + esc(p) + '</div><div class="b bsrc">' + esc(src) + ' · ' + esc(authors.slice(0, 2).join('、')) + (authors.length > 2 ? ' 等' : '') + '</div><div class="b bcnt">' + authors.length + ' 人闻过 · ' + notes.length + ' 种闻见</div></div>' +
      '<div class="tip b">同一瓶香，看看别人闻见了什么——没有标准答案，只有各自的感受</div>' +
      notes.map(function (n) {
        return '<a class="rc card" href="#detail/' + esc(n.id) + '"><div class="who"><div class="ava b">' + esc(n.author.slice(0, 1)) + '</div><div class="nm b">' + esc(n.author) + '</div><span class="rcdate b">' + esc(n.date || fmtTime(n.createdAt)) + '</span></div>' +
          '<div class="rhymes">' + (n.rhymes || []).map(function (r) { return '<span class="rhyme b" style="background:' + rhymeColor(r) + '">' + esc(r) + '</span>'; }).join('') + '</div>' +
          '<div class="quote b">“' + esc(((n.stages || [])[0] || {}).text || '') + '”</div></a>';
      }).join('') + '</div>';
  }

  // ============ 搜索 ============
  function viewSearch() {
    return header('搜索', '#community') + '<div class="page">' +
      '<div class="sbox"><span>⌕</span><input id="searchInput" placeholder="搜香水 / 感官词 / 人" value="' + esc(state.searchQ) + '"></div>' +
      '<div class="filters">' + ['scent', 'perfume', 'people'].map(function (k) {
        var t = { scent: '感官词', perfume: '香水', people: '人' }[k];
        return '<a data-stype="' + k + '" class="chip ' + (state.searchType === k ? 'on' : '') + '">' + t + '</a>';
      }).join('') + '</div>' +
      '<div id="searchResults">' + (state.searchQ ? doSearch() : '<div class="hint b">试着搜「青苔」「花香」「Seren」</div>') + '</div>' +
      '</div>';
  }
  function doSearch() {
    var q = state.searchQ.toLowerCase(), notes = S.listNotes(), res = [];
    if (state.searchType === 'perfume') {
      var names = []; notes.forEach(function (n) { if (n.perfume.toLowerCase().indexOf(q) >= 0 && names.indexOf(n.perfume) < 0) names.push(n.perfume); });
      res = names.map(function (n) { return { title: n, desc: '公开手账 ' + notes.filter(function (x) { return x.perfume === n; }).length + ' 条' }; });
    } else if (state.searchType === 'people') {
      var authors = []; notes.forEach(function (n) { if (n.author.toLowerCase().indexOf(q) >= 0 && authors.indexOf(n.author) < 0) authors.push(n.author); });
      res = authors.map(function (a) { return { title: a, desc: '手账 ' + notes.filter(function (x) { return x.author === a; }).length + ' 条' }; });
    } else {
      notes.forEach(function (n) {
        (n.stages || []).forEach(function (s) {
          if (s.text.toLowerCase().indexOf(q) >= 0 || (s.materials || []).some(function (m) { return m.toLowerCase().indexOf(q) >= 0; }))
            res.push({ title: n.author + ' · ' + n.perfume, desc: '“' + s.text + '”', id: n.id });
        });
        if (n.rhymes.some(function (r) { return r.toLowerCase().indexOf(q) >= 0; }))
          res.push({ title: n.author + ' · ' + n.perfume, desc: '香韵命中：' + n.rhymes.filter(function (r) { return r.toLowerCase().indexOf(q) >= 0; }).join('、'), id: n.id });
      });
    }
    return '<div class="rt b">搜索「' + esc(state.searchQ) + '」· ' + res.length + ' 条</div>' +
      (res.length ? res.map(function (r) { return (r.id ? '<a href="#detail/' + esc(r.id) + '" class="res card">' : '<div class="res card">') + '<div class="rt2 b">' + esc(r.title) + '</div><div class="rd b">' + esc(r.desc) + '</div>' + (r.id ? '</a>' : '</div>'); }).join('') : empty('没有命中，换个词试试'));
  }

  // ============ 科普角 ============
  function viewKnowledge() {
    var kc = function (k) { return '<div class="kc card"><span class="kc-cat">' + esc(k.c) + '</span><div class="kc-title b">' + esc(k.t) + '</div><div class="kc-sum b">' + esc(k.d).replace(/\n/g, '<br>') + '</div></div>'; };
    var secs = [
      { t: '基本概念', cards: [
        { c: '术语', t: '香料 · 香基 · 香精', d:
'日用香料：用于日用化学品香精中，作为赋香、增香、和合或定香的基本组分，天然或人工合成的均可。\n' +
'香基：是一种香精，但不作为直接加香使用，而是作为香精中的一种香料使用——它有特定香气特征，或代表某种香型。\n' +
'日用香精：多种日用香料按一定配方比例调制成、具有一定香气香型并适合某种加香用途的混合物。' },
        { c: '术语', t: '香型 vs 香韵', d:
'香型（Type）：描述香精或加香制品的整体香气类型或格调——花香型、果香型、茉莉香型、东方香型。\n' +
'香韵（Note）：描述香气中带有某种韵调而非整体的特征，常用有代表性的客观实物来比拟——玫瑰香韵、木香香韵、动物香韵。\n' +
'一句话：香型是"整体是什么"，香韵是"里面带什么"。' },
        { c: '术语', t: '头香 · 体香 · 基香', d:
'头香（顶香）：嗅辨最初片刻的香气印象。起头香作用的头香剂，通常扩散能力强。\n' +
'体香：头香之后立即被嗅感、长时间保持稳定的主体香气，是香精最主要的香气特征。起体香作用的为主香剂。\n' +
'基香（尾香 / 底香）：头香与体香挥发后留下的最后香气。对应定香剂，通常为挥发性差的香料。' },
        { c: '术语', t: '调合与修饰', d:
'调合（Blend）：把几种香料混合，发出协调一致的香气——使主香剂更好发挥作用。起调和作用的称调合剂（Blender）。\n' +
'修饰（Modify）：用某种香料的香气去修饰另一种香料，使香精别具风韵。起修饰作用的称修饰剂（Modifier）。' }
      ]},
      { t: '香精的配方组成', cards: [
        { c: '配方', t: '四种成分法', d:
'主体香料（主香剂）：决定香气特征，香型与所调香精一致。例：玫瑰香精——玫瑰醇、香叶醇。\n' +
'合和剂（辅助剂）：调和主体香料的香气，使各香料混合后协调一致，香型与主香剂一致。例：芳樟醇、羟基香茅醇。\n' +
'修饰剂（变调剂）：用某种香料的香气修饰另一种，为香精增添新的香韵。\n' +
'定香剂：让香气持久稳定（对应基香）。\n' +
'此外还常增加天然香料。' },
        { c: '配方', t: '三种成分法', d:
'按挥发与呈现的先后分三段：头香香料 → 体香香料 → 基香香料。\n' +
'头香给最初印象，体香是长时间稳定的主体，基香是最后留下的余韵——正好对应记录里的"前调 / 中调 / 后调"。' }
      ]},
      { t: '香气分类', cards: [
        { c: '香调轮', t: '什么是香调轮', d:
'国际香水界通行的香调坐标系（Michael Edwards 香调轮），把所有气味放进一个环形：清新 → 花香 → 东方·琥珀 → 木质，首尾相接，相邻的族气味相近。\n' +
'四大族下分十四个亚族——\n' +
'清新族：柑橘 / 水生 / 绿叶 / 果香\n' +
'花香族：花香 / 柔花香 / 花东方\n' +
'东方·琥珀族：柔东方 / 东方 / 木东方\n' +
'木质族：木质 / 苔木（西普）/ 干木 / 馥奇\n' +
'记录时单选一个亚族，给这瓶香一个坐标。传统分类里的"西普"归入苔木亚族——界面写作"苔木（西普）"，专业体系不丢。跨族香（东方花香型、木质花香型）可加选第二族。' },
        { c: '香韵体系', t: '叶心农香气环渡：花香 + 非花香', d:
'我国调香师叶心农的香气分类法，把香气分成花香、非花香两大阵营、二十个韵。\n' +
'花香八韵 = 四正韵 + 四双韵：清、甜、鲜、幽是正韵；清甜、甜鲜、鲜幽、幽清是双韵——相邻正韵之间的过渡组合，环渡首尾相接。\n' +
'每韵有代表花：清韵 = 梅花（正），清甜韵 = 香石竹（双），甜韵 = 玫瑰（正），甜鲜韵 = 风信子（双），鲜韵 = 茉莉（正），鲜幽韵 = 紫丁香（双），幽韵 = 水仙（正），幽清韵 = 金合欢（双；桂花、紫罗兰也在其中）。\n' +
'非花香十二韵：青滋香、草香、木香、蜜甜香、脂蜡香、膏香、琥珀香、动物香、辛香、豆香、果香、酒香——从青绿一路走到暖浓。\n' +
'记录时选 1 主韵 + 最多 2 辅韵；颜色按代表花真实花色取，冷暖分半对应花香 / 非花香。' },
        { c: '香势', t: '香气强度：用阈值判断', d:
'香势亦称香气强度（Odor concentration），指香气本身的强弱程度——通过香气阈值判断，阈值越小，香势越强。\n' +
'不用背"特强 / 强 / 平 / 弱 / 微"的学术五级（"平"容易被误读成平淡），直觉分四档：浓 / 中等 / 淡 / 微弱。\n' +
'手账里它回答一个问题：隔着多远能闻到，贴肤之后有多重。' }
      ]}
    ];
    return header('闻小见 · 科普角', '#community') + '<div class="page">' +
      '<div class="khead card"><div class="kavatar b">闻</div><div><div class="b kname">闻小见</div><div class="b kdesc">官方科普</div></div></div>' +
      secs.map(function (s) {
        return '<div class="section-title b">' + esc(s.t) + '</div>' + s.cards.map(kc).join('');
      }).join('') +
      '</div>';
  }

  // ============ 通知 ============
  function viewNotifications() {
    var list = S.getNotifications();
    var ic = { like: '♥', collect: '★', comment: '💬' };
    return header('通知', '#mine') + '<div class="page">' +
      (list.length ? list.map(function (x) {
        var txt = x.type === 'comment' ? '评论了你的「' + x.perfume + '”：' + x.text
          : x.type === 'like' ? '赞了你的「' + x.perfume + '」'
          : '收藏了你的「' + x.perfume + '」';
        return '<a class="notif card" href="#detail/' + esc(x.noteId) + '"><span class="nic">' + ic[x.type] + '</span><span class="tx"><b class="b">' + esc(x.who) + '</b> ' + esc(txt) + '<small class="b">' + fmtTime(x.at) + '</small></span><span class="arw">›</span></a>';
      }).join('') : empty('还没有动静——发布手账后，别人的赞和评论会出现在这里')) +
      '</div>';
  }

  // ============ 我关注的 ============
  function viewFollowing() {
    var me = S.getMe();
    var f = S.getFollows();
    var nameOf = {}, countOf = {};
    S.listNotes().forEach(function (n) {
      nameOf[n.authorId] = n.author;
      countOf[n.authorId] = (countOf[n.authorId] || 0) + 1;
    });
    return header('我关注的', '#mine') + '<div class="page">' +
      (f.length ? f.map(function (uid) {
        var nm = nameOf[uid] || ('采集者 ' + uid.slice(-4));
        return '<div class="fg card"><div class="who"><div class="ava b">' + esc(nm.slice(0, 1)) + '</div><div class="nm b">' + esc(nm) + '</div></div>' +
          '<div class="fg-c b">手账 ' + (countOf[uid] || 0) + ' 条</div>' +
          '<button class="btn ghost" data-unfollow="' + esc(uid) + '">取消关注</button></div>';
      }).join('') : empty('还没有关注的人——在别人的手账详情页点「关注 TA」')) +
      '</div>';
  }

  // ============ 编辑资料 ============
  function viewProfile() {
    var me = S.getMe();
    return header('编辑资料', '#mine') + '<div class="page">' +
      '<div class="card form"><div class="av-up">' + (me.avatar ? '<img src="' + me.avatar + '" alt="">' : '<div class="avatar b">' + esc(me.nickname.slice(0, 1)) + '</div>') + '<label class="img-add" style="width:64px;height:64px"><span style="font-size:18px">＋</span><span>换头像</span><input type="file" id="pfAvatar" accept="image/*"></label></div><label>昵称 · 名字即账号</label><input id="pfNick" maxlength="20" value="' + esc(me.nickname) + '"><label>简介</label><input id="pfBio" maxlength="40" value="' + esc(me.bio || '') + '"><div class="hint b" style="margin:-6px 0 12px">名字全站唯一，认领后别人占不了；改名后你以前发的手账也会跟着归到新名字名下。</div><button class="btn big" id="pfSave">保存</button></div>' +
      '<div class="card form"><label>账号恢复码</label><div class="code-row"><b class="b" id="pfCode">' + esc(me.code || '——') + '</b><button class="btn ghost" id="pfCopy">复制</button></div><div class="hint b">换新手机时，在下面输入这个名字 + 恢复码，就能找回账号和你的全部手账。不想自己命名的也一样——凭恢复码就能找回。</div></div>' +
      '<div class="card form"><label>找回 / 登录已有账号</label><input id="pfLoginName" maxlength="20" placeholder="名字（记得就填，可不填）"><input id="pfLoginCode" maxlength="8" placeholder="恢复码（必填）" style="text-transform:uppercase"><button class="btn big" id="pfLogin">找回并登录</button></div>' +
      '</div>';
  }

  // ============ 事件绑定 ============
  function bind() {
    // 筛选
    document.querySelectorAll('[data-filter]').forEach(function (el) {
      el.addEventListener('click', function () {
        state.filter = this.dataset.filter;
        document.querySelectorAll('[data-filter]').forEach(function (x) { x.classList.remove('on'); });
        this.classList.add('on');
        var notes = applyFilter(S.listNotes().filter(function (n) { return !n.draft && !n.hiddenFromFeed; }));
        document.getElementById('noteList').innerHTML = notes.length ? notes.map(noteCard).join('') : empty('这个筛选下还没有手账');
        bindCards();
      });
    });
    // 搜索类型
    document.querySelectorAll('[data-stype]').forEach(function (el) {
      el.addEventListener('click', function () {
        state.searchType = this.dataset.stype; render();
      });
    });
    var si = document.getElementById('searchInput');
    if (si) {
      si.addEventListener('input', function () {
        state.searchQ = this.value;
        document.getElementById('searchResults').innerHTML = state.searchQ ? doSearch() : '<div class="hint b">试着搜「青苔」「花香」「Seren」</div>';
      });
    }
    bindCards();
    // 评论
    document.querySelectorAll('[data-act="comment"]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var inp = document.getElementById('commentInput');
        if (!inp || !inp.value.trim()) return toast('写点什么再发送');
        S.toggle('comment', this.dataset.id, inp.value.trim());
        toast('评论已发布'); render();
      });
    });
    // 删除
    document.querySelectorAll('[data-act="del"]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (!confirm('确定删除这条手账？')) return;
        S.deleteNote(this.dataset.id); toast('已删除'); render();
      });
    });
    // 导出
    document.querySelectorAll('[data-act="export"]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        toast('正在生成海报…');
        window.ExportCard && window.ExportCard.open(this.dataset.id);
      });
    });
    document.querySelectorAll('[data-act="followrow"]').forEach(function (el) {
      el.addEventListener('click', function () {
        var on = S.toggleFollow(this.dataset.id);
        toast(on ? '已关注' : '已取消关注'); render();
      });
    });
    // 资料保存
    var pav = document.getElementById('pfAvatar');
    if (pav) pav.addEventListener('change', function () {
      var f = this.files[0]; if (!f) return;
      var reader = new FileReader();
      reader.onload = function (e) {
        var img = new Image();
        img.onload = function () {
          var cv = document.createElement('canvas');
          var sc = Math.min(1, 200 / Math.max(img.width, img.height));
          cv.width = img.width * sc; cv.height = img.height * sc;
          cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
          var me = S.getMe(); me.avatar = cv.toDataURL('image/jpeg', 0.8);
          S.setMe(me); toast('头像已更新'); render();
        };
        img.src = e.target.result;
      };
      reader.readAsDataURL(f);
    });
    var ps = document.getElementById('pfSave');
    if (ps) ps.addEventListener('click', function () {
      var me = S.getMe();
      var nn = document.getElementById('pfNick').value.trim() || me.nickname;
      var bio = document.getElementById('pfBio').value.trim();
      if (nn !== me.nickname && S.accNameTaken(nn, me.id)) {
        toast('这个名字已被别人占用，换一个吧'); return;
      }
      me.nickname = nn; me.bio = bio;
      S.setMe(me); S.repairIdentity && S.repairIdentity();
      var btn = this; btn.disabled = true;
      toast('已保存 · 正在认领名字…');
      S.accRegister(me).then(function (row) {
        btn.disabled = false;
        if (row && row.code === -1) {
          // 云端刚被别人抢注：留在本页让用户改名
          toast('这个名字刚被别人认领，请换一个'); render();
          return;
        }
        if (row && row.code && me.code !== row.code) { me.code = row.code; S.setMe(me); }
        toast('已保存 · 你现在以「' + me.nickname + '」的身份发帖'); nav('mine');
      });
    });
    // 复制恢复码
    var pcp = document.getElementById('pfCopy');
    if (pcp) pcp.addEventListener('click', function () {
      var code = (document.getElementById('pfCode') || {}).textContent || '';
      function done() { toast('恢复码已复制，请妥善保存'); }
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(code).then(done, done);
      else done();
    });
    // 找回 / 登录已有账号
    var plg = document.getElementById('pfLogin');
    if (plg) plg.addEventListener('click', function () {
      var name = document.getElementById('pfLoginName').value.trim();
      var code = document.getElementById('pfLoginCode').value.trim();
      plg.disabled = true; toast('正在找回…');
      S.recoverAccount(name, code).then(function (res) {
        plg.disabled = false;
        if (res.code !== 0) { toast(res.msg || '找回失败'); return; }
        S.repairIdentity && S.repairIdentity();
        toast('已登录为「' + res.me.nickname + '」'); nav('mine');
      });
    });
    // 向导（若在此页）
    if (route === 'wizard' && window.Wizard) window.Wizard.init(state, render, toast);
  }
  function bindCards() {
    // 原位展开三段完整原文（4.5 展开逻辑底线：不摘句拼接）
    document.querySelectorAll('[data-fold]').forEach(function (el) {
      el.addEventListener('click', function () {
        var card = this.closest('.note');
        var fold = card.querySelector('.stages-fold');
        var thumb = card.querySelector('.thumb');
        var grid9 = card.querySelector('.grid9');
        var opening = fold.style.display === 'none';
        if (opening) {
          fold.style.display = '';
          if (thumb) thumb.style.display = 'none';
          if (grid9) grid9.style.display = '';
          this.textContent = '收起 ▲';
        } else {
          fold.style.display = 'none';
          if (thumb) thumb.style.display = '';
          if (grid9) grid9.style.display = 'none';
          this.textContent = '展开看完整描述 ▼';
        }
      });
    });
    // 图片点开放大
    document.querySelectorAll('[data-zoom]').forEach(function (el) {
      el.addEventListener('click', function () {
        document.getElementById('lbimg').src = this.src;
        document.getElementById('lbBtns').innerHTML = '';
        document.getElementById('lb').classList.add('on');
      });
    });
    document.querySelectorAll('[data-act="like"]').forEach(function (el) {
      el.addEventListener('click', function () { S.toggle('like', this.dataset.id); render(); });
    });
    document.querySelectorAll('[data-act="collect"]').forEach(function (el) {
      el.addEventListener('click', function () { S.toggle('collect', this.dataset.id); render(); });
    });
    document.querySelectorAll('[data-act="follow"]').forEach(function (el) {
      el.addEventListener('click', function () {
        var on = S.toggleFollow(this.dataset.id);
        toast(on ? '已关注' : '已取消关注'); render();
      });
    });
    document.querySelectorAll('[data-unfollow]').forEach(function (el) {
      el.addEventListener('click', function () { S.toggleFollow(this.dataset.unfollow); toast('已取消关注'); render(); });
    });
  }

  // 暴露给向导/导出模块（必须在 render 之前，向导视图会用 App.header/esc）
  window.App = {
    esc: esc, toast: toast, nav: nav, rhymeColor: rhymeColor, colorOfMat: colorOfMat,
    header: header,
    getState: function () { return state; }, S: S, P: P, rerender: render
  };
  render();
})();
