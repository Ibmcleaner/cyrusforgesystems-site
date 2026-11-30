// Season dashboard for the NFL predictor page. Draws three charts as inline SVG from the data the engine already
// publishes every run: data/chronicle.js (week by week) and data/latest.js (season record by tier). No libraries.
(function () {
  var ch = window.CYRUS_CHRONICLE;
  var data = window.CYRUS_DATA;
  var root = document.getElementById('dashboard');
  if (!root || !ch || !ch.weeks) return;

  var NS = 'http://www.w3.org/2000/svg';
  var C = { rb: '#7FD1A8', qb: '#E8622A', grid: '#2A415C', text: '#A9BCD2', dark: '#FFFFFF', loss: '#5B7190', guide: '#A9BCD2' };

  function svg(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    if (parent) parent.appendChild(e);
    return e;
  }
  function text(parent, x, y, str, attrs) {
    var t = svg('text', Object.assign({ x: x, y: y, fill: C.text, 'font-size': 12, 'font-family': 'Inter, system-ui, sans-serif' }, attrs || {}), parent);
    t.textContent = str; return t;
  }
  function pct(x) { return Math.round(x * 100) + '%'; }
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }

  var weeks = ch.weeks.filter(function (w) { return w.official && (w.status === 'graded' || w.status === 'partial') && (w.rb.core.wins + w.rb.core.losses + w.qb.core.wins + w.qb.core.losses) > 0; });
  if (!weeks.length) { root.hidden = true; return; }

  // ---- stat tiles -------------------------------------------------------------------------------------------
  function tot(mk) {
    var w = 0, l = 0, ex = 0;
    weeks.forEach(function (x) { var c = x[mk].core; w += c.wins; l += c.losses; ex += (c.expected_pct || 0) * (c.wins + c.losses); });
    return { w: w, l: l, pct: (w + l) ? w / (w + l) : 0, exp: (w + l) ? ex / (w + l) : 0 };
  }
  var rb = tot('rb'), qb = tot('qb');
  var autoRuns = 0, allRuns = 0;
  ch.weeks.forEach(function (x) { (x.runs || []).forEach(function (r) { allRuns++; if (r.published === 'auto') autoRuns++; }); });
  var tiles = document.getElementById('dash-tiles');
  [
    ['RB anytime touchdown', rb.w + '–' + rb.l, pct(rb.pct) + ' hit rate vs ' + pct(rb.exp) + ' expected, Strong + Moderate', 'rb'],
    ['QB passing yards', qb.w + '–' + qb.l, pct(qb.pct) + ' hit rate vs ' + pct(qb.exp) + ' expected, Strong + Moderate', 'qb'],
    ['Cards published', String(allRuns), autoRuns + ' published themselves, no hands on the keyboard', 'auto']
  ].forEach(function (t) {
    var d = el('div', 'dash-tile dash-' + t[3]);
    d.appendChild(el('div', 'dash-tile-label', t[0]));
    d.appendChild(el('div', 'dash-tile-value', t[1]));
    d.appendChild(el('div', 'dash-tile-sub', t[2]));
    tiles.appendChild(d);
  });

  // ---- chart 1: hit rate by week ----------------------------------------------------------------------------
  function lineChart(id, series, opts) {
    var host = document.getElementById(id); host.innerHTML = '';
    var cw = host.clientWidth || 640;
    var W = cw < 520 ? 420 : (opts.wide && cw >= 800 ? 1280 : 640), H = cw < 520 ? 240 : 260, L = 44, R = 16, T = 18, B = 36;
    var s = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': opts.aria }, host);
    var n = series[0].values.length;
    var x = function (i) { return L + (n > 1 ? i * (W - L - R) / (n - 1) : (W - L - R) / 2); };
    var lo = opts.min, hi = opts.max;
    var y = function (v) { return T + (hi - v) / (hi - lo) * (H - T - B); };
    // grid + axis labels
    opts.ticks.forEach(function (v) {
      svg('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), stroke: v === opts.guide ? C.guide : C.grid, 'stroke-width': 1, 'stroke-dasharray': v === opts.guide ? '4 4' : '' }, s);
      text(s, L - 8, y(v) + 4, opts.fmt(v), { 'text-anchor': 'end', 'font-size': 11 });
    });
    for (var i = 0; i < n; i++) text(s, x(i), H - 12, 'Wk ' + series[0].labels[i] + (weeks[i].status === 'partial' ? '*' : ''), { 'text-anchor': 'middle', 'font-size': 11 });
    series.forEach(function (sr) {
      var d = sr.values.map(function (v, i) { return (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1); }).join(' ');
      svg('path', { d: d, fill: 'none', stroke: sr.color, 'stroke-width': 2.5, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, s);
      sr.values.forEach(function (v, i) {
        var c = svg('circle', { cx: x(i), cy: y(v), r: 4, fill: '#132539', stroke: sr.color, 'stroke-width': 2.5 }, s);
        var t = svg('title', {}, c); t.textContent = sr.name + ', Week ' + sr.labels[i] + ': ' + opts.fmt(v) + (sr.detail ? ' (' + sr.detail[i] + ')' : '') + (weeks[i].status === 'partial' ? ', week still in progress' : '');
      });
    });
    var leg = el('div', 'dash-legend');
    series.forEach(function (sr) { var it = el('span', 'dash-key'); var sw = el('i'); sw.style.background = sr.color; it.appendChild(sw); it.appendChild(document.createTextNode(sr.name)); leg.appendChild(it); });
    if (opts.guideLabel) { var g = el('span', 'dash-key dash-key-guide'); var gi = el('i'); g.appendChild(gi); g.appendChild(document.createTextNode(opts.guideLabel)); leg.appendChild(g); }
    host.appendChild(leg);
  }
  var labels = weeks.map(function (w) { return w.week; });
  function render() {
  function hitSeries(mk, name, color) {
    return { name: name, color: color, labels: labels,
      values: weeks.map(function (w) { return w[mk].core.picks ? w[mk].core.win_pct : 0; }),
      detail: weeks.map(function (w) { return w[mk].core.wins + '–' + w[mk].core.losses; }) };
  }
  lineChart('dash-hit', [hitSeries('rb', 'RB anytime TD', C.rb), hitSeries('qb', 'QB passing yards', C.qb)],
    { min: 0, max: 1, ticks: [0, 0.25, 0.5, 0.75, 1], guide: 0.5, fmt: pct, guideLabel: '50%: a coin flip', aria: 'Hit rate by week, Strong and Moderate calls' });

  // ---- chart 2: record by tier ------------------------------------------------------------------------------
  (function () {
    var host = document.getElementById('dash-tier'); host.innerHTML = '';
    var rows = (data && data.record && data.record.rows) || [];
    var groups = [['RB TD', 'RB anytime TD', C.rb], ['QB YDS', 'QB passing yards', C.qb]];
    var bars = [];
    groups.forEach(function (g) {
      ['STRONG', 'MODERATE'].forEach(function (tier) {
        var r = rows.filter(function (x) { return x.market === g[0] && x.tier === tier; })[0];
        bars.push({ label: g[1].split(' ')[0] + ' ' + tier.charAt(0) + tier.slice(1).toLowerCase(), wins: r ? r.wins : 0, losses: r ? r.losses : 0, color: g[2], exp: r ? r.expected_pct : null });
      });
    });
    var W = 640, H = 260, L = 44, R = 16, T = 18, B = 48;
    var s = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'Season record by tier: right and wrong calls' }, host);
    var maxv = Math.max(4, Math.max.apply(null, bars.map(function (b) { return Math.max(b.wins, b.losses); })));
    var y = function (v) { return T + (maxv - v) / maxv * (H - T - B); };
    var step = Math.max(1, Math.ceil(maxv / 4));
    for (var v = 0; v <= maxv; v += step) { svg('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), stroke: C.grid }, s); text(s, L - 8, y(v) + 4, String(v), { 'text-anchor': 'end', 'font-size': 11 }); }
    var slot = (W - L - R) / bars.length, bw = Math.min(34, slot * 0.3);
    bars.forEach(function (b, i) {
      var cx = L + slot * (i + 0.5);
      var bx = cx - bw - 3, lx = cx + 3;
      svg('rect', { x: bx, y: y(b.wins), width: bw, height: y(0) - y(b.wins), fill: b.color, rx: 3 }, s);
      svg('rect', { x: lx, y: y(b.losses), width: bw, height: y(0) - y(b.losses), fill: C.loss, rx: 3 }, s);
      if (b.wins) text(s, bx + bw / 2, y(b.wins) - 5, String(b.wins), { 'text-anchor': 'middle', 'font-size': 11, fill: C.dark, 'font-weight': 600 });
      if (b.losses) text(s, lx + bw / 2, y(b.losses) - 5, String(b.losses), { 'text-anchor': 'middle', 'font-size': 11, fill: C.dark, 'font-weight': 600 });
      text(s, cx, H - 26, b.label.split(' ')[0], { 'text-anchor': 'middle', 'font-size': 11, fill: C.dark, 'font-weight': 600 });
      text(s, cx, H - 11, b.label.split(' ')[1], { 'text-anchor': 'middle', 'font-size': 11 });
    });
    var leg = el('div', 'dash-legend');
    [['Right', C.dark], ['Wrong', C.loss]].forEach(function (k) { var it = el('span', 'dash-key'); var sw = el('i'); sw.style.background = k[1]; it.appendChild(sw); it.appendChild(document.createTextNode(k[0])); leg.appendChild(it); });
    host.appendChild(leg);
  })();

  // ---- chart 3: running net (wins minus losses) ---------------------------------------------------------------
  function netSeries(mk, name, color) {
    var run = 0;
    return { name: name, color: color, labels: labels,
      values: weeks.map(function (w) { run += w[mk].core.wins - w[mk].core.losses; return run; }),
      detail: weeks.map(function (w) { return w[mk].core.wins + '–' + w[mk].core.losses + ' this week'; }) };
  }
  var ns = [netSeries('rb', 'RB anytime TD', C.rb), netSeries('qb', 'QB passing yards', C.qb)];
  var all = ns[0].values.concat(ns[1].values, [0]);
  var span = Math.max(2, Math.ceil(Math.max.apply(null, all.map(Math.abs)) / 2) * 2);
  var ticks = []; for (var t = -span; t <= span; t += span / 2) ticks.push(t);
  lineChart('dash-net', ns, { min: -span, max: span, ticks: ticks, guide: 0, fmt: function (v) { return (v > 0 ? '+' : '') + v; }, guideLabel: 'Even', wide: true, aria: 'Running record, right minus wrong, by week' });

  }
  render();
  var rt; window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(render, 150); });

  var lab = document.getElementById('dash-label');
  var partial = weeks.some(function (w) { return w.status === 'partial'; });
  if (lab) lab.textContent = ch.label + '. Strong + Moderate calls only, graded from the box score.' + (partial ? ' * The current week is still in progress.' : '') + ' Updated ' + ch.generated + '.';
})();
