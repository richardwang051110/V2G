/* =========================================================
   V2G 城市地下能源枢纽 — 交互脚本
   无依赖，原生 JS。所有动画都遵循 prefers-reduced-motion。
   站点结构：概况 / 论证 / 落地 / 计划 四个模块
   ========================================================= */

(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- 1. 顶部导航：滚动变实 / 是否吸顶 ---------- */
  var header = document.getElementById("siteHeader");
  var nav = document.getElementById("nav");
  var navToggle = document.getElementById("navToggle");

  function onScroll() {
    if (window.scrollY > 24) header.classList.add("is-stuck");
    else header.classList.remove("is-stuck");
  }
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  /* ---------- 2. 移动端菜单 ---------- */
  if (navToggle && nav) {
    navToggle.addEventListener("click", function () {
      var open = nav.classList.toggle("is-open");
      navToggle.setAttribute("aria-expanded", open ? "true" : "false");
      navToggle.setAttribute("aria-label", open ? "关闭导航菜单" : "打开导航菜单");
    });

    nav.addEventListener("click", function (e) {
      if (e.target.tagName === "A") {
        nav.classList.remove("is-open");
        navToggle.setAttribute("aria-expanded", "false");
      }
    });

    document.addEventListener("pointerdown", function (e) {
      if (!nav.classList.contains("is-open")) return;
      if (nav.contains(e.target) || navToggle.contains(e.target)) return;
      nav.classList.remove("is-open");
      navToggle.setAttribute("aria-expanded", "false");
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && nav.classList.contains("is-open")) {
        nav.classList.remove("is-open");
        navToggle.setAttribute("aria-expanded", "false");
      }
    });
  }

  /* ---------- 3. 滚动进场 ---------- */
  var reveals = document.querySelectorAll(".reveal");

  function revealAll() {
    Array.prototype.forEach.call(reveals, function (el) {
      el.classList.add("is-in");
    });
  }

  function revealInView() {
    var vh = window.innerHeight || document.documentElement.clientHeight;
    Array.prototype.forEach.call(reveals, function (el) {
      if (el.classList.contains("is-in")) return;
      var r = el.getBoundingClientRect();
      if (r.top < vh * 0.94 && r.bottom > 0) el.classList.add("is-in");
    });
  }

  if (reduceMotion || !("IntersectionObserver" in window)) {
    revealAll();
  } else {
    var ioFired = false;
    var revealObserver = new IntersectionObserver(
      function (entries) {
        ioFired = true;
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-in");
            revealObserver.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -8% 0px" }
    );
    Array.prototype.forEach.call(reveals, function (el) {
      revealObserver.observe(el);
    });

    var ticking = false;
    function onRevealScroll() {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () {
        revealInView();
        ticking = false;
      });
    }
    window.addEventListener("scroll", onRevealScroll, { passive: true });
    window.addEventListener("resize", onRevealScroll, { passive: true });
    window.addEventListener("hashchange", onRevealScroll);

    setTimeout(function () {
      revealInView();
      if (!ioFired) revealAll();
    }, 900);
  }

  /* ---------- 4. 数字滚动 ---------- */
  var counters = document.querySelectorAll(".count");

  function runCounter(el) {
    var target = parseFloat(el.textContent.replace(/[^\d.]/g, ""));
    if (isNaN(target)) return;
    if (reduceMotion) {
      el.textContent = String(target);
      return;
    }
    el.textContent = "0";
    var duration = 1300;
    var start = null;
    var done = false;

    // 兜底：若 rAF 被节流（如后台标签页），确保最终落在真实值
    setTimeout(function () {
      if (!done) el.textContent = String(target);
    }, duration + 600);

    function step(ts) {
      if (start === null) start = ts;
      var progress = Math.min((ts - start) / duration, 1);
      var eased = 1 - Math.pow(1 - progress, 3);
      el.textContent = String(Math.round(target * eased));
      if (progress < 1) requestAnimationFrame(step);
      else {
        done = true;
        el.textContent = String(target);
      }
    }
    requestAnimationFrame(step);
  }

  if (counters.length) {
    if (!("IntersectionObserver" in window)) {
      Array.prototype.forEach.call(counters, runCounter);
    } else {
      var countObserver = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting) {
              runCounter(entry.target);
              countObserver.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.6 }
      );
      Array.prototype.forEach.call(counters, function (el) {
        countObserver.observe(el);
      });
    }
  }

  /* ---------- 5. 内嵌测算平台：跟随内容自适应高度 ---------- */
  var calcFrame = document.getElementById("calcFrame");
  if (calcFrame) {
    var calcH = 0;

    function applyCalcHeight(h) {
      if (!h || !isFinite(h)) return;
      // 上下限兜底，避免异常高度把页面撑坏
      calcFrame.style.height = Math.max(520, Math.min(h, 7200)) + "px";
    }

    window.addEventListener("message", function (e) {
      var d = e.data;
      if (!d || d.type !== "v2g-calc-height") return;
      calcH = d.height;
      applyCalcHeight(d.height);
    });

    // 视口变化后宽高重排，重新套用一次
    window.addEventListener("resize", function () {
      if (calcH) applyCalcHeight(calcH);
    }, { passive: true });

    // 兜底：若父页拿不到高度信号（跨域被拦等），保留 CSS 里的默认高度
    setTimeout(function () {
      if (!calcH) calcFrame.style.height = "";
    }, 8000);

    /* ---------- 5b. 算法卡片 → 跳到平台对应页签 ---------- */
    var slotCards = document.querySelectorAll("[data-calc-tab]");

    if (slotCards.length) {
      var pendingTab = null;

      function sendCalcTab(tab) {
        pendingTab = tab;
        var send = function () {
          try {
            calcFrame.contentWindow.postMessage({ type: "v2g-calc-tab", tab: tab }, "*");
          } catch (err) { /* 跨域时忽略，页面仍会滚到平台 */ }
        };
        send();
        // 补发两次：覆盖 iframe 尚未加载 / 内部脚本尚未注册监听的情况
        setTimeout(send, 250);
        setTimeout(send, 900);
      }

      // iframe 内部初始化完成后会回报 ready，收到后立刻补发待切换的页签
      window.addEventListener("message", function (e) {
        if (e.data && e.data.type === "v2g-calc-ready" && pendingTab) {
          sendCalcTab(pendingTab);
        }
      });

      calcFrame.addEventListener("load", function () {
        if (pendingTab) sendCalcTab(pendingTab);
      });

      function goToCalc(card) {
        var tab = card.getAttribute("data-calc-tab");
        sendCalcTab(tab);

        // 优先用 scrollIntoView，兼容页面被嵌在预览面板等嵌套滚动容器中
        var anchor = document.querySelector(".calc-block") || calcFrame;
        var top = anchor.getBoundingClientRect().top + window.pageYOffset - 88;
        try {
          anchor.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
        } catch (err) {
          window.scrollTo({ top: top, behavior: reduceMotion ? "auto" : "smooth" });
        }

        // 兜底：平滑滚动若被打断或不支持，700ms 后直接落位
        if (!reduceMotion) {
          var before = window.pageYOffset;
          setTimeout(function () {
            var moved = Math.abs(window.pageYOffset - before) > 8;
            if (!moved && Math.abs(window.pageYOffset - top) > 8) {
              window.scrollTo(0, top);
            }
          }, 700);
        }

        Array.prototype.forEach.call(slotCards, function (c) {
          c.classList.remove("is-target");
        });
        void card.offsetWidth;
        card.classList.add("is-target");
        setTimeout(function () { card.classList.remove("is-target"); }, 1600);
      }

      Array.prototype.forEach.call(slotCards, function (card) {
        card.addEventListener("click", function () { goToCalc(card); });
        card.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") {
            e.preventDefault();
            goToCalc(card);
          }
        });
      });
    }
  }

  /* ---------- 6. 三维模型的 file:// 提示 ---------- */
  // 浏览器出于安全限制，本地双击打开（file://）时不允许加载 ES 模块
  if (location.protocol === "file:") {
    var vLoading = document.getElementById("viewerLoading");
    var vError = document.getElementById("viewerError");
    if (vLoading) vLoading.remove();
    if (vError) {
      vError.hidden = false;
      var p = vError.querySelector("p");
      if (p) {
        p.innerHTML =
          "本地直接双击打开时，浏览器不允许加载 3D 模块。<br />" +
          "请用 VS Code 的 Live Preview 打开（http://127.0.0.1:…），" +
          "或直接访问线上版本，模型就会正常显示。";
      }
    }
    var canvasBox = document.getElementById("viewerCanvas");
    if (canvasBox) canvasBox.style.display = "none";
  }

  /* ---------- 7. 导航高亮当前区块 ---------- */
  var sections = document.querySelectorAll("section[id]");
  var navLinks = document.querySelectorAll(".nav a");

  function setActive(id) {
    Array.prototype.forEach.call(navLinks, function (a) {
      a.classList.toggle("is-active", a.getAttribute("href") === "#" + id);
    });
    document.dispatchEvent(new CustomEvent("navchange", { detail: { id: id } }));
  }

  if ("IntersectionObserver" in window && sections.length) {
    var sectionObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) setActive(entry.target.id);
        });
      },
      { rootMargin: "-45% 0px -50% 0px", threshold: 0 }
    );
    Array.prototype.forEach.call(sections, function (s) {
      sectionObserver.observe(s);
    });
  }
})();

