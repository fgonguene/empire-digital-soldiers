var BLOG_CONFIG = {
  name: "La Tribune des Soldats",
  baseline: "Les articles des Soldats d'Empire Digital Soldiers",
  site: "Empire Digital Soldiers",
  url: "https://www.empire-digitalsoldiers.org/blog/"
};
(function () {
  "use strict";
  var els = document.querySelectorAll("[data-blog-name]");
  for (var i = 0; i < els.length; i++) {
    els[i].textContent = BLOG_CONFIG.name;
  }
  var t = document.querySelector("[data-blog-title]");
  if (t) {
    document.title = t.getAttribute("data-blog-title") + " — " + BLOG_CONFIG.name + " · " + BLOG_CONFIG.site;
  }
  var canon = document.querySelector('link[rel="canonical"]');
  var pageUrl = canon ? canon.getAttribute("href") : window.location.href;
  var pageTitle = document.querySelector("[data-blog-title]")
    ? document.querySelector("[data-blog-title]").getAttribute("data-blog-title")
    : document.title;
  function setShare(id, href) {
    var a = document.getElementById(id);
    if (a) a.setAttribute("href", href);
  }
  setShare("share-fb", "https://www.facebook.com/sharer/sharer.php?u=" + encodeURIComponent(pageUrl));
  setShare("share-x", "https://twitter.com/intent/tweet?url=" + encodeURIComponent(pageUrl) + "&text=" + encodeURIComponent(pageTitle));
  setShare("share-wa", "https://wa.me/?text=" + encodeURIComponent(pageTitle + " — " + pageUrl));
  var btn = document.getElementById("share-copy");
  if (btn) {
    btn.addEventListener("click", function () {
      function done() {
        var lbl = btn.querySelector("span");
        var old = lbl ? lbl.textContent : "";
        btn.classList.add("ok");
        if (lbl) lbl.textContent = "Lien copié !";
        setTimeout(function () {
          btn.classList.remove("ok");
          if (lbl) lbl.textContent = old;
        }, 2200);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(pageUrl).then(done, function () { fallback(); });
      } else { fallback(); }
      function fallback() {
        var ta = document.createElement("textarea");
        ta.value = pageUrl;
        ta.style.position = "fixed"; ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand("copy"); } catch (e) {}
        document.body.removeChild(ta);
        done();
      }
    });
  }
})();
