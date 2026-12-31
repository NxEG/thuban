/* ثُعبان — إعادة بناء عربية كاملة للعبة أفعى مفتوحة المصدر (MIT).
   الفكرة والبنية العامة من patorjk/JavaScript-Snake؛ الكود مكتوب من جديد، بدون نسخ.
   لا طلبات شبكة ولا مكتبات خارجية. */
(function () {
  'use strict';

  var COLS = 24, ROWS = 24, CELL = 25;           /* 600×600 */
  var SPEEDS = [150, 135, 122, 110, 100, 92, 85, 78, 72, 66];
  var K_BEST = 'thuban-best', K_THEME = 'thuban-theme';

  var cv = document.getElementById('board');
  var ctx = cv.getContext('2d');
  var el = {
    score: document.getElementById('score'),
    best: document.getElementById('best'),
    level: document.getElementById('level'),
    overlay: document.getElementById('overlay'),
    ovTitle: document.getElementById('ov-title'),
    ovSub: document.getElementById('ov-sub'),
    start: document.getElementById('start'),
    pause: document.getElementById('pause'),
    restart: document.getElementById('restart'),
    theme: document.getElementById('theme'),
    ico: document.getElementById('theme-ico'),
    pads: Array.prototype.slice.call(document.querySelectorAll('.pad-btn'))
  };

  var state = 'ready';          /* ready | playing | paused | over */
  var snake = [], dir = { x: 1, y: 0 }, nextDir = null, food = { x: 0, y: 0 };
  var score = 0, level = 1, timer = null, best = 0;

  function ar(n) { return String(n).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.charAt(Number(d)); }); }

  function readBest() {
    try { var v = parseInt(localStorage.getItem(K_BEST), 10); return isFinite(v) && v > 0 ? v : 0; }
    catch (e) { console.warn('تعذّر قراءة أفضل نتيجة:', e); return 0; }
  }
  function writeBest(v) {
    try { localStorage.setItem(K_BEST, String(v)); } catch (e) { console.warn('تعذّر حفظ أفضل نتيجة:', e); }
  }

  function colors() {
    var cs = getComputedStyle(document.body);
    var g = function (n, d) { var v = cs.getPropertyValue(n).trim(); return v || d; };
    return {
      bg: g('--bg', '#eef3f4'), card: g('--card', '#ffffff'), line: g('--line', '#cfdbe0'),
      ink: g('--ink', '#0d222b'), body: g('--accent', '#0f6b52')
    };
  }

  function reset() {
    var cx = Math.floor(COLS / 2), cy = Math.floor(ROWS / 2);
    snake = [{ x: cx, y: cy }, { x: cx - 1, y: cy }, { x: cx - 2, y: cy }, { x: cx - 3, y: cy }];
    dir = { x: 1, y: 0 }; nextDir = null;
    score = 0; level = 1;
    placeFood();
    paint();
  }

  function placeFood() {
    var free = [];
    for (var y = 0; y < ROWS; y++) for (var x = 0; x < COLS; x++) {
      var hit = snake.some(function (s) { return s.x === x && s.y === y; });
      if (!hit) free.push({ x: x, y: y });
    }
    if (!free.length) { food = { x: -1, y: -1 }; return; }
    food = free[Math.floor(Math.random() * free.length)];
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function paint() {
    var c = colors();
    ctx.fillStyle = c.bg;
    ctx.fillRect(0, 0, cv.width, cv.height);
    /* شبكة خفيفة */
    ctx.strokeStyle = c.line; ctx.globalAlpha = 0.45; ctx.lineWidth = 1;
    for (var i = 1; i < COLS; i++) {
      ctx.beginPath(); ctx.moveTo(i * CELL, 0); ctx.lineTo(i * CELL, cv.height); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i * CELL); ctx.lineTo(cv.width, i * CELL); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    /* النقطة */
    if (food.x >= 0) {
      ctx.fillStyle = '#E05A5A';
      ctx.beginPath();
      ctx.arc(food.x * CELL + CELL / 2, food.y * CELL + CELL / 2, CELL * 0.34, 0, Math.PI * 2);
      ctx.fill();
    }
    /* الجسم */
    snake.forEach(function (s, i) {
      ctx.fillStyle = i === 0 ? '#C9A227' : c.body;
      roundRect(s.x * CELL + 2, s.y * CELL + 2, CELL - 4, CELL - 4, 6);
      ctx.fill();
    });
    /* عين على الراس */
    var h = snake[0];
    if (h) {
      ctx.fillStyle = '#0d222b';
      var ex = h.x * CELL + CELL / 2 + dir.x * 4, ey = h.y * CELL + CELL / 2 + dir.y * 4;
      ctx.beginPath(); ctx.arc(ex - dir.y * 4, ey - dir.x * 4, 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(ex + dir.y * 4, ey + dir.x * 4, 2.2, 0, Math.PI * 2); ctx.fill();
    }
  }

  function hud() {
    el.score.textContent = ar(score);
    el.level.textContent = ar(level);
    el.best.textContent = ar(best);
  }

  function overlay(title, sub, label) {
    el.ovTitle.textContent = title;
    el.ovSub.textContent = sub;
    el.start.textContent = label;
    el.overlay.classList.remove('hide');
  }
  function hideOverlay() { el.overlay.classList.add('hide'); }

  function speed() { return SPEEDS[Math.min(SPEEDS.length - 1, level - 1)]; }

  function tick() {
    if (nextDir && !(nextDir.x === -dir.x && nextDir.y === -dir.y)) dir = nextDir;
    nextDir = null;
    var head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
    if (head.x < 0 || head.y < 0 || head.x >= COLS || head.y >= ROWS ||
        snake.some(function (s) { return s.x === head.x && s.y === head.y; })) {
      return gameOver();
    }
    snake.unshift(head);
    if (head.x === food.x && head.y === food.y) {
      score += 10;
      var nl = 1 + Math.floor(score / 50);
      if (nl !== level) { level = nl; restartTimer(); }
      placeFood();
      hud();
      if (!placeFoodFree()) return win();
    } else {
      snake.pop();
    }
    paint();
  }

  function placeFoodFree() { return food.x >= 0; }

  function win() {
    stop();
    state = 'over';
    if (score > best) { best = score; writeBest(best); }
    hud();
    overlay('خلصت الملعب!', 'نتيجتك ' + ar(score) + ' نقط — أعلى نتيجة ' + ar(best), 'العب تانى');
  }

  function gameOver() {
    stop();
    state = 'over';
    if (score > best) { best = score; writeBest(best); }
    hud();
    paint();
    overlay('خلصت الجولة', 'نتيجتك ' + ar(score) + ' نقط — أعلى نتيجة ' + ar(best), 'العب تانى');
  }

  function restartTimer() {
    if (timer) clearInterval(timer);
    timer = setInterval(tick, speed());
  }
  function stop() { if (timer) { clearInterval(timer); timer = null; } }

  function start() {
    if (state === 'over' || state === 'ready') reset();
    state = 'playing';
    hideOverlay();
    hud();
    restartTimer();
  }

  function pause() {
    if (state === 'playing') {
      stop(); state = 'paused';
      overlay('متوقّف', 'اضغط «كمّل» لما تكون جاهز', 'كمّل');
    } else if (state === 'paused') {
      state = 'playing'; hideOverlay(); restartTimer();
    }
  }

  function turn(nd) {
    var map = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
    var d = map[nd];
    if (!d) return;
    if (state === 'ready' || state === 'over') start();
    if (d.x === -dir.x && d.y === -dir.y) return;   /* مش بيلف على نفسه */
    nextDir = d;
  }

  /* ---------- أحداث ---------- */
  el.start.addEventListener('click', function () { (state === 'paused') ? pause() : start(); });
  el.pause.addEventListener('click', pause);
  el.restart.addEventListener('click', function () { stop(); state = 'ready'; reset(); hud(); overlay('جاهز؟', 'حرّك بالسهام أو باسحب على الملعب', 'ابدأ اللعب'); });

  document.addEventListener('keydown', function (e) {
    var k = e.key;
    if (k === 'ArrowUp' || k === 'w' || k === 'W') { turn('up'); e.preventDefault(); }
    else if (k === 'ArrowDown' || k === 's' || k === 'S') { turn('down'); e.preventDefault(); }
    else if (k === 'ArrowLeft' || k === 'a' || k === 'A') { turn('left'); e.preventDefault(); }
    else if (k === 'ArrowRight' || k === 'd' || k === 'D') { turn('right'); e.preventDefault(); }
    else if (k === ' ' || k === 'p' || k === 'P') { pause(); e.preventDefault(); }
  });

  el.pads.forEach(function (b) {
    b.addEventListener('click', function () { turn(b.getAttribute('data-dir')); });
  });

  /* السحب على الملعب */
  var sx = 0, sy = 0, tracking = false;
  cv.addEventListener('touchstart', function (e) {
    var t = e.changedTouches[0]; sx = t.clientX; sy = t.clientY; tracking = true;
  }, { passive: true });
  cv.addEventListener('touchend', function (e) {
    if (!tracking) return;
    tracking = false;
    var t = e.changedTouches[0];
    var dx = t.clientX - sx, dy = t.clientY - sy;
    if (Math.abs(dx) < 24 && Math.abs(dy) < 24) { if (state === 'ready' || state === 'over') start(); return; }
    if (Math.abs(dx) > Math.abs(dy)) turn(dx > 0 ? 'right' : 'left');
    else turn(dy > 0 ? 'down' : 'up');
  }, { passive: true });

  /* الوضع الليلي */
  function paintTheme() {
    var dark = document.documentElement.dataset.theme === 'dark';
    el.ico.textContent = dark ? '☀' : '◐';
    el.theme.setAttribute('aria-pressed', dark ? 'true' : 'false');
  }
  el.theme.addEventListener('click', function () {
    var dark = document.documentElement.dataset.theme === 'dark';
    var next = dark ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem(K_THEME, next); } catch (e) { console.warn('تعذّر حفظ الوضع:', e); }
    paintTheme(); paint();
  });

  /* ---------- بداية ---------- */
  best = readBest();
  paintTheme();
  reset();
  hud();
  paint();

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function (e) { console.warn('تعذّر تسجيل عامل الخدمة:', e); });
    });
  }
})();
