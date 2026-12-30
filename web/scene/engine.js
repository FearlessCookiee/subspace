// ДВИЖОК. Одна логика на все обложки: кто где сидит, как ходит, отчёты, карточка, список.
// Обложка (covers/<имя>/cover.js) даёт только фон, места и (если есть) рисованных героев.
(function () {
'use strict';
const qs = new URLSearchParams(location.search), DEBUG = qs.has('debug'), FF = +(qs.get('ff') || 0), CELL = 20;
if (qs.has('seed')) { let sd = +qs.get('seed') || 1; Math.random = () => { sd |= 0; sd = sd + 0x6D2B79F5 | 0; let t = Math.imul(sd ^ sd >>> 15, 1 | sd); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } } // для проверок: одинаковый ход событий
const COVERS = window.COVERS || [];
let AG = (window.AGENTS || []).slice();
for (let i = AG.length + 1, n = +(qs.get('agents') || 0); i <= n; i++) AG.push({id: 'new' + i, color: ['#7b8fa6','#9a86b3','#7fa58c','#b39a6b'][i % 4],
  name: {ru: 'Агент ' + i, en: 'Agent ' + i, ar: 'وكيل ' + i}, role: {ru: 'новый агент', en: 'new agent', ar: 'وكيل جديد'}, st: 'tih',
  now: {ru: 'Осваивается', en: 'Settling in', ar: 'يستقر'}, today: {ru: 'Пока тихо', en: 'Quiet so far', ar: 'هدوء حتى الآن'}, url: ''});

// ---------- язык ----------
const T = {
  ru: {list: 'Список', hint: 'Колесо или кнопки: приблизить · тянуть: двигать · нажми на героя или предмет', now: 'Сейчас', today: 'Сегодня', open: 'Открыть сайт', call: 'Позвать с отчётом', talk: '💬 Поговорить',
       agent: 'Агент', state: 'Состояние', where: 'Куда ведёт', sub: 'Кто чем занят и что сделал сегодня. Данные пока пробные.', noseat: 'без места в комнатах, они в списке', nosite: 'сайта пока нет',
       st: {rab: 'работает', zhd: 'ждёт тебя', tih: 'тихо', lom: 'сломалось'}, view: 'Вид'},
  en: {list: 'List', hint: 'Wheel or buttons: zoom · drag: move · click a character or an object', now: 'Now', today: 'Today', open: 'Open the site', call: 'Call for a report', talk: '💬 Talk',
       agent: 'Agent', state: 'Status', where: 'Leads to', sub: 'Who is doing what and what got done today. Sample data for now.', noseat: 'have no seat in the rooms, see the list', nosite: 'no site yet',
       st: {rab: 'working', zhd: 'waiting for you', tih: 'quiet', lom: 'broken'}, view: 'View'},
  ar: {list: 'قائمة', hint: 'العجلة أو الأزرار: تكبير · اسحب للتحريك · اضغط على شخصية أو غرض', now: 'الآن', today: 'اليوم', open: 'افتح الموقع', call: 'اطلب تقريرًا', talk: '💬 تحدّث',
       agent: 'الوكيل', state: 'الحالة', where: 'يقود إلى', sub: 'من يفعل ماذا وما الذي أُنجز اليوم. البيانات تجريبية حاليًا.', noseat: 'بلا مكان في الغرف، تجدهم في القائمة', nosite: 'لا موقع بعد',
       st: {rab: 'يعمل', zhd: 'ينتظرك', tih: 'هدوء', lom: 'معطّل'}, view: 'العرض'}
};
const store = {get: k => { try { return localStorage.getItem(k) } catch (e) { return null } }, set: (k, v) => { try { localStorage.setItem(k, v) } catch (e) {} }};
let lang = qs.get('lang') || store.get('lang') || 'ru'; if (!T[lang]) lang = 'ru';
const tr = v => v == null ? '' : typeof v === 'string' ? v : (v[lang] || v.en || v.ru || '');
const STC = {rab: '#2f7d46', zhd: '#b8860b', tih: '#8c8372', lom: '#b03a3a'};

// ---------- состояние ----------
let cover = null, W = 1600, H = 900, bg = null, bgReady = false, heroes = [], stars = [], hidden = 0, now = 0, viewId = '';
const $ = id => document.getElementById(id), cv = $('c'), ctx = cv.getContext('2d');
let view = {x: 0, y: 0, k: 1}, fitK = 1;

function inPoly(p, x, y) { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[i], b = p[j]; if ((a[1] > y) != (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c } return c }
function makeGrid(r) { r.gw = Math.ceil(r.w / CELL); r.gh = Math.ceil(r.h / CELL); const g = r.grid = new Uint8Array(r.gw * r.gh);
  for (let gy = 0; gy < r.gh; gy++) for (let gx = 0; gx < r.gw; gx++) { const x = gx * CELL + CELL / 2, y = gy * CELL + CELL / 2;
    let ok = inPoly(r.floor, x, y); if (ok) for (const b of r.block) if (x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3]) { ok = false; break }
    g[gy * r.gw + gx] = ok ? 1 : 0 } }
function nearestFree(r, x, y) { const g = r.grid; let best = null, bd = 1e12;
  for (let gy = 0; gy < r.gh; gy++) for (let gx = 0; gx < r.gw; gx++) if (g[gy * r.gw + gx]) { const d = (gx * CELL + 10 - x) ** 2 + (gy * CELL + 10 - y) ** 2; if (d < bd) { bd = d; best = [gx, gy] } } return best }
function findPath(r, from, to, avoid) { const g0 = r.grid, GW = r.gw, GH = r.gh; let g = g0;
  if (avoid && avoid.length) { g = g0.slice(); for (const [ax, ay, ar] of avoid) for (let gy = Math.max(0, Math.floor((ay - ar / 1.7) / CELL)); gy <= Math.min(GH - 1, Math.floor((ay + ar / 1.7) / CELL)); gy++) for (let gx = Math.max(0, Math.floor((ax - ar) / CELL)); gx <= Math.min(GW - 1, Math.floor((ax + ar) / CELL)); gx++) g[gy * GW + gx] = 0 }
  const s = nearestFree(r, from[0], from[1]), e = nearestFree({grid: g, gw: GW, gh: GH}, to[0], to[1]); if (!s || !e) return [to];
  const key = (x, y) => y * GW + x, open = [[0, s[0], s[1]]], came = new Map(), cost = new Map([[key(...s), 0]]);
  const dirs = [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
  while (open.length) { let bi = 0; for (let i = 1; i < open.length; i++) if (open[i][0] < open[bi][0]) bi = i; const [, x, y] = open.splice(bi, 1)[0]; if (x == e[0] && y == e[1]) break;
    for (const [dx, dy] of dirs) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= GW || ny >= GH || !g[key(nx, ny)]) continue;
      if (dx && dy && (!g[key(x + dx, y)] || !g[key(x, y + dy)])) continue;
      const c = cost.get(key(x, y)) + (dx && dy ? 1.414 : 1); if (c < (cost.get(key(nx, ny)) ?? 1e9)) { cost.set(key(nx, ny), c); came.set(key(nx, ny), key(x, y)); open.push([c + Math.hypot(e[0] - nx, e[1] - ny), nx, ny]) } } }
  const path = []; let k = key(...e); if (!came.has(k) && k != key(...s)) return [to];
  while (k !== undefined) { path.push([(k % GW) * CELL + 10, Math.floor(k / GW) * CELL + 10]); k = came.get(k) }
  path.reverse(); if (g === g0 && inPoly(r.floor, to[0], to[1])) path.push(to);
  const out = [path[0]]; for (let i = 1; i < path.length - 1; i++) { const a = out[out.length - 1], b = path[i], c = path[i + 1]; if (Math.abs((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])) > 1) out.push(b) } out.push(path[path.length - 1]); return out }
