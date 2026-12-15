// Waitlist mode: the one switch. true = "currently full, with a waitlist"
// wording and popup sitewide; false = normal booking ("Currently accepting
// new clients"). The page HTML always holds the normal wording; the
// waitlist block at the end of this file rewrites it when this is true.
const WAITLIST_ACTIVE = true;

document.addEventListener("DOMContentLoaded",function(){const e=document.querySelector(".nav-toggle"),t=document.querySelectorAll(".main-nav__list");e&&e.addEventListener("click",function(){t.forEach(function(e){e.classList.toggle("is-open")}),e.classList.toggle("is-active");const n="true"===e.getAttribute("aria-expanded");e.setAttribute("aria-expanded",String(!n))}),document.querySelectorAll(".main-nav__item--has-dropdown > .main-nav__link").forEach(function(e){e.addEventListener("click",function(e){window.innerWidth<=999&&(e.preventDefault(),this.parentElement.classList.toggle("is-open"))})}),document.querySelectorAll(".faq-item__question").forEach(function(e){e.addEventListener("click",function(){const e=this.closest(".faq-item"),t=e.classList.contains("is-open");document.querySelectorAll(".faq-item").forEach(function(e){e.classList.remove("is-open")}),t||e.classList.add("is-open")})})});

// GA4: count clicks on the SimplePractice booking links (a.spwidget-button).
// Registered on window in the capture phase, before the waitlist handler
// below, because that handler calls stopImmediatePropagation and would
// otherwise swallow the click. Never prevents or stops the click, sends no
// custom parameters, and skips portal links (data-waitlist-exempt).
window.addEventListener("click", function (e) {
  var a = e.target && e.target.closest ? e.target.closest("a.spwidget-button") : null;
  if (!a || a.hasAttribute("data-waitlist-exempt") || a.hasAttribute("data-iw-replay")) return;
  if (typeof gtag === "function") gtag("event", "consult_click");
}, true);

// SimplePractice widget: integration-1.0.js is loaded once, on the first
// pointerdown, touchstart, keydown or scroll, instead of on page load (its
// hidden booking iframe cost ~1.1s of main-thread blocking time). The script
// binds every [data-spwidget-autobind] button as soon as it runs. Every
// button keeps its href to the SimplePractice booking site, so booking still
// works if the script is slow or blocked: a click that arrives before the
// script has run is held until it loads, then replayed to open the widget,
// or after 4s (or a load error) the browser goes to the href instead.
(function () {
  var SRC = "https://widget-cdn.simplepractice.com/assets/integration-1.0.js";
  var EVENTS = ["pointerdown", "touchstart", "keydown", "scroll"];
  var state = "idle"; // idle | loading | ready | failed
  var waiting = [];
  function settle(ok) {
    state = ok ? "ready" : "failed";
    var q = waiting; waiting = [];
    q.forEach(function (fn) { fn(ok); });
  }
  function load() {
    if (state !== "idle") return;
    state = "loading";
    EVENTS.forEach(function (t) { window.removeEventListener(t, load, true); });
    var s = document.createElement("script");
    s.src = SRC;
    s.async = true;
    s.onload = function () { settle(true); };
    s.onerror = function () { settle(false); };
    document.body.appendChild(s);
  }
  EVENTS.forEach(function (t) { window.addEventListener(t, load, { capture: true, passive: true }); });

  window.addEventListener("click", function (e) {
    if (state === "ready" || state === "failed") return;
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target && e.target.closest ? e.target.closest("a.spwidget-button[data-spwidget-autobind]") : null;
    if (!a) return;
    // In waitlist mode the popup takes booking links; exempt links (the
    // /contact/ message form) still open their widget as normal.
    if (WAITLIST_ACTIVE && !a.hasAttribute("data-waitlist-exempt")) return;
    e.preventDefault();
    load();
    var done = false;
    var timer = setTimeout(function () { finish(false); }, 4000);
    function finish(ok) {
      if (done) return;
      done = true;
      clearTimeout(timer);
      if (ok && typeof a.onclick === "function") {
        a.setAttribute("data-iw-replay", "");
        a.click();
        a.removeAttribute("data-iw-replay");
      } else {
        window.location.href = a.href;
      }
    }
    waiting.push(finish);
  }, true);
})();

