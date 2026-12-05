// Grouped bar charts for posts, drawn as SVG from inline JSON. No dependencies.
//
// Usage in a post (Markdown with raw HTML):
//   <figure class="chart-figure">
//     <figcaption class="chart-title">Title</figcaption>
//     <div class="chart-panels">
//       <div class="bar-chart" data-chart='{"title":"Generation","unit":"t/s","better":"higher",
//         "categories":["chat","agent"],
//         "series":[{"name":"Both GPUs","slot":1,"values":[17.3,16.0]}]}'></div>
//     </div>
//   </figure>
//
// "slot" picks a fixed colour (1 = blue, 2 = orange), so a series keeps its colour in every chart.
// "better" ("higher" or "lower"; anything else shows nothing) is shown next to the panel title.
// Optional: "capacity" on a series draws a faint track behind each bar up to that value
// (e.g. a GPU's total VRAM); "width" widens the drawing for a chart that spans the figure;
// "\n" in a category name starts a second label line.
(function () {
  var SVG = 'http://www.w3.org/2000/svg';

  function el(name, attrs, parent) {
    var node = document.createElementNS(SVG, name);
    for (var k in attrs) node.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(node);
    return node;
  }

  // A "nice" axis maximum and tick step above the largest value.
  function niceScale(max, ticks) {
    var raw = max / ticks;
    var mag = Math.pow(10, Math.floor(Math.log10(raw)));
    var step = [1, 2, 2.5, 5, 10].map(function (m) { return m * mag; })
      .find(function (s) { return s >= raw; });
    return { max: Math.ceil(max / step) * step, step: step };
  }

  // Values: whole numbers from 100 up, one decimal below. Axis ticks: as short as possible.
  function fmt(v) {
    return v >= 100 ? Math.round(v).toLocaleString('en-US') : v.toFixed(1);
  }
  function fmtTick(v) {
    return String(Math.round(v * 100) / 100);
  }

  // Path for a bar with 4px rounded top corners and a square base.
  function barPath(x, y, w, h, r) {
    r = Math.min(r, w / 2, h);
    return 'M' + x + ',' + (y + h) + 'V' + (y + r) + 'Q' + x + ',' + y + ' ' + (x + r) + ',' + y +
      'H' + (x + w - r) + 'Q' + (x + w) + ',' + y + ' ' + (x + w) + ',' + (y + r) + 'V' + (y + h) + 'Z';
  }

  function render(host) {
    var cfg = JSON.parse(host.getAttribute('data-chart'));
    var cats = cfg.categories, series = cfg.series;

    var head = document.createElement('div');
    head.className = 'chart-head';
    head.innerHTML = '<span class="chart-panel-title"></span><span class="chart-better"></span>';
    head.firstChild.textContent = cfg.title + (cfg.unit ? ' (' + cfg.unit + ')' : '');
    head.lastChild.textContent = cfg.better === 'lower' ? 'lower is better' : cfg.better === 'higher' ? 'higher is better' : '';
    host.appendChild(head);

    if (series.length > 1) {
      var legend = document.createElement('div');
      legend.className = 'chart-legend';
      series.forEach(function (s) {
        var item = document.createElement('span');
        item.className = 'chart-legend-item';
        item.innerHTML = '<span class="chart-swatch slot-' + s.slot + '"></span>';
        item.appendChild(document.createTextNode(s.name));
        legend.appendChild(item);
      });
      host.appendChild(legend);
    }

    var lines = Math.max.apply(null, cats.map(function (c) { return c.split('\n').length; }));
    var W = cfg.width || 420, H = 250 + 14 * (lines - 1);
    var m = { top: 22, right: 8, bottom: 30 + 14 * (lines - 1), left: 44 };
    var iw = W - m.left - m.right, ih = H - m.top - m.bottom;
    var all = [];
    series.forEach(function (s) { all = all.concat(s.values, s.capacity ? [s.capacity] : []); });
    var scale = niceScale(Math.max.apply(null, all), 4);
    var y = function (v) { return m.top + ih - (v / scale.max) * ih; };

    var svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': cfg.title }, host);

    // Recessive grid + y labels.
    for (var t = 0; t <= scale.max + 1e-9; t += scale.step) {
      el('line', { x1: m.left, x2: W - m.right, y1: y(t), y2: y(t), class: t === 0 ? 'chart-baseline' : 'chart-grid' }, svg);
      var lab = el('text', { x: m.left - 8, y: y(t) + 4, 'text-anchor': 'end', class: 'chart-axis' }, svg);
      lab.textContent = fmtTick(t);
    }

    var tip = document.createElement('div');
    tip.className = 'chart-tooltip';
    host.appendChild(tip);

    var band = iw / cats.length;
    var gap = 2;                                   // surface gap between adjacent bars
    var barW = Math.min(44, (band * 0.62 - gap * (series.length - 1)) / series.length);
    var groupW = barW * series.length + gap * (series.length - 1);

    cats.forEach(function (cat, ci) {
      var gx = m.left + band * ci + (band - groupW) / 2;
      var cx = m.left + band * ci + band / 2;
      var cl = el('text', { x: cx, y: m.top + ih + 20, 'text-anchor': 'middle', class: 'chart-axis chart-cat' }, svg);
      cat.split('\n').forEach(function (line, li) {
        var ts = el('tspan', { x: cx, dy: li ? 14 : 0 }, cl);
        ts.textContent = line;
      });
      var catText = cat.replace(/\n/g, ', ');

      series.forEach(function (s, si) {
        var v = s.values[ci];
        if (v == null) return;
        var x = gx + si * (barW + gap), top = y(v), h = m.top + ih - top;
        if (s.capacity) {
          el('path', { d: barPath(x, y(s.capacity), barW, m.top + ih - y(s.capacity), 4), class: 'chart-track' }, svg);
        }
        el('path', { d: barPath(x, top, barW, h, 4), class: 'chart-bar slot-' + s.slot }, svg);
        var vl = el('text', { x: x + barW / 2, y: (s.capacity ? Math.min(top, y(s.capacity)) : top) - 6, 'text-anchor': 'middle', class: 'chart-value' }, svg);
        vl.textContent = fmt(v);

        // Hit target: the whole column above the bar, wider than the mark.
        var hit = el('rect', { x: x - gap / 2, y: m.top, width: barW + gap, height: ih, class: 'chart-hit' }, svg);
        hit.addEventListener('mouseenter', function () {
          tip.innerHTML = '<span class="chart-swatch slot-' + s.slot + '"></span>';
          tip.appendChild(document.createTextNode(s.name + ' · ' + catText + ': '));
          var b = document.createElement('b');
          b.textContent = fmt(v) + (s.capacity ? ' of ' + fmt(s.capacity) : '') + (cfg.unit ? ' ' + cfg.unit : '');
          tip.appendChild(b);
          tip.style.display = 'block';
        });
        hit.addEventListener('mousemove', function (e) {
          var r = host.getBoundingClientRect();
          var left = e.clientX - r.left + 12;
          if (left + tip.offsetWidth > r.width) left = e.clientX - r.left - tip.offsetWidth - 12;
          tip.style.left = left + 'px';
          tip.style.top = (e.clientY - r.top - 34) + 'px';
        });
        hit.addEventListener('mouseleave', function () { tip.style.display = 'none'; });
      });
    });
  }

  function init() {
    document.querySelectorAll('.bar-chart[data-chart]').forEach(function (host) {
      try { render(host); } catch (e) { host.textContent = 'Chart failed to load.'; }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