const scaleAt = (room, y) => { const s = cover.rooms[room].scale; return s[0] + (y - s[1]) * s[2] };
function doorRoute(from, to) { // цепочка проходов из комнаты в комнату
  const q = [[from, []]], seen = new Set([from]);
  while (q.length) { const [r, path] = q.shift(); if (r === to) return path;
    for (const d of cover.doors) { const o = d.a === r ? d.b : d.b === r ? d.a : null; if (o && !seen.has(o)) { seen.add(o); q.push([o, path.concat([{door: d, from: r, to: o}])]) } } } return [] }

// ---------- герой ----------
class Hero {
  constructor(a, seat, art) { Object.assign(this, {a, id: a.id, home: seat, art, room: seat.room, x: seat.x, y: seat.y, face: seat.face || 1, pose: 'stand', alpha: 1, queue: [], t: Math.random() * 5000, dist: 0,
    bubble: null, seat: seat, atHome: true, busy: false, speed: 185, spr: {}, errT: 0, trip: 0, force: null});
    if (art) for (const n of new Set([...art.walk, ...art.poses, ...(art.front || []), ...(art.back || [])])) { const i = new Image(); i.src = cover.base + art.dir + n + '.png'; this.spr[n] = i } }
  say(text, ms = 5000) { if (text) this.bubble = {text, until: now + ms} }
  go(room, x, y) { this.queue.push({k: 'goto', room, to: [x, y]}); return this }
  wait(ms, pose, face, say) { this.queue.push({k: 'wait', ms, pose: pose || 'stand', face, say}); return this }
  sitAt(seat, ms, say) { this.queue.push({k: 'seat', seat, ms, say}); return this }
  then(fn) { this.queue.push({k: 'fn', fn}); return this }
  leave() { if (this.seat && this.seat.out) { this.x = this.seat.out[0]; this.y = this.seat.out[1]; this.alpha = 0 } this.seat = null; this.atHome = false }
  idle() { return this.atHome && !this.queue.length && !this.busy }
  update(dt) {
    this.t += dt; if (this.alpha < 1) this.alpha = Math.min(1, this.alpha + dt / 320); let q = this.queue[0];
    if (!q) { if (!this.atHome) { const h = this.home, p = h.out || [h.x, h.y]; this.go(h.room, p[0], p[1]); this.queue.push({k: 'enter'}); q = this.queue[0] }
      else { const ps = this.home.poses || ['work'], per = this.home.period || 6000; this.pose = this.force && now < this.force.until ? this.force.pose : ps[Math.floor(this.t / per) % ps.length]; return } }
    if (q.k === 'goto') { this.queue.shift(); const steps = []; for (const hop of doorRoute(this.room, q.room)) { const mine = hop.door.a === hop.from ? hop.door.pa : hop.door.pb; steps.push({k: 'lock', door: hop.door}, {k: 'walk', to: mine.at}, {k: 'portal', hop}) }
      steps.push({k: 'walk', to: q.to}); this.queue.unshift(...steps); q = this.queue[0] }
    if (q.k === 'lock') { q.t = (q.t || 0) + dt; if (!q.door._busy || q.door._busy === this || q.t > 20000) { q.door._busy = this; this.queue.shift(); q = this.queue[0] } else { this.pose = 'stand'; return } }   // в проход по одному
    if (q.k === 'walk') { if (!q.path) { q.path = findPath(cover.rooms[this.room], [this.x, this.y], q.to); q.i = 0 }
      const p = q.path[q.i], dx = p[0] - this.x, dy = p[1] - this.y, d = Math.hypot(dx, dy), s = scaleAt(this.room, this.y), sp = this.speed * s / (cover.light ? 1 : 0.45) * dt / 1000;
      const R = cover.personal || (cover.light ? 62 : 85), me = heroes.indexOf(this); let wait = false;      // не находить друг на друга
      if (d > 1 && !(q.pass > now)) for (const o of heroes) { if (o === this || o.room !== this.room || o.alpha < 0.5 || (o.seat && o.seat.out)) continue;
        const ex = o.x - this.x, ey = o.y - this.y; if (Math.hypot(ex, ey * 1.7) > R || ex * dx + ey * dy <= 0) continue;
        const moving = o.pose === 'walk' && !o.waiting;
        if (moving && heroes.indexOf(o) < me) { wait = true; break }
        if (!moving && !(q.av && q.av.has(o))) { (q.av = q.av || new Set()).add(o); const obs = heroes.filter(h => h !== this && h.room === this.room && h.pose !== 'walk' && !(h.seat && h.seat.out)).map(h => [h.x, h.y, R]); q.path = findPath(cover.rooms[this.room], [this.x, this.y], q.to, obs); q.i = 0; return }
        if (!moving) { q.stuck = (q.stuck || 0) + dt; if (q.stuck < 1500) { wait = true } else { q.pass = now + 2500; q.stuck = 0 } break } }
      this.waiting = wait; if (wait) { q.w = (q.w || 0) + dt; if (q.w < 3000) { this.pose = 'stand'; return } q.pass = now + 2500; q.w = 0; this.waiting = false } else q.w = 0;
      if (Math.abs(dx) > 2) this.face = dx > 0 ? 1 : -1;
      this.dir = Math.abs(dy) > Math.abs(dx) * 1.25 ? (dy > 0 ? 'front' : 'back') : 'side';   // идёт к нам, от нас или вбок: для этого у героя кадры front / back
      if (d <= sp) { this.x = p[0]; this.y = p[1]; this.dist += d / s; if (++q.i >= q.path.length) { this.queue.shift(); this.pose = 'stand' } }
      else { this.x += dx / d * sp; this.y += dy / d * sp; this.dist += sp / s; this.pose = 'walk' } }
    else if (q.k === 'portal') { const d = q.hop.door, A = d.a === q.hop.from ? d.pa : d.pb, B = d.a === q.hop.from ? d.pb : d.pa, half = 600; q.t = (q.t || 0) + dt; this.pose = 'walk';
      const fade = d.fade !== false, mv = (P, Q, f) => { const px = this.x; this.x = P[0] + (Q[0] - P[0]) * f; this.y = P[1] + (Q[1] - P[1]) * f; this.dist += Math.abs(this.x - px) / scaleAt(this.room, this.y) + 2 };
      if (q.t < half) { const f = q.t / half; mv(A.at, A.inn, f); if (fade) this.alpha = 1 - f; if (Math.abs(A.inn[0] - A.at[0]) > 2) this.face = A.inn[0] > A.at[0] ? 1 : -1 }
      else { if (!q.sw) { q.sw = 1; this.room = q.hop.to; if (Math.abs(B.inn[0] - B.at[0]) > 2) this.face = B.at[0] > B.inn[0] ? 1 : -1 } const f = Math.min(1, (q.t - half) / half); mv(B.inn, B.at, f); if (fade) this.alpha = f; if (f >= 1) { this.alpha = 1; if (d._busy === this) d._busy = null; this.queue.shift() } } }
    else if (q.k === 'wait') { if (!q.t) { if (q.face) this.face = q.face; this.say(tr(q.say), q.ms) } this.pose = q.pose; q.t = (q.t || 0) + dt; if (q.t >= q.ms) this.queue.shift() }
    else if (q.k === 'seat') { if (!q.t) { this.say(tr(q.say), q.ms); if (q.seat.out) this.alpha = 0 } this.seat = q.seat; this.x = q.seat.x; this.y = q.seat.y; this.face = q.seat.face || 1; this.pose = (q.seat.poses || ['sit'])[0]; q.t = (q.t || 0) + dt;
      if (q.t >= q.ms) { this.leave(); this.queue.shift() } }
    else if (q.k === 'enter') { this.queue.shift(); if (this.home.out) this.alpha = 0; this.seat = this.home; this.x = this.home.x; this.y = this.home.y; this.face = this.home.face || 1; this.atHome = true; this.busy = false }
    else if (q.k === 'fn') { this.queue.shift(); q.fn(this) }
  }
  get z() { return this.seat && this.seat.z != null ? this.seat.z : this.y }
  draw() {
    const r = cover.rooms[this.room], s = scaleAt(this.room, this.seat && this.seat.sy != null ? this.seat.sy : this.y), wx = r.ox + this.x, wy = r.oy + this.y, walking = this.pose === 'walk';
    ctx.save(); ctx.globalAlpha = this.alpha; ctx.translate(wx, wy);
    if (this.art) { const A = this.art; const turn = walking && A[this.dir] ? A[this.dir] : null; let name = turn ? turn[Math.floor(this.dist / (A.stride2 || 70)) % turn.length] : walking ? A.walk[Math.floor(this.dist / (A.stride || 115)) % A.walk.length] : this.pose; if (!this.spr[name]) name = (A.alias && A.alias[name]) || (A.alias && A.alias.stand) || 'stand';
      const im = this.spr[name]; if (!im || !im.complete || !im.naturalWidth) { ctx.restore(); return }
      const k = s * A.k, w = im.naturalWidth * k, h = im.naturalHeight * k, seated = this.seat && this.seat.z != null;
      if (!seated) { ctx.fillStyle = 'rgba(40,25,10,.22)'; ctx.beginPath(); ctx.ellipse(0, 0, 60 * s * 1.7, 17 * s * 1.7, 0, 0, 7); ctx.fill() }
      const ax = this.seat && this.seat.ax != null && !walking ? this.seat.ax : (A.ax && A.ax[name]) ?? 0.5;
      this.fv = this.fv == null || !walking || turn ? this.face : this.fv + Math.sign(this.face - this.fv) * Math.min(Math.abs(this.face - this.fv), 0.16);
      const fx = turn ? 1 : Math.abs(this.fv) < 0.1 ? (this.fv < 0 ? -0.1 : 0.1) : this.fv, cyc = this.dist / ((A.stride || 115) * A.walk.length) * Math.PI * 2, sw = A.sway || 0.012;
      if (turn) { const c2 = this.dist / (A.stride2 || 70) * Math.PI; ctx.translate(0, -Math.abs(Math.sin(c2)) * h * 0.014); ctx.rotate(Math.cos(c2) * 0.02) } else if (walking) { ctx.translate(0, -Math.abs(Math.sin(cyc)) * h * (A.sway ? 0.018 : 0.006)); ctx.rotate(Math.sin(cyc) * sw * this.face) }
      if (this.talk > now) { const pu = 0.82 + Math.sin(this.t / 260) * 0.15, g = ctx.createRadialGradient(0, -h * 0.72, h * 0.08, 0, -h * 0.72, h * 0.6); g.addColorStop(0, 'rgba(255,220,130,' + pu + ')'); g.addColorStop(1, 'rgba(255,220,130,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, -h * 0.72, h * 0.6, 0, 7); ctx.fill() }   // говорит сейчас: золотое свечение
      ctx.scale(fx, walking ? 1 : 1 + Math.sin(this.t / 900) * 0.006); ctx.drawImage(im, -w * ax, -h, w, h);
      this.box = [wx - w * 0.5, wy - h, w, h] }
    else { const h = cover.figure.h * s, col = this.a.color || '#8a8fa3', sw = walking ? Math.sin(this.dist / 16) * 0.09 : 0, bob = walking ? -Math.abs(Math.sin(this.dist / 16)) * h * 0.05 : Math.sin(this.t / 900) * h * 0.008;
      ctx.fillStyle = 'rgba(40,30,20,.16)'; ctx.beginPath(); ctx.ellipse(0, 0, h * 0.3, h * 0.085, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = STC[this.a.st] || STC.tih; ctx.lineWidth = Math.max(2, h * 0.035); ctx.beginPath(); ctx.ellipse(0, 0, h * 0.36, h * 0.11, 0, 0, 7); ctx.stroke();
      ctx.translate(0, bob); ctx.rotate(sw);
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(-h * 0.25, 0); ctx.quadraticCurveTo(-h * 0.27, -h * 0.5, -h * 0.1, -h * 0.62); ctx.lineTo(h * 0.1, -h * 0.62); ctx.quadraticCurveTo(h * 0.27, -h * 0.5, h * 0.25, 0); ctx.quadraticCurveTo(0, h * 0.07, -h * 0.25, 0); ctx.fill();
      ctx.beginPath(); ctx.arc(0, -h * 0.79, h * 0.19, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.beginPath(); ctx.arc(-h * 0.06, -h * 0.84, h * 0.07, 0, 7); ctx.fill();
      ctx.rotate(-sw); ctx.translate(0, -bob);
      if (cover.figure.label) { const f = Math.max(13, h * 0.17); ctx.font = '600 ' + f + 'px system-ui,"Segoe UI",Arial,sans-serif'; ctx.textAlign = 'center'; const nm = tr(this.a.name), tw = ctx.measureText(nm).width + f;
        ctx.fillStyle = cover.light ? 'rgba(255,253,248,.92)' : 'rgba(27,22,38,.78)'; ctx.beginPath(); ctx.roundRect(-tw / 2, h * 0.14, tw, f * 1.5, f * 0.75); ctx.fill();
        ctx.fillStyle = cover.light ? '#3d3524' : '#f0e2b6'; ctx.fillText(nm, 0, h * 0.14 + f * 1.08) }
      this.box = [wx - h * 0.4, wy - h, h * 0.8, h * 1.1] }
    ctx.restore();
  }
}

// ---------- режиссёр: отчёты и обходы ----------
let repT = 0, repI = 0, repBusy = false;
function sendReport(h) { const R = cover.report, s = R.seat, boss = heroes.find(x => x.a.boss); repBusy = true; h.busy = true; h.leave();
  h.go(s.room, (s.out || [s.x, s.y])[0], (s.out || [s.x, s.y])[1]).then(() => { if (boss && boss.atHome) boss.force = {pose: 'listen', until: now + R.ms} })
   .sitAt(s, R.ms, {ru: 'Сегодня: ' + tr(h.a.today), en: 'Today: ' + tr(h.a.today), ar: 'اليوم: ' + tr(h.a.today)}).then(() => { repBusy = false }) }
// ---------- общий сбор: все идут к главному и садятся, говорящий подсвечен ----------
let meet = null;
function gather(on, ms) { if (!cover || !cover.meet) return; const boss = heroes.find(x => x.a.boss), free = h => { for (const d of cover.doors) if (d._busy === h) d._busy = null; h.queue = []; h.waiting = false };
  if (on) { if (meet) { meet.until = now + (ms || 600000); return } meet = {until: now + (ms || 600000)}; repBusy = false; const M = cover.meet; let i = 0;
    for (const h of heroes) { if (h.a.boss) { free(h); h.force = {pose: 'listen', until: meet.until}; continue } if ((M.skip || []).includes(h.id)) { free(h); continue } const sp = M.seats[i++]; if (!sp) break;
      free(h); if (h.seat) h.leave(); h.atHome = false; h.busy = true; h.meet = true; const p = sp.out || [sp.x, sp.y]; h.go(sp.room, p[0], p[1]); if (sp.z != null) h.sitAt(sp, 1e9); else h.wait(1e9, sp.pose || 'stand', sp.face) } }
  else if (meet) { meet = null; repT = 0; for (const h of heroes) { h.talk = 0; if (h.a.boss) h.force = null; if (h.meet) { h.meet = false; free(h); if (h.seat) h.leave() } } } }
function speak(id, text, ms) { ms = ms || 7000; for (const h of heroes) h.talk = 0; const h = heroes.find(h => h.id === id); if (!h) return; h.talk = now + ms; h.bubble = null; h.say(tr(h.a.name) + ': ' + (text ? tr(text) : '♪ …'), ms) }
function director(dt) {
  if (meet) { if (now > meet.until) gather(false); return }
  const away = heroes.some(h => !h.atHome);   // по комнатам идёт кто-то один: спокойно и без толкотни
  for (const h of heroes) { const R = cover.rounds && cover.rounds[h.id]; if (!R) continue; h.errT -= dt;
    if (h.errT <= 0 && h.idle() && !away && !repBusy) { h.errT = R.period * (0.8 + Math.random() * 0.4); const trip = R.trips[h.trip++ % R.trips.length]; h.busy = true; h.leave(); for (const p of trip) h.go(p.room, p.x, p.y).wait(p.ms, p.pose, p.face, p.say) } }
  if (cover.report && !repBusy) { repT += dt; if (repT >= cover.report.every && !heroes.some(h => !h.atHome) && !heroes.some(h => h.a.boss && !h.idle())) { const c = heroes.filter(h => !h.a.boss); for (let i = 0; i < c.length; i++) { const h = c[(repI + i) % c.length]; if (h.idle()) { repI = (repI + i + 1) % c.length; repT = 0; sendReport(h); break } } } }
}

function seatAgent(a) { const c = cover, seat = c.seats[a.id] || c.spare[c._sp++]; if (!seat) { hidden++; return } const h = new Hero(a, seat, c.heroes[a.id]); const R = c.rounds[a.id]; if (R) h.errT = R.period * (0.15 + Math.random() * 0.3); heroes.push(h) }
// ---------- открыть обложку ----------
function openCover(def) {
  const c = Object.assign({rounds: {}, doors: [], seats: {}, spare: [], heroes: {}, hotspots: [], figure: {h: 110, label: true}, bubble: 20}, def, def.build ? def.build(AG, tr) : {});
  for (const d of c.doors) d._busy = null;
  cover = c; skyMap = null; W = c.size[0]; H = c.size[1]; heroes = []; stars = []; hidden = 0; repT = 0; repBusy = false; closeCard();
  if (typeof c.background === 'string') { bg = new Image(); bgReady = false; bg.onload = () => { bgReady = true }; bg.src = c.base + c.background }
  else { bg = document.createElement('canvas'); bg.width = W; bg.height = H; c.paint(bg.getContext('2d'), tr, W, H); bgReady = true }
  for (const k in c.rooms) { const r = c.rooms[k]; r.ox = r.ox || 0; r.oy = r.oy || 0; r.w = r.w || 1600; r.h = r.h || 900; r.scale = r.scale || [1, 0, 0]; r.block = r.block || []; r.front = r.front || []; makeGrid(r);
    if (r.window) for (let i = 0; i < 26; i++) stars.push({x: r.ox + r.window[0] + Math.random() * (r.window[2] - r.window[0]), y: r.oy + r.window[1] + Math.random() * (r.window[3] - r.window[1]), p: Math.random() * 7, s: 600 + Math.random() * 1400, r: 1 + Math.random() * 1.6}) }
  c._sp = 0;
  for (const a of AG) seatAgent(a);
  document.body.classList.toggle('light', !!c.light); resize(); chrome();
  meet = null; if (qs.has('gather')) gather(true, +qs.get('gather') > 1 ? +qs.get('gather') : 0);   // проверка: ?gather=1&ff=мс&speak=id
  for (let t = 0; t < FF; t += 33) { now += 33; director(33); for (const h of heroes) h.update(33) }
  if (qs.get('speak')) speak(qs.get('speak'), qs.get('text'));
}

// ---------- вид, приближение ----------
function resize() { cv.width = innerWidth * devicePixelRatio; cv.height = innerHeight * devicePixelRatio; fitK = Math.min(cv.width / W, cv.height / H); fit() }
function fit(whole) { // узкий экран (телефон): сцена во всю высоту, двигается пальцем; кнопка ▭ показывает всё целиком и обратно
  const fillK = cv.height / H, tall = W * fitK > 0 && H * fitK < cv.height * (qs.has('fill') ? 0.97 : 0.6);   // ?fill=1: всегда во всю высоту рамки, без полей, сцена двигается вбок view.k = tall && whole !== true ? Math.min(fillK, fitK * 6) : fitK; fit.whole = !(tall && whole !== true);
  const b = heroes.find(h => h.a.boss) || heroes[0], bx = b && cover ? cover.rooms[b.room].ox + b.home.x : W / 2; view.x = view.k > fitK ? cv.width / 2 - bx * view.k : (cv.width - W * view.k) / 2; view.y = (cv.height - H * view.k) / 2; clamp() }
function clamp() { const w = W * view.k, h = H * view.k; view.x = w < cv.width ? (cv.width - w) / 2 : Math.min(0, Math.max(cv.width - w, view.x)); view.y = h < cv.height ? (cv.height - h) / 2 : Math.min(0, Math.max(cv.height - h, view.y)) }
function zoomAt(cx, cy, f) { const k = Math.max(fitK, Math.min(fitK * 6, view.k * f)); view.x = cx - (cx - view.x) * k / view.k; view.y = cy - (cy - view.y) * k / view.k; view.k = k; clamp() }
addEventListener('resize', () => { if (cover) resize() });
cv.addEventListener('wheel', e => { e.preventDefault(); zoomAt(e.clientX * devicePixelRatio, e.clientY * devicePixelRatio, e.deltaY < 0 ? 1.15 : 1 / 1.15) }, {passive: false});
let moved = 0; const pts = new Map();
cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); moved = 0 });
cv.addEventListener('pointermove', e => { if (!pts.has(e.pointerId)) return; const prev = pts.get(e.pointerId);
  if (pts.size === 2) { const o = [...pts.entries()].find(([id]) => id !== e.pointerId)[1]; const d0 = Math.hypot(prev[0] - o[0], prev[1] - o[1]), d1 = Math.hypot(e.clientX - o[0], e.clientY - o[1]); zoomAt((e.clientX + o[0]) / 2 * devicePixelRatio, (e.clientY + o[1]) / 2 * devicePixelRatio, d1 / d0) }
  else { view.x += (e.clientX - prev[0]) * devicePixelRatio; view.y += (e.clientY - prev[1]) * devicePixelRatio; clamp() }
  moved += Math.abs(e.clientX - prev[0]) + Math.abs(e.clientY - prev[1]); pts.set(e.pointerId, [e.clientX, e.clientY]) });
cv.addEventListener('pointerup', e => { pts.delete(e.pointerId); if (moved >= 6) return; const wx = (e.clientX * devicePixelRatio - view.x) / view.k, wy = (e.clientY * devicePixelRatio - view.y) / view.k;
  const hit = [...heroes].sort((a, b) => b.z - a.z).find(h => h.box && wx > h.box[0] && wx < h.box[0] + h.box[2] && wy > h.box[1] && wy < h.box[1] + h.box[3]);
  if (hit) { hit.say(tr(T[lang].now) + ': ' + tr(hit.a.now), 6000); return openCard(hit.a) }
  for (const s of cover.hotspots) { const r = cover.rooms[s.room], x = wx - r.ox, y = wy - r.oy; if (x > s.rect[0] && x < s.rect[2] && y > s.rect[1] && y < s.rect[3]) { if (s.board) return openBoard(); if (s.url) { window.open(s.url, '_blank', 'noopener'); return } if (s.go) { const u = window[s.go]; if (window.parent !== window) { try { window.parent.postMessage({type: 'subspace-box', go: s.go, url: u || null}, '*') } catch (e) {} } if (u) { window.open(u, '_blank', 'noopener'); return } if (window.parent !== window) return; const b = AG.find(a => a.id === (s.agent || 'samost')); if (b) return openCard(b); return } const a = AG.find(a => a.id === s.agent); if (a) return openCard(a) } }
  closeCard() });
$('zi').onclick = () => zoomAt(cv.width / 2, cv.height / 2, 1.4); $('zo').onclick = () => zoomAt(cv.width / 2, cv.height / 2, 1 / 1.4); $('zf').onclick = () => fit(!fit.whole);

// ---------- карточка агента ----------
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
function openCard(a) { const t = T[lang], card = $('card');
  card.innerHTML = `<button class="x" aria-label="×">×</button><h2>${esc(tr(a.name))}</h2><p class="role">${esc(tr(a.role))}</p><span class="st ${a.st}">${t.st[a.st] || a.st}</span>
    <dl><dt>${t.now}</dt><dd>${esc(tr(a.now))}</dd><dt>${t.today}</dt><dd>${esc(tr(a.today))}</dd></dl>
    <div class="btns">${a.url ? `<a class="b" href="${esc(a.url)}" target="_blank" rel="noopener">${t.open} · ${esc(a.url.replace('https://', ''))}</a>` : `<span class="no">${t.nosite}</span>`}
    ${a.boss || !cover.report || !heroes.some(h => h.id === a.id) ? '' : `<button class="b call">${t.call}</button>`}${EMBED ? `<button class="b call talk">${t.talk}</button>` : ''}</div>`;
  card.hidden = false; card.querySelector('.x').onclick = closeCard;
  const talk = card.querySelector('.talk'); if (talk) talk.onclick = () => { parent.postMessage({type: 'subspace-chat', id: a.id}, location.origin); closeCard() };
  const call = card.querySelector('.call:not(.talk)'); if (call) call.onclick = () => { const h = heroes.find(h => h.id === a.id); if (h && h.idle() && !repBusy) { sendReport(h); repT = 0 } closeCard() } }
function closeCard() { $('card').hidden = true }
// ---------- доска «Где я есть»: сайты и ожидания. Данные: window.GDE_URL -> {saity:[{name,url,status}], zhdu:[{chto,kogda,gde,tip}]} ----------
const GT = {ru: {h: 'Где я есть', s: 'Сайты и площадки', z: 'Что ждёт', none: 'Пока пусто: список ожиданий ещё не подключён.', err: 'Не удалось получить свежий список.'},
  en: {h: 'Where I am', s: 'Sites and platforms', z: 'Waiting', none: 'Empty for now: the waiting list is not connected yet.', err: 'Could not load the fresh list.'},
  ar: {h: 'أين أنا', s: 'المواقع والمنصات', z: 'بانتظار', none: 'فارغ حاليًا: قائمة الانتظار لم تُربط بعد.', err: 'تعذّر تحميل القائمة.'}};
const GI = {proverit: '🔍', srok: '⏳', napisat: '✍', zhdat: '📨', neyasno: '❓'};
let gde = window.GDE || {saity: AG.filter(a => a.url).map(a => ({name: a.url.replace('https://', '').replace(/\/$/, ''), url: a.url, status: ''})), zhdu: []};
function boardEl() { let b = $('board'); if (b) return b; const st = document.createElement('style');
  st.textContent = `#board{position:fixed;inset:0;z-index:8;display:flex;align-items:center;justify-content:center;background:rgba(20,14,8,.55);padding:14px;box-sizing:border-box}#board[hidden]{display:none}
#board .cork{position:relative;width:min(1080px,100%);max-height:100%;overflow:auto;box-sizing:border-box;padding:26px 26px 30px;border:14px solid #6b4423;border-radius:10px;box-shadow:0 18px 50px rgba(0,0,0,.55),inset 0 0 0 2px #3f2612,inset 0 0 40px rgba(60,35,10,.45);
 background-color:#c79a62;background-image:radial-gradient(rgba(90,55,20,.28) 1px,transparent 1.6px),radial-gradient(rgba(255,235,200,.22) 1px,transparent 1.6px),radial-gradient(rgba(70,40,15,.18) 1.4px,transparent 2px);background-size:9px 9px,13px 13px,23px 23px;background-position:0 0,4px 6px,11px 3px}
#board .x{position:absolute;inset-inline-end:10px;top:6px;border:0;background:none;font-size:30px;color:#3f2612;cursor:pointer;line-height:1}
#board h2{display:inline-block;margin:0 0 6px;padding:6px 18px;background:#fbf3dc;color:#3a2a18;font:normal 24px Georgia,serif;transform:rotate(-1.2deg);box-shadow:0 3px 6px rgba(0,0,0,.3)}
#board h3{margin:18px 0 4px;color:#3f2612;font:italic 17px Georgia,serif;letter-spacing:.4px}#board .err{color:#5a1f1f;font:14px Georgia,serif;margin:4px 0}
#board .row{display:flex;flex-wrap:wrap;gap:20px 18px;padding:10px 4px}
#board .n{position:relative;display:block;width:168px;min-height:92px;box-sizing:border-box;padding:22px 14px 12px;color:#33261a;text-decoration:none;font:15px/1.3 Georgia,serif;box-shadow:2px 5px 9px rgba(40,20,5,.38);transition:transform .15s}
#board .n:hover{transform:rotate(0deg) scale(1.05)!important;z-index:2}#board .n b{display:block;font-size:16px;word-break:break-word}#board .n small{display:block;margin-top:5px;color:#6a5638;font-size:13px}
#board .n .d{display:inline-block;margin-bottom:4px;padding:1px 7px;border-radius:3px;background:rgba(255,255,255,.55);font-size:13px}
#board .n::before{content:"";position:absolute;top:-7px;left:50%;width:17px;height:17px;margin-left:-8px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff 0 12%,var(--pin,#c0392b) 30% 70%,rgba(0,0,0,.45) 100%);box-shadow:1px 3px 3px rgba(0,0,0,.4)}
#board .n.site{background:#fbf3dc}#board .n.neyasno{background:#ddd6cc;--pin:#5c5c5c}#board .n small.w{color:#8e2420;font-weight:bold}#board .n.srok{background:#f6b8b0;--pin:#8e2420}#board .n.proverit{background:#b9d8ee;--pin:#1f5f8b}#board .n.napisat{background:#c5e3b4;--pin:#2f6b3c}#board .n.zhdat{background:#f7e39a;--pin:#b9770e}#board .n.site{--pin:#6b2f8a}
#board .none{padding:8px 14px;background:#fbf3dc;font:15px Georgia,serif;color:#6a5638;transform:rotate(-.6deg);box-shadow:2px 4px 7px rgba(40,20,5,.3)}
@media(max-width:600px){#board .n{width:calc(50% - 9px)}#board .cork{padding:18px 12px 20px;border-width:9px}}`;
  document.head.appendChild(st); b = document.createElement('div'); b.id = 'board'; b.hidden = true; document.body.appendChild(b); b.onclick = e => { if (e.target === b) b.hidden = true }; return b }
function gdate(d) { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d || ''); return m ? m[3] + '.' + m[2] : (d || '') }
function showBoard(note) { const g = GT[lang] || GT.ru, b = boardEl(), z = (gde.zhdu || []).slice().sort((a, b) => String(a.kogda || '9999').localeCompare(String(b.kogda || '9999'))), rot = i => ((i * 37 % 9) - 4) * 0.8;
  b.innerHTML = `<div class="cork"><button class="x" aria-label="×">×</button><h2>${g.h}</h2>${note ? `<p class="err">${note}</p>` : ''}<h3>${g.s}</h3><div class="row">` +
    (gde.saity || []).map((x, i) => `<${x.url ? `a href="${esc(x.url)}" target="_blank" rel="noopener"` : 'div'} class="n site" style="transform:rotate(${rot(i)}deg)"><b>${esc(x.name || x.url || '')}</b>${x.status ? `<small>${esc(x.status)}</small>` : ''}${x.zhdet ? `<small class="w">⏳ ${esc(x.zhdet)}</small>` : ''}</${x.url ? 'a' : 'div'}>`).join('') +
    `</div><h3>${g.z}</h3><div class="row">` + (z.length ? z.map((x, i) => `<div class="n ${GI[x.tip] ? x.tip : 'zhdat'}" style="transform:rotate(${rot(i + 3)}deg)">${x.kogda ? `<span class="d">${GI[x.tip] || ''} ${esc(gdate(x.kogda))}</span>` : ''}<b>${esc(x.chto || '')}</b>${x.gde ? `<small>${esc(x.gde)}</small>` : ''}</div>`).join('') : `<div class="none">${g.none}</div>`) + '</div></div>';
  b.hidden = false; b.querySelector('.x').onclick = () => { b.hidden = true } }