/* =========================================================
   Liquid Glass 交互
   1) 导航玻璃滑块（形变，而不是单纯换色）
   2) 卡片指针光
   ========================================================= */
(function () {
  "use strict";

  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function makeThumb(container, thumb) {
    if (!container || !thumb) return null;

    function move(el, instant) {
      if (!el || !el.offsetParent) {
        thumb.style.opacity = "0";
        return;
      }
      var c = container.getBoundingClientRect();
      var r = el.getBoundingClientRect();

      if (instant) {
        var prev = thumb.style.transition;
        thumb.style.transition = "none";
        thumb.style.width = r.width + "px";
        thumb.style.height = r.height + "px";
        thumb.style.transform = "translateY(-50%) translateX(" + (r.left - c.left) + "px)";
        thumb.style.opacity = "1";
        void thumb.offsetWidth;
        thumb.style.transition = prev;
      } else {
        thumb.style.width = r.width + "px";
        thumb.style.height = r.height + "px";
        thumb.style.transform = "translateY(-50%) translateX(" + (r.left - c.left) + "px)";
        thumb.style.opacity = "1";
      }
    }

    function current() {
      return container.querySelector("a.is-active");
    }

    return { move: move, current: current, container: container, thumb: thumb };
  }

  /* ---------- 导航滑块 ---------- */
  var nav = document.getElementById("nav");
  var navThumb = document.querySelector(".nav-thumb");
  var navT = makeThumb(nav, navThumb);
  var hovered = null;

  if (navT) {
    function syncNav(instant) {
      navT.move(hovered || navT.current(), instant);
    }

    Array.prototype.forEach.call(nav.querySelectorAll("a"), function (a) {
      a.addEventListener("pointerenter", function () {
        if (window.innerWidth <= 820 || reduced) return;
        hovered = a;
        navT.move(a);
      });
    });
    nav.addEventListener("pointerleave", function () {
      hovered = null;
      navT.move(navT.current());
    });

    document.addEventListener("navchange", function () {
      if (!hovered) navT.move(navT.current());
    });

    window.addEventListener("resize", function () {
      hovered = null;
      syncNav(true);
    });

    var navTick = false;
    window.addEventListener("scroll", function () {
      if (navTick || hovered) return;
      navTick = true;
      window.requestAnimationFrame(function () {
        navTick = false;
        navT.move(navT.current());
      });
    }, { passive: true });

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () { syncNav(true); });
    }
    window.addEventListener("load", function () { syncNav(true); });
    syncNav(true);
  }

  /* ---------- 卡片指针光 ---------- */
  if (!reduced) {
    var cardSel = ".member, .feas-item, .site-card, .form-card, .cost";
    var pendingEvent = null;
    var ticking = false;

    document.addEventListener(
      "pointermove",
      function (e) {
        pendingEvent = e;
        if (ticking) return;
        ticking = true;
        window.requestAnimationFrame(function () {
          ticking = false;
          var ev = pendingEvent;
          if (!ev || !ev.target || !ev.target.closest) return;
          var el = ev.target.closest(cardSel);
          if (!el) return;
          var r = el.getBoundingClientRect();
          el.style.setProperty("--gx", ev.clientX - r.left + "px");
          el.style.setProperty("--gy", ev.clientY - r.top + "px");
        });
      },
      { passive: true }
    );
  }
})();

