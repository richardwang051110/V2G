/* =========================================================
   04.4 经费台账 — 纯前端、无依赖、本机存储
   数据只写入 localStorage，不上传任何服务器。
   报告/平台填报的最终数字仍以学校财务台账与票据为准。
   ========================================================= */
(function () {
  "use strict";

  var KEY = "v2g-budget-v1";
  var TOTAL = 5000;

  var table = document.getElementById("budget-table");
  var ledgerBody = document.getElementById("bl-body");
  var form = document.getElementById("budget-form");
  if (!table || !ledgerBody || !form) return;

  var el = {
    date: document.getElementById("bf-date"),
    cat: document.getElementById("bf-cat"),
    amt: document.getElementById("bf-amt"),
    note: document.getElementById("bf-note"),
    spent: document.getElementById("bt-spent"),
    left: document.getElementById("bt-left"),
    rate: document.getElementById("bt-rate"),
    count: document.getElementById("bt-count"),
    spentTotal: document.getElementById("bt-spent-total"),
    fill: document.getElementById("bm-fill"),
    meterText: document.getElementById("bm-text"),
    pct: document.getElementById("bm-pct")
  };

  var rows = [];
  var canStore = true;

  /* ---------- 写入权限：只有项目负责人登录后才能改台账 ---------- */
  var Auth = window.SiteAuth;
  var guardBar = document.getElementById("budget-guard");
  var guardTitle = document.getElementById("bg-title");
  var guardDesc = document.getElementById("bg-desc");
  var guardBtn = document.getElementById("budget-login");
  var ledgerTable = document.getElementById("budget-ledger");

  function authed() {
    return !!(Auth && Auth.isAuthed());
  }

  /* 未登录就弹登录框，返回 false；已登录直接放行 */
  function mayWrite() {
    if (authed()) return true;
    if (Auth) Auth.open();
    else window.alert("当前为只读模式，登录后才能修改台账。");
    return false;
  }

  /* 已确认的支出（换设备、清缓存后仍能看到）：没有对应 id 时自动补入 */
  var DEFAULT_ROWS = [
    { id: "seed-1", seq: 1761955200000, date: "2026-11-03", cat: "other", amt: 280, note: "WorkBuddy 标准版会员 4 人 × 70 元/月" },
    { id: "seed-2", seq: 1763164800000, date: "2026-11-15", cat: "travel", amt: 50, note: "五一广场四个候选点位踏勘打车" }
  ];

  /* ---------- 科目：以表格行为单一事实源 ---------- */
  var cats = [];
  var catMap = {};
  var trs = table.tBodies[0].rows;
  for (var i = 0; i < trs.length; i++) {
    var tr = trs[i];
    if (tr.className.indexOf("is-total") > -1) continue;
    var key = tr.getAttribute("data-cat");
    if (!key) continue;
    var info = {
      key: key,
      name: tr.cells[0].textContent.replace(/\s+/g, ""),
      budget: parseInt(tr.cells[1].textContent.replace(/[^\d]/g, ""), 10) || 0,
      cell: tr.cells[2]
    };
    cats.push(info);
    catMap[key] = info;
  }

  /* ---------- 存储 ---------- */
  function load() {
    try {
      var raw = window.localStorage.getItem(KEY);
      if (!raw) return [];
      var data = JSON.parse(raw);
      if (!data || !data.rows) return [];
      return data.rows.filter(function (r) {
        return r && r.cat && catMap[r.cat] && isFinite(r.amt);
      });
    } catch (e) {
      /* 隐私模式或无 localStorage：降级为内存模式 */
      try {
        window.localStorage.removeItem(KEY);
      } catch (e2) {}
      canStore = false;
      return [];
    }
  }

  function withDefaults(list) {
    var seen = {};
    list.forEach(function (r) { seen[r.id] = true; });
    DEFAULT_ROWS.forEach(function (d) {
      if (!seen[d.id]) list.push({ id: d.id, seq: d.seq, date: d.date, cat: d.cat, amt: d.amt, note: d.note });
    });
    return list;
  }

  function save() {
    if (!canStore) return;
    try {
      window.localStorage.setItem(KEY, JSON.stringify({ v: 2, rows: rows }));
    } catch (e) {
      canStore = false;
    }
  }

  /* ---------- 工具 ---------- */
  function money(n) {
    return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }

  function num(v) {
    var n = parseFloat(v);
    return isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : 0;
  }

  function today() {
    var d = new Date();
    var m = d.getMonth() + 1;
    var day = d.getDate();
    return d.getFullYear() + "-" + (m < 10 ? "0" + m : m) + "-" + (day < 10 ? "0" + day : day);
  }

  /* ---------- 渲染 ---------- */
  function render() {
    var agg = {};
    var spent = 0;
    cats.forEach(function (c) { agg[c.key] = 0; });

    rows.forEach(function (r) {
      agg[r.cat] += r.amt;
      spent += r.amt;
    });

    cats.forEach(function (c) {
      var v = agg[c.key];
      c.cell.textContent = money(v);
      if (v > c.budget) {
        c.cell.className = "bt-spent is-over";
      } else {
        c.cell.className = "bt-spent";
      }
    });

    var left = TOTAL - spent;
    var pct = TOTAL > 0 ? (spent / TOTAL) * 100 : 0;

    el.spent.textContent = money(spent);
    el.spent.style.color = spent > TOTAL ? "var(--blue-deep)" : "";
    el.left.textContent = money(left);
    el.rate.textContent = Math.round(pct) + "%";
    el.count.textContent = rows.length + " 笔记录";
    el.spentTotal.textContent = money(spent);

    el.fill.style.width = Math.min(100, pct) + "%";
    el.meterText.textContent = money(spent);
    el.pct.textContent = Math.round(pct) + "%";

    renderLedger();
  }

  function renderLedger() {
    ledgerBody.innerHTML = "";
    if (!rows.length) {
      var empty = document.createElement("tr");
      empty.className = "bl-empty";
      var td = document.createElement("td");
      td.colSpan = 5;
      td.textContent = "暂无记录。用上方表单录入第一笔，例如“打印、复印费 120 元 · A0 图纸 10 张”。";
      empty.appendChild(td);
      ledgerBody.appendChild(empty);
      return;
    }

    var sorted = rows.slice().sort(function (a, b) {
      if (a.date === b.date) return b.seq - a.seq;
      return a.date < b.date ? 1 : -1;
    });

    sorted.forEach(function (r) {
      var tr = document.createElement("tr");

      var tdDate = document.createElement("td");
      tdDate.textContent = r.date;
      tr.appendChild(tdDate);

      var tdCat = document.createElement("td");
      tdCat.textContent = catMap[r.cat].name;
      tr.appendChild(tdCat);

      var tdAmt = document.createElement("td");
      tdAmt.textContent = money(r.amt);
      tr.appendChild(tdAmt);

      var tdNote = document.createElement("td");
      tdNote.textContent = r.note || "—";
      tr.appendChild(tdNote);

      var tdAct = document.createElement("td");
      tdAct.className = "bl-act";
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "bl-del";
      btn.setAttribute("data-id", r.id);
      btn.textContent = "删除";
      tdAct.appendChild(btn);
      tr.appendChild(tdAct);

      ledgerBody.appendChild(tr);
    });
  }

  /* ---------- 增删 ---------- */
  function addRow(e) {
    if (e) e.preventDefault();
    if (!mayWrite()) return;
    var amt = num(el.amt.value);
    if (!amt) {
      el.amt.focus();
      return;
    }
    rows.push({
      id: "r" + Date.now() + Math.random().toString(36).slice(2, 6),
      seq: Date.now(),
      date: el.date.value || today(),
      cat: catMap[el.cat.value] ? el.cat.value : "other",
      amt: amt,
      note: (el.note.value || "").trim().slice(0, 40)
    });
    el.amt.value = "";
    el.note.value = "";
    save();
    render();
  }

  function delRow(id) {
    if (!mayWrite()) return;
    rows = rows.filter(function (r) { return r.id !== id; });
    save();
    render();
  }

  /* ---------- 导出 ---------- */
  function exportCsv() {
    var sorted = rows.slice().sort(function (a, b) {
      return a.date < b.date ? -1 : a.date > b.date ? 1 : a.seq - b.seq;
    });
    var lines = ["日期,科目,金额（元）,用途"];
    sorted.forEach(function (r) {
      var note = (r.note || "").replace(/"/g, '""');
      lines.push(r.date + "," + catMap[r.cat].name + "," + r.amt + ',"' + note + '"');
    });
    var spent = rows.reduce(function (s, r) { return s + r.amt; }, 0);
    lines.push("");
    lines.push("预算合计,," + TOTAL + ",");
    lines.push("已支出,," + Math.round(spent * 100) / 100 + ",");
    lines.push("结余,," + Math.round((TOTAL - spent) * 100) / 100 + ",");

    var blob = new Blob(["\ufeff" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = "V2G经费台账_" + today() + ".csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
  }

  function exportJson() {
    var data = { v: 3, exportedAt: new Date().toISOString(), rows: rows };
    var blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = "V2G经费台账_" + today() + ".json";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
  }

  function importJson(file) {
    if (!mayWrite()) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var parsed = JSON.parse(String(reader.result));
        var list = Array.isArray(parsed) ? parsed : (parsed && parsed.rows);
        if (!Array.isArray(list)) throw new Error("bad");
        var clean = [];
        list.forEach(function (r, idx) {
          if (!r || !catMap[r.cat]) return;
          var amt = num(r.amt);
          if (!amt) return;
          clean.push({
            id: r.id || ("imp-" + Date.now() + "-" + idx),
            seq: isFinite(r.seq) ? r.seq : Date.now() + idx,
            date: typeof r.date === "string" && r.date ? r.date.slice(0, 10) : today(),
            cat: r.cat,
            amt: amt,
            note: String(r.note || "").slice(0, 40)
          });
        });
        if (!clean.length) throw new Error("empty");
        if (rows.length && !window.confirm("导入 " + clean.length + " 条记录将替换当前 " + rows.length + " 条，继续？")) return;
        rows = clean;
        save();
        render();
      } catch (err) {
        window.alert("导入失败：请选择本页面「备份 JSON」导出的文件。");
      }
    };
    reader.readAsText(file, "utf-8");
  }

  /* ---------- 事件 ---------- */
  form.addEventListener("submit", addRow);

  ledgerBody.addEventListener("click", function (e) {
    var t = e.target;
    if (t && t.className === "bl-del") delRow(t.getAttribute("data-id"));
  });

  document.getElementById("budget-export").addEventListener("click", exportCsv);
  document.getElementById("budget-export-json").addEventListener("click", exportJson);

  var importInput = document.getElementById("budget-import-file");
  document.getElementById("budget-import").addEventListener("click", function () {
    importInput.click();
  });
  importInput.addEventListener("change", function () {
    if (importInput.files && importInput.files[0]) importJson(importInput.files[0]);
    importInput.value = "";
  });

  document.getElementById("budget-reset").addEventListener("click", function () {
    if (!mayWrite()) return;
    if (!rows.length) return;
    if (window.confirm("确定清空全部 " + rows.length + " 条支出记录？建议先导出 CSV 备份。")) {
      rows = [];
      save();
      render();
    }
  });

  /* ---------- 读写状态切换 ---------- */
  function applyLock() {
    var on = authed();

    form.classList.toggle("is-locked", !on);
    var fields = form.querySelectorAll("input, select, button");
    for (var i = 0; i < fields.length; i++) fields[i].disabled = !on;

    if (ledgerTable) ledgerTable.classList.toggle("is-locked", !on);

    var impBtn = document.getElementById("budget-import");
    var rstBtn = document.getElementById("budget-reset");
    if (impBtn) impBtn.disabled = !on;
    if (rstBtn) rstBtn.disabled = !on;

    if (guardBar) guardBar.classList.toggle("is-on", on);
    if (guardTitle) guardTitle.textContent = on ? "编辑模式 · 已登录" : "只读模式";
    if (guardDesc) {
      guardDesc.textContent = on
        ? "本机修改立即生效。结束编辑请点右侧「退出登录」，关闭标签页同样会退出。"
        : "台账对所有人可见；录入、删除、清空与导入仅限项目负责人登录后操作。";
    }
    if (guardBtn) {
      guardBtn.textContent = on ? "退出登录" : "负责人登录";
      /* 未登录时按钮用实心，提示这是当前该点的动作 */
      guardBtn.classList.toggle("bf-btn--ghost", on);
    }

    var hint = document.querySelector(".bf-hint");
    if (hint) {
      hint.textContent = !canStore
        ? "当前浏览器禁止本地存储（可能是隐私模式），记录只在本次打开有效，请及时导出 CSV。"
        : on
          ? "录入后自动累加到上方科目与合计；数据当场写入本机，刷新不丢。"
          : "只读模式：登录后才能录入。数据保存在本机浏览器，不会跨设备同步。";
    }
  }

  if (guardBtn) {
    guardBtn.addEventListener("click", function () {
      if (authed()) {
        if (Auth) Auth.logout();
      } else if (Auth) {
        Auth.open();
      } else {
        window.alert("登录模块未加载，请检查 assets/js/auth.js 是否正常引入。");
      }
    });
  }

  if (Auth) Auth.onChange(applyLock);

  /* ---------- 启动 ---------- */
  el.date.value = today();
  rows = withDefaults(load());
  save();
  render();
  applyLock();
})();