function openBoard() { closeCard(); showBoard(); if (window.GDE_URL) fetch(window.GDE_URL).then(r => r.ok ? r.json() : Promise.reject()).then(d => { if (d && (d.saity || d.zhdu)) { gde = d; if (!boardEl().hidden) showBoard() } }).catch(() => { if (!boardEl().hidden) showBoard((GT[lang] || GT.ru).err) }) }

// ---------- список и кнопки ----------
function renderList() { const t = T[lang];
  $('list').innerHTML = `<h1>${esc(tr(cover && viewId !== 'spisok' ? cover.title : {ru: 'Подпространство', en: 'Subspace', ar: 'الفضاء الباطن'}))}</h1><p class="sub">${t.sub}</p><table><thead><tr><th>${t.agent}</th><th>${t.state}</th><th>${t.now}</th><th>${t.today}</th><th>${t.where}</th></tr></thead><tbody>` +
    AG.map(a => `<tr><td class="n"><b>${esc(tr(a.name))}</b><span>${esc(tr(a.role))}</span></td><td><span class="st ${a.st}">${t.st[a.st] || a.st}</span></td><td>${esc(tr(a.now))}</td><td>${esc(tr(a.today))}</td><td>${a.url ? `<a href="${esc(a.url)}" target="_blank" rel="noopener">${esc(a.url.replace('https://', ''))}</a>` : '—'}</td></tr>`).join('') + '</tbody></table>' }
