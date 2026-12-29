// ОБЛОЖКА «СВЕТЛАЯ»: ни одной картинки. Комнаты, мебель и фигурки рисует код.
// Если агентов больше, чем мест, справа сама пристраивается следующая комната с проходом.
(function () {
  var L = {
    study: {ru: 'Кабинет', en: 'Study', ar: 'المكتب'}, shop: {ru: 'Мастерская', en: 'Workshop', ar: 'الورشة'},
    room: {ru: 'Комната', en: 'Room', ar: 'غرفة'},
    desk: {ru: 'стол', en: 'desk', ar: 'مكتب'}, couch: {ru: 'кушетка для отчётов', en: 'report couch', ar: 'أريكة التقارير'},
    board: {ru: 'доска с нитями', en: 'thread board', ar: 'لوح الخيوط'}, win: {ru: 'окно', en: 'window', ar: 'نافذة'},
    box: {ru: 'письмо в бездну', en: 'letter to the abyss', ar: 'رسالة إلى الهاوية'},
    easel: {ru: 'мольберт', en: 'easel', ar: 'حامل الرسم'}, mirror: {ru: 'зеркало', en: 'mirror', ar: 'مرآة'},
    kitchen: {ru: 'кухня', en: 'kitchen', ar: 'المطبخ'}, scope: {ru: 'телескоп', en: 'telescope', ar: 'تلسكوب'},
    rug: {ru: 'ковёр', en: 'rug', ar: 'سجادة'}, table: {ru: 'общий стол', en: 'shared table', ar: 'طاولة مشتركة'},
    free: {ru: 'свободно', en: 'free', ar: 'شاغر'}, chair: {ru: 'кресло', en: 'armchair', ar: 'كرسي'}
  };
  var H = 1000, PER_ROOM = 8;

  function build(agents) {
    var named = ['samost','ten','giperkontrol','sublimaciya','persona','ego','trevoga','anima'];
    var strangers = agents.filter(function (a) { return named.indexOf(a.id) < 0; }).length;
    var extra = Math.max(0, Math.ceil((strangers - 4) / PER_ROOM));       // 4 свободных стола есть в мастерской
    var W = 2000 + extra * 900;
    // мебель: [x0,y0,x1,y1, подпись, вид]
    var F = {
      K: [[120,200,380,290,'desk','wood'],[420,118,700,140,'board','wall'],[250,118,380,134,'win','glass'],
          [640,200,700,260,'box','wood'],[290,640,390,740,'chair','soft'],[130,470,230,570,'chair','soft'],[440,780,700,860,'couch','soft']],
      M: [[850,190,1060,270,'desk','wood'],[1180,170,1250,230,'easel','wood'],[1400,118,1490,138,'mirror','glass'],
          [1620,180,1900,260,'kitchen','wood'],[1840,470,1900,530,'scope','wood'],[1922,400,1940,700,'win','glass'],
          [1230,440,1370,560,'table','wood'],
          [880,790,980,850,'free','wood'],[1040,790,1140,850,'free','wood'],[1200,790,1300,850,'free','wood'],[1360,790,1460,850,'free','wood']]
    };
    var rugs = [[1560,700,1820,870,'rug']];
    var rooms = {
      K: {ox: 0, oy: 0, w: W, h: H, title: 'study', rect: [60,120,760,900], floor: rectPoly(95,175,735,880)},
      M: {ox: 0, oy: 0, w: W, h: H, title: 'shop', rect: [800,120,1940,900], floor: rectPoly(835,175,1905,880)}
    };
    var doors = [{a: 'K', b: 'M', fade: false, pa: {at: [725,510], inn: [780,510]}, pb: {at: [845,510], inn: [780,510]}}];
    var gaps = [[760,460,800,560]];
    var seats = {
      samost: {room: 'K', x: 340, y: 705, face: 1, out: [340,600]},
      ten: {room: 'K', x: 180, y: 535, face: 1, out: [180,420]},
      giperkontrol: {room: 'M', x: 955, y: 395, face: 1}, sublimaciya: {room: 'M', x: 1215, y: 360, face: 1},
      persona: {room: 'M', x: 1445, y: 290, face: 1}, ego: {room: 'M', x: 1760, y: 390, face: 1},
      trevoga: {room: 'M', x: 1780, y: 600, face: 1}, anima: {room: 'M', x: 1755, y: 835, face: 1}
    };
    var spare = [930,1090,1250,1410].map(function (x) { return {room: 'M', x: x, y: 760, face: 1}; });
    var prev = 'M', px = 1940;
    for (var i = 0; i < extra; i++) {
      var id = 'R' + (i + 2), x0 = px + 40, x1 = x0 + 860;
      rooms[id] = {ox: 0, oy: 0, w: W, h: H, title: 'room', num: i + 2, rect: [x0,120,x1,900], floor: rectPoly(x0 + 35,175,x1 - 35,880)};
      F[id] = [];
      for (var k = 0; k < PER_ROOM; k++) {
        var cx = x0 + 130 + (k % 4) * 200, top = k < 4;
        F[id].push([cx - 55, top ? 190 : 790, cx + 55, top ? 250 : 850, 'free', 'wood']);
        spare.push({room: id, x: cx, y: top ? 385 : 760, face: 1});
      }
      doors.push({a: prev, b: id, fade: false, pa: {at: [px - 35,510], inn: [px + 20,510]}, pb: {at: [x0 + 45,510], inn: [px + 20,510]}});
      gaps.push([px, 460, x0, 560]);
      prev = id; px = x1;
    }
    for (var r in rooms) rooms[r].block = (F[r] || []).map(function (f) { return [f[0] - 12, f[1] - 12, f[2] + 12, f[3] + 12]; });
    return {
      size: [W, H], rooms: rooms, doors: doors, seats: seats, spare: spare,
      report: {every: 20000, ms: 8000, seat: {room: 'K', x: 570, y: 815, face: -1, out: [570,720]}},
      rounds: {
        samost: {period: 45000, trips: [[{room: 'K', x: 560, y: 190, ms: 3500}], [{room: 'M', x: 1130, y: 620, ms: 3000}, {room: 'M', x: 1560, y: 470, ms: 3000}]]},
        ten: {period: 38000, trips: [[{room: 'K', x: 600, y: 320, ms: 4000}], [{room: 'M', x: 1500, y: 640, ms: 3000}]]}
      },
      hotspots: [{room: 'K', rect: [640,200,700,260], go: 'ABYSS_URL'}],
      paint: function (c, tr) { paint(c, tr, W, rooms, F, rugs, gaps); }
    };
  }
  function rectPoly(a, b, c, d) { return [[a,b],[c,b],[c,d],[a,d]]; }
  function rr(c, x0, y0, x1, y1, r) { c.beginPath(); c.roundRect(x0, y0, x1 - x0, y1 - y0, r); }

  function paint(c, tr, W, rooms, F, rugs, gaps) {
    c.fillStyle = '#f3efe6'; c.fillRect(0, 0, W, H);
    c.textAlign = 'center';
    for (var id in rooms) {
      var R = rooms[id].rect;
      c.shadowColor = 'rgba(80,60,30,.16)'; c.shadowBlur = 26; c.shadowOffsetY = 8;
      rr(c, R[0], R[1], R[2], R[3], 22); c.fillStyle = '#fffdf8'; c.fill();
      c.shadowColor = 'transparent'; c.lineWidth = 5; c.strokeStyle = '#cdbf9f'; c.stroke();
      c.fillStyle = '#8a7a58'; c.font = '600 30px system-ui,"Segoe UI",Arial,sans-serif';
      c.fillText(tr(L[rooms[id].title]) + (rooms[id].num ? ' ' + rooms[id].num : ''), (R[0] + R[2]) / 2, 92);
    }
    gaps.forEach(function (g) {                    // проходы между комнатами
      c.fillStyle = '#fffdf8'; c.fillRect(g[0] - 6, g[1], g[2] - g[0] + 12, g[3] - g[1]);
      c.strokeStyle = '#cdbf9f'; c.lineWidth = 5; c.beginPath();
      c.moveTo(g[0] - 4, g[1]); c.lineTo(g[2] + 4, g[1]); c.moveTo(g[0] - 4, g[3]); c.lineTo(g[2] + 4, g[3]); c.stroke();
    });
    rugs.forEach(function (g) {
      rr(c, g[0], g[1], g[2], g[3], 18); c.fillStyle = '#f1dcd0'; c.fill(); c.strokeStyle = '#dcb9a6'; c.lineWidth = 3; c.setLineDash([10, 8]); c.stroke(); c.setLineDash([]);
      c.fillStyle = '#a98672'; c.font = '17px system-ui,"Segoe UI",Arial,sans-serif'; c.fillText(tr(L[g[4]]), g[0] + 50, g[1] + 28);
    });
    var look = {wood: ['#ead9b8', '#c9b185'], soft: ['#dfe6ea', '#aebcc6'], glass: ['#cfe6f3', '#8fbcd6'], wall: ['#efe3c4', '#c9b185']};
    for (var r in F) F[r].forEach(function (f) {
      var k = look[f[5]]; rr(c, f[0], f[1], f[2], f[3], f[5] === 'soft' ? 22 : 9); c.fillStyle = k[0]; c.fill(); c.lineWidth = 3; c.strokeStyle = k[1]; c.stroke();
      c.fillStyle = '#7d6c4a'; c.font = '16px system-ui,"Segoe UI",Arial,sans-serif';
      var thin = f[3] - f[1] < 40, ty = thin ? f[3] + 22 : f[1] + 26;
      if (f[4] !== 'chair' && f[2] - f[0] > 40) c.fillText(tr(L[f[4]]), (f[0] + f[2]) / 2, ty);
    });
  }

  (window.COVERS = window.COVERS || []).push({
    id: 'svetlaya', title: {ru: 'Светлая', en: 'Light', ar: 'الفاتحة'}, base: 'covers/svetlaya/',
    bubble: 21, light: true, figure: {h: 112, label: true}, build: build
  });
})();
