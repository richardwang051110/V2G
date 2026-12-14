# V2G 城市地下能源枢纽 · 项目展示站

纯静态单页网站，**不需要安装任何依赖、不需要构建**。把本文件夹里的内容原样上传到 GitHub 仓库根目录，开启 GitHub Pages 即可访问。

定位：**大学生创新训练项目中期检查**展示页。页面只有四个模块，刻意不做多。

---

## 一、页面结构（四个模块）

| 导航 | 锚点 | 内容 |
|---|---|---|
| 概况 | `#overview` | 01.1 项目一览 · 01.2 指导教师与成员 · 01.3 背景与可行性（含产业趋势图） |
| 论证 | `#scheme` | 02.1 选址分析 · 02.2 三维模型选型 · 02.3 V2G 设备调研 |
| 落地 | `#implementation` | 03.1 场地落位 · 03.2 三维模型 · 03.3 算法体系与内嵌测算平台 |
| 计划 | `#plan` | 04.1 现阶段进度 · 04.2 下阶段计划 · 04.3 尚待解决问题 · 04.4 经费 |

顶部导航与页脚导航都是这四项，改动时两处要同步。

---

## 二、文件结构

```
website/
├── index.html              ← 页面主体（所有文案 + 内联 SVG 趋势图）
├── assets/
│   ├── css/style.css       ← 全部样式（配色、字号、间距都在这）
│   ├── js/
│   │   ├── main.js         ← 导航 / 进场 / 数字滚动 / 站内搜索 / 卡片光
│   │   ├── model-viewer.js ← 三维模型查看器（含充电桩爆炸视图）
│   │   ├── mesh-bg.js      ← 首屏与整页的动态色场（着色器）
│   │   └── vendor/         ← three.js 及加载器（全部本地，断网也能跑）
│   ├── models/
│   │   ├── garage.glb      ← 车库圆筒版
│   │   ├── garage-ifs.glb  ← 车库 IFS 场地版
│   │   └── charging-pile.glb ← 充电桩（带内部组件，支持爆炸视图）
│   ├── calc/
│   │   └── v2g-calc.html   ← 投资与收益测算平台（独立页面，被 03.3 内嵌）
│   ├── std/
│   │   ├── GBT-46148-2025.pdf        ← 02.3 V2G 设备
│   │   ├── GBT-18487.4-2025.pdf      ← 02.3 V2G 设备
│   │   ├── GBT-51313-2018.pdf        ← 02.3 充电设施建设
│   │   ├── GBT-51358-2019.pdf        ← 02.1 选址（地下空间规划）
│   │   ├── GB-50108-2008.pdf         ← 03.1 场地（地下防水）
│   │   ├── JGJ-100-2015.pdf          ← 03.2 建模依据（车库建筑）
│   │   ├── GB-50067-2014.pdf         ← 03.2 建模依据（车库防火）
│   │   ├── GB-50038-2005.pdf         ← 03.2 建模依据（人防）
│   │   ├── GB-50016-2014-2018.pdf    ← 03.2 建模依据（建筑防火）
│   │   └── GB-50352-2019.pdf         ← 03.2 建模依据（层高净高）
│   └── img/                ← 预留；当前页面未引用图片
├── .nojekyll               ← 让 GitHub Pages 跳过 Jekyll 处理，别删
└── README.md               ← 本文件（不影响网页）
```

> **上传时整个文件夹的内容都要传**，不能只传 `index.html`。页面要靠 `assets/` 里的样式、脚本和模型才能正常显示，少一个文件夹就会变成没有排版的纯文字。

---

## 三、常见修改

**改数字**：直接改 `index.html` 里的文字。带 `.count` 类的数字会自动滚动到位，改 HTML 即可，不用动 JS。

**改趋势图（图 1）**：这是内联 SVG，在 `index.html` 搜 `tc-bars`。柱子的 `y` 与 `height` 按 viewBox `0 0 720 380` 换算过，改数值要同时改这两项；折线点在同段的 `polyline` 与 `tc-dots` 里。

**填算法预留位**：在 `03.3 算法体系` 里搜 `slot-hold`。把占位段落换成真实图表 / 公式 / 表格，再把 `slot-tag` 的「待补充」改成实际状态即可，页面结构不用动。

**填经费使用情况**：搜 `budget-status`，把两处「待台账核对」换成实际金额，并补充票据归档说明。

