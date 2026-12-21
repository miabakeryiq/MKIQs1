/* Item labels: the name of a menu item, drawn over the video in the menu's own look.
 * Shared by the editor and the three players so both show exactly the same thing.
 * item = {type:"item", label, fontSize, color:"dark|white|gold|red|#hex", align:"left|center", bg:true|"#hex"} */
(function () {
  var COLORS = { dark: "#111111", white: "#ffffff", gold: "#f5c518", red: "#d62828" };
  var FONT = '"Poppins","Montserrat","Helvetica Neue",Arial,sans-serif';
  window.ITEMLABEL = {
    colors: COLORS,
    isItem: function (it) { return it && it.type === "item"; },
    apply: function (el, it) {
      var s = el.style, c = it.color || "dark";
      s.color = COLORS[c] || c;
      s.fontFamily = FONT; s.fontWeight = "700"; s.letterSpacing = "-0.02em";
      s.textDecoration = "none"; s.textShadow = "none"; s.textAlign = "left";
      s.transform = it.align === "left" ? "translate(0,-50%)" : "translate(-50%,-50%)";   // left: x is the text's left edge
      if (it.bg) { s.background = it.bg === true ? "#ffffff" : it.bg; s.padding = "2px 8px"; }  // backing hides text printed in the video beneath
      else { s.background = ""; }
    }
  };
})();
