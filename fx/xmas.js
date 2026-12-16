/* Christmas decorations for the menu players and the overlay editor.
 *
 * Original flat vector art, animated with CSS transform/opacity only (cheap for weak screens):
 *   tree        - Christmas tree with twinkling lights
 *   snowman     - swaying snowman with hat and scarf
 *   gingerbread - wiggling gingerbread man
 *
 * They are placed like any other menu item: in the editor choose Add to menu > Decoration,
 * drag it into place and set its size. In the layout JSON they look like
 *   { "id": "fx_tree", "type": "fx", "fx": "tree", "x": 900, "y": 1500, "size": 160 }
 *
 * API:  XMAS.make(kind, widthPx) -> HTMLElement      XMAS.kinds -> { kind: {label, size, ratio} }
 */
(function () {
  if (window.XMAS) return;

  var css =
    ".xm{position:relative;display:block;pointer-events:none}" +
    ".xm svg{width:100%;height:100%;display:block;overflow:visible}" +
    ".xm-in{position:relative;width:100%;height:100%}" +
    ".xm-sway{transform-origin:50% 100%;animation:xm-sway 3.2s ease-in-out infinite alternate}" +
    ".xm-wig{transform-origin:50% 100%;animation:xm-wig 1.1s ease-in-out infinite alternate}" +
    ".xm-light{position:absolute;border-radius:50%;border:1px solid rgba(255,255,255,.8);" +
    "animation:xm-twinkle 1.3s ease-in-out infinite alternate}" +
    "@keyframes xm-sway{from{transform:rotate(-3deg)}to{transform:rotate(3deg)}}" +
    "@keyframes xm-wig{from{transform:rotate(-6deg) translateY(0)}to{transform:rotate(6deg) translateY(-4%)}}" +
    "@keyframes xm-twinkle{from{opacity:.25}to{opacity:1}}";
  var st = document.createElement("style");
  st.id = "xmas-css";
  st.textContent = css;
  document.head.appendChild(st);

  function star(cx, cy, R, r) {
    var p = [];
    for (var i = 0; i < 10; i++) {
      var a = (-90 + 36 * i) * Math.PI / 180, rad = i % 2 ? r : R;
      p.push((cx + rad * Math.cos(a)).toFixed(1) + "," + (cy + rad * Math.sin(a)).toFixed(1));
    }
    return p.join(" ");
  }

  var SVG = function (vb, body) {
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + vb + '">' + body + "</svg>";
  };

  var TREE = SVG("0 0 100 140",
    '<rect x="42" y="112" width="16" height="23" rx="2" fill="#8a5a2b" stroke="#5c3a17" stroke-width="2"/>' +
    '<polygon points="50,52 10,116 90,116" fill="#2a8f4e" stroke="#14532d" stroke-width="2.5" stroke-linejoin="round"/>' +
    '<polygon points="50,30 19,86 81,86" fill="#34a35a" stroke="#14532d" stroke-width="2.5" stroke-linejoin="round"/>' +
    '<polygon points="50,12 28,54 72,54" fill="#3db766" stroke="#14532d" stroke-width="2.5" stroke-linejoin="round"/>' +
    '<polygon points="' + star(50, 10, 10, 4.4) + '" fill="#ffd34d" stroke="#d99a00" stroke-width="1.6" stroke-linejoin="round"/>' +
    '<circle cx="36" cy="100" r="3.2" fill="#d32f2f"/><circle cx="64" cy="104" r="3.2" fill="#ffc107"/>' +
    '<circle cx="45" cy="72" r="2.8" fill="#ffc107"/><circle cx="58" cy="70" r="2.8" fill="#d32f2f"/>');
  // twinkling bulbs: [left%, top%, colour, delay s]
  var BULBS = [
    [50, 28, "#ff3b3b", 0], [41, 40, "#ffe14d", .3], [60, 42, "#4db6ff", .6],
    [34, 60, "#ffe14d", .9], [50, 64, "#ff3b3b", .2], [67, 61, "#7dff9a", .5],
    [25, 80, "#4db6ff", .8], [42, 86, "#ffe14d", .1], [58, 88, "#ff3b3b", .7],
    [75, 82, "#ffe14d", .4], [32, 96, "#7dff9a", .6], [50, 100, "#4db6ff", .3], [68, 97, "#ff3b3b", .9]
  ];

  var SNOWMAN = SVG("0 0 100 140",
    '<g stroke="#6b4423" stroke-width="3" stroke-linecap="round" fill="none">' +
    '<path d="M30 72 L8 56 M14 60 L10 50 M17 62 L8 62"/><path d="M70 72 L92 56 M86 60 L90 50 M83 62 L92 62"/></g>' +
    '<g fill="#fff" stroke="#8fb8e0" stroke-width="2.5">' +
    '<circle cx="50" cy="108" r="27"/><circle cx="50" cy="68" r="20"/><circle cx="50" cy="38" r="15"/></g>' +
    '<rect x="31" y="20" width="38" height="5" rx="2" fill="#222"/><rect x="37" y="3" width="26" height="19" rx="2" fill="#222"/>' +
    '<rect x="37" y="13" width="26" height="4.5" fill="#c62828"/>' +
    '<circle cx="44" cy="35" r="2.1" fill="#222"/><circle cx="56" cy="35" r="2.1" fill="#222"/>' +
    '<polygon points="50,39 67,42.5 50,45" fill="#f57c00"/>' +
    '<g fill="#222"><circle cx="42" cy="46" r="1.2"/><circle cx="45.5" cy="48.5" r="1.2"/><circle cx="50" cy="49.5" r="1.2"/><circle cx="54.5" cy="48.5" r="1.2"/><circle cx="58" cy="46" r="1.2"/></g>' +
    '<rect x="33" y="51" width="34" height="9" rx="4.5" fill="#c62828"/><rect x="55" y="55" width="10" height="24" rx="3" fill="#c62828"/>' +
    '<path d="M55 64 H65 M55 70 H65" stroke="#fff" stroke-width="1.6"/>' +
    '<g fill="#222"><circle cx="50" cy="76" r="2.4"/><circle cx="50" cy="88" r="2.4"/><circle cx="50" cy="100" r="2.4"/></g>');

  function gbShapes() {
    return '<circle cx="50" cy="24" r="17"/><rect x="35" y="38" width="30" height="40" rx="13"/>' +
      '<rect x="4" y="41" width="42" height="14" rx="7" transform="rotate(-16 40 48)"/>' +
      '<rect x="54" y="41" width="42" height="14" rx="7" transform="rotate(16 60 48)"/>' +
      '<rect x="33" y="66" width="14" height="48" rx="7" transform="rotate(9 40 70)"/>' +
      '<rect x="53" y="66" width="14" height="48" rx="7" transform="rotate(-9 60 70)"/>';
  }
  var GINGER = SVG("0 0 100 122",
    '<g fill="#c7772f" stroke="#8a4a1c" stroke-width="7" stroke-linejoin="round">' + gbShapes() + "</g>" +
    '<g fill="#c7772f">' + gbShapes() + "</g>" +
    '<g fill="#fff"><circle cx="43" cy="21" r="2.4"/><circle cx="57" cy="21" r="2.4"/></g>' +
    '<path d="M42 29 Q50 36 58 29" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round"/>' +
    '<circle cx="50" cy="48" r="3.4" fill="#d32f2f"/><circle cx="50" cy="60" r="3.4" fill="#2e7d32"/>' +
    '<g stroke="#fff" stroke-width="2.4" stroke-linecap="round" fill="none">' +
    '<path d="M9 51 l3 -4 l3 4 l3 -4"/><path d="M91 51 l-3 -4 l-3 4 l-3 -4"/>' +
    '<path d="M31 109 l3 3 l3 -3 l3 3"/><path d="M60 109 l3 3 l3 -3 l3 3"/></g>');

  var KINDS = {
    tree:        { label: "Christmas tree", size: 150, ratio: 1.4,  svg: TREE,    anim: "",        bulbs: BULBS },
    snowman:     { label: "Snowman",        size: 130, ratio: 1.4,  svg: SNOWMAN, anim: "xm-sway", bulbs: null },
    gingerbread: { label: "Gingerbread man", size: 120, ratio: 1.22, svg: GINGER,  anim: "xm-wig",  bulbs: null }
  };

  function make(kind, size) {
    var k = KINDS[kind] || KINDS.tree;
    size = Math.max(20, +size || k.size);
    var el = document.createElement("div");
    el.className = "xm xm-" + (KINDS[kind] ? kind : "tree");
    el.style.width = size + "px";
    el.style.height = Math.round(size * k.ratio) + "px";
    var inner = document.createElement("div");
    inner.className = "xm-in" + (k.anim ? " " + k.anim : "");
    inner.innerHTML = k.svg;
    if (k.bulbs) {
      var d = Math.max(4, Math.round(size * 0.075));
      k.bulbs.forEach(function (b) {
        var l = document.createElement("i");
        l.className = "xm-light";
        l.style.cssText = "left:" + (b[0] - 3.75) + "%;top:" + (b[1] / 1.4 - 2.7).toFixed(1) + "%;width:" + d + "px;height:" + d +
          "px;background:" + b[2] + ";animation-delay:-" + b[3] + "s";
        inner.appendChild(l);
      });
    }
    el.appendChild(inner);
    return el;
  }

  var kinds = {};
  Object.keys(KINDS).forEach(function (n) { kinds[n] = { label: KINDS[n].label, size: KINDS[n].size, ratio: KINDS[n].ratio }; });
  // Seasonal window: effects.from / effects.until are "YYYY-MM-DD" (inclusive, the screen's own local date).
  // Empty = no limit. Outside the window the players hide the snow and every decoration.
  function today() {
    var d = new Date(), m = d.getMonth() + 1, day = d.getDate();
    return d.getFullYear() + "-" + (m < 10 ? "0" : "") + m + "-" + (day < 10 ? "0" : "") + day;
  }
  function active(effects) {
    var e = effects || {}, t = today();
    return (!e.from || t >= e.from) && (!e.until || t <= e.until);
  }
  window.XMAS = { make: make, kinds: kinds, active: active, today: today };
})();