/* =========================================================
   站内搜索
   静态页没有后端，这里把各区块的标题与正文建成索引，纯前端检索
   ========================================================= */
(function () {
  "use strict";

  var panel = document.getElementById("searchPanel");
  var openBtn = document.getElementById("searchOpen");
  var input = document.getElementById("searchInput");
  var listEl = document.getElementById("searchResults");
  var hotEl = document.getElementById("searchHot");
  if (!panel || !openBtn || !input || !listEl) return;

  var entries = [];
  var sel = -1;

  /* 参与索引的结构块：新增组件只需把类名加到这里 */
  var BLOCK_SEL = [
    ".advisor", ".member", ".trend", ".feas-item", ".data-strip article",
    ".site-card", ".form-card", ".pin", ".cost", ".std",
    ".route", ".slot", ".progress-col", ".plan li", ".issue",
    ".budget-status", ".callout"
  ].join(", ");

  /* ---------- 1. 建索引 ---------- */
  function collect() {
    entries = [];
    var seen = new Set();

    function push(id, tag, title, text, el) {
      if (!el || seen.has(el)) return;
      seen.add(el);
      entries.push({ id: id, tag: tag, title: title, text: text, el: el });
    }

    Array.prototype.forEach.call(document.querySelectorAll("section[id]"), function (sec) {
      if (sec.id === "top") return;   // 封面只有项目名称，不参与检索
      var tag = (sec.querySelector(".sec-no") || {}).textContent || "";
      tag = tag.replace(/\s+/g, " ").trim();

      var h2 = sec.querySelector("h2");
      var lead = sec.querySelector(".sec-lead");
      if (h2) push(sec.id, tag, h2.textContent.trim(), lead ? lead.textContent.trim() : "", h2);

      // 二级小标题也单独入索引，方便直接跳到 02.3 之类
      Array.prototype.forEach.call(sec.querySelectorAll(".subhead"), function (sh) {
        var h3 = sh.querySelector("h3");
        if (!h3) return;
        var no = (sh.querySelector(".sub-no") || {}).textContent || "";
        push(sec.id, tag, h3.textContent.trim(), no, h3);
      });

      // 结构块：用块内标题做条目名，整块文本做检索体
      Array.prototype.forEach.call(sec.querySelectorAll(BLOCK_SEL), function (block) {
        var h = block.querySelector("h3, h4, h5, strong");
        var text = block.textContent.replace(/\s+/g, " ").trim();
        if (text.length < 8) return;
        var title = h ? h.textContent.trim() : text.slice(0, 24);
        push(sec.id, tag, title, text, block);
      });

      // 其余正文块
      Array.prototype.forEach.call(sec.querySelectorAll("p, li, dd, dt, td"), function (el) {
        if (el.closest(".search-panel")) return;
        if (el.closest(BLOCK_SEL)) return;
        if (el.classList.contains("sec-lead")) return;
        var t = el.textContent.replace(/\s+/g, " ").trim();
        if (t.length < 12) return;
        var title = t.slice(0, 26);
        var rest = t.length > 30 ? t.slice(26) : "";
        push(sec.id, tag, title, rest, el);
      });
    });
  }

  /* ---------- 2. 检索 ---------- */
  function norm(s) {
    return (s || "").toLowerCase().replace(/\s+/g, "");
  }

  function search(q) {
    var needle = norm(q);
    if (needle.length < 1) return [];
    var terms = needle.split(/[，,、;；]+/).filter(Boolean);

    var hits = [];
    entries.forEach(function (e) {
      var title = norm(e.title);
      var text = norm(e.text);
      var score = 0;
      var matchedAll = true;

      terms.forEach(function (term) {
        var s = 0;
        if (title.indexOf(term) === 0) s += 8;
        else if (title.indexOf(term) > -1) s += 5;
        if (text.indexOf(term) > -1) s += 3;
        if (s === 0) matchedAll = false;
        score += s;
      });

      if (!matchedAll) return;
      hits.push({ e: e, score: score });
    });

    hits.sort(function (a, b) { return b.score - a.score; });
    return hits.slice(0, 10).map(function (h) { return h.e; });
  }

  function esc(s) {
    return s.replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }

  function mark(s, terms) {
    var out = esc(s);
    terms.forEach(function (t) {
      if (!t) return;
      var re = new RegExp("(" + t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")", "gi");
      out = out.replace(re, "<mark>$1</mark>");
    });
    return out;
  }

  function snippet(text, terms) {
    if (!text) return "";
    var lower = text.toLowerCase();
    var idx = -1;
    terms.forEach(function (t) {
      var i = lower.indexOf(t.toLowerCase());
      if (i > -1 && (idx === -1 || i < idx)) idx = i;
    });
    if (idx === -1) return text.slice(0, 70);
    var start = Math.max(0, idx - 26);
    var s = text.slice(start, start + 78);
    return (start > 0 ? "…" : "") + s + (start + 78 < text.length ? "…" : "");
  }

  /* ---------- 3. 渲染 ---------- */
  function render(q) {
    var terms = norm(q).split(/[，,、;；]+/).filter(Boolean);
    var results = search(q);
    sel = -1;
    listEl.innerHTML = "";

    if (!q.trim()) return;

    if (!results.length) {
      var li = document.createElement("li");
      li.className = "search-empty";
      li.textContent = "没有找到「" + q + "」，换个词试试，比如「储能」「选址」「合规」";
      listEl.appendChild(li);
      return;
    }

    results.forEach(function (e, i) {
      var li = document.createElement("li");
      li.setAttribute("role", "option");
      li.dataset.i = i;
      li.innerHTML =
        '<span class="sr-meta">' + esc(e.tag || "") + "</span>" +
        '<span class="sr-title">' + mark(e.title, terms) + "</span>" +
        (e.text ? '<span class="sr-snip">' + mark(snippet(e.text, terms), terms) + "</span>" : "");
      li.addEventListener("click", function () { go(e); });
      listEl.appendChild(li);
    });
  }

  /* ---------- 4. 跳转 ---------- */
  function go(e) {
    close();
    var target = e.el || document.getElementById(e.id);
    if (!target) return;
    var y = target.getBoundingClientRect().top + window.pageYOffset - 96;
    window.scrollTo({ top: y, behavior: "smooth" });
    target.classList.remove("is-flash");
    void target.offsetWidth;
    target.classList.add("is-flash");
    setTimeout(function () { target.classList.remove("is-flash"); }, 1700);
  }

  /* ---------- 5. 开关 ---------- */
  function open() {
    if (!entries.length) collect();
    panel.hidden = false;
    window.requestAnimationFrame(function () { panel.classList.add("is-open"); });
    openBtn.classList.add("is-active");
    openBtn.setAttribute("aria-expanded", "true");
    input.value = "";
    listEl.innerHTML = "";
    setTimeout(function () { input.focus(); }, 60);
  }

  function close() {
    panel.classList.remove("is-open");
    openBtn.classList.remove("is-active");
    openBtn.setAttribute("aria-expanded", "false");
    setTimeout(function () { panel.hidden = true; }, 260);
  }

  function isOpen() { return panel.classList.contains("is-open"); }

  openBtn.addEventListener("click", function () {
    isOpen() ? close() : open();
  });

  input.addEventListener("input", function () { render(input.value); });

  if (hotEl) {
    hotEl.addEventListener("click", function (ev) {
      var b = ev.target.closest("button[data-q]");
      if (!b) return;
      input.value = b.dataset.q;
      render(input.value);
      input.focus();
    });
  }

  document.addEventListener("keydown", function (ev) {
    var typing = /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName);

    if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === "k") {
      ev.preventDefault();
      isOpen() ? close() : open();
      return;
    }
    if (ev.key === "/" && !typing && !isOpen()) {
      ev.preventDefault();
      open();
      return;
    }
    if (!isOpen()) return;

    if (ev.key === "Escape") { close(); input.blur(); return; }

    var items = listEl.querySelectorAll("li[role='option']");
    if (!items.length) return;

    if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
      ev.preventDefault();
      sel = ev.key === "ArrowDown"
        ? Math.min(sel + 1, items.length - 1)
        : Math.max(sel - 1, 0);
      Array.prototype.forEach.call(items, function (li, i) {
        li.classList.toggle("is-sel", i === sel);
      });
      items[sel].scrollIntoView({ block: "nearest" });
      return;
    }
    if (ev.key === "Enter" && sel > -1) {
      ev.preventDefault();
      var e2 = search(input.value)[sel];
      if (e2) go(e2);
    }
  });

  document.addEventListener("pointerdown", function (ev) {
    if (!isOpen()) return;
    if (panel.contains(ev.target) || openBtn.contains(ev.target)) return;
    close();
  });
})();
