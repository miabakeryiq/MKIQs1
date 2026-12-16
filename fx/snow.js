/* Lightweight falling-snow layer for the menu players and the overlay editor.
 * CSS-only animation (transform only): no GIFs, canvas, blurs or shadows, so it is cheap on weak screens.
 *
 * Normal use: tick "Falling snow" in the editor (Screen effects) and Publish. The setting is saved in the
 * screen's layout and every player picks it up within ~30 seconds.
 * Overrides on a player URL:  ?snow=1 forces snow on, ?snow=0 forces it off.
 *
 * API: SNOWFX.apply(effects)  - effects = { snow: bool, snowCount: 5..80 }  (URL override wins)
 *      SNOWFX.mount(container, beforeEl, zIndex) - where the layer lives (players auto-mount to .wrapper)
 */
(function () {
  var param = new URLSearchParams(location.search).get("snow");
  var forced = param === "1" || window.MENU_SNOW === true ? true : (param === "0" ? false : null);
  var layer = null, cur = { on: false, count: 0 }, host = null, before = null, z = "2";

  function css() {
    if (document.getElementById("fx-snow-css")) return;
    var s = document.createElement("style");
    s.id = "fx-snow-css";
    s.textContent =
      "#fx-snow{position:absolute;inset:0;pointer-events:none;overflow:hidden;contain:strict}" +
      "#fx-snow i{position:absolute;top:0;display:block;border-radius:50%;background:#f2f9ff;" +
      "border:2px solid rgba(95,150,210,.95);opacity:.95;animation:fx-fall linear infinite}" +
      "@keyframes fx-fall{from{transform:translate3d(0,-30px,0)}to{transform:translate3d(var(--dx),var(--h),0)}}";
    document.head.appendChild(s);
  }

  function build() {
    layer.textContent = "";
    var h = layer.clientHeight + 40;
    for (var n = 0; n < cur.count; n++) {
      var f = document.createElement("i"), size = 7 + Math.random() * 10, dur = 9 + Math.random() * 10;
      f.style.cssText =
        "left:" + (Math.random() * 100).toFixed(1) + "%;width:" + size.toFixed(1) + "px;height:" + size.toFixed(1) + "px;" +
        "--h:" + h + "px;--dx:" + Math.round((Math.random() - 0.5) * 120) + "px;" +
        "animation-duration:" + dur.toFixed(1) + "s;animation-delay:-" + (Math.random() * dur).toFixed(1) + "s";
      layer.appendChild(f);
    }
  }

  function show() {
    if (!host) return;
    css();
    if (!layer) { layer = document.createElement("div"); layer.id = "fx-snow"; }
    layer.style.zIndex = z;
    if (!layer.parentNode) host.insertBefore(layer, before && before.parentNode === host ? before : null);
    build();
  }
  function hide() { if (layer && layer.parentNode) layer.parentNode.removeChild(layer); }

  function mount(container, beforeEl, zIndex) {
    host = container; before = beforeEl || null; z = zIndex == null ? "2" : String(zIndex);
    if (layer && layer.parentNode) hide();
    if (cur.on) show();
  }

  function apply(effects) {
    effects = effects || {};
    var on = forced !== null ? forced : !!effects.snow;
    var count = Math.max(5, Math.min(80, +effects.snowCount || window.MENU_SNOW_COUNT || 36));
    if (on === cur.on && count === cur.count && (!on || (layer && layer.parentNode))) return;
    cur = { on: on, count: count };
    if (on) show(); else hide();
  }

  // Players: default mount is above the video, below the prices
  var w = document.querySelector(".wrapper"), o = document.getElementById("overlay");
  if (w && o) host = w, before = o;
  var t; window.addEventListener("resize", function () { clearTimeout(t); t = setTimeout(function () { if (cur.on && layer && layer.parentNode) build(); }, 400); });

  window.SNOWFX = { apply: apply, mount: mount, forced: forced };
})();
