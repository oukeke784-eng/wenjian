/* 闻见 · 导出成图（canvas 按《杂志版_最终定稿.html》敲定参数绘制 1080×1440）
 * 玻璃：膜与字分两层——上缘80%渐变柔化只作用玻璃膜、字始终清晰；blur8px/饱和1.1/颗粒.35/透明.14
 * 剪贴：白边4px→12、胶带40×13(→120×39,左右虚线边)、shadow、c1 48%/68% c2 39%/30% c3 39%/32%、scaleY(1.1)
 * 品牌：闻见 · No.{code}；导出前选 4 张 + 点「主」设主图
 */
(function () {
  'use strict';
  var S = window.Store, P = window.PALETTE;
  var W = 1080, H = 1440;
  var K = 3; // 定稿卡片 360px 宽 → 海报 1080，比例 3×

  function loadImg(src) {
    return new Promise(function (res, rej) {
      var im = new Image();
      im.onload = function () { res(im); };
      im.onerror = rej;
      im.src = src;
    });
  }
  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function drawCover(ctx, x, y, w, h, im) {
    if (!im) { ctx.fillStyle = '#E6E3C8'; ctx.fillRect(x, y, w, h); return; }
    var r = Math.max(w / im.width, h / im.height);
    var dw = im.width * r, dh = im.height * r;
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.filter = 'saturate(.85) contrast(.9) sepia(.08)';
    ctx.drawImage(im, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
    ctx.filter = 'none';
    ctx.restore();
  }
  function wrapText(ctx, text, x, y, maxW, lineH, maxLines) {
    var chars = String(text).split(''), line = '', lines = [], n = 0;
    for (var i = 0; i < chars.length; i++) {
      var test = line + chars[i];
      if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = chars[i]; if (++n >= maxLines - 1) break; }
      else line = test;
    }
    if (line) lines.push(line);
    lines.forEach(function (l, i) { ctx.fillText(l, x, y + i * lineH); });
    return lines.length;
  }
  // 带字距的标题（letter-spacing 逐字符）
  function spacedText(ctx, text, x, y, spacing) {
    var cx = x;
    for (var i = 0; i < text.length; i++) {
      ctx.fillText(text[i], cx, y);
      cx += ctx.measureText(text[i]).width + spacing;
    }
  }
  // 噪点 tile（feTurbulence 观感：随机灰度）
  function grainTile() {
    var c = document.createElement('canvas'); c.width = 240; c.height = 240;
    var g = c.getContext('2d');
    var d = g.createImageData(240, 240);
    for (var i = 0; i < d.data.length; i += 4) {
      var v = 90 + Math.floor(Math.random() * 130);
      d.data[i] = v; d.data[i + 1] = v; d.data[i + 2] = v; d.data[i + 3] = 255;
    }
    g.putImageData(d, 0, 0);
    return c;
  }

  // ===== 玻璃（膜与字分两层，敲定参数）=====
  function drawGlass(mainCtx, coverImg, heroH) {
    var glassH = Math.round(58 * K * (W / (360 * K)) * K / K); // 58px 卡片 → 174
    glassH = 174;
    var tmp = document.createElement('canvas');
    tmp.width = W; tmp.height = glassH;
    var g = tmp.getContext('2d');
    // ① 主图对应条带，模糊8px + 饱和1.1（8px 为卡片尺度，×K）
    if (coverImg) {
      g.save();
      g.filter = 'blur(' + (8 * K) + 'px) saturate(1.1)';
      var r = Math.max(W / coverImg.width, heroH / coverImg.height);
      var dw = coverImg.width * r, dh = coverImg.height * r;
      var dx = (W - dw) / 2, dy = heroH - glassH + (heroH - dh) / 2;
      g.drawImage(coverImg, dx, dy, dw, dh);
      g.restore();
    } else {
      g.fillStyle = '#E6E3C8'; g.fillRect(0, 0, W, glassH);
    }
    // ② 白膜 .14
    g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(0, 0, W, glassH);
    // ③ 颗粒 .35（overlay）
    var tile = grainTile();
    g.save();
    g.globalAlpha = 0.35;
    g.globalCompositeOperation = 'overlay';
    var pat = g.createPattern(tile, 'repeat');
    g.fillStyle = pat; g.fillRect(0, 0, W, glassH);
    g.restore();
    // ④ 上缘柔化：80% 渐变 mask（transparent 0% → #000 80%）——只作用玻璃层
    g.save();
    g.globalCompositeOperation = 'destination-in';
    var mg = g.createLinearGradient(0, 0, 0, glassH);
    mg.addColorStop(0, 'rgba(0,0,0,0)');
    mg.addColorStop(0.8, 'rgba(0,0,0,1)');
    mg.addColorStop(1, 'rgba(0,0,0,1)');
    g.fillStyle = mg; g.fillRect(0, 0, W, glassH);
    g.restore();
    // ⑤ 膜层画回主画布（字层稍后单独画，保证清晰）
    mainCtx.drawImage(tmp, 0, heroH - glassH);
    return glassH;
  }
  // ===== 胶带（40×13 → 120×39，左右虚线边，top -6→-18）=====
  function drawTape(ctx, cx, topY) {
    var tw = 40 * K, th = 13 * K, x = cx - tw / 2, y = topY;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.06)'; ctx.shadowBlur = 2 * K; ctx.shadowOffsetY = 1 * K;
    ctx.fillStyle = 'rgba(238,230,205,.72)';
    ctx.fillRect(x, y, tw, th);
    ctx.shadowColor = 'transparent';
    // 左右虚线边
    ctx.strokeStyle = 'rgba(43,43,43,.14)';
    ctx.lineWidth = 1 * K;
    ctx.setLineDash([4 * K, 4 * K]);
    ctx.beginPath(); ctx.moveTo(x + 1, y); ctx.lineTo(x + 1, y + th);
    ctx.moveTo(x + tw - 1, y); ctx.lineTo(x + tw - 1, y + th);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  function open(id) {
    var n = S.getNote(id);
    if (!n) { window.App.toast('手账不存在'); return; }
    var imgs = n.images || [];
    if (!imgs.length) {
      // 无图：直接生成（纸底+色带排版）
      var fontsReady = fontsLoad();
      window.App.toast('正在生成海报…');
      fontsReady.then(function () { draw(n, null, []); });
      return;
    }
    openPicker(n, imgs);
  }
  function fontsLoad() {
    if (document.fonts && document.fonts.ready && document.fonts.load) {
      return Promise.all([
        document.fonts.load("90px 'WenKai'"),
        document.fonts.load("38px 'WenKai'"),
        document.fonts.ready
      ]).catch(function () {});
    }
    return Promise.resolve();
  }

  // ===== 选图器：选 4 张 + 点「主」设主图（敲定流程）=====
  function openPicker(n, imgs) {
    var lb = document.getElementById('lb');
    var lbimg = document.getElementById('lbimg');
    var btns = document.getElementById('lbBtns');
    var cover = Math.max(0, Math.min(n.coverIndex || 0, imgs.length - 1));
    var sel = [cover];
    for (var i = 0; i < imgs.length && sel.length < 4; i++) { if (i !== cover) sel.push(i); }
    lbimg.style.display = 'none';
    lb.classList.add('on');
    function render() {
      var h = '<div class="pk-box"><div class="pk-title b">选 4 张 · 点「主」设主图（主图叠标题，其余贴下面）</div><div class="pk-grid">';
      imgs.forEach(function (src, i) {
        var at = sel.indexOf(i), isMain = sel[0] === i;
        h += '<div class="pk-cell ' + (at >= 0 ? 'sel' : '') + '" data-i="' + i + '">' +
          '<img src="' + src + '" alt="">' +
          (at >= 0 ? '<span class="pk-no">' + (at + 1) + '</span>' : '') +
          (isMain ? '<span class="pk-main b">主</span>' : '') +
          (isMain ? '' : '<span class="pk-set b" data-main="' + i + '">设为主</span>') +
          '</div>';
      });
      h += '</div><div class="pk-acts"><button class="btn" id="pkGo">生成海报</button><button class="btn ghost" id="pkCancel">取消</button></div></div>';
      btns.innerHTML = h;
      btns.querySelectorAll('.pk-cell').forEach(function (cell) {
        cell.addEventListener('click', function (e) {
          if (e.target && e.target.classList.contains('pk-set')) return;
          var i = parseInt(cell.dataset.i, 10);
          var at = sel.indexOf(i);
          if (at === 0) { sel.shift(); if (!sel.length) sel = [i]; }
          else if (at > 0) { sel.splice(at, 1); }
          else if (sel.length >= 4) { sel.splice(3, 1); sel.push(i); }
          else { sel.push(i); }
          render();
        });
      });
      btns.querySelectorAll('.pk-set').forEach(function (b) {
        b.addEventListener('click', function (e) {
          e.stopPropagation();
          var i = parseInt(b.dataset.main, 10);
          var at = sel.indexOf(i);
          if (at > 0) sel.splice(at, 1);
          if (sel[0] !== i) sel.unshift(i);
          sel = sel.slice(0, 4);
          render();
        });
      });
      btns.querySelector('#pkCancel').addEventListener('click', close);
      btns.querySelector('#pkGo').addEventListener('click', function () {
        var coverI = sel[0];
        var others = sel.slice(1).filter(function (i) { return i !== coverI; }).slice(0, 3);
        window.App.toast('正在生成海报…');
        var fontsReady = fontsLoad();
        fontsReady.then(function () {
          var jobs = [];
          jobs.push(loadImg(imgs[coverI]).catch(function () { return null; }));
          others.forEach(function (i) { jobs.push(loadImg(imgs[i]).catch(function () { return null; })); });
          return Promise.all(jobs);
        }).then(function (loaded) {
          close();
          draw(n, loaded[0], loaded.slice(1));
        });
      });
    }
    function close() { lb.classList.remove('on'); lbimg.style.display = ''; btns.innerHTML = ''; }
    render();
  }

  function draw(n, coverImg, cutImgs) {
    var c = document.createElement('canvas');
    c.width = W; c.height = H;
    var ctx = c.getContext('2d');

    // 纸纹底
    ctx.fillStyle = '#FDF3E1'; ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 0.04;
    for (var i = 0; i < 220; i++) {
      ctx.fillStyle = i % 2 ? '#BA7517' : '#2b2b2b';
      ctx.fillRect(Math.random() * W, Math.random() * H, 2, 2);
    }
    ctx.globalAlpha = 1;

    // === 顶部主图 42% ===
    var heroH = 605;
    drawCover(ctx, 0, 0, W, heroH, coverImg);
    var g = ctx.createLinearGradient(0, 0, 0, heroH);
    g.addColorStop(0, 'rgba(0,0,0,.16)'); g.addColorStop(.35, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.5)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, heroH);

    // 品牌行：闻见 · No.{编号}
    ctx.fillStyle = '#fff';
    ctx.font = "34px 'WenKai','STKaiti','KaiTi',serif";
    ctx.textAlign = 'right';
    ctx.fillText('闻见 · No.' + (n.code || '001'), W - 48, 76);
    ctx.textAlign = 'left';

    // === 玻璃（膜与字分两层，敲定参数）===
    drawGlass(ctx, coverImg, heroH);
    // 字层：清晰、带字距、阴影（敲定 30px/2px 字距/阴影 0 1px 3px → ×3）
    ctx.fillStyle = '#fff';
    ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 3 * K; ctx.shadowOffsetY = 1 * K;
    ctx.font = "90px 'WenKai','STKaiti','KaiTi',serif";
    spacedText(ctx, n.perfume || '未命名', 48, heroH - 30, 2 * K);
    ctx.shadowColor = 'transparent';

    // === 下面 3 张剪贴（cutzone 26%，权威百分比布局）===
    var czY = heroH, czH = Math.round(H * 0.26);
    function slot(pct) {
      // pct: {w,h} + 锚点：l=左缘%, t=顶缘%, r=右边距%, b=下边距%
      var w = Math.round(W * pct.w / 100), h = Math.round(czH * pct.h / 100);
      var x = pct.r != null ? Math.round(W * (100 - pct.r) / 100) - w : Math.round(W * pct.l / 100);
      var y = pct.b != null ? czY + Math.round(czH * (100 - pct.b) / 100) - h : czY + Math.round(czH * pct.t / 100);
      return { x: x, y: y, w: w, h: h };
    }
    var slots = [
      Object.assign(slot({ w: 48, h: 68, l: 4, t: 16 }), { rot: -2 }),
      Object.assign(slot({ w: 39, h: 30, r: 5, t: 15 }), { rot: 2 }),
      Object.assign(slot({ w: 39, h: 32, r: 5, b: 12 }), { rot: -1 })
    ];
    slots.forEach(function (s, i) {
      var im = cutImgs[i] || coverImg;
      ctx.save();
      ctx.translate(s.x + s.w / 2, s.y + s.h / 2);
      ctx.rotate(s.rot * Math.PI / 180);
      ctx.scale(1, 1.1);
      // 白边 4px→12 + shadow 0 2px 6px→0 6px 18px
      ctx.fillStyle = '#fff';
      ctx.shadowColor = 'rgba(0,0,0,.14)'; ctx.shadowBlur = 6 * K; ctx.shadowOffsetY = 2 * K;
      rr(ctx, -s.w / 2 - 4 * K, -s.h / 2 - 4 * K, s.w + 8 * K, s.h + 8 * K, 3);
      ctx.fill();
      ctx.shadowColor = 'transparent';
      drawCover(ctx, -s.w / 2, -s.h / 2, s.w, s.h, im);
      // 胶带（敲定：40×13→120×39，top -6→-18，左右虚线边）
      drawTape(ctx, 0, -s.h / 2 - 18);
      ctx.restore();
    });

    // === 文字区 ===
    var ty = czY + czH + 24;
    var raw = (n.stages || []).map(function (s) { return s.text; }).filter(Boolean).join(' ');
    ctx.fillStyle = '#2b2b2b';
    ctx.font = "38px 'WenKai','STKaiti','KaiTi',serif";
    wrapText(ctx, raw, 56, ty + 34, W - 112, 54, 4);

    // 五标签
    var tagY = ty + 250;
    var tags = [n.rhymeMain || (n.rhymes[0] || ''), n.rhymes[1] || '', n.rhymes[2] || '', '香势 ' + (n.intensity || ''), n.trajectoryType === 'linear' ? '线性香' : '有变化'].filter(Boolean);
    var tx = 56;
    ctx.font = "26px 'WenKai','STKaiti','KaiTi',serif";
    tags.forEach(function (t) {
      var w = ctx.measureText(t).width + 30;
      if (tx + w > W - 56) { tx = 56; tagY += 46; }
      ctx.fillStyle = 'rgba(255,255,255,.6)';
      rr(ctx, tx, tagY - 26, w, 42, 8); ctx.fill();
      ctx.strokeStyle = 'rgba(43,43,43,.14)'; ctx.lineWidth = 1;
      rr(ctx, tx, tagY - 26, w, 42, 8); ctx.stroke();
      ctx.fillStyle = '#2b2b2b'; ctx.fillText(t, tx + 15, tagY + 3);
      tx += w + 12;
    });

    // === 署名一横行 ===
    var footY = H - 70;
    ctx.strokeStyle = 'rgba(43,43,43,.18)';
    ctx.beginPath(); ctx.moveTo(56, footY - 34); ctx.lineTo(W - 56, footY - 34); ctx.stroke();
    ctx.fillStyle = '#5F5E5A'; ctx.font = "24px 'WenKai','STKaiti','KaiTi',serif";
    ctx.fillText((n.familyLine || '') + ' ｜ 香势 ' + (n.intensity || ''), 56, footY);
    ctx.textAlign = 'right';
    ctx.fillText('调香师：' + (n.perfumer || n.author || ''), W - 56, footY);
    ctx.textAlign = 'left';

    showPreview(c, n);
  }

  function showPreview(canvas, n) {
    document.getElementById('lb').classList.add('on');
    var img = document.getElementById('lbimg');
    img.style.display = '';
    img.src = canvas.toDataURL('image/png');
    var btns = document.getElementById('lbBtns');
    btns.innerHTML = '<button class="btn" id="dlBtn">保存到相册 / 下载 PNG</button>';
    document.getElementById('dlBtn').addEventListener('click', function () {
      var a = document.createElement('a');
      a.download = '闻见_海报_' + (n.perfume || '') + '.png'; a.href = canvas.toDataURL('image/png');
      a.click(); window.App.toast('已开始下载');
    });
  }

  window.ExportCard = { open: open };
})();