function chrome() { const t = T[lang]; document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  $('views').innerHTML = `<span>${t.view}:</span>` + COVERS.map(c => `<button data-v="${c.id}" class="${viewId === c.id ? 'on' : ''}">${esc(tr(c.title))}</button>`).join('') + `<button data-v="spisok" class="${viewId === 'spisok' ? 'on' : ''}">${t.list}</button>` +
    `<i></i>` + ['ru', 'en', 'ar'].map(l => `<button data-l="${l}" class="${lang === l ? 'on' : ''}">${l.toUpperCase()}</button>`).join('');
  $('views').querySelectorAll('[data-v]').forEach(b => b.onclick = () => setView(b.dataset.v)); $('views').querySelectorAll('[data-l]').forEach(b => b.onclick = () => { lang = b.dataset.l; store.set('lang', lang); setView(viewId, true) });
  $('hint').textContent = t.hint + (hidden && viewId !== 'spisok' ? ' · +' + hidden + ' ' + t.noseat : ''); renderList() }
function setView(v, force) { if (v !== 'spisok' && !COVERS.some(c => c.id === v)) v = COVERS[0] ? COVERS[0].id : 'spisok'; const same = v === viewId; viewId = v; store.set('vid', v); document.body.classList.toggle('spisok', v === 'spisok');
  if (v === 'spisok') { document.body.classList.remove('light'); chrome() } else if (!same || force || !cover) openCover(COVERS.find(c => c.id === v)); else chrome() }

