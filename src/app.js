/* ferzin · дело № 01 — логика страницы v2
   Зависимости (вендорятся из D:\DesignWebStack): GSAP + ScrollTrigger + SplitText + Flip +
   DrawSVGPlugin + Observer, Lenis, Three.js. Без GSAP страница остаётся рабочей. */
(function(){
  'use strict';

  var root = document.documentElement;
  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var fine = !!(window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches);
  var hasGsap = !!window.gsap;
  var gsapReady = !!(window.gsap && window.ScrollTrigger);
  var MEDIA = (window.FERZIN_MEDIA && typeof window.FERZIN_MEDIA === 'object') ? window.FERZIN_MEDIA : {};
  if (gsapReady) root.classList.add('gsap-on');

  var GROUPS = [
    ['umnik', 'Умник 2025'],
    ['whitebird', 'Whitebird'],
    ['ble', 'BLE-сниффер'],
    ['mind', 'Mind as SYSTEM'],
    ['yookassa', 'ЮKassa'],
    ['advance', 'Advance'],
    ['kamaz', 'КАМАЗ / производство'],
    ['certs', 'Документы'],
    ['me', 'Личное']
  ];

  // Копирование произвольного текста (с запасным путём для старых браузеров)
  function legacyCopyText(text){
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch(e) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }
  function copyText(text, cb){
    if (navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function(){ cb(true); }, function(){ cb(legacyCopyText(text)); });
    } else {
      cb(legacyCopyText(text));
    }
  }

  /* ================= Тема оформления ================= */
  var themeBtns = Array.prototype.slice.call(document.querySelectorAll('[data-theme-btn]'));
  var THEMES = ['dark', 'light', 'retro'];
  var THEME_COLORS = { dark: '#0b0d10', light: '#f2f0ea', retro: '#040b07' };
  function setTheme(name, persist){
    if (THEMES.indexOf(name) === -1) name = 'dark';
    root.setAttribute('data-theme', name);
    themeBtns.forEach(function(b){
      b.setAttribute('aria-pressed', String(b.getAttribute('data-theme-btn') === name));
    });
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', THEME_COLORS[name]);
    if (persist) { try { localStorage.setItem('ferzin-theme', name); } catch(e){} }
  }
  var savedTheme = null;
  try { savedTheme = localStorage.getItem('ferzin-theme'); } catch(e){}
  setTheme(savedTheme || 'dark', false);
  themeBtns.forEach(function(b){
    b.addEventListener('click', function(){ setTheme(b.getAttribute('data-theme-btn'), true); });
  });

  /* ================= Медиа: слоты и лишние файлы ================= */
  function mediaList(group){
    return Array.isArray(MEDIA[group]) ? MEDIA[group] : [];
  }
  function slotCount(group){
    var seen = {};
    Array.prototype.slice.call(document.querySelectorAll('[data-slot^="' + group + ':"]')).forEach(function(el){
      var idx = el.getAttribute('data-slot').split(':')[1];
      if (/^\d+$/.test(idx || '')) seen[idx] = true;
    });
    return Object.keys(seen).length;
  }
  // Файлы блока «ещё»: помеченные extra или лежащие за пределами числа слотов
  function mediaExtras(group){
    var slots = slotCount(group);
    return mediaList(group).filter(function(file, i){
      return !!file && (file.extra || i >= slots);
    });
  }
  function makeImg(file, alt){
    var img = document.createElement('img');
    img.className = 'media-img';
    img.alt = alt || '';
    var src = file.src || file;
    // Встроенные data:URL уже лежат в документе — лениво их грузить бессмысленно
    img.loading = (typeof src === 'string' && src.indexOf('data:') === 0) ? 'eager' : 'lazy';
    img.decoding = 'async';
    img.src = src;
    return img;
  }

  // Заполняем слоты: если файл для слота есть — рисуем картинку поверх заглушки
  Array.prototype.slice.call(document.querySelectorAll('[data-slot]')).forEach(function(item){
    var parts = item.getAttribute('data-slot').split(':');
    var group = parts[0], idx = parseInt(parts[1], 10);
    if (isNaN(idx)) return;
    var file = mediaList(group)[idx];
    if (!file || file.extra) return;
    var box = item.querySelector('.media-box');
    if (!box) return;
    var cap = item.querySelector('.cap-text');
    box.appendChild(makeImg(file, cap ? cap.textContent.trim() : ''));
    item.classList.add('has-media');
  });

  // Файлы сверх числа слотов попадают в блок [data-extra="группа"]
  GROUPS.forEach(function(g){
    var holder = document.querySelector('[data-extra="' + g[0] + '"]');
    if (!holder) return;
    mediaExtras(g[0]).forEach(function(file, i){
      var label = file.cap || file.name;
      var fig = document.createElement('figure');
      fig.className = 'media-item media-item--extra';
      fig.setAttribute('data-kind', g[0] === 'certs' ? 'cert' : 'photo');
      fig.setAttribute('data-slot', g[0] + ':extra-' + i);
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'media-open';
      btn.setAttribute('aria-haspopup', 'dialog');
      btn.setAttribute('aria-label', 'Открыть: ' + label);
      var box = document.createElement('span');
      box.className = 'media-box';
      // Фото в «ещё»: подложка-амбиент из того же кадра (размывается в CSS) — вместо серых полей по краям
      if (g[0] !== 'certs' && file.src) box.style.setProperty('--bg', 'url("' + file.src + '")');
      box.appendChild(makeImg(file, label));
      btn.appendChild(box);
      var cap = document.createElement('figcaption');
      var num = document.createElement('span');
      num.className = 'cap-num';
      num.textContent = 'файл';
      var txt = document.createElement('span');
      txt.className = 'cap-text';
      txt.textContent = label;
      cap.appendChild(num); cap.appendChild(txt);
      fig.appendChild(btn); fig.appendChild(cap);
      holder.appendChild(fig);
    });
  });

  // Если в галерее есть настоящие медиа — пустые слоты-заглушки прячем до их заполнения
  Array.prototype.slice.call(document.querySelectorAll('.gallery')).forEach(function(g){
    if (g.querySelector(':scope > .slide.has-media')) g.classList.add('has-media-any');
  });

  /* ================= Лайтбокс: фото и документы ================= */
  var lb = document.getElementById('lightbox');
  var lbPanel = lb ? lb.querySelector('.lb-panel') : null;
  var lbStage = document.getElementById('lbStage');
  var lbTitle = document.getElementById('lbTitle');
  var lbKicker = document.getElementById('lbKicker');
  var lbNote = document.getElementById('lbNote');
  var lbClose = document.getElementById('lbClose');
  var lastFocus = null;
  var lbTiltBound = false;
  var lbGen = 0;

  function mediaInfo(item){
    var kind = item.getAttribute('data-kind') || 'photo';
    var cap = item.querySelector('.cap-text');
    var img = item.querySelector('img.media-img');
    var slotT = item.querySelector('.slot-t');
    var slot = item.getAttribute('data-slot') || '';
    var group = slot.split(':')[0] || '';
    return {
      kind: kind,
      group: group,
      title: cap ? cap.textContent.trim() : (img ? img.alt : 'Медиа'),
      src: img ? img.getAttribute('src') : null,
      alt: img ? img.alt : (slotT ? slotT.textContent.trim() : '')
    };
  }

  function openLightbox(item, trigger){
    if (!lb) return;
    lbGen++;
    if (hasGsap) {
      gsap.killTweensOf(lbPanel);
      gsap.set(lbPanel, { clearProps: 'opacity,transform' });
    }
    lastFocus = trigger || item.querySelector('.media-open');
    var info = mediaInfo(item);
    lbKicker.textContent = info.kind === 'cert' ? 'документ · допуск' : 'фото из дела';
    lbTitle.textContent = info.title;
    lbStage.innerHTML = '';
    lbStage.className = 'lb-stage';
    if (info.src) {
      var img = document.createElement('img');
      img.src = info.src;
      img.alt = info.alt || info.title;
      img.className = 'lb-img';
      lbStage.appendChild(img);
      lbNote.textContent = info.kind === 'cert'
        ? 'Документ показан как есть, без ретуши.'
        : 'Кадр из папки assets/media/' + (info.group || '…') + '/.';
    } else {
      lbStage.classList.add('is-empty');
      var empty = document.createElement('div');
      empty.className = 'lb-empty';
      var h = document.createElement('strong');
      h.textContent = 'Слот пока пустой';
      var p = document.createElement('p');
      p.textContent = 'Сюда встанет: ' + info.title + '.';
      var code = document.createElement('code');
      code.textContent = 'assets/media/' + (info.group || '…') + '/';
      empty.appendChild(h); empty.appendChild(p); empty.appendChild(code);
      lbStage.appendChild(empty);
      lbNote.textContent = 'Положи файл в папку и запусти node tools/media-scan.cjs — слот заполнится сам.';
    }

    var state = null;
    if (hasGsap && window.Flip && !reduce) {
      try {
        var box = (trigger && trigger.querySelector('.media-box')) || (trigger && trigger.closest ? trigger.closest('.media-box') : null) || item.querySelector('.media-box') || trigger;
        if (box) state = Flip.getState(box);
      } catch(e){ state = null; }
    }

    lb.hidden = false;
    lb.setAttribute('aria-hidden', 'false');
    document.body.classList.add('lb-open');
    lbStage.classList.add('is-open');
    if (lbClose) lbClose.focus();

    if (state && window.Flip) {
      try {
        Flip.from(state, {
          targets: lbStage,
          duration: 0.55,
          ease: 'power3.inOut',
          absolute: true,
          scale: true,
          simple: true,
          onComplete: function(){ gsap.set(lbStage, { clearProps: 'all' }); }
        });
      } catch(e){}
    }

    if (!lbTiltBound && fine && !reduce && hasGsap && lbPanel) {
      lbTiltBound = true;
      lbPanel.addEventListener('pointermove', function(e){
        if (lb.hidden) return;
        var r = lbPanel.getBoundingClientRect();
        var rx = ((e.clientY - r.top) / r.height - 0.5) * -4;
        var ry = ((e.clientX - r.left) / r.width - 0.5) * 4;
        gsap.to(lbStage, { rotationX: rx, rotationY: ry, transformPerspective: 1400, duration: 0.45, ease: 'power2.out', overwrite: 'auto' });
      });
      lbPanel.addEventListener('pointerleave', function(){
        gsap.to(lbStage, { rotationX: 0, rotationY: 0, duration: 0.5, ease: 'power2.out', overwrite: 'auto' });
      });
    }
  }

  function closeLightbox(){
    if (!lb || lb.hidden) return;
    var gen = ++lbGen;
    // Диалог убираем из дерева доступности сразу, не дожидаясь анимации
    lb.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('lb-open');
    var finish = function(){
      if (gen !== lbGen) return; // за это время лайтбокс успели открыть заново
      lb.hidden = true;
      lbStage.innerHTML = '';
      lbStage.className = 'lb-stage';
      if (hasGsap) gsap.set(lbPanel, { clearProps: 'opacity,transform' });
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    };
    if (hasGsap && !reduce && lbPanel) {
      gsap.to(lbPanel, { opacity: 0, scale: 0.97, duration: 0.2, ease: 'power2.in', onComplete: finish });
    } else {
      finish();
    }
  }

  if (lb) {
    lb.addEventListener('click', function(e){
      if (e.target === lb || (e.target.closest && e.target.closest('[data-lb-close]'))) closeLightbox();
    });
    if (lbClose) lbClose.addEventListener('click', closeLightbox);
    document.addEventListener('keydown', function(e){
      if (lb.hidden) return;
      if (e.key === 'Escape' || e.key === 'Esc') { e.preventDefault(); closeLightbox(); }
      else if (e.key === 'Tab') { e.preventDefault(); if (lbClose) lbClose.focus(); }
    });
    document.addEventListener('click', function(e){
      var btn = e.target && e.target.closest ? e.target.closest('.media-open') : null;
      if (!btn) return;
      if (lb.contains(btn)) return;
      var item = btn.closest('.media-item');
      if (item) openLightbox(item, btn);
    });
  }

  /* ================= Появление секций ================= */
  var revealEls = Array.prototype.slice.call(document.querySelectorAll('.reveal'));
  if (revealEls.length) {
    if (!('IntersectionObserver' in window) || reduce) {
      revealEls.forEach(function(el){ el.classList.add('in'); });
    } else {
      var io = new IntersectionObserver(function(entries){
        entries.forEach(function(en){
          if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
        });
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
      revealEls.forEach(function(el, i){
        el.style.transitionDelay = ((i % 4) * 55) + 'ms';
        io.observe(el);
      });
    }
  }

  /* ================= Счётчики метрик ================= */
  function runCounter(el){
    var target = parseInt(el.getAttribute('data-count'), 10);
    if (isNaN(target) || reduce) { el.textContent = String(target); return; }
    var start = null, dur = 1100;
    function tick(ts){
      if (start === null) start = ts;
      var p = Math.min(1, (ts - start) / dur);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = String(Math.round(target * eased));
      if (p < 1) window.requestAnimationFrame(tick);
    }
    window.requestAnimationFrame(tick);
  }
  var counters = Array.prototype.slice.call(document.querySelectorAll('[data-count]'));
  if (counters.length && 'IntersectionObserver' in window) {
    var cio = new IntersectionObserver(function(entries){
      entries.forEach(function(en){
        if (en.isIntersecting) { cio.unobserve(en.target); runCounter(en.target); }
      });
    }, { threshold: 0.5 });
    counters.forEach(function(el){ cio.observe(el); });
  }

  /* ================= Вайб-метр ================= */
  var range = document.getElementById('vibeRange');
  var out = document.getElementById('vibeOut');
  var hint = document.getElementById('vibeHint');
  if (range && out && hint) {
    var MODES = [
      { max: 20, name: 'чистая инженерия', hint: 'Тут всё по расчёту: допуски, тесты, документация. Скучно, зато не падает.' },
      { max: 40, name: 'инженерный фундамент', hint: 'Инженерия с ускорителем: ИИ пишет рутину, я проверяю.' },
      { max: 60, name: 'рабочий режим', hint: 'Рабочий режим: вкус, скорость и код, который не стыдно открыть через полгода.' },
      { max: 80, name: 'вайб-режим', hint: 'Вайб-режим: прототип за вечер, красиво и нагло.' },
      { max: 100, name: 'чистый вайб', hint: 'Чистый вайб: кидаю идею — получаю демо. Потом допиливаем напильником.' }
    ];
    var updateVibe = function(){
      var v = Number(range.value);
      range.style.setProperty('--p', v + '%');
      var mode = MODES[MODES.length - 1];
      for (var i = 0; i < MODES.length; i++) {
        if (v <= MODES[i].max) { mode = MODES[i]; break; }
      }
      out.textContent = v + ' · ' + mode.name;
      hint.textContent = mode.hint;
    };
    range.addEventListener('input', updateVibe);
    updateVibe();
  }

  /* ================= Терминал в hero ================= */
  var term = document.getElementById('termBody');
  if (term) {
    var TERM_LINES = [
      { t: '$ cat ferzin.txt', c: 'c' },
      { t: 'цех → ЧПУ → роботы → код', c: '' },
      { t: '2 года в разработке', c: 'm' },
      { t: 'беру: боты, сервисы, дашборды', c: '' },
      { t: 'статус: на связи', c: 'c' }
    ];
    var renderAll = function(){
      term.textContent = '';
      TERM_LINES.forEach(function(l){
        var s = document.createElement('span');
        s.className = l.c;
        s.textContent = l.t + '\n';
        term.appendChild(s);
      });
    };
    if (reduce || !window.requestAnimationFrame) {
      renderAll();
    } else {
      (function(){
        var li = 0, ci = 0, cur = null;
        var cursor = document.createElement('span');
        cursor.className = 't-cursor';
        cursor.textContent = '▌';
        function step(){
          if (li >= TERM_LINES.length) {
            if (cursor.parentNode) cursor.parentNode.removeChild(cursor);
            return;
          }
          if (!cur) {
            cur = document.createElement('span');
            cur.className = TERM_LINES[li].c;
            term.appendChild(cur);
            term.appendChild(cursor);
          }
          var text = TERM_LINES[li].t;
          ci++;
          cur.textContent = text.slice(0, ci);
          if (ci >= text.length) {
            cur.textContent = text + '\n';
            li++; ci = 0; cur = null;
            window.setTimeout(step, 240);
          } else {
            window.setTimeout(step, 20 + Math.random() * 34);
          }
        }
        window.setTimeout(step, 320);
      })();
    }
  }

  /* ================= Интерактив схем ================= */
  // BLE: сырые байты / разбор
  var bleBtns = Array.prototype.slice.call(document.querySelectorAll('[data-ble-btn]'));
  var bleNote = document.getElementById('bleNote');
  bleBtns.forEach(function(btn){
    btn.addEventListener('click', function(){
      var mode = btn.getAttribute('data-ble-btn');
      Array.prototype.slice.call(document.querySelectorAll('[data-ble]')).forEach(function(g){
        g.classList.toggle('is-off', g.getAttribute('data-ble') !== mode);
      });
      bleBtns.forEach(function(b){ b.setAttribute('aria-pressed', String(b === btn)); });
      if (bleNote) {
        bleNote.textContent = mode === 'raw'
          ? 'Как пришло из эфира: сырые байты без пояснений.'
          : 'Тот же пакет, разобранный по полям: имя, RSSI, UUID.';
      }
    });
  });

  // Mind as SYSTEM: узлы
  var mindBtns = Array.prototype.slice.call(document.querySelectorAll('.mind-btn'));
  var mindNote = document.getElementById('mindNote');
  mindBtns.forEach(function(btn){
    btn.addEventListener('click', function(){
      var node = btn.getAttribute('data-node');
      Array.prototype.slice.call(document.querySelectorAll('.mind-node')).forEach(function(g){
        g.classList.toggle('is-on', g.getAttribute('data-node') === node);
      });
      mindBtns.forEach(function(b){ b.setAttribute('aria-pressed', String(b === btn)); });
      if (mindNote) mindNote.textContent = btn.getAttribute('data-text') || '';
    });
  });

  /* ================= Токен в схеме ЮKassa: бесконечная анимация только в зоне видимости ================= */
  if ('IntersectionObserver' in window && !reduce) {
    var payIo = new IntersectionObserver(function(entries){
      entries.forEach(function(en){ en.target.classList.toggle('is-off', !en.isIntersecting); });
    }, { rootMargin: '80px 0px' });
    Array.prototype.slice.call(document.querySelectorAll('.pay-token')).forEach(function(el){ payIo.observe(el); });
  }

  /* ================= Мини-консоль ================= */
  var cliOut = document.getElementById('cliOut');
  var cliForm = document.getElementById('cmdForm');
  var cliInput = document.getElementById('cmdInput');
  if (cliOut && cliForm && cliInput) {
    var print = function(text, cls){
      var line = document.createElement('div');
      line.className = 'cli-line' + (cls ? ' ' + cls : '');
      line.textContent = text;
      cliOut.appendChild(line);
      cliOut.scrollTop = cliOut.scrollHeight;
    };
    var pad = function(s, n){ s = String(s); while (s.length < n) s += ' '; return s; };

    var COMMANDS = {
      help: function(){
        print('whoami    — кто я и что делаю');
        print('stack     — чем собираю');
        print('cases     — что собрал');
        print('media     — что лежит в галереях, а что ещё ждёт фото');
        print('certs     — документы');
        print('me        — личное: фото, привычки, планы');
        print('price     — ставка и условия');
        if (window.FerzinPath && window.FerzinPath.doneCount() === window.FerzinPath.total) {
          print('path      — путь пройден: штампы и XP');
        }
        print('contact   — как со мной связаться');
        print('vibe      — показать уровень вайба');
        print('clear     — стереть всё');
      },
      whoami: function(){
        print('ferzin — vibe-кодер', 'ok');
        print('2 года в коде. До этого: цех → ЧПУ → роботы → руководство проектами.');
        print('Берусь за ботов, сервисы и дашборды. Обычно за пару дней.');
      },
      stack: function(){
        print('frontend   TypeScript · React · Next.js · Tailwind CSS');
        print('backend    Python · FastAPI · Node.js · PostgreSQL');
        print('ai/vibe    LLM-агенты · промпт-инжиниринг · Cursor · Claude Code');
        print('hardware   C/C++ · Bluetooth LE · робототехника · ЧПУ');
      },
      cases: function(){
        print('[1] Умник 2025 — робот, который предупреждает о поломке');
        print('[2] Whitebird — нашёл баг в криптоплатформе');
        print('[3] BLE-сниффер — свой инструмент для Bluetooth');
        print('[4] Mind as SYSTEM — авторский проект');
        print('[5] ЮKassa — платёжка для B2B на хакатоне');
        print('[6] Advance — 1000 знаков π меньше чем за 2 часа');
        print('Подробности — в разделе «Паспорта изделий».', 'dim');
      },
      media: function(){
        var totalSlots = 0, totalFiles = 0;
        GROUPS.forEach(function(g){
          if (g[0] === 'certs') return;
          var slots = slotCount(g[0]);
          var files = mediaList(g[0]).filter(function(f, i){ return !!f && !f.extra && i < slots; }).length;
          totalSlots += slots; totalFiles += files;
          print(pad(g[0], 11) + ' слотов ' + slots + ' · файлов ' + files + (files ? '' : ' — ждёт фото'), files ? 'ok' : 'dim');
        });
        print('Итого без документов: ' + totalFiles + ' из ' + totalSlots + ' слотов заполнено.');
        print('Положить файлы в assets/media/<slug>/ и запустить node tools/media-scan.cjs.', 'dim');
      },
      certs: function(){
        var titles = ['Диплом гранта «Умник 2025»', 'Диплом школы «Advance»', 'Письмо от Whitebird'];
        var list = mediaList('certs');
        print('документы:', 'ok');
        titles.forEach(function(t, i){
          var has = !!list[i];
          print('  certs:' + i + '  ' + t + ' — ' + (has ? 'на месте (' + list[i].name + ')' : 'ждёт файл'), has ? '' : 'dim');
        });
        var extraCount = mediaExtras('certs').length;
        if (extraCount) print('  ещё файлов в папке certs: ' + extraCount, 'dim');
      },
      me: function(){
        print('личное — в разделе «Личное»: фото, привычки, планы.', 'ok');
        print('коротко: инженер, который пересел за код и не бросил железо.');
        print('слоты под фото: assets/media/me/');
      },
      price: function(){
        print('ставка: 1 500 ₽/час', 'ok');
        print('объём и сроки согласуем до старта: называю, сколько займёт.');
        print('первые 20 минут разбора задачи — бесплатно.');
        print('telegram @ferzon_club · почта f.ilyaspb@yandex.ru');
      },
      path: function(cmdText){
        var P = window.FerzinPath;
        if (!P) { print('путь не загрузился — обнови страницу.', 'dim'); return; }
        if (/reset|сброс/i.test(cmdText || '')) {
          P.reset();
          print('путь сброшен: 0 из ' + P.total + ' станций, 0 XP.', 'ok');
          return;
        }
        var done = P.doneCount();
        if (done < P.total) {
          print('путь ещё не пройден: ' + done + ' из ' + P.total + ' станций. Раздел «Путь» ждёт.', 'dim');
          return;
        }
        print('путь пройден: ' + P.total + ' из ' + P.total + ' · ' + P.totalXp + ' XP', 'ok');
        P.data.forEach(function(st){ print('  ' + st.num + ' ' + st.title + ' — ' + st.achievement.stamp); });
        print('дело закрыто. штамп поставлен.');
      },
      contact: function(){
        print('telegram @ferzon_club  — https://t.me/ferzon_club', 'ok');
        print('почта    f.ilyaspb@yandex.ru');
        print('github   https://github.com/mariamiwant-stack');
      },
      hire: function(){ COMMANDS.contact(); },
      vibe: function(){
        var score = 88 + Math.floor(Math.random() * 12);
        print('вайб: ' + score + '/100', 'ok');
        print('инженерия 60% · вкус 40% · скорость сборки 100%');
      },
      clear: function(){ cliOut.textContent = ''; }
    };

    var run = function(raw){
      var cmd = String(raw || '').trim();
      if (!cmd) return;
      print('ferzin@dev:~$ ' + cmd, 'cmd');
      var key = cmd.toLowerCase().replace(/^\/+/, '').split(/\s+/)[0];
      if (Object.prototype.hasOwnProperty.call(COMMANDS, key)) {
        COMMANDS[key](cmd);
      } else if (key === 'sudo' || key === 'rm') {
        print('хорошая попытка. Удалять тут нечего — это статичная страница.', 'dim');
      } else {
        print('не знаю такой команды: «' + cmd + '». Введи help.', 'dim');
      }
      print('');
    };

    print('ferzin-cli 1.0 — демо-консоль. Ничего не сломаешь.', 'dim');
    print('help — список команд. Или жми на кнопки под консолью.', 'dim');
    print('');

    var submitCmd = function(){
      run(cliInput.value);
      cliInput.value = '';
      if (fine) cliInput.focus();
    };
    cliForm.addEventListener('submit', function(e){ e.preventDefault(); submitCmd(); });
    cliInput.addEventListener('keydown', function(e){
      if (e.key === 'Enter') { e.preventDefault(); submitCmd(); }
    });
    Array.prototype.slice.call(document.querySelectorAll('[data-cmd]')).forEach(function(btn){
      btn.addEventListener('click', function(){ run(btn.getAttribute('data-cmd')); });
    });
  }

  /* ================= Копирование почты ================= */
  var copyBtn = document.getElementById('copyMail');
  var copyNote = document.getElementById('copyNote');
  if (copyBtn && copyNote) {
    var EMAIL = 'f.ilyaspb@yandex.ru';
    var legacyCopy = function(){
      var ta = document.createElement('textarea');
      ta.value = EMAIL;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch(e) { ok = false; }
      document.body.removeChild(ta);
      return ok;
    };
    var done = function(ok){
      copyNote.textContent = ok
        ? 'Почта скопирована: ' + EMAIL
        : 'Не удалось скопировать автоматически — выдели адрес выше и нажми Ctrl+C.';
    };
    copyBtn.addEventListener('click', function(){
      if (navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext) {
        navigator.clipboard.writeText(EMAIL).then(function(){ done(true); }, function(){ done(legacyCopy()); });
      } else {
        done(legacyCopy());
      }
    });
  }

  /* ================= Резюме PDF ================= */
  if (window.FERZIN_RESUME_PDF) {
    Array.prototype.slice.call(document.querySelectorAll('[data-resume]')).forEach(function(a){
      a.setAttribute('href', window.FERZIN_RESUME_PDF);
    });
  }

  /* ================= Форма заявки ================= */
  var leadForm = document.getElementById('leadForm');
  if (leadForm) {
    var fName = document.getElementById('fName');
    var fContact = document.getElementById('fContact');
    var fTask = document.getElementById('fTask');
    var formHint = document.getElementById('formHint');
    var formResult = document.getElementById('formResult');
    var formText = document.getElementById('formText');
    var sendMail = document.getElementById('sendMail');
    var leadCopyNote = document.getElementById('leadCopyNote');
    var copyLead = document.getElementById('copyLead');

    var markInvalid = function(el, bad){
      if (!el) return;
      if (bad) el.setAttribute('aria-invalid', 'true');
      else el.removeAttribute('aria-invalid');
    };
    var submitLead = function(){
      var bad = [];
      if (!fName || !fName.value.trim()) bad.push(fName);
      if (!fContact || !fContact.value.trim()) bad.push(fContact);
      if (!fTask || !fTask.value.trim()) bad.push(fTask);
      [fName, fContact, fTask].forEach(function(el){ markInvalid(el, bad.indexOf(el) !== -1); });
      if (bad.length) {
        if (formHint) formHint.textContent = 'Заполни три поля: имя, контакт и что нужно собрать.';
        if (formResult) { formResult.hidden = true; formResult.setAttribute('aria-hidden', 'true'); }
        if (bad[0]) bad[0].focus();
        return;
      }
      var text = 'Привет! Меня зовут ' + fName.value.trim() + '.\n' +
                 'Связь: ' + fContact.value.trim() + '\n' +
                 'Задача: ' + fTask.value.trim();
      if (formText) formText.value = text;
      if (sendMail) {
        sendMail.setAttribute('href', 'mailto:f.ilyaspb@yandex.ru?subject=' +
          encodeURIComponent('Задача с портфолио — ' + fName.value.trim()) + '&body=' + encodeURIComponent(text));
      }
      if (formResult) { formResult.hidden = false; formResult.setAttribute('aria-hidden', 'false'); }
      if (formHint) formHint.textContent = 'Заявка собрана. Отправь её в Telegram или на почту — текст уже готов.';
      if (leadCopyNote) leadCopyNote.textContent = '';
      copyText(text, function(ok){
        if (leadCopyNote) {
          leadCopyNote.textContent = ok
            ? 'Текст заявки скопирован — вставь его в чат или письмо.'
            : 'Скопируй текст из поля выше и отправь в Telegram или на почту.';
        }
      });
    };
    leadForm.addEventListener('submit', function(e){ e.preventDefault(); submitLead(); });
    [fName, fContact, fTask].forEach(function(el){
      if (el) el.addEventListener('input', function(){ markInvalid(el, false); });
    });
    if (copyLead) {
      copyLead.addEventListener('click', function(){
        var text = formText ? formText.value : '';
        if (!text) return;
        copyText(text, function(ok){
          if (leadCopyNote) {
            leadCopyNote.textContent = ok
              ? 'Текст скопирован.'
              : 'Не удалось скопировать — выдели текст и нажми Ctrl+C.';
          }
        });
      });
    }

    // «Хочу так же» из кейса: подставляем название кейса в поле задачи
    Array.prototype.slice.call(document.querySelectorAll('.pp-cta')).forEach(function(link){
      link.addEventListener('click', function(){
        var passport = link.closest ? link.closest('.passport') : null;
        var titleEl = passport ? passport.querySelector('.pp-title') : null;
        if (!titleEl || !fTask) return;
        fTask.value = 'Нужно что-то похожее на кейс «' + titleEl.textContent.trim() + '». ';
        markInvalid(fTask, false);
      });
    });

    // Если в консоли выбрали «хочу так же» — форма всегда готова к вводу
    if (formResult) formResult.setAttribute('aria-hidden', 'true');
  }

  /* ================= Указатель над hero (подсветка + наклон 3D) ================= */
  var heroPoint = { nx: null, ny: null };

  /* ================= GSAP-сцены ================= */
  if (hasGsap) {
    [window.ScrollTrigger, window.SplitText, window.Flip, window.DrawSVGPlugin, window.Observer].forEach(function(p){
      if (p) { try { gsap.registerPlugin(p); } catch(e){} }
    });
    if (gsap.config) gsap.config({ nullTargetWarn: false });

    /* --- Lenis: инерционный скролл, синхронизированный со ScrollTrigger --- */
    var lenis = null;
    if (window.Lenis && window.ScrollTrigger && !reduce && fine) {
      try {
        lenis = new Lenis({ autoRaf: false, smoothWheel: true, lerp: 0.1 });
        lenis.on('scroll', ScrollTrigger.update);
        gsap.ticker.add(function(time){ lenis.raf(time * 1000); });
        gsap.ticker.lagSmoothing(0);
        Array.prototype.slice.call(document.querySelectorAll('a[href^="#"]')).forEach(function(a){
          a.addEventListener('click', function(e){
            var id = a.getAttribute('href');
            if (!id || id.length < 2) return;
            var target = document.querySelector(id);
            if (!target) return;
            e.preventDefault();
            lenis.scrollTo(target, { offset: -76, duration: 1.1 });
            if (window.history && history.replaceState) history.replaceState(null, '', id);
          });
        });
      } catch(e){ lenis = null; }
    }

    /* --- SplitText: имя и оффер в hero --- */
    var splitHero = function(){
      if (!window.SplitText || reduce) return;
      try {
        var nameEl = document.getElementById('heroName');
        if (nameEl && nameEl.textContent.trim() === 'ferzin') {
          var h = SplitText.create
            ? SplitText.create(nameEl, { type: 'chars', aria: 'auto', charsClass: 'split-char' })
            : new SplitText(nameEl, { type: 'chars', aria: 'auto', charsClass: 'split-char' });
          gsap.from(h.chars, {
            yPercent: 112, opacity: 0, rotate: 5, duration: 0.95, ease: 'power4.out', stagger: 0.04, delay: 0.12,
            onComplete: function(){ try { h.revert(); } catch(e){} }
          });
        }
        var offer = document.getElementById('heroOffer');
        if (offer) {
          var o = SplitText.create
            ? SplitText.create(offer, { type: 'lines', mask: 'lines', aria: 'auto', linesClass: 'split-line' })
            : new SplitText(offer, { type: 'lines', aria: 'auto', linesClass: 'split-line' });
          gsap.from(o.lines, {
            yPercent: 110, opacity: 0, duration: 0.75, ease: 'power3.out', stagger: 0.07, delay: 0.35,
            onComplete: function(){ try { o.revert(); } catch(e){} }
          });
        }
      } catch(e){}
    };
    if (!reduce) {
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(splitHero).catch(splitHero);
      else splitHero();
    }

    /* --- DrawSVG: прорисовка схем кейсов --- */
    if (window.DrawSVGPlugin && !reduce) {
      Array.prototype.slice.call(document.querySelectorAll('[data-draw]')).forEach(function(el){
        try {
          gsap.fromTo(el, { drawSVG: '0%' }, {
            drawSVG: '100%', duration: 1.7, ease: 'power2.out',
            scrollTrigger: { trigger: el, start: 'top 84%', once: true }
          });
        } catch(e){}
      });
      Array.prototype.slice.call(document.querySelectorAll('[data-pulse]')).forEach(function(el){
        try {
          gsap.fromTo(el, { scale: 0.3, opacity: 0, transformOrigin: '50% 50%' }, {
            scale: 1, opacity: 0.6, duration: 0.6, ease: 'back.out(2)', delay: 0.9,
            scrollTrigger: { trigger: el, start: 'top 84%', once: true }
          });
        } catch(e){}
      });
    }

    /* --- Цифры π: «запоминание» сегментов --- */
    if (!reduce) {
      Array.prototype.slice.call(document.querySelectorAll('[data-pi]')).forEach(function(t){
        var text = t.textContent;
        if (!text) return;
        var ns = 'http://www.w3.org/2000/svg';
        t.textContent = '';
        var chars = [];
        for (var i = 0; i < text.length; i++) {
          var ts = document.createElementNS(ns, 'tspan');
          ts.textContent = text.charAt(i);
          t.appendChild(ts);
          chars.push(ts);
        }
        gsap.fromTo(chars, { opacity: 0.16 }, {
          opacity: 1, fill: 'var(--accent)', stagger: 0.028, duration: 0.25, ease: 'power1.out',
          scrollTrigger: { trigger: t, start: 'top 86%', once: true }
        });
      });
    }

    /* --- Галереи кейсов: смена кадров по скроллу (только desktop, без reduced-motion) --- */
    if (window.ScrollTrigger) {
      var mm = gsap.matchMedia();
      mm.add('(min-width: 960px) and (prefers-reduced-motion: no-preference)', function(){
        Array.prototype.slice.call(document.querySelectorAll('.gallery[data-gallery]')).forEach(function(gallery){
          if (gallery.classList.contains('gallery--row')) return;
          if (gallery.closest('.passport--tape')) return;
          var allSlides = Array.prototype.slice.call(gallery.querySelectorAll(':scope > .slide'));
          var filledSlides = allSlides.filter(function(s){ return s.classList.contains('has-media'); });
          // если есть настоящие кадры — листаем только по ним; пустые заглушки в скраб не попадают
          var slides = filledSlides.length ? filledSlides : allSlides;
          if (slides.length < 2) return;
          slides.forEach(function(s, i){
            s.style.zIndex = String(i + 1);
            gsap.set(s, { clipPath: i === 0 ? 'inset(0% 0% 0% 0%)' : 'inset(0% 0% 0% 100%)' });
          });
          var passport = gallery.closest('.passport');
          var tl = gsap.timeline({
            scrollTrigger: { trigger: passport, start: 'top 58%', end: 'bottom 62%', scrub: 0.6, invalidateOnRefresh: true }
          });
          for (var i = 1; i < slides.length; i++) {
            tl.to(slides[i - 1], { clipPath: 'inset(0% 0% 0% 100%)', duration: 1, ease: 'none' }, i - 1);
            tl.fromTo(slides[i], { clipPath: 'inset(0% 0% 0% 100%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1, ease: 'none' }, i - 1);
          }
          tl.to({}, { duration: 0.5 });
        });
      });
    }

    /* --- Указатель над hero: подсветка (rAF, через transform) + нормализованные координаты для 3D --- */
    if (!reduce) {
      var heroEl = document.querySelector('.hero');
      if (heroEl) {
        var glowEl = heroEl.querySelector('.hero-glow');
        var heroRaf = 0, heroPx = 0, heroPy = 0;
        var applyHeroPointer = function(){
          heroRaf = 0;
          var r = heroEl.getBoundingClientRect();
          if (!r.width || !r.height) return;
          heroPoint.nx = (heroPx - r.left) / r.width;
          heroPoint.ny = (heroPy - r.top) / r.height;
          if (glowEl && fine) {
            // Та же геометрия, что была у radial-gradient at mx my: центр пятна относительно hero
            glowEl.style.setProperty('--spot-dx', (1.2 * (heroPx - r.left - 0.72 * r.width)).toFixed(1) + 'px');
            glowEl.style.setProperty('--spot-dy', (0.85 * (heroPy - r.top - 0.10 * r.height)).toFixed(1) + 'px');
          }
        };
        heroEl.addEventListener('pointermove', function(e){
          heroPx = e.clientX; heroPy = e.clientY;
          if (!heroRaf) heroRaf = window.requestAnimationFrame(applyHeroPointer);
        }, { passive: true });
      }
    }

    /* --- Магнитные кнопки (desktop) --- */
    if (fine && !reduce) {
      Array.prototype.slice.call(document.querySelectorAll('.magnet')).forEach(function(el){
        el.addEventListener('pointermove', function(e){
          var r = el.getBoundingClientRect();
          var dx = (e.clientX - (r.left + r.width / 2)) / r.width;
          var dy = (e.clientY - (r.top + r.height / 2)) / r.height;
          gsap.to(el, { x: dx * 8, y: dy * 6, duration: 0.25, ease: 'power2.out', overwrite: 'auto' });
        });
        el.addEventListener('pointerleave', function(){
          gsap.to(el, { x: 0, y: 0, duration: 0.3, ease: 'power2.out' });
        });
      });
    }

    /* --- Личное: стенд с фото (появление карточек + параллакс от курсора) --- */
    var meDeck = document.getElementById('meDeck');
    if (meDeck) {
      var meCards = Array.prototype.slice.call(meDeck.querySelectorAll('.me-card'));
      if (!reduce && window.ScrollTrigger) {
        meCards.forEach(function(card, i){
          var rot = parseFloat(getComputedStyle(card).getPropertyValue('--rot')) || 0;
          gsap.fromTo(card,
            { y: 46, opacity: 0, rotation: rot + (i % 2 ? 9 : -9) },
            {
              y: 0, opacity: 1, rotation: rot, duration: 0.85, ease: 'power3.out', stagger: 0.09,
              clearProps: 'transform',
              scrollTrigger: { trigger: meDeck, start: 'top 82%', once: true }
            });
        });
      }
      if (fine && !reduce) {
        var meDepths = [14, 21, 27, 18];
        meDeck.addEventListener('pointermove', function(e){
          var r = meDeck.getBoundingClientRect();
          var nx = (e.clientX - r.left) / r.width - 0.5;
          var ny = (e.clientY - r.top) / r.height - 0.5;
          meCards.forEach(function(card, i){
            var d = meDepths[i % meDepths.length];
            card.style.setProperty('--px', (nx * d).toFixed(1) + 'px');
            card.style.setProperty('--py', (ny * d * 0.7).toFixed(1) + 'px');
          });
        }, { passive: true });
        meDeck.addEventListener('pointerleave', function(){
          meCards.forEach(function(card){
            card.style.setProperty('--px', '0px');
            card.style.setProperty('--py', '0px');
          });
        });
      }
    }

    if (window.ScrollTrigger) {
      window.addEventListener('load', function(){
        try { ScrollTrigger.refresh(); } catch(e){}
      });
    }
  }

  /* ================= Three.js: деталь-вал в hero ================= */
  function initPart3D(){
    var part = document.getElementById('part');
    var canvas = document.getElementById('partCanvas');
    var stage = part ? part.parentNode : null;
    if (!part || !canvas || !stage || !window.THREE || !hasGsap) return;
    var THREE = window.THREE;
    var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setClearColor(0x000000, 0);

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(34, 16 / 9, 0.1, 60);
    camera.position.set(0, 0.1, 5.4);

    var profile = [
      [0.0, -1.08], [0.5, -1.08], [0.5, -0.88], [0.78, -0.84], [0.78, -0.64], [0.6, -0.6],
      [0.6, -0.36], [0.96, -0.32], [0.96, 0.06], [0.6, 0.09], [0.6, 0.33], [0.44, 0.37],
      [0.44, 0.66], [0.28, 0.69], [0.28, 0.85], [0.0, 0.87]
    ].map(function(p){ return new THREE.Vector2(p[0], p[1]); });
    var geo = new THREE.LatheGeometry(profile, 96);
    var mat = new THREE.MeshStandardMaterial({ color: 0xcdd5de, metalness: 0.86, roughness: 0.32 });
    var mesh = new THREE.Mesh(geo, mat);
    var edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(geo, 26),
      new THREE.LineBasicMaterial({ color: 0xff5a1f, transparent: true, opacity: 0.6 })
    );
    var group = new THREE.Group();
    group.add(mesh);
    group.add(edges);
    group.rotation.set(0.16, 0, -0.55);
    scene.add(group);

    scene.add(new THREE.HemisphereLight(0xffffff, 0x1c232b, 1.1));
    var key = new THREE.DirectionalLight(0xfff1e4, 2.6);
    key.position.set(3, 4, 5);
    scene.add(key);
    var rim = new THREE.DirectionalLight(0xff5a1f, 1.5);
    rim.position.set(-4, -2.5, 3);
    scene.add(rim);

    function resize(){
      var w = stage.clientWidth || 1, h = stage.clientHeight || 1;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    resize();

    var target = { x: 0, y: 0 }, tilt = { x: 0, y: 0 }, spin = 0, scrollRot = 0;
    var lastDraw = 0;
    var DRAW_MIN = 1000 / 120; // 3D не чаще ~120 Гц: на 240 Гц — каждый второй кадр, визуально то же

    function frame(time, deltaTime){
      // Время, а не «на кадр»: скорость вращения и сглаживание одинаковы на 60/120/240 Гц.
      var dt = (deltaTime > 0) ? Math.min(deltaTime, 50) : 16.667;
      spin += 0.0065 * (dt / 16.6667);
      var k = 1 - Math.pow(1 - 0.06, dt / 16.6667);
      if (heroPoint.nx != null) {
        target.y = (heroPoint.nx - 0.5) * 0.8;
        target.x = (heroPoint.ny - 0.5) * 0.35;
      }
      tilt.x += (target.x - tilt.x) * k;
      tilt.y += (target.y - tilt.y) * k;
      var now = time * 1000;
      if (now - lastDraw < DRAW_MIN - 1) return;
      lastDraw = now;
      group.rotation.y = spin + tilt.y * 1.5 + scrollRot;
      group.rotation.x = 0.16 + tilt.x;
      renderer.render(scene, camera);
    }
    var running = false;
    function start(){
      if (running || document.hidden) return;
      running = true;
      gsap.ticker.add(frame);
    }
    function stop(){
      if (!running) return;
      running = false;
      gsap.ticker.remove(frame);
    }

    try {
      renderer.render(scene, camera);
      part.classList.add('is-3d');
    } catch(e){ return; }

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function(entries){
        entries.forEach(function(en){
          if (en.isIntersecting && !document.hidden) start(); else stop();
        });
      }, { threshold: 0.05 }).observe(stage);
    } else {
      start();
    }
    document.addEventListener('visibilitychange', function(){
      if (document.hidden) { stop(); return; }
      var r = stage.getBoundingClientRect();
      if (r.bottom > 0 && r.top < window.innerHeight) start();
    });
    window.addEventListener('resize', function(){ resize(); }, { passive: true });

    if (window.ScrollTrigger) {
      ScrollTrigger.create({
        trigger: '.hero', start: 'top top', end: 'bottom top',
        onUpdate: function(self){ scrollRot = self.progress * 2.4; }
      });
    }

    function syncAccent(){
      var c = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
      if (!c) return;
      try { edges.material.color.set(c); rim.color.set(c); } catch(e){}
    }
    syncAccent();
    themeBtns.forEach(function(b){
      b.addEventListener('click', function(){ window.setTimeout(syncAccent, 60); });
    });
  }

  function boot3D(){
    if (reduce || !window.THREE || !hasGsap) return;
    var run = function(){ try { initPart3D(); } catch(e){ /* остаётся эскиз */ } };
    if ('requestIdleCallback' in window) window.requestIdleCallback(run, { timeout: 1600 });
    else window.setTimeout(run, 400);
  }
  if (document.readyState === 'complete') boot3D();
  else window.addEventListener('load', boot3D);
})();
