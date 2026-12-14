/* =========================================================
   站长验证 — 经费台账写操作的登录门
   ---------------------------------------------------------
   · 纯前端实现，无后端、无依赖、无网络请求。
   · 口令不存明文：配置里只放「加盐多轮 SHA-256」后的摘要，
     比对在本地完成，任何输入都不会离开浏览器。
   · 登录状态存在 sessionStorage，关掉标签页即失效（默认 8 小时）。
   · 连续输错 5 次锁定 60 秒。

   ⚠ 一句实话：静态站点没有服务器，这道门挡的是「随手改数字」
     的访客，挡不住用开发者工具直接改本地数据的人。要真正防篡改，
     需要把台账搬到有账号体系的后端（云数据库）。
   ========================================================= */
(function () {
  "use strict";

  /* ---------------- 配置：改账号密码只需要改这里 ---------------- */
  var CFG = {
    /* 账号（手机号）与密码都不以明文保存，只保存摘要。
       重新生成摘要的方法见 README「四、台账登录」。 */
    accountHash: "8ca3a1e000645cfe5d43044297a2f20f6f783fdea230430e622ae283be8c1cfc",
    passwordHash: "8ca3a1e000645cfe5d43044297a2f20f6f783fdea230430e622ae283be8c1cfc",

    salt: "v2g-ledger::2026::sig",  // 加盐字符串，改它会让上面两个摘要同时失效
    iter: 20000,                    // 迭代轮数，越大越慢越难爆破

    sessionKey: "v2g-ledger-auth-v1",
    failKey: "v2g-ledger-auth-fail-v1",
    ttl: 8 * 60 * 60 * 1000,        // 登录有效期 8 小时
    maxFail: 5,                     // 连续错误上限
    lockMs: 60 * 1000               // 触发上限后的冷却时间
  };

  /* ---------------- SHA-256（纯 JS，不依赖 https 环境） ---------------- */
  var K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];

  function rotr(x, n) { return (x >>> n) | (x << (32 - n)); }

  function utf8(str) {
    if (window.TextEncoder) return new TextEncoder().encode(str);
    var s = unescape(encodeURIComponent(str));
    var b = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
    return b;
  }

  function sha256hex(str) {
    var msg = utf8(str);
    var len = msg.length;
    var padLen = (((len + 9) + 63) >> 6) << 6;
    var buf = new Uint8Array(padLen);
    buf.set(msg);
    buf[len] = 0x80;

    var bitsHi = Math.floor(len / 536870912);
    var bitsLo = (len << 3) >>> 0;
    buf[padLen - 8] = (bitsHi >>> 24) & 255;
    buf[padLen - 7] = (bitsHi >>> 16) & 255;
    buf[padLen - 6] = (bitsHi >>> 8) & 255;
    buf[padLen - 5] = bitsHi & 255;
    buf[padLen - 4] = (bitsLo >>> 24) & 255;
    buf[padLen - 3] = (bitsLo >>> 16) & 255;
    buf[padLen - 2] = (bitsLo >>> 8) & 255;
    buf[padLen - 1] = bitsLo & 255;

    var H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
             0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    var W = new Int32Array(64);

    for (var off = 0; off < padLen; off += 64) {
      for (var i = 0; i < 16; i++) {
        var j = off + i * 4;
        W[i] = (buf[j] << 24) | (buf[j + 1] << 16) | (buf[j + 2] << 8) | buf[j + 3];
      }
      for (i = 16; i < 64; i++) {
        var x = W[i - 15], y = W[i - 2];
        var s0 = rotr(x, 7) ^ rotr(x, 18) ^ (x >>> 3);
        var s1 = rotr(y, 17) ^ rotr(y, 19) ^ (y >>> 10);
        W[i] = (W[i - 16] + s0 + W[i - 7] + s1) | 0;
      }

      var a = H[0], b = H[1], c = H[2], d = H[3],
          e = H[4], f = H[5], g = H[6], h = H[7];

      for (i = 0; i < 64; i++) {
        var S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        var ch = (e & f) ^ (~e & g);
        var t1 = (h + S1 + ch + K[i] + W[i]) | 0;
        var S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        var maj = (a & b) ^ (a & c) ^ (b & c);
        var t2 = (S0 + maj) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0;
        d = c; c = b; b = a; a = (t1 + t2) | 0;
      }

      H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0;
      H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
      H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0;
      H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
    }

    var out = "";
    for (i = 0; i < 8; i++) {
      out += ("00000000" + (H[i] >>> 0).toString(16)).slice(-8);
    }
    return out;
  }

  /* 加盐 + 多轮迭代，避免一次哈希被彩虹表秒破 */
  function derive(text) {
    var h = sha256hex(CFG.salt + "|" + text);
    for (var i = 1; i < CFG.iter; i++) h = sha256hex(h + CFG.salt);
    return h;
  }

  /* 定长比较，不因为「前缀对上」提前返回 */
  function equals(a, b) {
    if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
    var diff = 0;
    for (var i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return diff === 0;
  }

  /* ---------------- 会话 ---------------- */
  var state = { authed: false };
  var listeners = [];

  function readSession() {
    try {
      var raw = window.sessionStorage.getItem(CFG.sessionKey);
      if (!raw) return null;
      var s = JSON.parse(raw);
      if (!s || !s.exp || s.exp < Date.now()) return null;
      if (!equals(s.tag, sha256hex(CFG.passwordHash + "|" + s.exp + "|" + CFG.salt))) return null;
      return s;
    } catch (e) { return null; }
  }

  function writeSession() {
    var exp = Date.now() + CFG.ttl;
    var tag = sha256hex(CFG.passwordHash + "|" + exp + "|" + CFG.salt);
    try {
      window.sessionStorage.setItem(CFG.sessionKey, JSON.stringify({ exp: exp, tag: tag }));
    } catch (e) { /* 私密模式下只在本页面内存里有效 */ }
  }

  function clearSession() {
    try { window.sessionStorage.removeItem(CFG.sessionKey); } catch (e) {}
  }

  function emit() {
    for (var i = 0; i < listeners.length; i++) {
      try { listeners[i](state.authed); } catch (e) {}
    }
  }

  /* ---------------- 失败次数 / 冷却 ---------------- */
  function readFail() {
    try {
      var raw = window.localStorage.getItem(CFG.failKey);
      if (!raw) return { n: 0, until: 0 };
      var f = JSON.parse(raw);
      if (!f || typeof f.n !== "number") return { n: 0, until: 0 };
      return f;
    } catch (e) { return { n: 0, until: 0 }; }
  }

  function writeFail(f) {
    try { window.localStorage.setItem(CFG.failKey, JSON.stringify(f)); } catch (e) {}
  }

  function waitLeft() {
    var f = readFail();
    return f.until > Date.now() ? Math.ceil((f.until - Date.now()) / 1000) : 0;
  }

  /* ---------------- 弹窗 ---------------- */
  var MOUNT_ID = "auth-mount";
  var ui = null;

  var ICON_LOCK =
    '<svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true" fill="none" ' +
    'stroke="currentColor" stroke-width="1.4" stroke-linecap="round">' +
    '<rect x="3" y="7" width="10" height="7" rx="1.6"/>' +
    '<path d="M5.5 7V5.2a2.5 2.5 0 0 1 5 0V7"/></svg>';

  function build() {
    if (ui) return ui;
    var mount = document.getElementById(MOUNT_ID);
    if (!mount) {
      mount = document.createElement("div");
      mount.id = MOUNT_ID;
      document.body.appendChild(mount);
    }

    mount.innerHTML =
      '<div class="auth-modal" id="am-modal" hidden>' +
      '  <div class="am-veil" data-am-close></div>' +
      '  <div class="am-panel" role="dialog" aria-modal="true" aria-labelledby="am-title">' +
      '    <button type="button" class="am-x" data-am-close aria-label="关闭">' +
      '      <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" fill="none" ' +
      '      stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M4 4l8 8M12 4l-8 8"/></svg>' +
      '    </button>' +
      '    <p class="am-kicker">' + ICON_LOCK + ' 负责人验证</p>' +
      '    <h3 class="am-title" id="am-title">登录后修改经费台账</h3>' +
      '    <p class="am-sub">台账对所有人只读。录入、删除、清空、导入等改动，仅限项目负责人。验证在本机完成，口令不会上传。</p>' +
      '    <form class="am-form" id="am-form" autocomplete="on" novalidate>' +
      '      <label class="am-field">账号' +
      '        <input type="text" id="am-acc" maxlength="32" autocomplete="username" placeholder="登录账号" required>' +
      '      </label>' +
      '      <label class="am-field">密码' +
      '        <span class="am-pw">' +
      '          <input type="password" id="am-pass" autocomplete="current-password" placeholder="登录密码" required>' +
      '          <button type="button" class="am-eye" id="am-eye" aria-label="显示密码">显示</button>' +
      '        </span>' +
      '      </label>' +
      '      <p class="am-err" id="am-err" role="alert"></p>' +
      '      <button type="submit" class="bf-btn am-submit" id="am-submit">登录</button>' +
      '      <p class="am-foot">登录状态在本标签页内有效，关闭页面即退出。</p>' +
      '    </form>' +
      '  </div>' +
      '</div>';

    ui = {
      root: mount,
      modal: mount.querySelector("#am-modal"),
      panel: mount.querySelector(".am-panel"),
      form: mount.querySelector("#am-form"),
      acc: mount.querySelector("#am-acc"),
      pass: mount.querySelector("#am-pass"),
      err: mount.querySelector("#am-err"),
      submit: mount.querySelector("#am-submit"),
      eye: mount.querySelector("#am-eye"),
      lastFocus: null
    };

    ui.eye.addEventListener("click", function () {
      var show = ui.pass.type === "password";
      ui.pass.type = show ? "text" : "password";
      ui.eye.textContent = show ? "隐藏" : "显示";
      ui.eye.setAttribute("aria-label", show ? "隐藏密码" : "显示密码");
      ui.pass.focus();
    });

    ui.form.addEventListener("submit", function (e) {
      e.preventDefault();
      submitLogin();
    });

    ui.root.addEventListener("click", function (e) {
      var t = e.target;
      while (t && t !== ui.root) {
        if (t.hasAttribute && t.hasAttribute("data-am-close")) { close(); return; }
        t = t.parentNode;
      }
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && ui && !ui.modal.hidden) close();
      /* 简易焦点循环，Tab 不会跑到弹窗后面去 */
      if (e.key === "Tab" && ui && !ui.modal.hidden) {
        var f = ui.panel.querySelectorAll("button, input");
        if (!f.length) return;
        var first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });

    return ui;
  }

  function open() {
    build();
    if (state.authed) return;
    ui.lastFocus = document.activeElement;
    ui.err.textContent = "";
    ui.pass.value = "";
    ui.pass.type = "password";
    ui.eye.textContent = "显示";
    ui.modal.hidden = false;
    document.documentElement.classList.add("auth-open");
    refreshCooldown();
    setTimeout(function () {
      if (waitLeft()) { ui.pass.focus(); } else { ui.acc.focus(); }
    }, 60);
  }

  function close() {
    if (!ui) return;
    ui.modal.hidden = true;
    document.documentElement.classList.remove("auth-open");
    ui.pass.value = "";
    ui.err.textContent = "";
    if (ui.lastFocus && ui.lastFocus.focus) {
      try { ui.lastFocus.focus(); } catch (e) {}
    }
  }

  var timer = null;

  function refreshCooldown() {
    var left = waitLeft();
    if (timer) { clearInterval(timer); timer = null; }
    if (left > 0) {
      ui.submit.disabled = true;
      ui.submit.textContent = "请等待 " + left + " 秒";
      ui.err.textContent = "连续输错次数过多，已临时锁定。";
      timer = setInterval(function () {
        var l = waitLeft();
        if (l <= 0) {
          clearInterval(timer); timer = null;
          ui.submit.disabled = false;
          ui.submit.textContent = "登录";
          ui.err.textContent = "";
          refreshCooldown();
        } else {
          ui.submit.textContent = "请等待 " + l + " 秒";
        }
      }, 1000);
    } else {
      ui.submit.disabled = false;
      ui.submit.textContent = "登录";
    }
  }

  function submitLogin() {
    build();
    if (waitLeft()) { refreshCooldown(); return; }

    var acc = (ui.acc.value || "").replace(/[\s-]/g, "");
    var pass = ui.pass.value || "";

    if (!acc || !pass) {
      ui.err.textContent = "请填写手机号和密码。";
      (acc ? ui.pass : ui.acc).focus();
      return;
    }

    ui.submit.disabled = true;
    ui.submit.textContent = "验证中…";

    /* 让「验证中」先画出来，再做 2 万轮哈希 */
    setTimeout(function () {
      var okAcc = equals(derive(acc), CFG.accountHash);
      var okPass = equals(derive(pass), CFG.passwordHash);

      if (okAcc && okPass) {
        state.authed = true;
        writeSession();
        writeFail({ n: 0, until: 0 });
        ui.submit.disabled = false;
        ui.submit.textContent = "登录";
        close();
        emit();
        return;
      }

      var f = readFail();
      f.n = (f.n || 0) + 1;
      if (f.n >= CFG.maxFail) { f.until = Date.now() + CFG.lockMs; f.n = 0; }
      writeFail(f);

      ui.pass.value = "";
      ui.pass.type = "password";
      ui.eye.textContent = "显示";
      ui.submit.disabled = false;
      ui.submit.textContent = "登录";

      if (f.until > Date.now()) {
        refreshCooldown();
      } else {
        var left = CFG.maxFail - f.n;
        ui.err.textContent = "账号或密码不对。" + (left <= 2 ? "再错 " + left + " 次将临时锁定。" : "");
      }
      ui.pass.focus();
    }, 30);
  }

  function logout() {
    state.authed = false;
    clearSession();
    close();
    emit();
  }

  /* ---------------- 对外接口 ---------------- */
  window.SiteAuth = {
    isAuthed: function () { return state.authed; },
    open: open,
    close: close,
    logout: logout,
    onChange: function (fn) { if (typeof fn === "function") listeners.push(fn); },
    /* 未登录时打开弹窗并返回 false，方便写操作处直接判 */
    require: function () {
      if (state.authed) return true;
      open();
      return false;
    }
  };

  /* 启动：恢复本标签页的登录态 */
  state.authed = !!readSession();
  if (state.authed) {
    /* 顺延有效期，长时间编辑不会中途掉线 */
    writeSession();
  }
  document.addEventListener("DOMContentLoaded", function () {
    /* 弹窗挂到 body 末尾，避免被父级 transform 影响定位 */
    build();
    emit();
  });
  /* DOMContentLoaded 已过的情况 */
  if (document.readyState !== "loading") {
    build();
    emit();
  }
})();