// ---------- кадр ----------
function bubble(h) { const b = h.bubble; if (!b || now > b.until || !h.box) { if (b && now > b.until) h.bubble = null; return } const F = cover.bubble;
  ctx.save(); ctx.font = F + 'px Georgia,"Times New Roman",serif'; ctx.textAlign = 'left'; const maxW = F * 15, words = b.text.split(' '), lines = []; let l = '';
  for (const w of words) { if (l && ctx.measureText(l + w).width > maxW) { lines.push(l); l = '' } l += w + ' ' } lines.push(l);
  const bw = Math.max(...lines.map(s => ctx.measureText(s).width)) + F * 1.2, bh = lines.length * F * 1.28 + F * 0.8; let bx = h.box[0] + h.box[2] / 2 - bw / 2, by = h.box[1] - bh - F * 0.7;
  bx = Math.max(20, Math.min(W - 20 - bw, bx)); by = Math.max(20, by);
  ctx.fillStyle = 'rgba(252,246,228,.97)'; ctx.strokeStyle = '#b9974a'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, F * 0.55); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#3a2a18'; if (lang === 'ar') { ctx.textAlign = 'right'; ctx.direction = 'rtl' } lines.forEach((s, i) => ctx.fillText(s.trim(), lang === 'ar' ? bx + bw - F * 0.6 : bx + F * 0.6, by + F * 1.35 + i * F * 1.28)); ctx.restore() }
