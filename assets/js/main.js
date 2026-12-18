/* Helcrafters Technology Solutions: page interactions */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  /* ---------- Loader ---------- */
  var loader = document.getElementById("loader");
  var sceneReady = false;
  var pageLoaded = false;
  function hideLoader() {
    if (loader && !loader.classList.contains("done")) {
      loader.classList.add("done");
      document.body.classList.add("ready");
    }
  }
  function maybeHide() {
    if (sceneReady && pageLoaded) hideLoader();
  }
  window.addEventListener("scene-ready", function () { sceneReady = true; maybeHide(); });
  window.addEventListener("load", function () { pageLoaded = true; maybeHide(); });
  // Never keep people waiting: hide after 3s whatever happens (e.g. no WebGL).
  setTimeout(hideLoader, 3000);

  /* ---------- Year ---------- */
  var year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();

  /* ---------- Nav: scrolled state ---------- */
  var nav = document.getElementById("nav");
  function onScroll() {
    var y = window.scrollY;
    nav.classList.toggle("scrolled", y > 20);
    document.body.classList.toggle("scrolled-deep", y > window.innerHeight * 0.6);
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ---------- Mobile menu ---------- */
  var toggle = document.getElementById("navToggle");
  var links = document.getElementById("navLinks");
  var backdrop = document.getElementById("navBackdrop");
  function setMenu(open) {
    links.classList.toggle("open", open);
    if (backdrop) backdrop.classList.toggle("open", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    document.body.classList.toggle("menu-open", open);
  }
  toggle.addEventListener("click", function () {
    setMenu(!links.classList.contains("open"));
  });
  if (backdrop) backdrop.addEventListener("click", function () { setMenu(false); });
  links.addEventListener("click", function (e) {
    if (e.target.closest("a")) setMenu(false);
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && links.classList.contains("open")) {
      setMenu(false);
      toggle.focus();
    }
  });
  window.addEventListener("resize", function () {
    if (window.innerWidth > 900 && links.classList.contains("open")) setMenu(false);
  });

  /* ---------- Active nav link ---------- */
  var navMap = {};
  document.querySelectorAll("[data-nav]").forEach(function (a) {
    navMap[a.getAttribute("href").slice(1)] = a;
  });
  if ("IntersectionObserver" in window) {
    var secObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          Object.keys(navMap).forEach(function (k) { navMap[k].classList.remove("active"); });
          if (navMap[entry.target.id]) navMap[entry.target.id].classList.add("active");
        });
      },
      { rootMargin: "-45% 0px -50% 0px" }
    );
    document.querySelectorAll("main section[id]").forEach(function (s) { secObserver.observe(s); });
  }

  /* ---------- Reveal on scroll (staggered per parent) ---------- */
  var reveals = document.querySelectorAll(".reveal");
  var groups = new Map();
  reveals.forEach(function (el) {
    var parent = el.parentElement;
    var i = groups.get(parent) || 0;
    el.style.setProperty("--d", Math.min(i * 0.09, 0.6) + "s");
    groups.set(parent, i + 1);
  });
  if (reduceMotion || !("IntersectionObserver" in window)) {
    reveals.forEach(function (el) { el.classList.add("in"); });
  } else {
    var revObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("in");
            revObserver.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" }
    );
    reveals.forEach(function (el) { revObserver.observe(el); });
  }

  /* ---------- Typewriter ---------- */
  var typed = document.getElementById("typed");
  var words = [
    "custom software",
    "responsive websites",
    "AI-powered apps",
    "data pipelines",
    "interactive prototypes",
    "tech skills"
  ];
  if (typed && !reduceMotion) {
    var wi = 0, ci = words[0].length, deleting = false;
    (function tick() {
      var delay;
      if (!deleting) {
        if (ci < words[wi].length) { ci++; delay = 75; }
        else { deleting = true; delay = 1800; }
      } else if (ci > 0) {
        ci--; delay = 38;
      } else {
        deleting = false; wi = (wi + 1) % words.length; delay = 300;
      }
      typed.textContent = words[wi].slice(0, ci);
      setTimeout(tick, delay);
    })();
  }

  /* ---------- 3D tilt cards + spotlight ---------- */
  if (finePointer && !reduceMotion) {
    document.querySelectorAll(".tilt").forEach(function (card) {
      var raf = 0;
      card.addEventListener("pointermove", function (e) {
        var r = card.getBoundingClientRect();
        var px = (e.clientX - r.left) / r.width;
        var py = (e.clientY - r.top) / r.height;
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(function () {
          card.classList.add("tilting");
          card.style.setProperty("--ry", ((px - 0.5) * 12).toFixed(2) + "deg");
          card.style.setProperty("--rx", ((0.5 - py) * 10).toFixed(2) + "deg");
          card.style.setProperty("--mx", (px * 100).toFixed(1) + "%");
          card.style.setProperty("--my", (py * 100).toFixed(1) + "%");
        });
      });
      card.addEventListener("pointerleave", function () {
        cancelAnimationFrame(raf);
        card.classList.remove("tilting");
        card.style.setProperty("--rx", "0deg");
        card.style.setProperty("--ry", "0deg");
      });
    });

    document.querySelectorAll(".btn-glow").forEach(function (btn) {
      btn.addEventListener("pointermove", function (e) {
        var r = btn.getBoundingClientRect();
        btn.style.setProperty("--bx", e.clientX - r.left + "px");
        btn.style.setProperty("--by", e.clientY - r.top + "px");
      });
    });

    var glow = document.querySelector(".cursor-glow");
    if (glow) {
      var gx = -500, gy = -500, tx = -500, ty = -500, running = false;
      var step = function () {
        gx += (tx - gx) * 0.15;
        gy += (ty - gy) * 0.15;
        glow.style.transform = "translate3d(" + gx + "px," + gy + "px,0)";
        if (Math.abs(tx - gx) > 0.5 || Math.abs(ty - gy) > 0.5) requestAnimationFrame(step);
        else running = false;
      };
      window.addEventListener("pointermove", function (e) {
        tx = e.clientX; ty = e.clientY;
        if (!running) { running = true; requestAnimationFrame(step); }
      }, { passive: true });
    }
  }

  /* ---------- Contact form (Netlify Forms, sent without leaving the page) ---------- */
  var form = document.getElementById("contactForm");
  var statusEl = document.getElementById("formStatus");
  if (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!form.checkValidity()) { form.reportValidity(); return; }
      var btn = form.querySelector("button[type=submit]");
      var label = btn.querySelector(".btn-label");
      btn.disabled = true;
      label.textContent = "Sending...";
      statusEl.className = "form-status mono";
      statusEl.textContent = "";
      var body = new URLSearchParams(new FormData(form)).toString();
      fetch("/", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: body
      })
        .then(function (res) {
          if (!res.ok) throw new Error(res.status);
          form.reset();
          statusEl.classList.add("ok");
          statusEl.textContent = "Message sent. We'll be in touch soon.";
        })
        .catch(function () {
          statusEl.classList.add("err");
          statusEl.textContent = "Couldn't send right now. Please email or call us instead.";
        })
        .finally(function () {
          btn.disabled = false;
          label.textContent = "Send message";
        });
    });
  }
})();
