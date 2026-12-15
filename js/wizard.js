/* 闻见 · 六步记录向导（可真正点选/选图/存草稿/发布） */
(function () {
  'use strict';
  var S = window.Store, P = window.PALETTE;
  var A = null; // App 引用（延迟取）

  var STEPS = ['选香水', '香调轮', '香韵环', '香势', '香型轨迹', '描述与图片'];
  var FAMILIES = {
    fresh: { name: '清新', sub: [['citrus', '柑橘'], ['water', '水生'], ['green', '绿叶'], ['fruity', '果香']] },
    floral: { name: '花香', sub: [['floral', '花香'], ['soft_floral', '柔花香'], ['floral_oriental', '花东方']] },
    amber: { name: '东方·琥珀', sub: [['soft_oriental', '柔东方'], ['oriental', '东方'], ['woody_oriental', '木东方']] },
    woody: { name: '木质', sub: [['woods', '木质'], ['mossy_woods', '苔木（西普）'], ['dry_woods', '干木'], ['fougere', '馥奇']] }
  };
  var REF = {
    citrus: { n: '柑橘', d: '清新的果皮气息，明亮提神', eg: '柠檬、佛手柑、青柠' },
    water: { n: '水生', d: '水汽、海风般的清润', eg: '海盐、睡莲' },
    green: { n: '绿叶', d: '刚割过的草叶', eg: '青草、无花果叶' },
    fruity: { n: '果香', d: '明亮多汁的果实', eg: '桃子、覆盆子' },
    floral: { n: '花香', d: '复合花束', eg: '玫瑰、茉莉' },
    soft_floral: { n: '柔花香', d: '粉感柔和的花', eg: '紫罗兰、鸢尾' },
    floral_oriental: { n: '花东方', d: '花香带东方暖底', eg: '晚香玉、栀子' },
    soft_oriental: { n: '柔东方', d: '温润的香料感', eg: '琥珀、香草' },
    oriental: { n: '东方', d: '浓郁辛香树脂', eg: '檀香、乳香' },
    woody_oriental: { n: '木东方', d: '木质与东方交汇', eg: '乌木、沉香' },
    woods: { n: '木质', d: '干燥温暖的木头', eg: '雪松、檀香' },
    mossy_woods: { n: '苔木（西普）', d: '苔藓+木质的经典结构', eg: '橡苔、广藿' },
    dry_woods: { n: '干木', d: '干爽的木质', eg: '雪松、愈创木' },
    fougere: { n: '馥奇', d: '薰衣草+香豆素+苔木', eg: '薰衣草、香豆素' }
  };
  var FLORAL = ['清韵', '清甜韵', '甜韵', '甜鲜韵', '鲜韵', '鲜幽韵', '幽韵', '幽清韵'];
  var NONFLORAL = ['青滋香', '草香', '木香', '蜜甜香', '脂蜡香', '膏香', '琥珀香', '动物香', '辛香', '豆香', '果香', '酒香'];
  var ALL_RHYMES = FLORAL.concat(NONFLORAL);

  function blank() {
    return {
      id: '', perfume: '', source: '个人调香', perfumer: '', concentration: 'EDT · 10%', audience: '偏中性',
      family: '', subfamily: '', family2: '', subfamily2: '', familyLine: '', rhymes: [], rhymeMain: '', rhymeSubs: [],
      intensity: '中等', trajectoryType: 'evolving', core: '',
      stages: [{ label: '前调', materials: '', text: '' }, { label: '中调', materials: '', text: '' }, { label: '后调', materials: '', text: '' }],
      images: [], coverIndex: 0, noteDate: new Date().toISOString().slice(0, 10), visibility: 'public', draft: false
    };
  }

  function view(state) {
    A = window.App;
    var editId = (window.location.hash.split('?edit=')[1] || '');
    if (!state.wizard || state.wizard._editId !== editId) {
      if (editId) {
        var n = S.getNote(editId);
        var w = n ? Object.assign(blank(), n, {
          rhymeMain: n.rhymes[0] || '', rhymeSubs: n.rhymes.slice(1),
          stages: (n.stages || []).map(function (s) { return { label: s.label, materials: (s.materials || []).join('、'), text: s.text }; }),
          _editId: editId
        }) : blank();
        state.wizard = w;
      } else state.wizard = Object.assign(blank(), { _editId: '' });
    }
    var w = state.wizard, idx = w._step || 0;
    return A.header(idx === 0 ? '写记录' : STEPS[idx], '#record') +
      '<div class="page wizard">' +
        '<div class="wiz-steps">' + STEPS.map(function (s, i) { return '<i class="' + (i === idx ? 'on' : i < idx ? 'done' : '') + '">' + (i + 1) + '</i>'; }).join('') + '</div>' +
        '<div class="wiz-title b">第 ' + (idx + 1) + ' 步 · ' + STEPS[idx] + '</div>' +
        stepContent(w, idx) +
        '<div class="wiz-nav"><a class="btn ghost" href="#" id="wPrev">' + (idx === 0 ? '取消' : '← 上一步') + '</a>' +
          '<a class="btn" id="wNext">' + (idx === 5 ? '完成并发布' : '下一步 →') + '</a></div>' +
        '<button class="btn ghost" id="wSave" style="width:100%;margin-top:12px">存草稿，稍后继续</button>' +
      '</div>';
  }

  function stepContent(w, idx) {
    if (idx === 0) return step0(w);
    if (idx === 1) return step1(w);
    if (idx === 2) return step2(w);
    if (idx === 3) return step3(w);
    if (idx === 4) return step4(w);
    return step5(w);
  }

  // 第1步 选香水
  function step0(w) {
    var CONC = ['Parfum · 香精', 'EDP · 浓香水', 'EDT · 淡香水', 'EDC · 古龙水'];
    var AUD = ['偏中性', '偏女性', '偏男性'];
    return '<div class="wiz-tip b">把这次闻的香记下来——名字、来源、调香师</div>' +
      '<div class="form">' +
        '<label>香水名 *</label><input id="f_perfume" maxlength="30" placeholder="如：花香西普" value="' + esc(w.perfume) + '">' +
        '<label>来源</label><input id="f_source" maxlength="20" placeholder="个人调香 / 品牌名" value="' + esc(w.source) + '">' +
        '<label>调香师</label><input id="f_perfumer" maxlength="20" placeholder="可留空" value="' + esc(w.perfumer) + '">' +
        '<label>浓度</label><div class="opt-grid">' + CONC.map(function (x) {
          return '<span class="opt ' + (w.concentration === x ? 'sel' : '') + '" data-conc="' + x + '">' + x + '</span>';
        }).join('') + '</div>' +
        '<label>适合人群</label><div class="opt-grid">' + AUD.map(function (x) {
          return '<span class="opt ' + (w.audience === x ? 'sel' : '') + '" data-aud="' + x + '">' + x + '</span>';
        }).join('') + '</div>' +
      '</div>';
  }
  // 第2步 香调轮（主亚族单选；可跨族再点一个次亚族 → 组合型如"东方花香型/木质花香型"）
  function pickbarHTML(w) {
    var f = FAMILIES[w.family], sub = REF[w.subfamily];
    if (!w.subfamily) return '<div class="pickbar"><span class="pb-l">已选香调</span><span class="pb-v" style="color:#888780">还没选——点下面任意亚族</span></div>';
    if (w.family2) {
      var f2 = FAMILIES[w.family2];
      return '<div class="pickbar"><span class="pb-l">已选香调</span><span class="pb-v b">' + (f ? f.name : esc(w.family)) + (f2 ? f2.name : esc(w.family2)) + '型</span></div>';
    }
    return '<div class="pickbar"><span class="pb-l">已选香调</span><span class="pb-v b">' + (f ? f.name : '') + ' · ' + (sub ? sub.n : esc(w.subfamily)) + '</span></div>';
  }
  function step1(w) {
    return '<div class="wiz-tip b">先点最贴近的亚族；跨族香（如东方花香型、木质花香型）可再点第二个族的亚族</div>' +
      '<div id="pickbarBox">' + pickbarHTML(w) + '</div>' +
      Object.keys(FAMILIES).map(function (k) {
        var f = FAMILIES[k];
        return '<div class="card"><div class="b" style="font-size:18px;margin-bottom:8px">' + f.name + '</div><div class="opt-grid">' +
          f.sub.map(function (s) {
            var cls = w.subfamily === s[0] ? 'sel' : w.subfamily2 === s[0] ? 'sub' : '';
            return '<span class="opt ' + cls + '" data-fam="' + k + '" data-sub="' + s[0] + '">' + s[1] + '</span>';
          }).join('') + '</div></div>';
      }).join('') +
      '<div id="refBox">' + (w.subfamily ? refCard(w.subfamily) : '<div class="refcard b">点一个亚族，这里会告诉你它是什么气味、代表物和常见例子。</div>') + '</div>';
  }
  function refCard(k) {
    var r = REF[k];
    if (!r) return '';
    return '<div class="refcard"><b>' + r.n + '</b>' + r.d + '<br><span style="color:#BA7517">典型代表物：' + r.eg + '</span></div>';
  }
  // 第3步 香韵
  function step2(w) {
    function opts(list) {
      return list.map(function (r) {
        var cls = w.rhymeMain === r ? 'main' : w.rhymeSubs.indexOf(r) >= 0 ? 'sub' : '';
        return '<span class="opt ' + cls + '" data-rhyme="' + r + '" style="background:' + (P.ALL_RHYME[r] || '#eee') + '">' + r + '</span>';
      }).join('');
    }
    return '<div class="wiz-tip b">点第 1 个设为主韵（绿框），再点最多 2 个辅韵（橙框）；再点一次取消</div>' +
      '<div class="card"><div class="b" style="margin-bottom:8px;color:#5F5E5A">花香八韵（冷柔粉白系）</div><div class="opt-grid">' + opts(FLORAL) + '</div>' +
      '<div class="b" style="margin:16px 0 8px;color:#5F5E5A">非花香十二韵（暖绿黄橙棕）</div><div class="opt-grid">' + opts(NONFLORAL) + '</div></div>' +
      '<div class="refcard b">当前：主韵 <span style="color:#0F6E56">' + (w.rhymeMain || '未选') + '</span>　辅韵 ' + (w.rhymeSubs.join('、') || '无') + '</div>';
  }
  // 第4步 香势
  function step3(w) {
    return '<div class="wiz-tip b">香势是"有多强"——用直觉词就好</div><div class="card"><div class="opt-grid">' +
      ['浓', '中等', '淡', '微弱'].map(function (x) { return '<span class="opt ' + (w.intensity === x ? 'sel' : '') + '" data-intensity="' + x + '">' + x + '</span>'; }).join('') +
      '</div></div><div class="refcard b">浓 / 中等 / 淡 / 微弱——不用记"特强/强/平/弱/微"那套学术术语。</div>';
  }
  // 第5步 香型轨迹
  function step4(w) {
    return '<div class="wiz-tip b">线性＝从头到尾一个味道；有变化＝前中后三段</div><div class="card"><div class="opt-grid">' +
      '<span class="opt ' + (w.trajectoryType === 'evolving' ? 'sel' : '') + '" data-traj="evolving">有变化（前中后三段）</span>' +
      '<span class="opt ' + (w.trajectoryType === 'linear' ? 'sel' : '') + '" data-traj="linear">线性（始终如一）</span></div>' +
      (w.trajectoryType === 'linear' ? '<label style="margin-top:14px;display:block">整体印象 / 核心气味</label><input id="f_core" class="form-core" maxlength="100" placeholder="如：始终如一的龙涎酮木质" value="' + esc(w.core || '') + '" style="width:100%;border:1px solid #D3D1C7;border-radius:10px;padding:10px;margin-top:6px">' : '') +
      '</div><div class="refcard b">不记录时间——那是嗅觉体验，不是数据。</div>';
  }
  // 第6步 描述与图片
  function step5(w) {
    var stages = w.trajectoryType === 'linear'
      ? '<div class="stage-input"><div class="lb">整体描述</div><textarea id="f_stage_text_0" rows="3" placeholder="这一段闻见，用你自己的话写">' + esc(w.stages[0].text) + '</textarea><div style="font-size:12px;color:#888780">代表物（用、隔开，可选）</div><input id="f_stage_mat_0" value="' + esc(w.stages[0].materials) + '" placeholder="如：柠檬、玫瑰、广藿"></div>'
      : w.stages.map(function (s, i) {
          return '<div class="stage-input"><div class="lb">' + s.label + '</div>' +
            '<textarea id="f_stage_text_' + i + '" rows="2" placeholder="这一部分闻到了什么">' + esc(s.text) + '</textarea>' +
            '<div style="font-size:12px;color:#888780">代表物（用、隔开，可选）</div>' +
            '<input id="f_stage_mat_' + i + '" value="' + esc(s.materials) + '" placeholder="如：柑橘、玫瑰、广藿"></div>';
        }).join('');
    return '<div class="wiz-tip b">写下你闻到的（原文照写就好），再选几张图</div>' +
      '<div class="card">' + stages +
        '<div style="font-size:14px;color:#5F5E5A;margin-top:14px">配图（点「设为主」指定主图）</div>' +
        '<div class="img-pick" id="imgPick">' + w.images.map(function (src, i) {
          return '<div class="cell ' + (w.coverIndex === i ? 'main' : '') + '"><img src="' + src + '" alt=""><button class="set-main" data-main="' + i + '">' + (w.coverIndex === i ? '主图' : '设为主') + '</button></div>';
        }).join('') +
        '<label class="img-add"><span style="font-size:24px">＋</span><span>加图片</span><input type="file" id="f_img" accept="image/*" multiple></label></div>' +
      '</div>' +
      '<div class="form"><label class="b">谁可以看</label><div class="opt-grid">' +
        '<span class="opt ' + (w.visibility === 'public' ? 'sel' : '') + '" data-vis="public">公开 · 大家可见</span>' +
        '<span class="opt ' + (w.visibility === 'private' ? 'sel' : '') + '" data-vis="private">私密 · 只给自己看</span></div></div>';
  }

  function esc(s) { return window.App.esc(s); }

  // 初始化事件
  function init(state, render, toast) {
    A = window.App;
    var w = state.wizard, idx = w._step || 0;

    function collect() {
      var g = function (id) { var el = document.getElementById(id); return el ? el.value.trim() : ''; };
      if (idx === 0) {
        w.perfume = g('f_perfume'); w.source = g('f_source'); w.perfumer = g('f_perfumer');
        // 浓度/人群由点选写入（data-conc / data-aud）
      }
      if (idx === 4 && w.trajectoryType === 'linear') w.core = g('f_core');
      if (idx === 5) {
        var count = w.trajectoryType === 'linear' ? 1 : 3;
        for (var i = 0; i < count; i++) {
          var t = g('f_stage_text_' + i), m = g('f_stage_mat_' + i);
          if (t) w.stages[i].text = t;
          if (m) w.stages[i].materials = m;
        }
      }
    }

    // 上一步
    var prev = document.getElementById('wPrev');
    if (prev) prev.addEventListener('click', function (e) {
      e.preventDefault(); collect();
      if (idx === 0) { if (confirm('放弃这次记录？')) { state.wizard = null; A.nav('record'); } return; }
      w._step = idx - 1; render();
    });

    // 下一步 / 发布
    var next = document.getElementById('wNext');
    if (next) next.addEventListener('click', function () {
      collect();
      if (idx === 0 && !w.perfume) return toast('先给这瓶香起个名字');
      if (idx === 1 && !w.subfamily) return toast('选一个香调亚族');
      if (idx === 2 && !w.rhymeMain) return toast('至少选一个主韵');
      if (idx === 5) {
        var hasText = w.stages.some(function (s) { return s.text; }) || w.core;
        if (!hasText) return toast('写一句你闻到的吧');
        // 组装最终对象
        var fam = REF[w.subfamily];
        if (w.family2) {
          w.familyLine = (FAMILIES[w.family] ? FAMILIES[w.family].name : '') + (FAMILIES[w.family2] ? FAMILIES[w.family2].name : '') + '型';
        } else {
          w.familyLine = (FAMILIES[w.family] ? FAMILIES[w.family].name : '') + ' · ' + (fam ? fam.n : (w.subfamily || ''));
        }
        w.rhymes = [w.rhymeMain].concat(w.rhymeSubs).filter(Boolean);
        w.stages = w.stages.map(function (s) {
          return { label: s.label, materials: s.materials ? s.materials.split(/[、,，]/).map(function (x) { return x.trim(); }).filter(Boolean) : [], text: s.text };
        });
        // 线性香＝始终如一，没有前中后段——只留一段且不带阶段标签（否则会错误显示"前调"）
        if (w.trajectoryType === 'linear') {
          w.stages = [{ label: '', materials: w.stages[0].materials, text: w.stages[0].text || w.core }];
        }
        w.date = new Date().toLocaleDateString('zh-CN', { month: 'long', day: 'numeric' });
        w.author = w.author || S.getMe().nickname;
        w.authorId = w.authorId || S.getMe().id;
        w.createdAt = w.createdAt || Date.now();
        w.draft = false;
        var r = S.saveNote(w);
        if (r.code === 0) { state.wizard = null; toast('已发布到社区'); A.nav('community'); }
        else toast('发布失败：' + r.msg);
        return;
      }
      w._step = idx + 1; render();
    });

    // 存草稿
    var sv = document.getElementById('wSave');
    if (sv) sv.addEventListener('click', function () {
      collect(); w.draft = true;
      w.rhymes = [w.rhymeMain].concat(w.rhymeSubs).filter(Boolean);
      w.stages = w.stages.map(function (s) { return { label: s.label, materials: s.materials ? s.materials.split(/[、,，]/).map(function (x) { return x.trim(); }).filter(Boolean) : [], text: s.text }; });
      w.createdAt = w.createdAt || Date.now();
      w.date = w.date || new Date().toLocaleDateString('zh-CN', { month: 'long', day: 'numeric' });
      S.saveNote(w); state.wizard = null; toast('已存草稿'); A.nav('drafts');
    });

    // 香调轮亚族点选：主(绿框)/次(橙框,需跨族)/取消；同族点击=替换主
    document.querySelectorAll('[data-sub]').forEach(function (el) {
      el.addEventListener('click', function () {
        var sub = this.dataset.sub, fam = this.dataset.fam;
        if (w.subfamily === sub) {
          // 取消主选；有次选则次升主
          if (w.subfamily2) { w.subfamily = w.subfamily2; w.family = w.family2; }
          else { w.subfamily = ''; w.family = ''; }
          w.subfamily2 = ''; w.family2 = '';
        } else if (w.subfamily2 === sub) {
          w.subfamily2 = ''; w.family2 = '';
        } else if (!w.subfamily) {
          w.subfamily = sub; w.family = fam;
        } else if (fam === w.family) {
          w.subfamily = sub; w.family = fam;
        } else {
          w.subfamily2 = sub; w.family2 = fam;
        }
        document.querySelectorAll('[data-sub]').forEach(function (x) {
          x.classList.remove('sel'); x.classList.remove('sub');
          if (x.dataset.sub === w.subfamily) x.classList.add('sel');
          else if (x.dataset.sub === w.subfamily2) x.classList.add('sub');
        });
        document.getElementById('refBox').innerHTML = refCard(sub);
        document.getElementById('pickbarBox').innerHTML = pickbarHTML(w);
      });
    });

    // 香韵点选
    document.querySelectorAll('[data-rhyme]').forEach(function (el) {
      el.addEventListener('click', function () {
        var r = this.dataset.rhyme;
        if (w.rhymeMain === r) { w.rhymeMain = ''; }
        else if (w.rhymeSubs.indexOf(r) >= 0) { w.rhymeSubs = w.rhymeSubs.filter(function (x) { return x !== r; }); }
        else if (!w.rhymeMain) { w.rhymeMain = r; }
        else if (w.rhymeSubs.length < 2) { w.rhymeSubs.push(r); }
        else return toast('最多 2 个辅韵');
        render();
      });
    });

    // 香势
    document.querySelectorAll('[data-intensity]').forEach(function (el) {
      el.addEventListener('click', function () { w.intensity = this.dataset.intensity; render(); });
    });
    // 浓度 / 适合人群（第1步点选，单选不重渲染以保留输入框文字）
    document.querySelectorAll('[data-conc]').forEach(function (el) {
      el.addEventListener('click', function () {
        w.concentration = this.dataset.conc;
        document.querySelectorAll('[data-conc]').forEach(function (x) { x.classList.remove('sel'); });
        this.classList.add('sel');
      });
    });
    document.querySelectorAll('[data-aud]').forEach(function (el) {
      el.addEventListener('click', function () {
        w.audience = this.dataset.aud;
        document.querySelectorAll('[data-aud]').forEach(function (x) { x.classList.remove('sel'); });
        this.classList.add('sel');
      });
    });
    // 轨迹
    document.querySelectorAll('[data-traj]').forEach(function (el) {
      el.addEventListener('click', function () { collect(); w.trajectoryType = this.dataset.traj; render(); });
    });
    // 可见性
    document.querySelectorAll('[data-vis]').forEach(function (el) {
      el.addEventListener('click', function () {
        w.visibility = this.dataset.vis;
        document.querySelectorAll('[data-vis]').forEach(function (x) { x.classList.remove('sel'); });
        this.classList.add('sel');
      });
    });
    // 设主图
    document.querySelectorAll('[data-main]').forEach(function (el) {
      el.addEventListener('click', function () { w.coverIndex = parseInt(this.dataset.main); render(); });
    });
    // 选图
    var fi = document.getElementById('f_img');
    if (fi) fi.addEventListener('change', function () {
      var files = Array.prototype.slice.call(this.files).slice(0, 9 - w.images.length);
      var left = files.length;
      if (!left) return;
      files.forEach(function (f) {
        var reader = new FileReader();
        reader.onload = function (e) {
          // 压缩到最大边 1000，避免 localStorage 爆
          var img = new Image();
          img.onload = function () {
            var c = document.createElement('canvas');
            var scale = Math.min(1, 1000 / Math.max(img.width, img.height));
            c.width = img.width * scale; c.height = img.height * scale;
            c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
            w.images.push(c.toDataURL('image/jpeg', 0.72));
            if (--left === 0) render();
          };
          img.src = e.target.result;
        };
        reader.readAsDataURL(f);
      });
    });
  }

  window.Wizard = { view: view, init: init };
})();
