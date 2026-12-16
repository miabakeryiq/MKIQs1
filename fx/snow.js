/* Lightweight falling-snow layer for the menu players (CSS-only animation, no GIFs/canvas).
 *
 * Turn on:  add ?snow=1 to the screen URL  (e.g. .../operate/index.html?snow=1)
 *           or set  window.MENU_SNOW = true  before this script.
 * Turn off: remove ?snow=1.  Nothing else to edit.
 * Tuning:   window.MENU_SNOW_COUNT = 36   (fewer = lighter; 20-40 is plenty)
 *
 * Why it is safe for weak screens: every flake only animates `transform` (GPU-composited),
 * there are no blurs, shadows, filters or images, the count is small, and it lives in its own
 * layer under the prices, so publishing a new layout never restarts it.
 */
(function () {
  var on = new URLSearchParams(location.search).get("snow") === "1" || window.MENU_SNOW === true;
  if (!on) return;
  var wrapper = document.querySelector(".wrapper"), overlay = document.getElementById("overlay");
  if (!wrapper || !overlay) return;

  var COUNT = Math.max(5, Math.min(80, window.MENU_SNOW_COUNT || 36));
  var css = document.createElement("style");
  css.textContent =
    "#fx-snow{position:absolute;inset:0;z-index:2;pointer-events:none;overflow:hidden;contain:strict}" +
    "#fx-snow i{position:absolute;top:0;display:block;border-radius:50%;background:#f2f9ff;" +
    "border:2px solid rgba(95,150,210,.95);opacity:.95;animation:fx-fall linear infinite}" +
    "@keyframes fx-fall{from{transform:translate3d(0,-30px,0)}to{transform:translate3d(var(--dx),var(--h),0)}}";
  document.head.appendChild(css);

  var layer = document.createElement("div");
  layer.id = "fx-snow";
  wrapper.insertBefore(layer, overlay);          // above the video, below the prices

  function build() {
    layer.textContent = "";
    var h = layer.clientHeight + 40;
    for (var n = 0; n < COUNT; n++) {
      var f = document.createElement("i"), s = 7 + Math.random() * 10, dur = 9 + Math.random() * 10;
      f.style.cssText =
        "left:" + (Math.random() * 100).toFixed(1) + "%;width:" + s.toFixed(1) + "px;height:" + s.toFixed(1) + "px;" +
        "--h:" + h + "px;--dx:" + Math.round((Math.random() - 0.5) * 120) + "px;" +
        "animation-duration:" + dur.toFixed(1) + "s;animation-delay:-" + (Math.random() * dur).toFixed(1) + "s";
      layer.appendChild(f);
    }
  }
  build();
  var t; window.addEventListener("resize", function () { clearTimeout(t); t = setTimeout(build, 400); });
})();