// ---------- живая карта в окнах: cover.sky = [{x, y, mask}] в координатах фона, точки из window.ABYSS_MAP ----------
const SKYC = ['#F28E2B', '#B07AA1', '#BAB0AC', '#59A14F', '#9C755F', '#E15759', '#FF9DA7', '#4E79A7', '#76B7B2', '#EDC948'];
let skyMap = null;
function skyInit() { const M = window.ABYSS_MAP, P = [], S = 900, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  for (let i = 0; i < M.N.length; i += 5) P.push([parseInt(M.N.substr(i, 2), 36) / 1295, parseInt(M.N.substr(i + 2, 2), 36) / 1295, parseInt(M.N[i + 4], 36), i < 700]);
  g.strokeStyle = 'rgba(160,180,240,.3)'; g.lineWidth = 0.7; g.beginPath();
  for (let i = 0; i < M.E.length; i += 4) { const a = P[parseInt(M.E.substr(i, 2), 36)], b = P[parseInt(M.E.substr(i + 2, 2), 36)]; if (a && b) { g.moveTo(a[0] * S, a[1] * S); g.lineTo(b[0] * S, b[1] * S) } } g.stroke();
  for (const p of P) { g.fillStyle = SKYC[p[2]] || '#fff'; g.globalAlpha = p[3] ? 0.95 : 0.75; g.beginPath(); g.arc(p[0] * S, p[1] * S, p[3] ? 2.6 : 1.7, 0, 7); g.fill() }
  skyMap = {c, S, tw: P.filter((p, i) => i % 7 === 0).map(p => ({x: p[0], y: p[1], c: SKYC[p[2]], p: Math.random() * 7, s: 500 + Math.random() * 1300})), wins: cover.sky.map(w => { const im = new Image(); im.src = cover.base + w.mask; return {w, im, cv: document.createElement('canvas')} })} }
