/* ════════════════════════════════════════════════════════════════════
   COOK·27 module — it27 먹거리 › 숙소 요리 (지연 로드)
   window.COOK27 = { mount(root), show(cmd), state(), close() }
   테마·글씨는 it27(it27_theme / it27_font A+)을 그대로 상속한다. 자체 토글 없음.
   ════════════════════════════════════════════════════════════════════ */
(function(){
'use strict';
if (window.COOK27) return;
var D = window.COOK27_DATA || { recipes: [], swap: [], pack: [], core: [], techs: [], credits: [] };
var REC = {}; D.recipes.forEach(function(r){ REC[r.id] = r; });
var bridge = window.__it27cook || {};
function toast(msg){ if (bridge.toast) bridge.toast(msg, 1500); }
function copy(text, btn){
  if (bridge.copy) bridge.copy(text);
  else { try { navigator.clipboard.writeText(text); toast('복사됨'); } catch (e) {} }
  if (btn){ btn.classList.add('copied'); setTimeout(function(){ btn.classList.remove('copied'); }, 900); }
}
function isEN(){ try { return (bridge.lang ? bridge.lang() : document.documentElement.lang) === 'en'; } catch (e) { return false; } }

/* ---------- storage (it27_cook_* · 1회 cook27_* 승계) ---------- */
function lsGet(k, d){ try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
function lsSet(k, v){ try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
function seed(key, legacy, dflt){
  var v = lsGet('it27_cook_' + key, null);
  if (v === null){ v = lsGet('cook27_' + legacy, null); if (v === null) v = dflt; lsSet('it27_cook_' + key, v); }
  return v;
}
var S = { view: 'recipes', filter: 'all', q: '', swapCat: '전체', serve: 5, cart: null, shop: null, ingck: null, open: null, staffIdx: -1 };
S.serve = seed('serve', 'serve', 5) === 2 ? 2 : 5;
S.cart = new Set(seed('cart', 'cart', []));
S.shop = seed('shop', 'shop', {}) || {};
S.ingck = seed('ingck', 'ingck', {}) || {};
function saveCart(){ lsSet('it27_cook_cart', Array.from(S.cart)); }
function saveShop(){ lsSet('it27_cook_shop', S.shop); }
function saveIngck(){ lsSet('it27_cook_ingck', S.ingck); }

/* ---------- helpers ---------- */
var FR = { 0.25: '¼', 0.33: '⅓', 0.5: '½', 0.67: '⅔', 0.75: '¾' };
function fmtNum(v){ if (Number.isInteger(v)) return String(v); for (var k in FR) if (Math.abs(v - k) < 0.02) return FR[k]; return String(Math.round(v * 10) / 10); }
function qty(v, u){ if (v == null) return ''; return (u === 'g' || u === 'ml') ? fmtNum(v) + u : fmtNum(v) + ' ' + u; }
function gauges(h){ var s = '<span class="ck-gauge' + (h ? '' : ' zero') + '" aria-label="매운맛 ' + h + '/3">'; for (var i = 1; i <= 3; i++) s += '<i class="' + (i <= h ? 'on' : '') + '"></i>'; return s + '</span>'; }
function esc(s){ return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function pad2(n){ return String(n).padStart(2, '0'); }
function fmtT(sec){ sec = Math.max(0, Math.ceil(sec)); var m = Math.floor(sec / 60), s = sec % 60; return m + ':' + String(s).padStart(2, '0'); }
function stripLead(s, re){ return String(s || '').replace(re, ''); }

var ICO = {
  clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M12 8v4l2.5 1.5"/></svg>',
  pot: '<svg viewBox="0 0 24 24"><path d="M5 10h14v6a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3z"/><path d="M3 10h18M9 6c0-1 1-2 3-2s3 1 3 2"/></svg>',
  cart: '<svg viewBox="0 0 24 24"><path d="M4 6h2l2.2 9.5a1 1 0 0 0 1 .8h7.9a1 1 0 0 0 1-.8L20 8H7"/><path d="M11 12h4M13 10v4"/></svg>',
  ck: '<svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7"/></svg>',
  timer: '<svg viewBox="0 0 24 24"><circle cx="12" cy="13" r="7"/><path d="M12 9.5V13l2 1.2M9.5 3.5h5"/></svg>',
  copy: '<svg viewBox="0 0 24 24"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg>',
  back: '<svg viewBox="0 0 24 24"><path d="m15 5-7 7 7 7"/></svg>',
  arrow: '<svg class="ck-arrow" viewBox="0 0 24 24"><path d="m9 5 7 7-7 7"/></svg>'
};

/* ---------- recipes: chips + grid ---------- */
var CHIPS = [
  { k: 'all', l: '전체', f: function(){ return true; } },
  { k: 'c:아침', l: '아침', f: function(r){ return r.cat === '아침'; } },
  { k: 'c:저녁', l: '저녁', f: function(r){ return r.cat === '저녁'; } },
  { k: 'c:야식', l: '야식', f: function(r){ return r.cat === '야식'; } },
  { k: 'c:호건이', l: '호건이', f: function(r){ return r.cat === '호건이'; } },
  { k: 't:국물', l: '국물', f: function(r){ return r.tags.indexOf('국물') >= 0; } },
  { k: 't:pan', l: '원팬·원팟', f: function(r){ return r.tags.indexOf('원팬') >= 0 || r.tags.indexOf('원팟') >= 0; } },
  { k: 't:15', l: '15분', f: function(r){ return r.tags.indexOf('15분') >= 0; } }
];
function chipCount(c){ return D.recipes.filter(c.f).length; }
function pass(r){
  var c = CHIPS.filter(function(x){ return x.k === S.filter; })[0] || CHIPS[0];
  if (!c.f(r)) return false;
  var q = S.q.trim().toLowerCase(); if (!q) return true;
  var hay = (r.name + ' ' + r.sub + ' ' + r.cat + ' ' + r.tags.join(' ') + ' ' + r.line + ' ' + r.ing.map(function(i){ return i.it + ' ' + i.ko; }).join(' ')).toLowerCase();
  return q.split(/\s+/).every(function(w){ return hay.indexOf(w) >= 0; });
}
function cardHTML(r){
  var on = S.cart.has(r.id);
  return '<article class="ck-card" data-ck-card="' + r.id + '">' +
    '<div class="ck-thumb" data-ck-open="' + r.id + '" role="button" tabindex="0" aria-label="' + esc(r.name) + ' 열기"><img loading="lazy" decoding="async" src="cook/img/' + r.id + '.jpg" alt="' + esc(r.name) + '">' +
    '<span class="ck-num">' + pad2(r.n) + '</span><span class="ck-cat">' + esc(r.cat) + '</span>' +
    '<div class="ck-foot"><h3>' + esc(r.name) + '</h3><p>' + esc(r.sub) + '</p></div></div>' +
    '<div class="ck-cardbar"><span class="ck-met">' + ICO.clock + r.time + '분</span><span class="ck-met">' + ICO.pot + r.pots + '</span>' + gauges(r.heat) +
    '<button type="button" class="ck-add' + (on ? ' on' : '') + '" data-ck-add="' + r.id + '">' + ICO.cart + (on ? '담김' : '담기') + '</button></div></article>';
}
function renderChips(){
  var el = document.getElementById('ckChips'); if (!el) return;
  el.innerHTML = CHIPS.map(function(c){ return '<button type="button" class="ck-chip' + (S.filter === c.k ? ' on' : '') + '" data-chip="' + c.k + '" aria-pressed="' + (S.filter === c.k) + '">' + c.l + ' <b>' + chipCount(c) + '</b></button>'; }).join('');
}
function renderGrid(){
  var el = document.getElementById('ckGrid'); if (!el) return;
  var list = D.recipes.filter(pass);
  el.innerHTML = list.length ? list.map(cardHTML).join('') : '<div class="ck-empty" style="grid-column:1/-1">검색 결과가 없다.<br>「전체」로 돌아가거나 다른 낱말로.</div>';
  var c = document.getElementById('ckCount');
  if (c) c.textContent = (S.filter === 'all' && !S.q.trim() ? '' : list.length + ' / ' + D.recipes.length);
}

/* ---------- cart ---------- */
function updateBadge(){
  var bd = document.getElementById('ckBdg'); if (!bd) return;
  var n = S.cart.size; bd.hidden = !n; bd.textContent = n ? String(n) : '';
}
function syncCartUI(){
  if (curRoot) curRoot.querySelectorAll('.ck-add[data-ck-add]').forEach(function(b){
    var id = b.dataset.ckAdd, on = S.cart.has(id);
    b.classList.toggle('on', on); b.innerHTML = ICO.cart + (on ? '담김' : '담기');
  });
  var cta = document.getElementById('ckCta');
  if (cta && S.open){ var on2 = S.cart.has(S.open); cta.classList.toggle('ghost', !on2); cta.innerHTML = ICO.cart + (on2 ? '장보기 담김 · 누르면 빼기' : '장보기 담기'); }
  updateBadge();
  if (S.view === 'shop') renderMerge();
}
function toggleCart(id){
  if (S.cart.has(id)) S.cart.delete(id); else S.cart.add(id);
  saveCart();
  syncCartUI();
  var r = REC[id]; if (r) toast(S.cart.has(id) ? r.name + ' · 장보기 담음' : r.name + ' · 담기 취소');
}

/* ---------- detail sheet ---------- */
var sheetEl = null, staffEl = null, pushed = false, curRoot = null;

function ingListHTML(r){
  var si = S.serve === 2 ? 1 : 0;
  return r.ing.map(function(g, i){
    var key = r.id + ':' + i, on = !!S.ingck[key];
    return '<li><label><input class="ck-r" type="checkbox" data-ck-idx="' + key + '"' + (on ? ' checked' : '') + '><span class="ck-box">' + ICO.ck + '</span>' +
      '<span class="ck-ingmain"><span class="ck-ingit">' + esc(g.it) + '</span><span class="ck-ingko">' + esc(g.ko) + (g.note ? ' · ' + esc(g.note) : '') + '</span></span>' +
      '<span class="ck-ingq">' + qty(g.q[si], g.u) + '</span></label></li>';
  }).join('');
}
function stepsHTML(r){
  return r.steps.map(function(s, i){
    var hg = r.hogun && r.hogun.indexOf((i + 1) + '단계') === 0;
    var tm = s.tm ? '<button type="button" class="ck-tmr" data-ck-tm="' + s.tm + '" data-ck-tk="' + r.id + ':' + i + '">' + ICO.timer + '<span>' + fmtT(s.tm) + '</span></button>' : '';
    return '<li><span class="ck-sn' + (hg ? ' hg' : '') + '">' + (i + 1) + '</span><div class="ck-stx">' + (hg ? '<span class="ck-hgtag">호건이</span>' : '') + esc(s.t) + '</div>' + tm + '</li>';
  }).join('');
}
function renderDetail(keepScroll){
  var r = REC[S.open]; if (!r || !sheetEl) return;
  var sc = document.getElementById('ckScroll'), prevTop = keepScroll && sc ? sc.scrollTop : 0;
  var si = S.serve === 2 ? 1 : 0;
  document.getElementById('ckSheetTitle').textContent = pad2(r.n) + ' · ' + r.name;
  document.getElementById('ckSheetWrap').innerHTML =
    '<div class="ck-hero"><img src="cook/img/' + r.id + '.jpg" alt="' + esc(r.name) + '"><div class="ck-heroin"><span class="ck-kicker">NO.' + pad2(r.n) + ' · ' + esc(r.cat) + '</span><h2>' + esc(r.name) + '</h2><p>' + esc(r.line) + '</p></div></div>' +
    '<div class="ck-dbody">' +
      '<div class="ck-metarow"><span class="ck-mchip">' + ICO.clock + r.time + '분</span><span class="ck-mchip">' + ICO.pot + '팬·냄비 ' + r.pots + '</span><span class="ck-mchip">매운맛 ' + gauges(r.heat) + '</span>' + r.tags.map(function(t){ return '<span class="ck-mchip">' + esc(t) + '</span>'; }).join('') + '</div>' +
      (r.hogun ? '<div class="ck-hogun"><b>호건이 분기점</b><span>' + esc(stripLead(r.hogun, /^호건이\s*[:：]\s*/)) + '</span></div>' : '') +
      '<div class="ck-scale" role="group" aria-label="인원 선택"><button type="button" data-ck-serve="5" class="' + (S.serve === 5 ? 'on' : '') + '">5인 가족</button><button type="button" data-ck-serve="2" class="' + (S.serve === 2 ? 'on' : '') + '">2인 부부</button></div>' +
      '<div class="ck-blk"><div class="ck-blkh"><h4>재료 · ' + (S.serve === 2 ? '2인' : '5인') + ' 기준</h4><button type="button" class="ck-mini" id="ckCopyIng">' + ICO.copy + '이탈리아어 복사</button></div><ul class="ck-ings" id="ckIngList">' + ingListHTML(r) + '</ul></div>' +
      '<div class="ck-blk"><div class="ck-blkh"><h4>참고</h4><span style="font-size:calc(10.5px*var(--cfs));color:var(--tx3)">실패 방지 · 대체 · 근거</span></div><div class="ck-infos">' +
        '<div class="ck-info" style="--c:var(--ck-hot)"><div class="ck-lb">실패 방지</div><p>' + esc(r.fail) + '</p></div>' +
        '<div class="ck-info" style="--c:var(--ck-blue)"><div class="ck-lb">대체 불가 시</div><p>' + esc(r.swap) + '</p></div>' +
        '<div class="ck-info" style="--c:var(--ck-gold)"><div class="ck-lb">접근</div><p>' + esc(stripLead(r.approach, /^접근\s*[:：]\s*/)) + '</p></div>' +
        '<div class="ck-info" style="--c:var(--tx3)"><div class="ck-lb">근거</div><p>' + esc(stripLead(r.basis, /^근거\s*[:：]\s*/)) + '</p></div>' +
      '</div></div>' +
      '<div class="ck-blk"><div class="ck-blkh"><h4>조리 ' + r.steps.length + '단계</h4><span class="ck-met">' + ICO.timer + '탭하면 카운트다운</span></div><ol class="ck-steps" id="ckSteps">' + stepsHTML(r) + '</ol></div>' +
    '</div>';
  var cta = document.getElementById('ckCta');
  var on = S.cart.has(r.id);
  cta.dataset.ckAdd = r.id;
  cta.classList.toggle('ghost', !on);
  cta.innerHTML = ICO.cart + (on ? '장보기 담김 · 누르면 빼기' : '장보기 담기');
  var ci = document.getElementById('ckCopyIng');
  if (ci) ci.addEventListener('click', function(){ copy(r.name + ' (' + (S.serve === 2 ? '2인' : '5인') + ')\n' + r.ing.map(function(g){ return g.it + ' ' + qty(g.q[si], g.u); }).join('\n'), ci); });
  if (sc) sc.scrollTop = keepScroll ? prevTop : 0;
  syncTimers();
}
function openRecipe(id){
  if (!REC[id]) return;
  S.open = id; S.staffIdx = -1;
  ensureSheets();
  staffEl.classList.remove('on');
  renderDetail(false);
  sheetEl.classList.add('on');
  document.documentElement.classList.add('ck-lock');
  if (!pushed){ try { history.pushState({ ck: 1 }, ''); pushed = true; } catch (e) {} }
}
function openStaff(i){
  var s = D.swap[i]; if (!s) return;
  ensureSheets();
  S.staffIdx = i; S.open = null;
  sheetEl.classList.remove('on');
  document.getElementById('ckStaffBody').innerHTML =
    '<div class="ck-stmain">' +
      '<span class="ck-stcorner">' + esc(s.c) + ' · 이 화면을 점원에게 보여주세요</span>' +
      '<div class="ck-stit">' + esc(s.it) + '</div>' +
      '<div class="ck-stpr">[' + esc(s.pron) + ']</div>' +
      '<div class="ck-stko">' + esc(s.ko) + '</div>' +
      '<div class="ck-strole">' + esc(s.role) + '</div>' +
      '<div class="ck-sttip">' + esc(s.tip) + '</div>' +
    '</div>' +
    '<div class="ck-stask"><div class="ck-lb">이렇게 물어보세요</div><div class="ck-q">“' + esc(s.ask) + '”</div><div class="ck-kr">"…어디에서 찾을 수 있나요?" · 발음 그대로 읽어도 통한다</div></div>';
  document.getElementById('ckStaffTitle').textContent = '점원에게 보여주기';
  staffEl.classList.add('on');
  staffEl.scrollTop = 0;
  document.documentElement.classList.add('ck-lock');
  if (!pushed){ try { history.pushState({ ck: 1 }, ''); pushed = true; } catch (e) {} }
}
function closeAll(){
  if (sheetEl) sheetEl.classList.remove('on');
  if (staffEl) staffEl.classList.remove('on');
  document.documentElement.classList.remove('ck-lock');
  S.open = null; S.staffIdx = -1;
}
function closeUI(){ closeAll(); if (pushed){ pushed = false; try { history.back(); } catch (e) {} } }
function ensureSheets(){
  if (sheetEl && staffEl) return;
  sheetEl = document.createElement('section');
  sheetEl.className = 'cook-sheet'; sheetEl.id = 'cookSheet'; sheetEl.setAttribute('role', 'dialog'); sheetEl.setAttribute('aria-modal', 'true'); sheetEl.setAttribute('aria-label', '숙소 요리 레시피');
  sheetEl.innerHTML = '<div class="ck-sheetbar"><button type="button" class="ck-circ" id="ckSheetBack" aria-label="닫기">' + ICO.back + '</button><span class="ck-ttl" id="ckSheetTitle"></span><button type="button" class="ck-circ" id="ckSheetCart" aria-label="장보기 담기">' + ICO.cart + '</button></div>' +
    '<div class="ck-scroll" id="ckScroll"><div class="ck-wrap" id="ckSheetWrap"></div></div>' +
    '<div class="ck-cta"><div class="ck-cta-in"><button type="button" class="ck-bigbtn ghost" id="ckCta"></button></div></div>';
  document.body.appendChild(sheetEl);
  staffEl = document.createElement('section');
  staffEl.className = 'cook-sheet'; staffEl.id = 'cookStaff'; staffEl.setAttribute('role', 'dialog'); staffEl.setAttribute('aria-modal', 'true'); staffEl.setAttribute('aria-label', '점원에게 보여주기');
  staffEl.innerHTML = '<div class="ck-sheetbar"><button type="button" class="ck-circ" id="ckStaffBack" aria-label="닫기">' + ICO.back + '</button><span class="ck-ttl" id="ckStaffTitle"></span><button type="button" class="ck-circ" id="ckStaffCopy" aria-label="문장 복사">' + ICO.copy + '</button></div>' +
    '<div class="ck-staffbody" id="ckStaffBody"></div>';
  document.body.appendChild(staffEl);

  sheetEl.addEventListener('click', function(e){
    var t = e.target; if (!(t instanceof Element)) return;
    if (t.closest('#ckSheetBack')){ closeUI(); return; }
    if (t.closest('#ckSheetCart')){ if (S.open) toggleCart(S.open); return; }
    var add = t.closest('[data-ck-add]'); if (add){ toggleCart(add.dataset.ckAdd); return; }
    var sv = t.closest('[data-ck-serve]'); if (sv){ S.serve = +sv.dataset.ckServe === 2 ? 2 : 5; lsSet('it27_cook_serve', S.serve); renderDetail(true); renderMerge(); return; }
    var tmr = t.closest('.ck-tmr'); if (tmr){ tapTimer(tmr.dataset.ckTk, +tmr.dataset.ckTm); return; }
  });
  sheetEl.addEventListener('change', function(e){
    var t = e.target; if (!t || !t.matches || !t.matches('input[data-ck-idx]')) return;
    S.ingck[t.dataset.ckIdx] = t.checked; saveIngck();
  });
  staffEl.addEventListener('click', function(e){
    var t = e.target; if (!(t instanceof Element)) return;
    if (t.closest('#ckStaffBack')){ closeUI(); return; }
    if (t.closest('#ckStaffCopy')){ var s = D.swap[S.staffIdx]; if (s) copy(s.ask, t.closest('#ckStaffCopy')); return; }
  });
  window.addEventListener('popstate', function(){
    if (pushed){ pushed = false; closeAll(); }
  });
  document.addEventListener('keydown', function(e){
    if (e.key === 'Escape' && ((sheetEl && sheetEl.classList.contains('on')) || (staffEl && staffEl.classList.contains('on')))){
      e.preventDefault(); e.stopImmediatePropagation(); closeUI();
    }
    if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.matches && e.target.matches('[data-ck-open]')){ e.preventDefault(); openRecipe(e.target.dataset.ckOpen); }
  }, true);
}

/* ---------- timers ---------- */
var T = {};
function beep(){
  try {
    var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    var ac = new AC(), o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.value = 880; g.gain.value = 0.0001; o.connect(g); g.connect(ac.destination);
    var t = ac.currentTime; g.gain.exponentialRampToValueAtTime(0.25, t + 0.02); o.start(t);
    setTimeout(function(){ try { o.stop(); ac.close(); } catch (e) {} }, 900);
  } catch (e) {}
  try { if (navigator.vibrate) navigator.vibrate([120, 80, 120]); } catch (e) {}
}
function timerState(key){
  if (!T[key]) return null;
  if (T[key].state === 'run'){
    var left = (T[key].end - Date.now()) / 1000;
    if (left <= 0){ T[key].state = 'done'; T[key].left = 0; beep(); toast('타이머 완료'); } else T[key].left = left;
  }
  return T[key];
}
function paintTimer(key){
  var st = T[key];
  if (!sheetEl) return;
  sheetEl.querySelectorAll('.ck-tmr').forEach(function(b){
    if (b.dataset.ckTk !== key) return;
    var sp = b.querySelector('span'); if (!sp) return;
    b.classList.remove('run', 'done');
    if (!st){ sp.textContent = fmtT(+b.dataset.ckTm); return; }
    if (st.state === 'run' || st.state === 'pause'){ b.classList.add('run'); sp.textContent = fmtT(st.left); }
    else { b.classList.add('done'); sp.textContent = '완료'; }
  });
}
function syncTimers(){ Object.keys(T).forEach(paintTimer); }
function tapTimer(key, total){
  var st = T[key];
  if (!st || st.state === 'done') T[key] = { state: 'run', total: total, end: Date.now() + total * 1000, left: total };
  else if (st.state === 'run'){ st.left = Math.max(0, (st.end - Date.now()) / 1000); st.state = 'pause'; }
  else if (st.state === 'pause'){ st.state = 'run'; st.end = Date.now() + st.left * 1000; }
  paintTimer(key);
}
setInterval(function(){
  Object.keys(T).forEach(function(k){ if (T[k] && T[k].state === 'run'){ timerState(k); paintTimer(k); } });
}, 250);

/* ---------- swap ---------- */
var SCATS = ['전체', '채소', '정육', '냉장', '건식', '소스'];
function renderSwap(){
  var ch = document.getElementById('ckSvpChips'), ls = document.getElementById('ckSlist'); if (!ch || !ls) return;
  ch.innerHTML = SCATS.map(function(c){ var n = c === '전체' ? D.swap.length : D.swap.filter(function(x){ return x.c === c; }).length; return '<button type="button" class="ck-chip' + (S.swapCat === c ? ' on' : '') + '" data-scat="' + c + '" aria-pressed="' + (S.swapCat === c) + '">' + c + ' <b>' + n + '</b></button>'; }).join('');
  var rows = D.swap.map(function(x, i){ return { x: x, i: i }; }).filter(function(o){ return S.swapCat === '전체' || o.x.c === S.swapCat; });
  ls.innerHTML = rows.map(function(o){
    return '<button type="button" class="ck-srow" data-ck-staff="' + o.i + '"><span class="ck-l"><span class="ck-sko">' + esc(o.x.ko) + '</span><span class="ck-srole">' + esc(o.x.role) + '</span></span><span class="ck-sit"><b>' + esc(o.x.c) + '</b>' + esc(o.x.it) + '</span>' + ICO.arrow + '</button>';
  }).join('');
}

/* ---------- shopping ---------- */
var CATS = ['정육', '냉장', '채소', '건식', '소스', '한국'];
function mergeList(){
  var si = S.serve === 2 ? 1 : 0, m = new Map();
  S.cart.forEach(function(id){
    var r = REC[id]; if (!r) return;
    r.ing.forEach(function(g){
      if (g.shop === 0) return;
      var key = g.it + '|' + g.u;
      if (!m.has(key)) m.set(key, { it: g.it, ko: g.ko.split('·')[0].trim(), c: g.c, u: g.u, v: 0 });
      m.get(key).v += g.q[si];
    });
  });
  return Array.from(m.entries()).map(function(e){ return Object.assign({ key: e[0] }, e[1]); });
}
function renderMerge(){
  var ml = document.getElementById('ckMergeList'), mb = document.getElementById('ckMergeBar'), cm = document.getElementById('ckCntMerge');
  if (!ml) return;
  var items = mergeList();
  if (!items.length){
    ml.innerHTML = '<div class="ck-empty" style="padding:18px 0">아직 담은 레시피가 없다.<br>「레시피 20」에서 + 담기를 누르면 여기에 합산된다.</div>';
    if (mb) mb.style.display = 'none'; if (cm) cm.textContent = ''; return;
  }
  var total = 0, done = 0, html = '';
  CATS.forEach(function(c){
    var arr = items.filter(function(i){ return i.c === c; }); if (!arr.length) return;
    html += '<div class="ck-catlab">' + c + '</div>';
    arr.forEach(function(i){
      total++; var ck = !!S.shop['m:' + i.key]; if (ck) done++;
      html += '<label class="ck-shrow' + (ck ? ' ck-done' : '') + '"><input class="ck-r" type="checkbox" data-ck-sid="m:' + esc(i.key) + '"' + (ck ? ' checked' : '') + '><span class="ck-box">' + ICO.ck + '</span>' +
        '<span class="ck-l"><span class="ck-shit">' + esc(i.it) + '</span><span class="ck-shko">' + esc(i.ko) + '</span></span><span class="ck-shq">' + qty(Math.round(i.v * 10) / 10, i.u) + '</span></label>';
    });
  });
  ml.innerHTML = html;
  if (mb) mb.style.display = 'flex';
  if (cm) cm.textContent = done + ' / ' + total + ' · ' + (S.serve === 2 ? '2인' : '5인') + ' 기준';
}
function renderPack(){
  var el = document.getElementById('ckPackList'); if (!el) return;
  var done = 0;
  el.innerHTML = D.pack.map(function(p){
    var ck = !!S.shop[p.id]; if (ck) done++;
    return '<label class="ck-shrow' + (ck ? ' ck-done' : '') + '"><input class="ck-r" type="checkbox" data-ck-sid="' + p.id + '"' + (ck ? ' checked' : '') + '><span class="ck-box">' + ICO.ck + '</span><span class="ck-l"><span class="ck-shit">' + esc(p.it) + '</span><span class="ck-shko">' + esc(p.note) + '</span></span><span class="ck-shq">' + esc(p.q) + '</span></label>';
  }).join('');
  var c = document.getElementById('ckCntPack'); if (c) c.textContent = done + ' / ' + D.pack.length;
}
function renderCore(){
  var el = document.getElementById('ckCoreList'); if (!el) return;
  var done = 0;
  el.innerHTML = D.core.map(function(p){
    var ck = !!S.shop[p.id]; if (ck) done++;
    return '<label class="ck-shrow' + (ck ? ' ck-done' : '') + '"><input class="ck-r" type="checkbox" data-ck-sid="' + p.id + '"' + (ck ? ' checked' : '') + '><span class="ck-box">' + ICO.ck + '</span><span class="ck-l"><span class="ck-shit">' + esc(p.it) + '</span><span class="ck-shko">' + esc(p.c) + '</span></span><span class="ck-shq">' + esc(p.q) + '</span></label>';
  }).join('');
  var c = document.getElementById('ckCntCore'); if (c) c.textContent = done + ' / ' + D.core.length;
}

/* ---------- tech ---------- */
function renderTech(){
  var el = document.getElementById('ckTech'); if (!el) return;
  el.innerHTML = D.techs.map(function(t, i){
    var body = '';
    if (t.kind === 'stores'){
      body = '<div class="ck-stores">' + t.stores.map(function(s){ return '<div class="ck-store"><b>' + esc(s[0]) + '</b><span>' + esc(s[1]) + '</span></div>'; }).join('') + '</div>';
    } else {
      var max = Math.max.apply(null, t.bars.map(function(b){ return b[1]; }));
      body = '<div class="ck-tbars">' + t.bars.map(function(b, j){
        var cls = '';
        if (t.kind === 'thermo') cls = b[1] > 70 ? ' hot' : (b[1] >= 60 ? ' warn' : ' cool');
        if (t.kind === 'gauge') cls = j === 0 ? ' cool' : (j === 1 ? '' : ' hot');
        return '<div class="ck-tbar ' + cls + '"><span class="ck-lbl">' + esc(b[0]) + '</span><span class="ck-trk"><span class="ck-fil" style="width:' + Math.round(b[1] / max * 100) + '%"></span></span><span class="ck-val">' + esc(b[2]) + '</span></div>';
      }).join('') + '</div>';
    }
    return '<article class="ck-tcard"><div class="ck-thead"><span class="ck-no">0' + (i + 1) + '</span><h3>' + esc(t.title) + '</h3><span class="ck-hd">' + esc(t.head) + '</span></div>' + body +
      '<ul class="ck-tnotes">' + t.notes.map(function(n){ return '<li>' + esc(n) + '</li>'; }).join('') + '</ul></article>';
  }).join('');
  var cl = document.getElementById('ckCreditList');
  if (cl) cl.innerHTML = D.credits.map(function(c){ return '<li>' + esc(c.k) + ' — ' + esc(c.title) + ' · ' + esc(c.artist || 'Wikimedia Commons') + ' · ' + esc(c.license) + (c.page ? ' · <a href="' + esc(c.page) + '" target="_blank" rel="noopener">원문</a>' : '') + '</li>'; }).join('');
}

/* ---------- views ---------- */
var VIEWS = [
  { k: 'recipes', l: '레시피', n: 20 },
  { k: 'swap', l: '치환표', n: 41 },
  { k: 'shop', l: '장보기', n: 0 },
  { k: 'tech', l: '공법·팁', n: 6 }
];
function renderBar(){
  var seg = document.getElementById('ckSeg'); if (!seg) return;
  seg.innerHTML = VIEWS.map(function(v){
    var badge = v.k === 'shop' ? '<span class="ck-bdg" id="ckBdg" hidden></span>' : '';
    return '<button type="button" role="tab" class="ck-segb' + (S.view === v.k ? ' on' : '') + '" data-v="' + v.k + '" aria-selected="' + (S.view === v.k) + '">' + v.l + (v.n ? ' <b>' + v.n + '</b>' : '') + badge + '</button>';
  }).join('');
  updateBadge();
  var en = document.getElementById('ckEn'); if (en){ var on = isEN(); en.hidden = !on; if (on) en.textContent = 'Korean home-cooking guide (KO content)'; }
}
function renderView(){
  var v = document.getElementById('ckView'); if (!v) return;
  if (S.view === 'recipes'){
    v.innerHTML = '<input class="ck-search" id="ckSearch" type="search" placeholder="레시피 · 재료 · 도구 검색" autocomplete="off" enterkeyhint="search" aria-label="검색" value="' + esc(S.q) + '">' +
      '<div class="ck-chips" id="ckChips" role="group" aria-label="분류"></div>' +
      '<div class="ck-grid" id="ckGrid"></div>';
    renderChips(); renderGrid();
  } else if (S.view === 'swap'){
    v.innerHTML = '<div class="ck-chips" id="ckSvpChips" role="group" aria-label="종류"></div>' +
      '<p class="ck-note">항목을 누르면 점원에게 보여주는 대형 카드가 열린다.</p><div class="ck-slist" id="ckSlist"></div>';
    renderSwap();
  } else if (S.view === 'shop'){
    v.innerHTML =
      '<div class="ck-shsec"><div class="ck-shh"><h3>출국 짐 — 딱 2종</h3><span class="ck-cnt" id="ckCntPack"></span></div><p class="ck-shsub">한국에서 가져가는 한식 재료는 이 둘뿐. 나머지는 현지 마트에서 해결한다.</p><div id="ckPackList"></div></div>' +
      '<div class="ck-shsec"><div class="ck-shh"><h3>1/13 첫날 · Super A&amp;O 코어 킷</h3><span class="ck-cnt" id="ckCntCore"></span></div><p class="ck-shsub">16박 공용 베이스 — 첫날 한 번에 사 둔다.</p><div id="ckCoreList"></div></div>' +
      '<div class="ck-shsec"><div class="ck-shh"><h3>선택한 레시피 장보기</h3><span class="ck-cnt" id="ckCntMerge"></span></div><p class="ck-shsub">레시피 카드의 <b>+ 담기</b>를 누르면 여기에 이탈리아어 재료로 자동 합산된다.</p><div id="ckMergeList"></div>' +
      '<div class="ck-copybar" id="ckMergeBar" style="display:none"><button type="button" class="ck-mini" id="ckCopyMerge">' + ICO.copy + '합산 목록 복사</button><button type="button" class="ck-mini ghost" id="ckClearCart">담은 레시피 비우기</button></div></div>';
    renderPack(); renderCore(); renderMerge();
    var cm = document.getElementById('ckCopyMerge');
    if (cm) cm.addEventListener('click', function(){
      var items = mergeList(), lines = [];
      CATS.forEach(function(c){ var arr = items.filter(function(i){ return i.c === c; }); if (!arr.length) return; lines.push('\n[' + c + ']'); arr.forEach(function(i){ lines.push('□ ' + i.it + ' — ' + qty(Math.round(i.v * 10) / 10, i.u)); }); });
      copy('it27 숙소 요리 장보기 (' + (S.serve === 2 ? '2인' : '5인') + ')\n' + lines.join('\n'), cm);
    });
    var cc = document.getElementById('ckClearCart');
    if (cc) cc.addEventListener('click', function(){ S.cart.clear(); saveCart(); syncCartUI(); renderMerge(); toast('담은 레시피를 비웠다'); });
  } else if (S.view === 'tech'){
    v.innerHTML = '<div class="ck-tgrid" id="ckTech"></div><details class="ck-credits" id="ckCredits"><summary>사진 출처 · 라이선스</summary><ol id="ckCreditList"></ol></details>';
    renderTech();
  }
}
function scrollCookTop(){
  var dr = document.getElementById('drBody'), top = document.getElementById('ckTop');
  if (!dr || !top) return;
  /* 서브탭 전환은 프로그램 스크롤 — it27 풀페이지 시트가 이걸 '아래로 스크롤'로 오인해 확장하지 않게 잠금 */
  try { if (bridge.keepSheet) bridge.keepSheet(); } catch (e) {}
  var y = top.getBoundingClientRect().top - dr.getBoundingClientRect().top + dr.scrollTop;
  try { dr.scrollTo({ top: Math.max(0, y), behavior: 'auto' }); } catch (e) { dr.scrollTop = Math.max(0, y); }
}
function setView(v){ if (!v || S.view === v) { renderBar(); return; } S.view = v; renderBar(); renderView(); scrollCookTop(); }

/* ---------- mount / events ---------- */
function onRootClick(e){
  var t = e.target; if (!(t instanceof Element)) return;
  var root = curRoot; if (!root || !root.contains(t)) return;
  var segb = t.closest('.ck-segb'); if (segb){ setView(segb.dataset.v); return; }
  var chip = t.closest('.ck-chip[data-chip]'); if (chip){ S.filter = chip.dataset.chip; renderChips(); renderGrid(); return; }
  var scat = t.closest('.ck-chip[data-scat]'); if (scat){ S.swapCat = scat.dataset.scat; renderSwap(); return; }
  var add = t.closest('.ck-add[data-ck-add]'); if (add){ toggleCart(add.dataset.ckAdd); return; }
  var open = t.closest('[data-ck-open]'); if (open){ openRecipe(open.dataset.ckOpen); return; }
  var stf = t.closest('[data-ck-staff]'); if (stf){ openStaff(+stf.dataset.ckStaff); return; }
}
function onRootChange(e){
  var t = e.target; if (!t || !t.matches) return;
  if (t.matches('input[data-ck-sid]')){
    var k = t.dataset.ckSid;
    S.shop[k] = t.checked; saveShop();
    var row = t.closest('.ck-shrow'); if (row) row.classList.toggle('ck-done', t.checked);
    if (k.indexOf('m:') === 0) renderMerge(); else if (k.indexOf('pack') === 0) renderPack(); else renderCore();
  }
}
function onRootInput(e){
  var t = e.target; if (!t || !t.matches || !t.matches('#ckSearch')) return;
  S.q = t.value; renderGrid();
}
function mount(root){
  if (!root) return;
  root.innerHTML = '<div class="ck-top" id="ckTop"><div class="ck-seg" id="ckSeg" role="tablist" aria-label="숙소 요리"></div></div>' +
    '<div class="ck-en" id="ckEn" hidden></div>' +
    '<div class="ck-view" id="ckView"></div>';
  curRoot = root;
  if (!root.__ckBound){
    root.addEventListener('click', onRootClick);
    root.addEventListener('change', onRootChange);
    root.addEventListener('input', onRootInput);
    root.__ckBound = true;
  }
  renderBar();
  renderView();
  ensureSheets();
}
function show(cmd){
  if (!cmd) return;
  if (cmd.view){ var vv = (cmd.view === 'cart' || cmd.view === 'shop') ? 'shop' : cmd.view; if (['recipes', 'swap', 'shop', 'tech'].indexOf(vv) < 0) vv = 'recipes'; S.view = vv; renderBar(); renderView(); scrollCookTop(); }
  if (cmd.filter){ S.view = 'recipes'; S.filter = cmd.filter; renderBar(); renderView(); scrollCookTop(); }
  if (cmd.swapCat){ S.view = 'swap'; S.swapCat = cmd.swapCat; renderBar(); renderView(); scrollCookTop(); }
  if (cmd.recipe && REC[cmd.recipe]){
    if (S.view !== 'recipes'){ S.view = 'recipes'; renderBar(); renderView(); }
    openRecipe(cmd.recipe);
  }
}

window.COOK27 = {
  mount: mount,
  show: show,
  state: function(){ return { view: S.view, filter: S.filter, q: S.q, swapCat: S.swapCat, serve: S.serve, cart: Array.from(S.cart), shop: S.shop, ingck: S.ingck, open: S.open, staffIdx: S.staffIdx, timers: Object.keys(T) }; },
  tabKey: function(){ return S.view === 'shop' ? 'cart' : (S.view === 'recipes' && S.filter === 't:pan' ? 'pan' : S.view); },
  openRecipe: openRecipe, openStaff: openStaff, close: closeUI, setView: setView,
  toggleCart: toggleCart, tapTimer: tapTimer, merge: mergeList, isEN: isEN
};
})();