**换三维模型**：改动 `.blend` 后，双击根目录的 `一键更新网站模型.command`，它会把
`车库_圆柱版_v2.blend` → `garage.glb`、`车库_IFS场地版.blend` → `garage-ifs.glb` 两个都重导一遍
（脚本在 `模型脚本/`，圆筒版按「前缀+材质」合并，IFS 版不合并以保留 `S_` 名字给查看器取景）。
如果三角面 / 材质数变了，把 `index.html` 的 `factTris` 和 `model-viewer.js` 里两个模型的
`tris`、`mats` 一起改掉。

**地面层怎么改**：`模型脚本/rebuild_cylinder_ground.py` 负责圆筒版的场地、屋顶花园、出入口门户、
设备院和灯具（所有新对象以 `G_` 开头，重复运行会先清空再重建）；
`模型脚本/swap_piles.py` 把 IFS 版里位于车位后端的 20 组充电桩原样搬进圆筒版；
`模型脚本/rebuild_ifs_site.py` 负责 IFS 版的井口环梁、通风塔、设备间、门厅檐口和广场种植池；
`模型脚本/site_v6_entrance.py` 负责 IFS 版的**服务区式出入口**：东侧渐近减速匝道 → 与五一大道平行的辅路 →
酒店式落客前庭（白色雨棚 + 落客缘石）→ 西侧平缓汇入主路，另有绿化分流岛、缘石、标线、导流线、
闸机与 P 标识塔。所有新对象以 `E_` 开头，重复运行会先清空再重建；弯道用 smoothstep 缓和曲线，
两端鼻端宽度收敛到 0，所以没有折角。改完按「换三维模型」重导 `garage-ifs.glb` 即可。

**换国标 PDF**：把新文件放进 `assets/std/`，再改 `index.html` 里 `class="std-tag"` 的 `href`。按钮是新标签页打开，不占用本页。

**换项目报告**：六份报告放在 `assets/reports/`，文件名与 `报告/` 里的原稿一一对应，替换时保持下列文件名不变，页面链接就不用改：

| 网站文件 | 对应原稿 | 引用位置 |
|---|---|---|
| `nev-industry-survey.pdf` | 新能源汽车产业调研报告（含长沙模拟案例） | 01.3 背景与可行性 |
| `v2g-device-survey.pdf` | V2G 设备市场调研报告 | 02.3 设备调研 |
| `v2g-3d-modeling.pdf` | 三维模型建模技术报告 | 03.2 三维模型 |
| `v2g-investment-algorithm.pdf` | V2G 项目投资与收益算法设计报告 | 03.4 算法体系 |
| `v2g-website-building.pdf` | V2G 项目展示网站建设技术报告 | 04.1 现阶段进度 |
| `v2g-budget-report.pdf` / `.docx` | 项目经费使用情况与后续预算安排报告 | 04.4 经费（PDF 在线打开 / Word 下载） |

**国标参考块的三种写法**（都在 `index.html` 里，`class="std-block"` 是外壳）：

```html
<!-- 单条 / 多条都行，std-row--list 会把胶囊排成左列、说明排成右列 -->
<div class="std-block reveal">
  <p class="std-cap">参考依据 · 国家标准</p>
  <div class="std-row std-row--list">
    <div class="std">
      <a class="std-tag" href="assets/std/XXX.pdf" target="_blank" rel="noopener noreferrer"
         title="打开 XXX 全文（PDF）">GB XXXXX—YYYY<span class="std-pdf">PDF</span></a>
      <p>一句话说明这条标准管什么、卡了哪个数字。</p>
    </div>
  </div>
</div>
```

去掉 `std-row--list` 就退回原来的「胶囊 + 说明」横向并排；`std-cap` 是小标题，可不写。
`std-row--list` 在 620px 以下自动变成「胶囊在上、说明在下」。

**真实地图（高德）**：测算平台的小地图已经是高德地图，Key 与安全密钥填在 `assets/calc/v2g-calc.html` 的 `MAP_CFG` 里（约第 873 行）。

```js
const MAP_CFG = {
  key: '2f48…b3c',
  securityJsCode: '1559…872',
  coords: { A:[经度,纬度], B:[...], C:[...], D:[...] }   // GCJ-02
};
```