// Header dropdowns (desktop). Hover and :focus-within open them in CSS; the
// buttons also toggle them for click, touch and keyboard users and keep
// aria-expanded in sync. Escape closes and returns focus to the button.
(function () {
  // "is-closed" overrides the CSS hover/focus-within opening, so it is only
  // set on the dropdown the user is actively dismissing (it still has
  // focus or the pointer). It is cleared on mouseleave and focusout.
  function setOpen(li, open, dismiss) {
    var btn = li.querySelector(".iw-dd__btn");
    li.classList.toggle("is-open", open);
    li.classList.toggle("is-closed", !open && !!dismiss);
    if (btn) btn.setAttribute("aria-expanded", String(open));
  }
  function closeAll(except) {
    document.querySelectorAll(".iw-dd").forEach(function (li) {
      if (li !== except) setOpen(li, false, li.contains(document.activeElement) || li.matches(":hover"));
    });
  }
  document.addEventListener("click", function (e) {
    var btn = e.target.closest ? e.target.closest(".iw-dd__btn") : null;
    if (btn) {
      var li = btn.parentElement;
      var open = btn.getAttribute("aria-expanded") !== "true";
      closeAll(li);
      setOpen(li, open, !open);
      return;
    }
    if (!(e.target.closest && e.target.closest(".iw-dd"))) closeAll(null);
  });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape" && e.key !== "Esc") return;
    var li = document.activeElement && document.activeElement.closest ? document.activeElement.closest(".iw-dd") : null;
    closeAll(null);
    if (li) { var b = li.querySelector(".iw-dd__btn"); if (b) b.focus(); }
    var m = document.querySelector("details.iw-mobile[open]");
    if (m) { m.open = false; var s = m.querySelector("summary"); if (s) s.focus(); }
  });
  document.querySelectorAll(".iw-dd").forEach(function (li) {
    li.addEventListener("mouseleave", function () { li.classList.remove("is-closed"); });
    li.addEventListener("focusout", function (e) {
      if (!li.contains(e.relatedTarget)) setOpen(li, false, false);
    });
  });
})();

// Sticky header: add .is-compact once the header is stuck (desktop styles
// only use it at >=1240px; transforms only, so no layout shift). Also keep
// the open mobile menu inside the viewport so it scrolls on its own.
(function () {
  var header = document.querySelector(".iw-header");
  if (!header) return;
  var util = document.querySelector(".iw-util");
  var ticking = false;
  function update() {
    ticking = false;
    var limit = (util ? util.offsetHeight : 0) + 32;
    header.classList.toggle("is-compact", window.scrollY > limit);
    var panel = document.querySelector("details.iw-mobile[open] .iw-mobile__panel");
    if (panel) {
      var top = panel.getBoundingClientRect().top;
      panel.style.maxHeight = Math.max(160, window.innerHeight - top - 12) + "px";
    }
  }
  function onScroll() { if (!ticking) { ticking = true; window.requestAnimationFrame(update); } }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  var menu = document.querySelector("details.iw-mobile");
  if (menu) menu.addEventListener("toggle", update);
  update();
})();

// GA4: count clicks on in-page links to /appointment-request/ (body copy,
// not the header nav or footer). Sends only the page path and the link
// text. Never prevents or stops the click. The SimplePractice widget
// buttons are a.spwidget-button and are counted by consult_click above.
window.addEventListener("click", function (e) {
  var a = e.target && e.target.closest ? e.target.closest("a[href]") : null;
  if (!a || a.classList.contains("spwidget-button")) return;
  if (a.closest("header, footer, .top-bar, .site-header, .site-footer, .iw-util")) return;
  var u;
  try { u = new URL(a.getAttribute("href"), location.href); } catch (err) { return; }
  if (u.origin !== location.origin || u.pathname !== "/appointment-request/") return;
  if (typeof gtag === "function") {
    gtag("event", "booking_page_click", {
      page_path: location.pathname,
      link_text: (a.textContent || "").replace(/\s+/g, " ").trim().slice(0, 100)
    });
  }
}, true);