function drawSky() { if (!skyMap) skyInit();
  for (const o of skyMap.wins) { const im = o.im; if (!im.complete || !im.naturalWidth) continue; const w = im.naturalWidth, h = im.naturalHeight, q = 2, c = o.cv; if (c.width !== w * q) { c.width = w * q; c.height = h * q }
    const g = c.getContext('2d'), D = Math.max(w, h) * q * (o.w.zoom || 1.12), S = skyMap.S, k = D / S; g.globalCompositeOperation = 'source-over'; g.fillStyle = '#0a0f24'; g.fillRect(0, 0, c.width, c.height);
    g.save(); g.translate(c.width / 2, c.height / 2); g.rotate(now / 90000 + (o.w.turn || 0)); g.drawImage(skyMap.c, -D / 2, -D / 2, D, D);
    for (const t of skyMap.tw) { const a = 0.5 + 0.5 * Math.sin(now / t.s + t.p); g.globalAlpha = a; g.fillStyle = '#fffbe6'; g.beginPath(); g.arc((t.x - 0.5) * D, (t.y - 0.5) * D, (1.2 + a * 1.6) * k * 1.6, 0, 7); g.fill() }
    g.restore(); g.globalAlpha = 1; g.globalCompositeOperation = 'destination-in'; g.drawImage(im, 0, 0, c.width, c.height);
    ctx.drawImage(c, o.w.x, o.w.y, w, h) } }