- **换 Key**：改上面两行即可。Key 绑定了域名白名单，务必在控制台把它限定为线上域名（和本地调试用的 `127.0.0.1`），否则别人可以盗用额度。
- **校准点位**：四个坐标是按五一商圈方位估的。到 <https://lbs.amap.com/tools/picker> 输入「长沙国金中心」之类的地址拾取，替换 `coords` 里对应的那一行。
- **降级**：Key 失效、域名没加白名单或断网时，地图不会出图，页面自动保留 SVG 示意图，不会白屏——只有 `complete` 事件触发后才切换。

**改测算平台**：算法与界面都在 `assets/calc/v2g-calc.html` 一个文件里（无外部依赖），直接改那个文件即可，主站不用动。

- 带 `?embed=1` 打开时隐藏它自己的顶栏与 Hero，只留页签和内容，并把内容高度报给主站，主站据此调整内嵌框高度（见 `main.js` 第 5 段）。
- 去掉 `?embed=1` 就是完整独立版，「独立打开」按钮走的就是这个地址，适合投屏演示。
- 它内部的双栏断点已从 1180px 下调到 1030px，否则在 1124px 的内嵌宽度下会退化成单栏。

---

**台账的写操作登录**：由 `assets/js/auth.js` 控制。台账数字对所有人可见，但「记一笔 / 删除 / 清空 / 导入 JSON」需要先验证账号密码；未登录时表单和删除列自动禁用，导出 CSV 与备份 JSON 不受影响。

- 账号密码不以明文存在页面里，只存「加盐 + 2 万轮 SHA-256」的摘要（`CFG.accountHash` / `CFG.passwordHash`）。所以改密码不能直接改字符串，必须重新生成摘要。
- 改账号或密码：在 `website/` 目录下跑

```bash
node -e '
const C=require("crypto");
const SALT="v2g-ledger::2026::sig", ITER=20000;
const d=t=>{let h=C.createHash("sha256").update(SALT+"|"+t).digest("hex");
for(let i=1;i<ITER;i++)h=C.createHash("sha256").update(h+SALT).digest("hex");return h;};
console.log("accountHash  =", d("新账号"));
console.log("passwordHash =", d("新密码"));'
```

把两行结果贴回 `CFG` 即可。顺手改掉 `CFG.salt`（如换成含日期的随机串）会让旧摘要全部失效，换密码时建议一起改；`CFG.salt`、`CFG.iter` 必须与生成摘要时用的完全一致。

- 登录态存在 `sessionStorage`：只在本标签页有效，默认 8 小时，关闭标签页或点「退出登录」立即失效。换个标签页要重新登录。
- 连续输错 5 次锁定 60 秒，计数写在 `localStorage`，刷新页面也躲不过。
- **这道锁的边界**：静态站没有服务器，它挡的是「随手改数字」的访客。懂开发者工具的人可以绕过前端校验直接改自己浏览器里的数据——但他改的只是他自己那份，改不到你的台账，也传不回你这里。反过来，这也意味着你在一台设备上登录录入的记录，别人打开网页看不到。要「一份数据、所有人看到的都一样，且只有你能写」，必须上后端（云数据库 + 账号体系），届时 `budget.js` 里的 `load/save` 换成接口读写即可，登录部分直接复用后端会话。

---

## 四、本地预览

三维模型需要 HTTP 环境，直接双击 `index.html` 打不开模型：

```bash
cd website
python3 -m http.server 8000
# 浏览器打开 http://127.0.0.1:8000
```

---

## 五、发布

1. 把 `website/` 里的内容推到 GitHub 仓库根目录（`index.html` 要在根）。
2. 确认 `.nojekyll` 已提交。
3. 仓库 Settings → Pages → 选分支根目录。

---

## 六、注意事项

- 页脚的数据声明是合规底线，不要删、不要折叠。
- 所有参数都是规划参数或情景假设，页面文案不能出现「已建成」「已并网」「已通过审查」。
- 站内搜索的索引依赖 `.member`、`.site-card`、`.slot` 等类名；新增组件时把类名加到 `main.js` 的 `BLOCK_SEL` 里，否则搜不到。
- 首屏背景是 WebGL 色场，关掉硬件加速时会自动退回 CSS 渐变，不会白屏。
- 测算平台是内嵌 iframe，必须在 HTTP 环境下才会自适应高度；双击 `index.html` 打开时会停在默认 900px 高度。
- 桌面上的 `V2G项目测算平台.html` 是测算平台的原始稿，站点用的是 `assets/calc/v2g-calc.html` 这一份（多了嵌入模式）。**以后改算法请直接改站点里那份**，否则两处会不一致。