(function () {
  if (!WAITLIST_ACTIVE) return;

  var PORTAL = "deirdre-kuvaas.clientsecure.me";
  var overlay = null;
  var lastFocus = null;

  function isPortalLink(a) {
    if (!a || !a.href) return false;
    try { return new URL(a.href, location.href).hostname === PORTAL; } catch (err) { return false; }
  }

  // Wording. main.js is deferred, so the page is parsed by now. Only text
  // changes: every link keeps its href, classes and data-spwidget-* set.
  (function () {
    // Utility bar (all pages): keep the existing booking link, swap the text
    // around it.
    document.querySelectorAll(".iw-util__status a.spwidget-button").forEach(function (a) {
      var span = a.parentNode;
      a.textContent = "Join the waitlist";
      while (span.firstChild) span.removeChild(span.firstChild);
      span.appendChild(document.createTextNode("Currently full, with a waitlist for new clients. "));
      span.appendChild(a);
      span.appendChild(document.createTextNode(" · I reply within 1 business day."));
    });
    // Booking buttons: every link to the booking site except portal links,
    // the /contact/ message form, in-sentence text links and the bar above.
    document.querySelectorAll("a[href]").forEach(function (a) {
      if (!isPortalLink(a) || a.hasAttribute("data-waitlist-exempt") || a.hasAttribute("data-spwidget-contact")) return;
      if (a.classList.contains("iw-textlink") || a.closest(".iw-util")) return;
      var long = a.querySelector(".iw-lbl-long"), short = a.querySelector(".iw-lbl-short");
      if (long && short) { long.textContent = "Join the Waitlist"; short.textContent = "Waitlist"; }
      else a.textContent = "Join the Waitlist";
    });
    // The explicit claim on /contact/ and /appointment-request/.
    document.querySelectorAll("main p").forEach(function (p) {
      if (p.children.length) return;
      var t = p.textContent;
      if (t.indexOf("Currently accepting new clients.") !== 0) return;
      p.textContent = t.replace("Currently accepting new clients.", "I'm currently full and keeping a waitlist for new clients.");
    });
  })();

  function injectStyles() {
    if (document.getElementById("waitlist-modal-styles")) return;
    var css =
      ".waitlist-overlay{position:fixed;inset:0;z-index:1000;display:flex;align-items:center;justify-content:center;padding:1.5rem;background:rgba(54,54,54,.55)}" +
      ".waitlist-modal{background:var(--color-cream,#F1EEE3);color:var(--color-body-text,#363636);max-width:440px;width:100%;padding:2rem 2rem 1.5rem;border-top:4px solid var(--color-sage,#5F7C54);border-radius:6px;box-shadow:0 8px 32px rgba(0,0,0,.2);text-align:center;font-family:var(--font-body,'Work Sans',sans-serif)}" +
      ".waitlist-modal h2{font-size:1.5rem;color:var(--color-olive-dark,#434539);margin:0 0 1rem}" +
      ".waitlist-modal p{font-size:1rem;line-height:1.6;margin:0 0 1.5rem}" +
      ".waitlist-modal__join{display:inline-block;background:var(--color-sage,#5F7C54);color:#fff;font-family:var(--font-ui,'Work Sans',sans-serif);font-size:.875rem;font-weight:700;letter-spacing:.05em;text-transform:uppercase;padding:.75rem 1.75rem;border:none;border-radius:var(--radius-button,8px);cursor:pointer;transition:background-color .25s ease}" +
      ".waitlist-modal__join:hover,.waitlist-modal__join:focus-visible{background:var(--color-sage-dark,#3E5237)}" +
      ".waitlist-modal__later{display:block;margin:1rem auto 0;background:none;border:none;color:var(--color-olive,#646756);font-family:var(--font-ui,'Work Sans',sans-serif);font-size:.875rem;text-decoration:underline;text-underline-offset:2px;cursor:pointer}" +
      ".waitlist-modal button:focus-visible{outline:2px solid var(--color-sage-dark,#3E5237);outline-offset:3px}";
    var style = document.createElement("style");
    style.id = "waitlist-modal-styles";
    style.textContent = css;
    document.head.appendChild(style);
  }

  function close() {
    if (!overlay) return;
    overlay.remove();
    overlay = null;
    document.removeEventListener("keydown", onKey, true);
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  function onKey(e) {
    if (e.key === "Escape" || e.key === "Esc") { e.preventDefault(); close(); return; }
    if (e.key === "Tab" && overlay) {
      var f = overlay.querySelectorAll("button");
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  }

  function open(href) {
    injectStyles();
    lastFocus = document.activeElement;
    overlay = document.createElement("div");
    overlay.className = "waitlist-overlay";

    var modal = document.createElement("div");
    modal.className = "waitlist-modal";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-labelledby", "waitlist-modal-title");

    var h = document.createElement("h2");
    h.id = "waitlist-modal-title";
    h.textContent = "Thank you for reaching out";

    var p = document.createElement("p");
    p.textContent = "Deirdre's caseload is currently full. You're welcome to join the waitlist. She reaches out personally as soon as the next opening becomes available.";

    var join = document.createElement("button");
    join.type = "button";
    join.className = "waitlist-modal__join";
    join.textContent = "Join the Waitlist";
    join.addEventListener("click", function () { window.location.href = href; });

    var later = document.createElement("button");
    later.type = "button";
    later.className = "waitlist-modal__later";
    later.textContent = "Maybe later";
    later.addEventListener("click", close);

    modal.appendChild(h);
    modal.appendChild(p);
    modal.appendChild(join);
    modal.appendChild(later);
    overlay.appendChild(modal);
    overlay.addEventListener("click", function (e) { if (e.target === overlay) close(); });
    document.body.appendChild(overlay);
    document.addEventListener("keydown", onKey, true);
    join.focus();
  }

  // Capture phase on window so this runs before the SimplePractice widget's
  // own click handler on the Request Consultation button.
  window.addEventListener("click", function (e) {
    if (overlay || e.defaultPrevented || e.button !== 0) return;
    var a = e.target && e.target.closest ? e.target.closest("a[href]") : null;
    if (!isPortalLink(a)) return;
    // The header "Client Portal" link also points at clientsecure.me, but it is
    // for existing clients signing in, not new enquiries. They must never be
    // told the caseload is full, so any link marked data-waitlist-exempt is
    // left alone and navigates normally.
    if (a.hasAttribute("data-waitlist-exempt")) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    open(a.href);
  }, true);
})();
