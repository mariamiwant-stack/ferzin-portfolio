/* ==========================================================================
   ПУТЬ: 5 СТАНЦИЙ — геймифицированный мини-проект в секции #track.
   Зависимости: только браузер. GSAP используется, если загружен (удар штампа).
   ГОДЫ: не выдумываются. Если ferzin не передал даты, years.start/end = null,
   в интерфейсе — «год уточняется». Впиши годы сюда — подставятся сами.
   ========================================================================== */
(function(){
  'use strict';

  var PATH_DATA = [
    {
      id: 'slesar', num: '01', title: 'Слесарь',
      years: { start: null, end: null },
      place: 'цех', task: 'допуск', tool: 'напильник и штангенциркуль', skill: 'держать допуск',
      fact: 'Гаечный ключ, напильник, цех. Тут я выучил главное: «примерно» не считается.',
      achievement: { id: 'slesar', name: 'Допуск в норме', xp: 100, stamp: 'Допуск в норме' },
      game: { type: 'range-shaft', min: 0, max: 10, step: 0.1, target: 7, tol: 0.2 }
    },
    {
      id: 'cnc', num: '02', title: 'Станочник ЧПУ трубогиба',
      years: { start: null, end: null },
      place: 'участок ЧПУ', task: 'гиб трубы', tool: 'трубогиб ЧПУ', skill: 'настройка станка',
      fact: 'Настраивал станок и держал допуск. Брак видно сразу — врать не получится.',
      achievement: { id: 'cnc', name: 'Партия принята', xp: 150, stamp: 'Партия принята' },
      game: { type: 'range-angle', min: 0, max: 180, step: 1, target: 90, tol: 1 }
    },
    {
      id: 'engineer', num: '03', title: 'Инженер-машиностроитель',
      years: { start: null, end: null },
      place: 'КБ', task: 'чертёж', tool: 'спецификация', skill: 'читать чертежи',
      fact: 'Чертежи, расчёты, технология. Учился объяснять железу, что ему делать.',
      achievement: { id: 'engineer', name: 'Чертёж принят', xp: 200, stamp: 'Чертёж принят' },
      game: { type: 'pick-zone', answer: 'B' }
    },
    {
      id: 'kamaz', num: '04', title: 'Руководитель проектов в робототехнике',
      years: { start: null, end: null },
      place: 'ПАО «КАМАЗ», Набережные Челны', task: 'бюджет 500 млн ₽', tool: 'планёрка', skill: 'договариваться',
      fact: 'ПАО «КАМАЗ», Набережные Челны. 500 млн ₽ и куча людей, с которыми надо договориться.',
      achievement: { id: 'kamaz', name: 'Проект принят', xp: 250, stamp: 'Проект принят' },
      game: { type: 'budget', total: 500, reserveMin: 5, reserveMax: 15, minShare: 25, start: { design: 200, prod: 200, reserve: 100 } }
    },
    {
      id: 'vibe', num: '05', title: 'Vibe-кодер',
      years: { start: null, end: null },
      place: 'везде, где есть интернет', task: 'прототип', tool: 'ИИ-инструменты', skill: 'собирать быстро',
      fact: 'То же самое, только теперь из кода: сайты, боты, дашборды. И быстрее.',
      achievement: { id: 'vibe', name: 'Прототип готов', xp: 300, stamp: 'Прототип готов' },
      game: { type: 'slots', slots: ['ui', 'logic', 'ai'] }
    }
  ];

  var root = document.getElementById('path');
  if (!root) return;
  var section = document.getElementById('track');
  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var KEY = 'ferzin-path-v1';

  var byId = {};
  PATH_DATA.forEach(function(st){ byId[st.id] = st; });
  var stXp = function(st){ return st.achievement.xp; };
  var TOTAL = PATH_DATA.length;
  var TOTAL_XP = PATH_DATA.reduce(function(s, st){ return s + stXp(st); }, 0);

  var stationEls = {};
  Array.prototype.slice.call(root.querySelectorAll('.station[data-station]')).forEach(function(li){
    stationEls[li.getAttribute('data-station')] = li;
  });

  /* ---------- Годы (только из PATH_DATA; null → честная пометка) ---------- */
  function yearsText(y){
    if (!y || (y.start == null && y.end == null)) return 'год уточняется';
    if (y.start != null && y.end != null && String(y.start) !== String(y.end)) return y.start + ' — ' + y.end;
    return String(y.start != null ? y.start : y.end);
  }
  PATH_DATA.forEach(function(st){
    var li = stationEls[st.id];
    var yEl = li ? li.querySelector('[data-years]') : null;
    if (yEl) yEl.textContent = yearsText(st.years);
  });

  /* ---------- Состояние и сохранение ---------- */
  var state = { done: {} };
  try {
    var rawSaved = localStorage.getItem(KEY);
    if (rawSaved) {
      var parsed = JSON.parse(rawSaved);
      if (parsed && parsed.v === 1 && parsed.done && typeof parsed.done === 'object') {
        PATH_DATA.forEach(function(st){ if (parsed.done[st.id]) state.done[st.id] = true; });
      }
    }
  } catch(e){}

  function save(){
    try { localStorage.setItem(KEY, JSON.stringify({ v: 1, done: state.done })); } catch(e){}
  }
  function countDone(){
    var n = 0;
    PATH_DATA.forEach(function(st){ if (state.done[st.id]) n++; });
    return n;
  }
  function currentXp(){
    var n = 0;
    PATH_DATA.forEach(function(st){ if (state.done[st.id]) n += stXp(st); });
    return n;
  }

  /* ---------- Аналитика (без внешних скриптов) ---------- */
  function track(name, payload){
    try {
      window.dataLayer = window.dataLayer || [];
      var ev = { event: name };
      if (payload) {
        for (var k in payload) {
          if (Object.prototype.hasOwnProperty.call(payload, k)) ev[k] = payload[k];
        }
      }
      window.dataLayer.push(ev);
    } catch(e){}
  }

  /* ---------- Ссылки на элементы ---------- */
  var elCount = document.getElementById('pathCount');
  var elXp = document.getElementById('pathXp');
  var elProgress = document.getElementById('pathProgress');
  var elProgressFill = document.getElementById('pathProgressFill');
  var elRailFill = document.getElementById('pathRailFill');
  var elRailTrack = root.querySelector('.path-rail-track');
  var elBlank = document.getElementById('pathBlank');
  var elReset = document.getElementById('pathReset');
  var elFinal = document.getElementById('pathFinal');
  var elLive = document.getElementById('pathLive');
  var ticks = Array.prototype.slice.call(root.querySelectorAll('.path-rail-tick'));

  function say(msg){ if (elLive) elLive.textContent = msg; }

  // Заготовка едет по рельсе через translateX (без layout): позиция = 96% ширины рельсы × прогресс
  function placeBlank(){
    if (!elBlank || !elRailTrack) return;
    var w = elRailTrack.clientWidth || 0;
    elBlank.style.setProperty('--path-x', (w * 0.96 * (countDone() / TOTAL)).toFixed(1) + 'px');
  }
  var blankResizeRaf = 0;
  window.addEventListener('resize', function(){
    if (!elBlank) return;
    // без анимации «переезда» на время ресайза
    elBlank.style.transition = 'none';
    placeBlank();
    if (!blankResizeRaf) blankResizeRaf = window.requestAnimationFrame(function(){
      blankResizeRaf = 0;
      elBlank.style.transition = '';
    });
  }, { passive: true });

  /* ---------- Отрисовка состояния ---------- */
  function paint(){
    var n = countDone(), x = currentXp();
    if (elCount) elCount.textContent = n + ' / ' + TOTAL + ' станций';
    if (elXp) elXp.textContent = String(x);
    if (elProgress) {
      elProgress.setAttribute('aria-valuemax', String(TOTAL));
      elProgress.setAttribute('aria-valuenow', String(n));
      elProgress.setAttribute('aria-valuetext', n + ' из ' + TOTAL + ' станций');
    }
    var ratio = n / TOTAL;
    if (elProgressFill) elProgressFill.style.transform = 'scaleX(' + ratio + ')';
    if (elRailFill) elRailFill.style.transform = 'scaleX(' + ratio + ')';
    if (elRailTrack) elRailTrack.style.setProperty('--path-fill', (2 + ratio * 96).toFixed(2) + '%');
    placeBlank();
    if (elBlank) elBlank.setAttribute('data-progress', String(n));
    ticks.forEach(function(t, i){
      if (PATH_DATA[i]) t.classList.toggle('is-done', !!state.done[PATH_DATA[i].id]);
    });
    PATH_DATA.forEach(function(st){
      var li = stationEls[st.id];
      if (!li) return;
      li.classList.toggle('is-done', !!state.done[st.id]);
      var badge = li.querySelector('[data-state]');
      if (badge) badge.textContent = state.done[st.id] ? 'пройдена' : 'в очереди';
    });
    if (elReset) elReset.hidden = n === 0;
    if (elFinal) elFinal.hidden = n !== TOTAL;
    var title = document.getElementById('pathFinalTitle');
    if (title) title.textContent = 'Путь пройден · ' + TOTAL_XP + ' XP';
    root.classList.toggle('is-complete', n === TOTAL);
    if (section) section.classList.toggle('is-complete', n === TOTAL);
  }

  function applyDoneUi(id, animate){
    var li = stationEls[id];
    if (!li) return;
    li.classList.add('is-done');
    var badge = li.querySelector('[data-state]');
    if (badge) badge.textContent = 'пройдена';
    var success = li.querySelector('.op-success');
    if (success) success.hidden = false;
    Array.prototype.slice.call(li.querySelectorAll('.op-controls input, .op-controls button, .op-controls select')).forEach(function(c){
      c.disabled = true;
    });
    var stamp = li.querySelector('.op-success .stamp');
    if (stamp && animate && window.gsap && !reduce) {
      try {
        window.gsap.fromTo(stamp,
          { scale: 1.25, rotation: -8, opacity: 0 },
          { scale: 1, rotation: -3, opacity: 1, duration: 0.35, ease: 'back.out(1.7)', clearProps: 'transform,opacity' });
      } catch(e){}
    }
  }

  function completeStation(id){
    if (!byId[id] || state.done[id]) return; // пройденное не переигрывается, XP не дублируется
    state.done[id] = true;
    save();
    applyDoneUi(id, true);
    paint();
    var st = byId[id];
    var n = countDone();
    say('Станция пройдена: ' + st.title + '. Плюс ' + stXp(st) + ' XP. Всего ' + currentXp() + ' из ' + TOTAL_XP + ' XP, станций ' + n + ' из ' + TOTAL + '.');
    track('path_game_solved', { station: id, xp: stXp(st), total_xp: currentXp() });
    if (n === TOTAL) track('path_complete', { xp: currentXp() });
  }

  /* ---------- Мини-игры ---------- */
  var gameResetters = [];

  // 1. Слесарь: допуск (0…10 мм, цель 7.0 ± 0.2)
  var g1 = document.getElementById('slesarRange');
  if (g1) {
    var g1Out = document.getElementById('slesarOut');
    var g1Hint = document.getElementById('slesarHint');
    var g1Shaft = document.getElementById('slesarShaft');
    var g1Dim = document.getElementById('slesarDim');
    var g1Default = g1Hint ? g1Hint.textContent : '';
    var g1Draw = function(v){
      if (g1Out) g1Out.textContent = v.toFixed(1);
      var h = 8 + (v / 10) * 50;
      if (g1Shaft) {
        g1Shaft.setAttribute('y', String(45 - h / 2));
        g1Shaft.setAttribute('height', String(h));
      }
      if (g1Dim) g1Dim.textContent = v.toFixed(1) + ' мм';
    };
    var g1Eval = function(){
      var v = parseFloat(g1.value);
      g1Draw(v);
      if (state.done.slesar) return;
      if (v < 6.8 - 0.001) {
        if (g1Hint) g1Hint.textContent = 'Тонковато: перебрал со снятием. Верни ползунок ближе к 7.0 — металл обратно не приваришь.';
      } else if (v > 7.2 + 0.001) {
        if (g1Hint) g1Hint.textContent = 'Толстовато: сними ещё ' + (v - 7).toFixed(1) + ' мм — и деталь влезет.';
      } else {
        if (g1Hint) g1Hint.textContent = 'Допуск в норме: 7.0 ± 0.2.';
        completeStation('slesar');
      }
    };
    g1.addEventListener('input', g1Eval);
    g1Draw(parseFloat(g1.value) || 0);
    gameResetters.push(function(){
      g1.value = '0';
      g1Draw(0);
      if (g1Hint) g1Hint.textContent = g1Default;
    });
  }

  // 2. ЧПУ-трубогиб: угол гиба (0…180°, цель 90° ± 1°)
  var g2 = document.getElementById('cncRange');
  if (g2) {
    var g2Out = document.getElementById('cncOut');
    var g2Hint = document.getElementById('cncHint');
    var g2Pipe = document.getElementById('cncPipe');
    var g2Angle = document.getElementById('cncAngleText');
    var g2Default = g2Hint ? g2Hint.textContent : '';
    var g2Draw = function(a){
      if (g2Out) g2Out.textContent = a + '°';
      var rad = a * Math.PI / 180;
      var x2 = 108 + 58 * Math.cos(rad);
      var y2 = 68 - 58 * Math.sin(rad);
      if (g2Pipe) g2Pipe.setAttribute('points', '26,68 108,68 ' + x2.toFixed(1) + ',' + y2.toFixed(1));
      if (g2Angle) g2Angle.textContent = a + '°';
    };
    var g2Eval = function(){
      var a = parseInt(g2.value, 10);
      g2Draw(a);
      if (state.done.cnc) return;
      if (a < 89) {
        if (g2Hint) g2Hint.textContent = 'Недогнул: ' + a + '°, по чертежу 90° ± 1°. Дожимай ползунок.';
      } else if (a > 91) {
        if (g2Hint) g2Hint.textContent = 'Перегнул: ' + a + '°, возвращай к 90° ± 1°.';
      } else {
        if (g2Hint) g2Hint.textContent = 'Партия принята: угол 90° ± 1°.';
        completeStation('cnc');
      }
    };
    g2.addEventListener('input', g2Eval);
    g2Draw(parseInt(g2.value, 10) || 0);
    gameResetters.push(function(){
      g2.value = '50';
      g2Draw(50);
      if (g2Hint) g2Hint.textContent = g2Default;
    });
  }

  // 3. Инженер: найди ошибку в чертеже (верная зона — B)
  var g3Btns = Array.prototype.slice.call(root.querySelectorAll('[data-zone]'));
  if (g3Btns.length) {
    var g3Hint = document.getElementById('engineerHint');
    var g3Default = g3Hint ? g3Hint.textContent : '';
    g3Btns.forEach(function(btn){
      btn.addEventListener('click', function(){
        if (state.done.engineer || btn.disabled) return;
        var z = btn.getAttribute('data-zone');
        if (z === 'B') {
          btn.classList.add('is-right');
          if (g3Hint) g3Hint.textContent = 'Чертёж принят: отверстие Ø 48, а не Ø 84.';
          completeStation('engineer');
        } else {
          var ok = z === 'A' ? 'плита 120 × 80 сходится со спецификацией' : 'толщина 12 сходится со спецификацией';
          if (g3Hint) g3Hint.textContent = 'Не она: ' + ok + '. Ищи, где врёт диаметр.';
        }
      });
    });
    gameResetters.push(function(){
      g3Btns.forEach(function(b){ b.classList.remove('is-right'); });
      if (g3Hint) g3Hint.textContent = g3Default;
    });
  }

  // 4. КАМАЗ: распредели 500 млн (резерв 5–15%, конструкция и производство ≥ 25%)
  var bDesign = document.getElementById('budgetDesign');
  var bProd = document.getElementById('budgetProd');
  var bReserve = document.getElementById('budgetReserve');
  if (bDesign && bProd && bReserve) {
    var B_TOTAL = 500, B_STEP = 5;
    var bHint = document.getElementById('kamazHint');
    var bHintDefault = bHint ? bHint.textContent : '';
    var bOutD = document.getElementById('budgetDesignOut');
    var bOutP = document.getElementById('budgetProdOut');
    var bOutR = document.getElementById('budgetReserveOut');
    var bRanges = { design: bDesign, prod: bProd, reserve: bReserve };
    var bRound = function(x){ return Math.max(0, Math.min(B_TOTAL, Math.round(x / B_STEP) * B_STEP)); };
    var bValues = function(){
      return { design: parseInt(bDesign.value, 10), prod: parseInt(bProd.value, 10), reserve: parseInt(bReserve.value, 10) };
    };
    var bSync = function(v){
      bDesign.value = v.design;
      bProd.value = v.prod;
      bReserve.value = v.reserve;
      if (bOutD) bOutD.textContent = v.design + ' млн';
      if (bOutP) bOutP.textContent = v.prod + ' млн';
      if (bOutR) bOutR.textContent = v.reserve + ' млн · ' + Math.round(v.reserve / B_TOTAL * 100) + '%';
    };
    var bNormalize = function(changed){
      var v = bValues();
      v[changed] = bRound(v[changed]);
      var others = ['design', 'prod', 'reserve'].filter(function(k){ return k !== changed; });
      var rest = B_TOTAL - v[changed];
      var sum = v[others[0]] + v[others[1]];
      var a, b;
      if (sum <= 0) {
        a = bRound(rest / 2);
        b = rest - a;
      } else {
        a = bRound(rest * v[others[0]] / sum);
        b = rest - a;
      }
      if (b < 0) { b = 0; a = rest; }
      v[others[0]] = a;
      v[others[1]] = b;
      return v;
    };
    var bEval = function(changed){
      var v = bNormalize(changed);
      bSync(v);
      if (state.done.kamaz) return;
      var pctR = Math.round(v.reserve / B_TOTAL * 100);
      var msg = '';
      if (v.reserve < 25) msg = 'Резерв ' + pctR + '% — меньше 5%. Любая накладка, и проект встанет.';
      else if (v.reserve > 75) msg = 'Резерв ' + pctR + '% — больше 15%. Деньги лежат мёртвым грузом.';
      else if (v.design < 125) msg = 'Конструкции меньше 25% — потом переделывать дороже.';
      else if (v.prod < 125) msg = 'Производству меньше 25% — не хватит на всё.';
      if (msg) {
        if (bHint) bHint.textContent = msg;
      } else {
        if (bHint) bHint.textContent = 'Проект принят: резерв в норме, конструкция и производство не обижены.';
        completeStation('kamaz');
      }
    };
    ['design', 'prod', 'reserve'].forEach(function(k){
      bRanges[k].addEventListener('input', function(){ bEval(k); });
    });
    bSync(bValues());
    gameResetters.push(function(){
      bSync({ design: 200, prod: 200, reserve: 100 });
      if (bHint) bHint.textContent = bHintDefault;
    });
  }

  // 5. Vibe-кодер: собери прототип (3 слота + 6 чипов; выбор чипа → слот)
  var protoChips = Array.prototype.slice.call(root.querySelectorAll('.proto-chip'));
  var protoSlots = Array.prototype.slice.call(root.querySelectorAll('.proto-slot'));
  if (protoChips.length && protoSlots.length) {
    var protoHint = document.getElementById('vibeHint');
    var protoDefault = protoHint ? protoHint.textContent : '';
    var selectedChip = null;
    var protoDone = 0;
    var clearProto = function(){
      selectedChip = null;
      protoDone = 0;
      protoChips.forEach(function(c){
        c.classList.remove('is-selected', 'is-used');
        c.setAttribute('aria-pressed', 'false');
        c.disabled = false;
      });
      protoSlots.forEach(function(s){
        s.classList.remove('is-filled');
        s.disabled = false;
        var val = s.querySelector('[data-slot-val]');
        if (val) val.textContent = 'пусто';
        s.setAttribute('aria-label', 'Слот: ' + s.getAttribute('data-slot-name') + ' — пусто');
      });
      if (protoHint) protoHint.textContent = protoDefault;
    };
    protoChips.forEach(function(chip){
      chip.addEventListener('click', function(){
        if (state.done.vibe || chip.disabled) return;
        var was = chip.classList.contains('is-selected');
        protoChips.forEach(function(c){
          c.classList.remove('is-selected');
          c.setAttribute('aria-pressed', 'false');
        });
        if (!was) {
          chip.classList.add('is-selected');
          chip.setAttribute('aria-pressed', 'true');
          selectedChip = chip;
          if (protoHint) protoHint.textContent = 'Чип «' + chip.textContent.trim() + '» выбран. Теперь нажми слот, куда он ставится.';
        } else {
          selectedChip = null;
          if (protoHint) protoHint.textContent = protoDefault;
        }
      });
    });
    protoSlots.forEach(function(slot){
      slot.addEventListener('click', function(){
        if (state.done.vibe || slot.disabled || slot.classList.contains('is-filled')) return;
        var slotKey = slot.getAttribute('data-slot');
        var slotName = slot.getAttribute('data-slot-name');
        if (!selectedChip) {
          if (protoHint) protoHint.textContent = 'Сначала выбери чип ниже, потом слот.';
          return;
        }
        var chip = selectedChip;
        var chipFor = chip.getAttribute('data-for');
        var chipText = chip.textContent.trim();
        if (chipFor === 'none') {
          if (protoHint) protoHint.textContent = '«' + chipText + '» — не из прототипа, это из цеха. Выбери другой чип.';
          return;
        }
        if (chipFor !== slotKey) {
          if (protoHint) protoHint.textContent = 'Не сюда: «' + chipText + '» — это ' + (chipFor === 'ui' ? 'интерфейс' : chipFor === 'logic' ? 'логика' : 'ИИ') + '. Переложи в свой слот.';
          return;
        }
        // верно
        chip.classList.remove('is-selected');
        chip.classList.add('is-used');
        chip.setAttribute('aria-pressed', 'false');
        chip.disabled = true;
        selectedChip = null;
        slot.classList.add('is-filled');
        slot.disabled = true;
        var val = slot.querySelector('[data-slot-val]');
        if (val) val.textContent = chipText;
        slot.setAttribute('aria-label', 'Слот: ' + slotName + ' — ' + chipText + ' (готово)');
        protoDone++;
        if (protoDone === 3) {
          if (protoHint) protoHint.textContent = 'Прототип готов за вечер: интерфейс, логика и ИИ на месте.';
          completeStation('vibe');
        } else {
          if (protoHint) protoHint.textContent = '«' + chipText + '» встал в слот «' + slotName + '». Осталось ' + (3 - protoDone) + '.';
        }
      });
    });
    gameResetters.push(clearProto);
  }

  function resetGames(){
    gameResetters.forEach(function(fn){ try { fn(); } catch(e){} });
  }

  /* ---------- Сброс ---------- */
  function resetAll(){
    state.done = {};
    save();
    PATH_DATA.forEach(function(st){
      var li = stationEls[st.id];
      if (!li) return;
      li.classList.remove('is-done');
      var badge = li.querySelector('[data-state]');
      if (badge) badge.textContent = 'в очереди';
      var success = li.querySelector('.op-success');
      if (success) success.hidden = true;
      Array.prototype.slice.call(li.querySelectorAll('.op-controls input, .op-controls button, .op-controls select')).forEach(function(c){
        c.disabled = false;
      });
    });
    resetGames();
    paint();
    say('Путь сброшен. Станции снова ждут.');
    track('path_reset', {});
  }
  if (elReset) elReset.addEventListener('click', resetAll);

  /* ---------- Аналитика «станция открыта» (один раз за просмотр) ---------- */
  var opened = {};
  var noteOpen = function(e){
    var t = e.target;
    var st = (t && t.closest) ? t.closest('.station') : null;
    if (!st) return;
    var id = st.getAttribute('data-station');
    if (!id || opened[id]) return;
    opened[id] = true;
    track('path_station_open', { station: id });
  };
  root.addEventListener('input', noteOpen);
  root.addEventListener('click', noteOpen);

  /* ---------- Старт: применяем сохранённое состояние ---------- */
  PATH_DATA.forEach(function(st){
    if (state.done[st.id]) applyDoneUi(st.id, false);
  });
  paint();
  track('path_view', { done: countDone(), xp: currentXp() });

  /* ---------- Публичный интерфейс для консоли и отладки ---------- */
  window.FerzinPath = {
    data: PATH_DATA,
    total: TOTAL,
    totalXp: TOTAL_XP,
    doneCount: countDone,
    xp: currentXp,
    reset: resetAll,
    years: function(){
      return PATH_DATA.map(function(st){
        return { id: st.id, title: st.title, start: st.years.start, end: st.years.end };
      });
    }
  };
})();
