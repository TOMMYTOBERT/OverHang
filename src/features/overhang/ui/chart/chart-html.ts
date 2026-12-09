import { LWC_SOURCE } from './lwc-lib.generated'

// The page inside the chart's WebView: TradingView Lightweight Charts plus Overhang's walls and holder trades.
// The app talks to it with injectJavaScript (window.ovh(message)); the page answers with postMessage.
// The script is plain ES5 on purpose: it runs as-is in the phone's WebView, without Metro or TypeScript.

export const CHART_BG = '#0D0D0F'

const PAGE_SCRIPT = `
(function () {
  var LW = window.LightweightCharts;
  var UP = '#22C55E', DOWN = '#EF4444', LINE = '#FFFFFF', WALL = '249,115,22';
  var SUB = '₀₁₂₃₄₅₆₇₈₉';
  var precision = 4, mode = 'candles', bars = [], main = null, markers = null;
  var lastWalls = [], lastBasis = [], lastMarks = [], crossOn = false;

  function post(msg) {
    if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify(msg));
  }
  window.onerror = function (message, source, line) {
    post({ type: 'error', message: String(message) + ' (line ' + line + ')' });
  };

  // Tiny prices count their zeros like CoinGecko: 0.0₅1908 = 0.000001908. Same rule as chartPrice() in the app.
  function fmt(p) {
    if (!(p > 0)) return '';
    // At least the current price's decimals, more for prices far below it: they would round to zero otherwise.
    var s = p.toFixed(Math.min(Math.max(precision, 3 - Math.floor(Math.log10(p))), 18));
    var m = /^0\\.(000+)(\\d+)$/.exec(s);
    if (!m) return s;
    var n = String(m[1].length), sub = '';
    for (var i = 0; i < n.length; i++) sub += SUB[Number(n[i])];
    return '0.0' + sub + m[2];
  }
  function clock(d) { return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); }

  // Where the top holders bought, as horizontal bars like a volume profile: orange above the price for holders who are
  // underwater (they sell when they get their money back), green below for holders in profit. They grow from the left
  // edge, over the older candles, so the newest candles, the trade arrows and the wall tags keep the right side.
  // Bars are re-binned on every draw, so zooming the price axis splits or merges them.
  function Profile() {
    var self = this;
    this.basis = [];
    this.range = null;
    this.series = null;
    this.request = null;
    // Bars go behind the candles; their labels go on top, so candles never hide them.
    this.barView = {
      zOrder: function () { return 'bottom'; },
      renderer: function () { return { draw: function (target) { self.draw(target, false); } }; },
    };
    this.labelView = {
      zOrder: function () { return 'top'; },
      renderer: function () { return { draw: function (target) { self.draw(target, true); } }; },
    };
  }
  Profile.prototype.attached = function (p) { this.series = p.series; this.request = p.requestUpdate; };
  Profile.prototype.detached = function () { this.series = null; this.request = null; };
  Profile.prototype.paneViews = function () { return [this.barView, this.labelView]; };
  Profile.prototype.updateAllViews = function () {};
  Profile.prototype.set = function (basis, walls) {
    this.basis = basis;
    // Walls close above the price stay in view while you look at the latest candles.
    var near = walls.filter(function (w) { return w.near; });
    this.range = near.length
      ? { priceRange: {
          minValue: Math.min.apply(null, near.map(function (w) { return w.lo; })),
          maxValue: Math.max.apply(null, near.map(function (w) { return w.hi; })),
        } }
      : null;
    if (this.request) this.request();
  };
  Profile.prototype.autoscaleInfo = function (from, to) {
    return to >= bars.length - 3 ? this.range : null;
  };
  Profile.prototype.draw = function (target, labels) {
    var s = this.series, basis = this.basis;
    if (!s || !basis.length) return;
    target.useBitmapCoordinateSpace(function (scope) {
      var ctx = scope.context, W = scope.bitmapSize.width, H = scope.bitmapSize.height;
      var vr = scope.verticalPixelRatio, hr = scope.horizontalPixelRatio;
      var bin = Math.max(3, Math.round(7 * vr)), gap = Math.max(1, Math.round(vr)), rows = {}, max = 0;
      for (var i = 0; i < basis.length; i++) {
        var y = s.priceToCoordinate(basis[i].p);
        if (y === null) continue;
        y = y * vr;
        if (y < 0 || y >= H) continue;
        var k = Math.floor(y / bin);
        var r = rows[k] || (rows[k] = { under: 0, profit: 0 });
        if (basis[i].under) r.under += basis[i].pct;
        else r.profit += basis[i].pct;
        if (r.under + r.profit > max) max = r.under + r.profit;
      }
      if (!max) return;
      var maxW = W * 0.3;
      var keys = Object.keys(rows);
      // Only the three biggest bars get a number, or the labels pile up.
      var named = keys
        .filter(function (k) { return rows[k].under + rows[k].profit >= 1; })
        .sort(function (a, b) { return rows[b].under + rows[b].profit - (rows[a].under + rows[a].profit); })
        .slice(0, 3);
      ctx.font = '600 ' + Math.round(10 * vr) + 'px Roboto, system-ui, sans-serif';
      ctx.textBaseline = 'middle';
      for (var j = 0; j < keys.length; j++) {
        var row = rows[keys[j]], top = Number(keys[j]) * bin + gap, h = bin - gap, total = row.under + row.profit;
        var wu = (row.under / max) * maxW, wp = (row.profit / max) * maxW;
        if (!labels) {
          if (wu > 0) { ctx.fillStyle = 'rgba(' + WALL + ',0.7)'; ctx.fillRect(0, top, wu, h); }
          if (wp > 0) { ctx.fillStyle = 'rgba(34,197,94,0.45)'; ctx.fillRect(wu, top, wp, h); }
        } else if (named.indexOf(keys[j]) !== -1) {
          var text = total.toFixed(1) + '%', x = wu + wp + Math.round(4 * hr), pad = Math.round(3 * hr);
          ctx.fillStyle = 'rgba(13,13,15,0.75)';
          ctx.fillRect(x - pad, top + h / 2 - Math.round(7 * vr), ctx.measureText(text).width + 2 * pad, Math.round(14 * vr));
          ctx.fillStyle = row.under >= row.profit ? 'rgba(253,186,116,1)' : 'rgba(134,239,172,1)';
          ctx.fillText(text, x, top + h / 2);
        }
      }
    });
  };
  var profile = new Profile();
  var wallLines = [];

  var chart = LW.createChart(document.getElementById('chart'), {
    autoSize: true,
    layout: {
      background: { type: 'solid', color: BG },
      textColor: '#8A8A8A',
      fontSize: 11,
      fontFamily: 'Roboto, system-ui, sans-serif',
      attributionLogo: true,
    },
    grid: { vertLines: { color: 'rgba(255,255,255,0.04)' }, horzLines: { color: 'rgba(255,255,255,0.05)' } },
    // Log scale: a token that pumped from near zero at launch still shows its recent candles, and +100% walls fit.
    rightPriceScale: {
      borderVisible: false,
      mode: LW.PriceScaleMode.Logarithmic,
      scaleMargins: { top: 0.08, bottom: 0.24 },
    },
    timeScale: {
      borderVisible: false,
      timeVisible: true,
      secondsVisible: false,
      rightOffset: 5,
      barSpacing: 6,
      minBarSpacing: 1,
      // Times arrive in UTC; label them in the phone's own time zone.
      tickMarkFormatter: function (t, type) {
        var d = new Date(t * 1000);
        if (type === 0) return String(d.getFullYear());
        if (type === 1) return d.toLocaleDateString([], { month: 'short' });
        if (type === 2) return d.toLocaleDateString([], { day: 'numeric', month: 'short' });
        return clock(d);
      },
    },
    localization: {
      priceFormatter: fmt,
      timeFormatter: function (t) {
        var d = new Date(t * 1000);
        return d.toLocaleDateString([], { day: 'numeric', month: 'short' }) + ' ' + clock(d);
      },
    },
    crosshair: {
      mode: LW.CrosshairMode.Normal,
      vertLine: { color: 'rgba(255,255,255,0.35)', labelBackgroundColor: '#262626' },
      horzLine: { color: '#F97316', labelBackgroundColor: '#F97316' },
    },
    handleScroll: { mouseWheel: true, pressedMouseMove: true, horzTouchDrag: true, vertTouchDrag: false },
    handleScale: { mouseWheel: true, pinch: true, axisPressedMouseMove: { time: true, price: true } },
    kineticScroll: { touch: true, mouse: false },
    trackingMode: { exitMode: LW.TrackingModeExitMode.OnTouchEnd },
  });

  var volume = chart.addSeries(LW.HistogramSeries, {
    priceScaleId: 'vol',
    priceFormat: { type: 'volume' },
    lastValueVisible: false,
    priceLineVisible: false,
  });
  chart.priceScale('vol').applyOptions({ scaleMargins: { top: 0.8, bottom: 0 } });

  // Scale the price axis to the candle bodies in view, not their wicks: one odd near-zero fill on a young token would
  // otherwise squash every other candle into a thin band. A wick past the edge is simply cut off.
  // This replaces the series' own autoscale, primitives included, so the walls close above the price (the profile's
  // range while you look at the latest candles) are added back here; without them a near wall sits off the top.
  function bodyRange() {
    var r = chart.timeScale().getVisibleLogicalRange();
    if (!r || !bars.length) return null;
    var lo = Infinity, hi = -Infinity;
    for (var i = Math.max(0, Math.floor(r.from)); i <= Math.min(bars.length - 1, Math.ceil(r.to)); i++) {
      lo = Math.min(lo, bars[i][1], bars[i][4]);
      hi = Math.max(hi, bars[i][1], bars[i][4]);
    }
    var walls = profile.autoscaleInfo(r.from, r.to);
    if (walls && lo <= hi) {
      lo = Math.min(lo, walls.priceRange.minValue);
      hi = Math.max(hi, walls.priceRange.maxValue);
    }
    return lo <= hi ? { priceRange: { minValue: lo, maxValue: hi } } : null;
  }

  function makeMain() {
    if (markers) markers.detach();
    if (main) chart.removeSeries(main); // its wall lines go with it
    wallLines = [];
    main = mode === 'candles'
      ? chart.addSeries(LW.CandlestickSeries, {
          upColor: UP, downColor: DOWN, wickUpColor: UP, wickDownColor: DOWN, borderVisible: false,
          priceLineStyle: LW.LineStyle.Dashed, autoscaleInfoProvider: bodyRange,
        })
      : chart.addSeries(LW.AreaSeries, {
          lineColor: LINE, lineWidth: 2, topColor: 'rgba(255,255,255,0.16)', bottomColor: 'rgba(255,255,255,0)',
          priceLineStyle: LW.LineStyle.Dashed, lastPriceAnimation: LW.LastPriceAnimationMode.Continuous,
        });
    main.attachPrimitive(profile);
    markers = LW.createSeriesMarkers(main, []);
  }
  function toBar(c) {
    return mode === 'candles' ? { time: c[0], open: c[1], high: c[2], low: c[3], close: c[4] } : { time: c[0], value: c[4] };
  }
  function toVol(c) {
    var color = mode === 'line' ? 'rgba(255,255,255,0.14)' : c[4] >= c[1] ? 'rgba(34,197,94,0.4)' : 'rgba(239,68,68,0.4)';
    return { time: c[0], value: c[5], color: color };
  }
  function overlay(w, basis, m) {
    lastWalls = w;
    lastBasis = basis;
    lastMarks = m;
    profile.set(basis, w);
    if (!main) return;
    // Each real wall: a dashed line where its holders start breaking even, tagged on the price axis.
    for (var i = 0; i < wallLines.length; i++) main.removePriceLine(wallLines[i]);
    wallLines = w.map(function (x) {
      return main.createPriceLine({
        price: x.at, color: 'rgba(249,115,22,0.85)', lineWidth: 1, lineStyle: LW.LineStyle.Dashed,
        axisLabelVisible: true, axisLabelColor: '#F97316', axisLabelTextColor: '#000000', title: x.title,
      });
    });
    if (markers) markers.setMarkers(m.map(function (k) {
      return {
        time: k.t, price: k.p, size: k.size, text: k.text,
        position: k.sell ? 'atPriceTop' : 'atPriceBottom',
        shape: k.sell ? 'arrowDown' : 'arrowUp',
        color: k.sell ? DOWN : UP,
      };
    }));
  }

  window.ovh = function (msg) {
    try {
      if (msg.type === 'data') {
        var keep = msg.fit ? null : chart.timeScale().getVisibleLogicalRange();
        precision = msg.precision;
        bars = msg.candles;
        if (!main || msg.mode !== mode) { mode = msg.mode; makeMain(); }
        main.applyOptions({ priceFormat: { type: 'price', precision: precision, minMove: Math.pow(10, -precision) } });
        main.setData(bars.map(toBar));
        volume.setData(bars.map(toVol));
        overlay(msg.walls || lastWalls, msg.basis || lastBasis, msg.marks || lastMarks);
        var n = bars.length;
        if (keep) chart.timeScale().setVisibleLogicalRange(keep);
        else if (n) chart.timeScale().setVisibleLogicalRange({ from: Math.max(0, n - msg.visible), to: n + 4 });
      } else if (msg.type === 'tail' && main) {
        for (var i = 0; i < msg.candles.length; i++) {
          var c = msg.candles[i], j = bars.length - 1;
          while (j >= 0 && bars[j][0] > c[0]) j--;
          if (j >= 0 && bars[j][0] === c[0]) {
            var old = j < bars.length - 1; // a candle that already closed: a historical update
            bars[j] = c;
            main.update(toBar(c), old);
            volume.update(toVol(c), old);
          } else if (!bars.length || c[0] > bars[bars.length - 1][0]) {
            bars.push(c);
            main.update(toBar(c));
            volume.update(toVol(c));
          }
        }
      } else if (msg.type === 'overlay') {
        overlay(msg.walls, msg.basis, msg.marks);
      } else if (msg.type === 'snapshot') {
        post({ type: 'snapshot', uri: chart.takeScreenshot(true).toDataURL('image/png') });
      }
    } catch (e) {
      post({ type: 'error', message: String((e && e.message) || e) });
    }
  };

  // Hold on the chart for the crosshair; the app shows who breaks even at that price.
  chart.subscribeCrosshairMove(function (param) {
    if (!main || !param.point || param.time === undefined) {
      if (crossOn) post({ type: 'cross', on: false });
      crossOn = false;
      return;
    }
    crossOn = true;
    post({ type: 'cross', on: true, t: param.time, price: main.coordinateToPrice(param.point.y) });
  });

  post({ type: 'ready' });
})();
`

// The whole page as one string. Both scripts are inlined: the chart never loads code from the internet.
export function chartHtml() {
  const safe = (js: string) => js.replace(/<\/script/gi, '<\\/script')
  return (
    '<!doctype html><html><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">' +
    `<style>html,body{margin:0;height:100%;overflow:hidden;background:${CHART_BG};` +
    '-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}' +
    '#chart{position:absolute;inset:0}</style></head><body><div id="chart"></div>' +
    `<script>${safe(LWC_SOURCE)}</script>` +
    `<script>var BG = ${JSON.stringify(CHART_BG)};${safe(PAGE_SCRIPT)}</script>` +
    '</body></html>'
  )
}
