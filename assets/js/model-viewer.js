/* =========================================================
   三维模型查看器
   依赖：assets/js/vendor/ 下的 three.module.js / GLTFLoader.js / OrbitControls.js
   策略：滚动到临近区块时才开始加载 three.js 与模型，避免拖慢首屏
   三个模型：圆筒版 / IFS 场地版 / 充电桩（充电桩支持爆炸视图 + 中文引线标注）
   ========================================================= */

const holder = document.getElementById("viewerCanvas");

if (holder) {
  let started = false;

  function start() {
    if (started) return;
    started = true;

    Promise.all([
      import("three"),
      import("./vendor/GLTFLoader.js"),
      import("./vendor/OrbitControls.js")
    ])
      .then(([THREE, gltfMod, orbitMod]) => {
        try {
          init(THREE, gltfMod.GLTFLoader, orbitMod.OrbitControls);
        } catch (err) {
          fail(err);
        }
      })
      .catch(fail);
  }

  function observe() {
    if (!window.IntersectionObserver) {
      start();
      return;
    }
    const trigger = new IntersectionObserver(
      (entries) => {
        for (const en of entries) {
          // 元素还没排版（高度为 0）时不算进入视野，避免首屏就下载模型
          if (en.isIntersecting && en.boundingClientRect.height > 10) {
            start();
            trigger.disconnect();
            return;
          }
        }
      },
      { rootMargin: "400px 0px" }
    );
    trigger.observe(holder);
  }

  // 等样式和图片加载完再观察，否则取到的高度是 0
  if (document.readyState === "complete") observe();
  else window.addEventListener("load", observe, { once: true });
}

function fail(err) {
  const loading = document.getElementById("viewerLoading");
  const errorBox = document.getElementById("viewerError");
  const canvasBox = document.getElementById("viewerCanvas");
  if (loading) loading.remove();
  if (errorBox) {
    errorBox.hidden = false;
    const p = errorBox.querySelector("p");
    if (p && err && err.message) {
      p.insertAdjacentHTML("beforeend", "<br><em style='opacity:.55'>" + err.message + "</em>");
    }
  }
  if (canvasBox) canvasBox.style.display = "none";
}

/* ---------------------------------------------------------
   爆炸视图配置（充电桩）
   方向向量单位：米，坐标系为网页里的 three.js 坐标
   x 向右 / y 向上 / z 向前（朝观众）
   名字即 GLB 里的对象名，改了模型名要同步改这里
   --------------------------------------------------------- */
const PILE_PARTS = [
  { name: "柜体外壳", nodes: ["C_外壳", "C_内_安装背板"], dir: [0, 0.02, -0.56] },
  { name: "前面板", nodes: ["C_前面板"], dir: [-0.92, -0.05, 0.04] },
  { name: "顶盖", nodes: ["C_顶盖"], dir: [0, 0.30, 0.06] },
  { name: "触控显示屏", nodes: ["C_屏幕外框", "C_屏幕玻璃", "C_屏幕UI"], dir: [-0.55, 0.28, 0.40] },
  { name: "LED 状态灯带", nodes: ["C_状态灯带", "C_色条"], dir: [-0.62, -0.44, 0.36] },
  { name: "铭牌", nodes: ["C_铭牌"], dir: [-0.36, 0.36, 0.30] },
  { name: "侧向散热格栅", nodes: ["C_散热格栅"], dir: [0.46, 0.06, 0.06] },
  { name: "枪挂座", nodes: ["C_枪座"], dir: [0.55, -0.05, 0.12] },
  { name: "直流充电枪", nodes: ["C_充电枪"], dir: [0.66, 0.04, 0.28] },
  { name: "枪线", nodes: ["C_线缆"], dir: [0.20, -0.10, 0.32] },
  { name: "安装底座", nodes: ["C_安装脚"], dir: [0.10, -0.29, 0.22] },
  { name: "功率模块", nodes: ["C_内_功率模块", "C_内_功率模块_铜排"], dir: [0.07, -0.08, 0.14] },
  { name: "主控与通信单元", nodes: ["C_内_主控单元", "C_内_主控单元_器件"], dir: [-0.06, 0.16, 0.24] },
  { name: "输入保护单元", nodes: ["C_内_输入保护", "C_内_输入保护_导轨"], dir: [-0.19, -0.02, 0.18] },
  { name: "计量与熔断器", nodes: ["C_内_计量熔断", "C_内_计量熔断_座"], dir: [0.30, 0.02, 0.24] },
  { name: "散热风机", nodes: ["C_内_散热风机"], dir: [0.20, -0.16, 0.38] },
  { name: "接线端子排", nodes: ["C_内_端子排"], dir: [-0.20, -0.25, 0.28] }
];