let last = performance.now();
function tick(t) { const dt = Math.min(50, t - last); last = t; if (cover && viewId !== 'spisok') { now += dt; director(dt); for (const h of heroes) h.update(dt); draw() } requestAnimationFrame(tick) }
function draw() {
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = cover.light ? '#f3efe6' : '#1b1626'; ctx.fillRect(0, 0, cv.width, cv.height); ctx.setTransform(view.k, 0, 0, view.k, view.x, view.y);
  if (bgReady) ctx.drawImage(bg, 0, 0);
  if (cover.sky && window.ABYSS_MAP) drawSky(); else
  for (const s of stars) { const a = 0.5 + 0.5 * Math.sin(now / s.s + s.p); ctx.fillStyle = 'rgba(255,250,225,' + (a * 0.9) + ')'; ctx.beginPath(); ctx.arc(s.x, s.y, s.r * (0.6 + a * 0.7), 0, 7); ctx.fill() }
  const items = heroes.map(h => ({z: h.z + cover.rooms[h.room].oy, h}));
  for (const k in cover.rooms) for (const o of cover.rooms[k].front) items.push({z: o.base + cover.rooms[k].oy, o, r: cover.rooms[k]});
  items.sort((a, b) => a.z - b.z);
  for (const it of items) { if (it.h) it.h.draw(); else if (bgReady) { ctx.save(); ctx.beginPath(); it.o.p.forEach((p, i) => i ? ctx.lineTo(it.r.ox + p[0], it.r.oy + p[1]) : ctx.moveTo(it.r.ox + p[0], it.r.oy + p[1])); ctx.closePath(); ctx.clip(); ctx.drawImage(bg, 0, 0); ctx.restore() } }
  for (const h of heroes) bubble(h);
  if (DEBUG) for (const k in cover.rooms) { const r = cover.rooms[k], g = r.grid; ctx.fillStyle = 'rgba(0,200,120,.22)'; for (let i = 0; i < g.length; i++) if (g[i]) ctx.fillRect(r.ox + (i % r.gw) * CELL + 1, r.oy + Math.floor(i / r.gw) * CELL + 1, CELL - 2, CELL - 2);
    ctx.strokeStyle = 'red'; ctx.lineWidth = 2; for (const o of r.front) { ctx.beginPath(); o.p.forEach((p, i) => i ? ctx.lineTo(r.ox + p[0], r.oy + p[1]) : ctx.moveTo(r.ox + p[0], r.oy + p[1])); ctx.closePath(); ctx.stroke() }
    ctx.strokeStyle = 'blue'; for (const s of cover.hotspots) if (s.room === k) ctx.strokeRect(r.ox + s.rect[0], r.oy + s.rect[1], s.rect[2] - s.rect[0], s.rect[3] - s.rect[1]) }
}

// ---------- живые данные (необязательно) ----------
function pull() { fetch(window.AGENTS_URL).then(r => r.ok ? r.json() : null).then(merge).catch(() => {}) }
function merge(list) { if (!Array.isArray(list)) return; let added = false;
  for (const n of list) { if (!n || !n.id) continue; const a = AG.find(a => a.id === n.id); if (a) Object.assign(a, n); else { AG.push(n); added = true; if (cover && !cover.build) seatAgent(n) } }   // новый агент из сети сам садится на свободное место
  if (added && cover && cover.build && viewId !== 'spisok') openCover(COVERS.find(c => c.id === viewId)); else chrome() }   // обложка с build пересобирает комнаты под новое число агентов
if (window.AGENTS_URL) { const none = {ru: 'нет отчёта', en: 'no report yet', ar: 'لا تقرير بعد'}; for (const a of AG) { a.now = none; a.today = none; a.st = 'tih' }   // живые данные: пробные тексты не показываем
  for (const l in T) T[l].sub = T[l].sub.split('. ')[0] + '.'; setTimeout(pull, 0); setInterval(pull, 60000) }

// страница внутри другой (iframe того же адреса): данные можно прислать сообщением, а «Поговорить» уходит родителю
const EMBED = window.parent !== window;
addEventListener('message', e => { if (e.origin !== location.origin) return; const d = e.data; if (!d) return; if (d.type === 'subspace-agents') merge(d.list);
  if (d.type === 'subspace-cmd') { // команды от страницы-рамки: вид, язык, приближение
    if (d.lang && T[d.lang]) { lang = d.lang; store.set('lang', lang); setView(viewId, true) }
    if (d.view) setView(d.view === 'list' ? 'spisok' : d.view);
    if (d.gather != null) gather(!!d.gather, d.ms); if (d.speak) speak(d.speak, d.text, d.ms);   // сбор на разбор и кто говорит
    if (d.zoom === 'in') zoomAt(cv.width / 2, cv.height / 2, 1.4); else if (d.zoom === 'out') zoomAt(cv.width / 2, cv.height / 2, 1 / 1.4); else if (d.zoom === 'fit') fit(true) } });
// ?embed=1: сцена в чужой странице, свои кнопки и подсказку не показываем (ими управляет рамка через subspace-cmd)
if (qs.has('embed')) { document.body.classList.add('embed'); const st = document.createElement('style'); st.textContent = 'body.embed #hint,body.embed #zoom,body.embed #views{display:none!important}body.embed #list{padding-top:24px}'; document.head.appendChild(st) }

setView(qs.get('vid') || store.get('vid') || (COVERS[0] && COVERS[0].id) || 'spisok');
if (qs.get('card') === 'doska') openBoard(); else if (qs.get('card')) { const a = AG.find(a => a.id === qs.get('card')); if (a && cover) openCard(a) }
requestAnimationFrame(tick);
})();