const SVG_NS = "http://www.w3.org/2000/svg";

function init(THREE, GLTFLoader, OrbitControls) {
  const holder = document.getElementById("viewerCanvas");
  const wrap = document.getElementById("viewer");
  const loading = document.getElementById("viewerLoading");
  const fill = document.getElementById("vlFill");
  const text = document.getElementById("vlText");

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    if (!renderer.getContext()) throw new Error("WebGL context unavailable");
  } catch (err) {
    fail(err);
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  holder.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.5, 800);

  /* ---------- 灯光 ---------- */
  scene.add(new THREE.HemisphereLight(0xe9e2ff, 0x0a1a2c, 1.15));

  const key = new THREE.DirectionalLight(0xffffff, 1.95);
  key.position.set(30, 46, 38);
  scene.add(key);

  const fillLight = new THREE.DirectionalLight(0xc7b6ff, 0.95);
  fillLight.position.set(-38, 10, -30);
  scene.add(fillLight);

  const rim = new THREE.DirectionalLight(0x8b6bff, 0.9);
  rim.position.set(0, -30, -40);
  scene.add(rim);

  /* ---------- 地面网格 ---------- */
  const grid = new THREE.GridHelper(70, 14, 0x8b6bff, 0x2b2150);
  grid.material.transparent = true;
  grid.material.opacity = 0.2;
  scene.add(grid);

  /* ---------- 控制器 ---------- */
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.rotateSpeed = 0.8;
  controls.zoomSpeed = 0.9;
  controls.maxPolarAngle = Math.PI * 0.92;
  controls.autoRotate = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  controls.autoRotateSpeed = 0.55;

  /* ---------- 三个模型：圆筒版 / IFS 场地版 / 充电桩 ---------- */
  const MODELS = {
    cylinder: {
      url: "assets/models/garage.glb",
      frame: "auto",
      dir: [0.52, 0.30, 0.95],
      spread: 1.06,
      exposure: 1.05,
      zoomOut: 2.2,
      tris: "104,724",
      mats: "34",
      tag: "圆筒式车库 · 20 层 · 400 位",
      facts: [["34.8", "米 · 外径"], ["52", "米 · 地下深度"], ["20", "层车位"]],
      note: "模型由 Revit / 3ds Max 几何转换而来，用于方案展示与空间关系核验，不作为施工依据。" +
            "点「爆炸视图」按部件拆开：筒壁、20 层钢结构与载车板、每层 20 组充电桩、86 台车、" +
            "提升井道与轿厢，以及地面的门厅、前庭、引桥、配电与储能、铺装和绿化。",
      explode: "auto",          // 部件与位移直接读 GLB 节点的 extras
      explodeDir: [0.52, 0.30, 0.95],   // 低仰角：竖向抬升/下沉的部件在画面里分得开
      explodeSpread: 0.94,
      explodeSpeed: 1.35
    },
    ifs: {
      url: "assets/models/garage-ifs.glb",
      frame: "site",             // 只框「车库 + 地铁剖切坑」，避免 4 km 场地把镜头拉飞
      dir: [-0.60, 0.66, 0.45],  // 从西南偏西看：坑在前，车库在后，双塔在右侧背景
      spread: 1.02,
      exposure: 0.94,
      zoomOut: 4.6,              // 允许拉远看 IFS 塔楼与整个街区
      tris: "137,264",
      mats: "50",
      tag: "IFS 场地 · 五一广场 · 地铁 1/2 号线剖面",
      facts: [["34.8", "米 · 外径"], ["52", "米 · 地下深度"], ["20", "层车位"]],
      note: "模型由 Revit / 3ds Max 几何转换而来，用于方案展示与空间关系核验，不作为施工依据。" +
            "点「隐藏地面」可隐去五一广场的城市地表与路面车辆，露出被地面遮住的圆筒车库主体与地铁剖切坑。",
      // 隐藏城市地面：只切换可见性，不动镜头（推近会把双塔与地铁坑裁掉）。
      // 保留 S_ 车库主体、U2_ 车库地面附属、双塔与周边建筑、地铁剖切坑、地下车辆。
      hideGround: {
        layers: "^(D_地面_|U_(五一大道|五一广场铺装|人行道|广场环带|范围标识圈|车道标线|解放西路|黄兴中路|绿化岛端头|树干|树冠)|D_(广场绿地|绿地缘石|绿树)|E_(前庭_铺装|辅路_沥青|落客线|线_|箭头|步道缝|导流_|门厅步道|缘石_|分流岛_))",
        groundCars: -3      // P_ 车辆中包围盒底高于此标高的是路面车，随地面一起隐藏
      }
    },
    pile: {
      url: "assets/models/charging-pile.glb",
      frame: "auto",
      dir: [0.42, 0.32, 0.90],
      spread: 1.0,
      exposure: 1.18,
      zoomOut: 2.4,
      tris: "3,472",
      mats: "14",
      tag: "一体式直流充电桩 · 20 kW",
      facts: [["0.71", "米 · 柜体高"], ["0.54", "米 · 柜体宽"], ["20", "kW · 额定功率"]],
      note: "充电桩按 20 kW 一体式直流桩 1:1 建模，柜内功率、控制与计量元件为方案示意布置；点「爆炸视图」可逐件拆开看内部构成。",
      groundGrid: "min",         // 网格落在模型底部，而不是顶部
      explode: PILE_PARTS,
      explodeSpread: 1.16
    }
  };

  let model = null;
  let current = null;
  const center = new THREE.Vector3();
  let bounds = null;
  let explodedBox = null;
  let boxTopY = 0;      // 取景盒的真实顶面（地面标高），用于落网格

  /* ---------- 爆炸视图状态 ---------- */
  let explodeOn = false;
  let explodeT = 0;
  let explodeTarget = 0;
  let explodeParts = [];
  let camTween = null;
  let labelW = { left: 0, right: 0 };   // 标签实测宽度，决定左右两列的位置
  const clock = new THREE.Clock();

  /* ---------- 隐藏城市地面状态（仅 IFS 场地版） ---------- */
  let groundHidden = false;
  let groundNodes = [];        // 需要随地面一起显隐的 mesh

  const layer = document.getElementById("explodeLayer");
  const linesSvg = document.getElementById("explodeLines");
  const labelsBox = document.getElementById("explodeLabels");
  const explodeBtn = document.querySelector('[data-action="explode"]');
  const groundBtn = document.querySelector('[data-action="ground"]');

  const loader = new GLTFLoader();

  // 取景用的包围盒：garage 模式跳过场地/塔楼，只框车库本体；
  // site 模式再并上地铁剖切坑，让「车库—坑—街区」的关系一次看懂
  function frameBox(root, mode) {
    if (mode !== "garage" && mode !== "site") return new THREE.Box3().setFromObject(root);
    const pat = mode === "site" ? /^(S_|D_坑)/ : /^S_/;

    const box = new THREE.Box3();
    const tmp = new THREE.Box3();
    root.traverse((o) => {
      if (!o.isMesh || !o.visible) return;
      if (!pat.test(o.name)) return;
      tmp.setFromObject(o);
      if (!tmp.isEmpty()) box.union(tmp);
    });
    if (box.isEmpty()) return new THREE.Box3().setFromObject(root);
    boxTopY = box.max.y;          // 先取「车库 + 坑」的地面标高，供地面网格落位
    if (mode === "site") {
      // 新建的「服务区式匝道」贴地几何也并进取景，保证重置视角时能看到出入口；
      // 只并水平范围并夹住竖向，避免 9 m 的 P 标识塔把镜头推远、把地面网格抬高。
      root.traverse((o) => {
        if (!o.isMesh || !o.visible) return;
        if (!/^E_(辅路_沥青|前庭_铺装|分流岛_草)/.test(o.name)) return;
        tmp.setFromObject(o);
        if (tmp.isEmpty()) return;
        tmp.min.y = 0;
        tmp.max.y = 0.30;
        box.union(tmp);
      });
      // 车库存体深 52 m，若按真实包围盒取景，镜头会被拉到地下，
      // 地面以上反而顶到画面上沿。这里把竖向夹到地面附近，构图以场地为主。
      box.min.y = Math.max(box.min.y, -9);   // three.js 里 y 是竖向
      box.max.y = Math.min(box.max.y, 9);
    }
    return box;
  }

  function disposeModel() {
    if (!model) return;
    scene.remove(model);
    model.traverse((o) => {
      if (!o.isMesh) return;
      if (o.geometry) o.geometry.dispose();
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach((m) => m && m.dispose());
    });
    model = null;
  }

  function setLoading(on) {
    if (!loading) return;
    loading.classList.toggle("is-done", !on);
    if (on) {
      if (fill) fill.style.width = "0%";
      if (text) text.textContent = "正在载入模型…";
    }
  }

  function updateMeta(cfg) {
    const tag = document.getElementById("viewerTagText");
    if (tag) tag.textContent = cfg.tag;
    const tris = document.getElementById("factTris");
    const cap = document.getElementById("factTrisCap");
    if (tris) tris.textContent = cfg.tris;
    if (cap) cap.textContent = "三角面 · " + cfg.mats + " 种材质";

    // 前三条参数随模型切换
    if (cfg.facts) {
      cfg.facts.forEach((f, i) => {
        const v = document.getElementById("fact" + (i + 1) + "v");
        const k = document.getElementById("fact" + (i + 1) + "k");
        if (v) v.textContent = f[0];
        if (k) k.textContent = f[1];
      });
    }
    const note = document.getElementById("modelNote");
    if (note && cfg.note) note.textContent = cfg.note;

    // 只有支持爆炸的模型才显示按钮
    if (explodeBtn) {
      const can = !!cfg.explode;
      explodeBtn.hidden = !can;
      explodeBtn.classList.toggle("is-on", can && explodeOn);
      explodeBtn.setAttribute("aria-pressed", can && explodeOn ? "true" : "false");
    }
    // 只有 IFS 场地版显示「隐藏地面」，且切到别的模型时自动复位
    if (groundBtn) {
      const can = !!cfg.hideGround;
      groundBtn.hidden = !can;
      groundBtn.classList.toggle("is-on", can && groundHidden);
      groundBtn.setAttribute("aria-pressed", can && groundHidden ? "true" : "false");
    }

    const btns = document.querySelectorAll(".viewer-models [data-model]");
    Array.prototype.forEach.call(btns, (b) => {
      b.classList.toggle("is-on", b.dataset.model === current);
      b.setAttribute("aria-pressed", b.dataset.model === current ? "true" : "false");
    });
  }

  /* =======================================================
     隐藏城市地面（仅 IFS 场地版）
     只切换 mesh 的 visible，镜头与模型变换完全不动——
     推近镜头会把双塔、地铁剖切坑裁出画面，反而看不清场地关系。
     ======================================================= */
  function collectGround() {
    groundNodes = [];
    groundHidden = false;
    const cfg = MODELS[current] || {};
    if (!cfg.hideGround || !model) return;

    const re = new RegExp(cfg.hideGround.layers);
    const box = new THREE.Box3();
    model.updateMatrixWorld(true);
    model.traverse((o) => {
      if (!o.isMesh) return;
      if (re.test(o.name)) {
        groundNodes.push(o);
        return;
      }
      // 路面车辆：名字不区分地面/地下，按包围盒底标高判断；
      // 地下 243 台是车库内部车辆，必须保留
      if (cfg.hideGround.groundCars !== undefined && /^P_/.test(o.name)) {
        box.setFromObject(o);
        if (!box.isEmpty() && box.min.y > cfg.hideGround.groundCars) groundNodes.push(o);
      }
    });
  }

  function setGroundHidden(on) {
    if (!groundNodes.length) return;
    groundHidden = on;
    groundNodes.forEach((o) => { o.visible = !on; });
    if (groundBtn) {
      groundBtn.classList.toggle("is-on", on);
      groundBtn.setAttribute("aria-pressed", on ? "true" : "false");
    }
  }

  /* =======================================================
     爆炸视图：把每个零件装进各自的 Group，沿 dir 平移
     ======================================================= */
  function clearExplode() {
    explodeParts = [];
    explodeOn = false;
    explodeT = explodeTarget = 0;
    explodedBox = null;
    camTween = null;
    labelW = { left: 0, right: 0 };
    if (labelsBox) labelsBox.innerHTML = "";
    if (linesSvg) linesSvg.innerHTML = "";
    if (layer) layer.classList.remove("is-active");
  }

  function buildExplode(cfg) {
    clearExplode();
    if (!cfg.explode || !model) return;

    if (cfg.explode === "auto") {
      buildExplodeFromModel();
      return;
    }

    // 多材质的零件在 GLB 里会拆成「同名组 + 子网格」，所以按对象名索引，
    // 命中的是组就把整组一起拿走
    const byName = new Map();
    model.traverse((o) => {
      if (o.name && o !== model) byName.set(o.name, o);
    });

    const missing = [];
    PILE_PARTS.forEach((p) => {
      const g = new THREE.Group();
      g.name = "XPL_" + p.name;
      model.add(g);
      let hit = 0;
      p.nodes.forEach((n) => {
        const obj = byName.get(n);
        if (obj && obj.parent) {
          g.attach(obj);        // attach 保留世界变换
          hit++;
        }
      });
      if (!hit) {
        missing.push(p.name);
        model.remove(g);
        return;
      }
      const box = new THREE.Box3().setFromObject(g);
      explodeParts.push({
        group: g,
        group0: g.position.clone(),
        dir: new THREE.Vector3(p.dir[0], p.dir[1], p.dir[2]),
        label: p.name,
        anchor: box.getCenter(new THREE.Vector3()),
        box: box.clone(),
        side: (box.getCenter(new THREE.Vector3()).x + p.dir[0]) < 0 ? "left" : "right",
        el: null, lineEl: null, dotEl: null
      });
    });

    finishExplode();
    if (missing.length) console.warn("[viewer] 爆炸视图缺少部件：", missing.join("、"));
  }

  /* ---------------------------------------------------------
     车库爆炸视图：部件与位移写在 GLB 节点 extras 里（Blender 导出时生成）
     extras = { label, dir:[x,y,z], anchor:[x,y,z], side, order }
     --------------------------------------------------------- */
  function buildExplodeFromModel() {
    const found = [];
    model.traverse((o) => {
      const u = o.userData;
      if (u && u.label && u.dir && o !== model) found.push(o);
    });
    if (!found.length) return;

    found.sort((a, b) => (a.userData.order || 0) - (b.userData.order || 0));

    found.forEach((obj) => {
      // 每个部件收进自己的组，平移组而不动网格
      const g = new THREE.Group();
      g.name = "XPL_" + obj.name;
      model.add(g);
      g.attach(obj);           // attach 保留世界变换

      const box = new THREE.Box3().setFromObject(g);
      const c = box.getCenter(new THREE.Vector3());
      const d = obj.userData.dir;
      const a = obj.userData.anchor;
      explodeParts.push({
        group: g,
        group0: g.position.clone(),
        dir: new THREE.Vector3(d[0], d[1], d[2]),
        label: obj.userData.label,
        anchorPt: a ? new THREE.Vector3(a[0], a[1], a[2]) : null,
        anchor: c,
        box: box.clone(),
        side: obj.userData.side || (c.x + d[0] < 0 ? "left" : "right"),
        el: null, lineEl: null, dotEl: null
      });
    });

    finishExplode();
  }

  // 生成标签与引线，并算好爆炸后的整体包围盒
  function finishExplode() {
    if (!explodeParts.length) return;

    explodedBox = new THREE.Box3();
    explodeParts.forEach((p) => {
      explodedBox.union(p.box.clone().translate(p.dir));
    });

    explodeParts.forEach((p, i) => {
      const el = document.createElement("div");
      el.className = "el-label";
      el.dataset.side = p.side;
      el.innerHTML =
        '<span class="el-no">' + String(i + 1).padStart(2, "0") + '</span>' +
        '<span class="el-name">' + p.label + "</span>";
      labelsBox.appendChild(el);

      const gline = document.createElementNS(SVG_NS, "g");
      const line = document.createElementNS(SVG_NS, "polyline");
      line.setAttribute("class", "el-line");
      const dot = document.createElementNS(SVG_NS, "circle");
      dot.setAttribute("class", "el-dot");
      dot.setAttribute("r", "2.6");
      gline.appendChild(line);
      gline.appendChild(dot);
      linesSvg.appendChild(gline);

      p.el = el;
      p.lineEl = line;
      p.dotEl = dot;
    });

    measureLabels();
  }

  // 量标签宽度：临时显示图层，否则 display:none 下取不到宽度
  function measureLabels() {
    if (!explodeParts.length || !layer) return;
    layer.style.display = "block";
    layer.style.opacity = "0";
    let wl = 0;
    let wr = 0;
    explodeParts.forEach((p) => {
      const w = p.el.offsetWidth || 84;
      if (p.side === "left") wl = Math.max(wl, w);
      else wr = Math.max(wr, w);
    });
    labelW = { left: wl, right: wr };
    layer.style.display = "";
    layer.style.opacity = "0";
  }

  const _v = new THREE.Vector3();
  const _box = new THREE.Box3();
  const _anchor = new THREE.Vector3();

  function updateLabels(alpha) {
    const W = holder.clientWidth;
    const H = holder.clientHeight;
    if (!W || !H || !explodeParts.length) return;

    camera.updateMatrixWorld();

    // 左右两列的位置：按标签实际宽度留位，窄屏也不会把字挤出画布
    const pad = 13;
    const innerL = Math.min(Math.max(labelW.left + pad, 46), W * 0.42);
    const innerR = W - Math.min(Math.max(labelW.right + pad, 46), W * 0.42);
    const cols = { left: [], right: [] };

    const camPos = camera.position;
    for (const p of explodeParts) {
      // 有指定锚点就用锚点（车库按层标在部件表面上）；
      // 否则取包围盒上离镜头最近的点，平面件引线不会穿进物体内部
      if (p.anchorPt) {
        _anchor.copy(p.anchorPt).add(p.group.position);
      } else {
        _box.copy(p.box).translate(p.group.position).clampPoint(camPos, _anchor);
      }
      _v.copy(_anchor).project(camera);
      const onScreen = _v.z < 1 && Math.abs(_v.x) < 1.4 && Math.abs(_v.y) < 1.4;
      if (!onScreen) {
        p.el.style.display = "none";
        p.lineEl.setAttribute("points", "");
        p.dotEl.setAttribute("r", "0");
        continue;
      }
      p.el.style.display = "";
      p.sx = (_v.x * 0.5 + 0.5) * W;
      p.sy = (-_v.y * 0.5 + 0.5) * H;
      cols[p.side].push(p);
    }

    const topPad = 54;
    const bottomPad = 74;

    for (const side of ["left", "right"]) {
      const arr = cols[side].sort((a, b) => a.sy - b.sy);
      const n = arr.length;
      if (!n) continue;

      const top = topPad;
      const bot = Math.max(top + 20, H - bottomPad);
      const span = bot - top;
      const gap = Math.max(24, Math.min(56, span / Math.max(1, n)));

      const ys = arr.map((p) => Math.min(bot, Math.max(top, p.sy)));
      for (let i = 1; i < n; i++) {
        if (ys[i] < ys[i - 1] + gap) ys[i] = ys[i - 1] + gap;
      }
      const overflow = ys[n - 1] - bot;
      if (overflow > 0) for (let i = 0; i < n; i++) ys[i] -= overflow;

      const innerX = side === "left" ? innerL : innerR;
      const sign = side === "left" ? -1 : 1;

      for (let i = 0; i < n; i++) {
        const p = arr[i];
        const y = ys[i];
        p.el.style.top = y.toFixed(1) + "px";
        if (side === "left") {
          p.el.style.right = (W - innerX + 9).toFixed(1) + "px";
          p.el.style.left = "auto";
        } else {
          p.el.style.left = (innerX + 9).toFixed(1) + "px";
          p.el.style.right = "auto";
        }
        const endX = innerX + sign * 9;
        p.lineEl.setAttribute(
          "points",
          p.sx.toFixed(1) + "," + p.sy.toFixed(1) + " " +
          innerX.toFixed(1) + "," + y.toFixed(1) + " " +
          endX.toFixed(1) + "," + y.toFixed(1)
        );
        p.dotEl.setAttribute("cx", p.sx.toFixed(1));
        p.dotEl.setAttribute("cy", p.sy.toFixed(1));
        p.dotEl.setAttribute("r", "2.6");
      }
    }

    if (layer) layer.style.opacity = alpha.toFixed(3);
  }

  function tickExplode(dt) {
    if (!explodeParts.length) {
      if (layer && layer.classList.contains("is-active")) layer.classList.remove("is-active");
      return;
    }

    if (explodeT !== explodeTarget) {
      const cfg = MODELS[current] || {};
      const speed = cfg.explodeSpeed || 2.1;
      if (explodeT < explodeTarget) explodeT = Math.min(explodeTarget, explodeT + dt * speed);
      else explodeT = Math.max(explodeTarget, explodeT - dt * speed);
    }

    // 平滑缓动，位移与标签同步
    const k = explodeT * explodeT * (3 - 2 * explodeT);

    for (const p of explodeParts) {
      p.group.position.copy(p.group0).addScaledVector(p.dir, k);
    }

    const active = explodeT > 0.001;
    if (layer) {
      layer.classList.toggle("is-active", active);
      if (!active) layer.style.opacity = "0";
    }
    if (active) updateLabels(Math.min(1, Math.max(0, (explodeT - 0.12) / 0.42)));
  }

  function setExplode(on) {
    if (!explodeParts.length) return;
    explodeOn = on;
    explodeTarget = on ? 1 : 0;
    if (explodeBtn) {
      explodeBtn.classList.toggle("is-on", on);
      explodeBtn.setAttribute("aria-pressed", on ? "true" : "false");
    }
    if (on) {
      controls.autoRotate = false;
      const b = document.querySelector('[data-action="rotate"]');
      if (b) b.classList.remove("is-on");
    }
    // 镜头跟着放开/收回，保证整组零件都在画面里
    const box = on ? explodedBox : bounds;
    if (box) {
      const cfg = MODELS[current] || {};
      let dir = camera.position.clone().sub(controls.target);
      if (dir.lengthSq() < 1e-6) dir.set(0, 0.3, 1);
      dir.normalize();
      // 拆开/收回时切到为该状态预设的机位，避免低角度看不清分层
      const want = on ? cfg.explodeDir : cfg.dir;
      if (want) dir.set(want[0], want[1], want[2]).normalize();
      frameTo(box, dir, true);
    }
  }

  /* ---------- 取景 ---------- */
  // 求一个刚好把包围盒 8 个角点都装进画面的距离（二分逼近，斜视也不会裁掉）
  function fitDistance(box, dir, xLim) {
    const lim = xLim || 0.95;
    const c = box.getCenter(new THREE.Vector3());
    const corners = [];
    for (let i = 0; i < 8; i++) {
      corners.push(
        new THREE.Vector3(
          i & 1 ? box.max.x : box.min.x,
          i & 2 ? box.max.y : box.min.y,
          i & 4 ? box.max.z : box.min.z
        )
      );
    }

    let lo = box.getSize(new THREE.Vector3()).length() * 0.25;
    let hi = lo * 12;
    const v = new THREE.Vector3();

    for (let k = 0; k < 26; k++) {
      const mid = (lo + hi) / 2;
      camera.position.copy(c).addScaledVector(dir, mid);
      camera.lookAt(c);
      camera.updateMatrixWorld();

      let fits = true;
      for (let i = 0; i < corners.length; i++) {
        v.copy(corners[i]).project(camera);
        if (Math.abs(v.x) > lim || Math.abs(v.y) > 0.93 || v.z > 1) {
          fits = false;
          break;
        }
      }
      if (fits) hi = mid;
      else lo = mid;
    }
    return hi;
  }

  function applyLens(dist) {
    camera.near = Math.min(0.5, Math.max(0.02, dist * 0.01));
    camera.far = dist * 14;
    camera.updateProjectionMatrix();
  }

  // 平滑或立即把镜头移到「刚好装下 box」的位置
  function frameTo(box, dir, animate) {
    const c = box.getCenter(new THREE.Vector3());
    const cfg = MODELS[current] || {};
    const spread = (cfg.spread || 1) * (explodeOn ? cfg.explodeSpread || 1.04 : 1);
    // 爆炸态下把画面左右两侧让给引线标签
    let xLim = 0.95;
    if (explodeOn && labelW.left) {
      const W = Math.max(320, holder.clientWidth);
      const col = Math.max(labelW.left, labelW.right) + 18;
      xLim = Math.max(0.46, 1 - (2 * col) / W);
    }
    const dist = fitDistance(box, dir, xLim) * spread;
    const to = c.clone().addScaledVector(dir, dist);

    applyLens(dist);
    controls.minDistance = dist * 0.35;
    controls.maxDistance = dist * (cfg.zoomOut || 2.2);

    if (animate) {
      camTween = {
        p0: camera.position.clone(),
        p1: to,
        t0: controls.target.clone(),
        t1: c.clone(),
        k: 0,
        dur: 0.62
      };
    } else {
      camera.position.copy(to);
      controls.target.copy(c);
      controls.update();
    }
  }

  function tickCamera(dt) {
    if (!camTween) return;
    camTween.k = Math.min(1, camTween.k + dt / camTween.dur);
    const e = camTween.k * camTween.k * (3 - 2 * camTween.k);
    camera.position.lerpVectors(camTween.p0, camTween.p1, e);
    controls.target.lerpVectors(camTween.t0, camTween.t1, e);
    if (camTween.k >= 1) camTween = null;
  }

  function resetView(animate) {
    const cfg = MODELS[current];
    if (!model || !bounds || !cfg) return;
    const dir = new THREE.Vector3(cfg.dir[0], cfg.dir[1], cfg.dir[2]).normalize();
    frameTo(explodeOn && explodedBox ? explodedBox : bounds, dir, !!animate);
  }

  function loadModel(key) {
    const cfg = MODELS[key];
    if (!cfg || current === key) return;
    current = key;
    setLoading(true);
    camTween = null;
    clearExplode();
    groundHidden = false;
    groundNodes = [];
    disposeModel();

    loader.load(
      cfg.url,
      (gltf) => {
        model = gltf.scene;

        // 半透明材质双面渲染，避免看进去时“漏面”
        model.traverse((o) => {
          if (!o.isMesh) return;
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          mats.forEach((m) => {
            if (m && m.transparent) {
              m.depthWrite = false;
              m.side = THREE.DoubleSide;
            }
          });
        });

        scene.add(model);

        renderer.toneMappingExposure = cfg.exposure || 1.0;
        bounds = frameBox(model, cfg.frame);
        bounds.getCenter(center);

        // 网格落在模型底部（车库是地下结构，落在顶部即地面标高）
        const size = bounds.getSize(new THREE.Vector3());
        const span = Math.max(size.x, size.z, 0.5);
        grid.scale.setScalar(span / 34.8);
        grid.position.y = cfg.groundGrid === "min" ? bounds.min.y : boxTopY;

        resetView(false);
        buildExplode(cfg);
        collectGround();
        setLoading(false);
        updateMeta(cfg);
      },
      (evt) => {
        if (evt.lengthComputable && evt.total) {
          const pct = Math.min(100, Math.round((evt.loaded / evt.total) * 100));
          if (fill) fill.style.width = pct + "%";
          if (text) text.textContent = "正在载入模型 " + pct + "%";
        }
      },
      (err) => fail(err)
    );
  }

  /* ---------- 工具栏 ---------- */
  const tools = document.querySelector(".viewer-tools");
  if (tools) {
    tools.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-action]");
      if (!btn) return;

      if (btn.dataset.action === "rotate") {
        controls.autoRotate = !controls.autoRotate;
        btn.classList.toggle("is-on", controls.autoRotate);
      } else if (btn.dataset.action === "reset") {
        resetView(true);
      } else if (btn.dataset.action === "explode") {
        setExplode(!explodeOn);
      } else if (btn.dataset.action === "ground") {
        setGroundHidden(!groundHidden);
      } else if (btn.dataset.action === "full") {
        if (!document.fullscreenElement) (wrap || holder).requestFullscreen?.();
        else document.exitFullscreen?.();
      }
    });
  }

  /* ---------- 模型切换 ---------- */
  const switcher = document.querySelector(".viewer-models");
  if (switcher) {
    switcher.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-model]");
      if (!btn) return;
      loadModel(btn.dataset.model);
    });
  }

  // 用户一动手，先停下自动旋转与镜头补间
  renderer.domElement.addEventListener("pointerdown", () => {
    controls.autoRotate = false;
    camTween = null;
    const b = document.querySelector('[data-action="rotate"]');
    if (b) b.classList.remove("is-on");
  });

  /* ---------- 尺寸自适应 ---------- */
  function resize() {
    const w = holder.clientWidth;
    const h = holder.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (explodeT > 0.001) {
      measureLabels();
      updateLabels(Math.min(1, Math.max(0, (explodeT - 0.12) / 0.42)));
    }
  }
  const initKey = (new URLSearchParams(location.search).get("model") || "").toLowerCase();
  loadModel(MODELS[initKey] ? initKey : "cylinder");
  if (MODELS[initKey]) {
    document.querySelectorAll(".viewer-models [data-model]").forEach((b) => {
      const on = b.dataset.model === initKey;
      b.classList.toggle("is-on", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }

  resize();
  if (window.ResizeObserver) new ResizeObserver(resize).observe(holder);
  else window.addEventListener("resize", resize);

  /* ---------- 只在可见时渲染 ---------- */
  let visible = true;
  if (window.IntersectionObserver) {
    new IntersectionObserver(
      (entries) => entries.forEach((en) => (visible = en.isIntersecting)),
      { rootMargin: "120px" }
    ).observe(holder);
  }

  renderer.setAnimationLoop(() => {
    if (!visible) return;
    const dt = Math.min(0.05, clock.getDelta());
    tickCamera(dt);
    tickExplode(dt);
    controls.update();
    renderer.render(scene, camera);
  });
}
