# 验证、回归与发布标准

> 第一册是纯静态站点（HTML/CSS/原生 JS），没有 `package.json`、没有 npm test。
> 本文记录当前实际在用的检查脚本、数值同步要求、缓存版本规则和发布前人工验收。
> 脚本数量和断言数会随实验增加；以脚本当前输出为准，不在文档里写死易变的计数。

## 1. 一键本地回归

在仓库根目录用 Node 直接运行：

```bash
for t in \
  check-consistency \
  check-reading-mode \
  check-chapter03-lab \
  check-chapter04-lab \
  check-ch10-expanded \
  check-research-defs \
  check-ch18-export-python \
  check-graduation-c
do
  node "tools/$t.cjs"
done

node --check js/ch18-playground.js   # 改动过的 JS 都应做语法检查
git diff --check                    # 不允许尾随空白/冲突标记
```

Python 相关检查需要本机 `python3` 和 `numpy`。`check-research-defs` 末尾会打印 `states=... invariants=... failures=... python=on/off`；`failures=0` 且 `python=on` 才算 Python 侧也跑到。

## 2. 每个脚本守什么

| 脚本 | 作用 |
|---|---|
| `check-consistency.cjs` | 扫描 18 章：当前样式版本、第 1–17 篇穿越词（`2017`、`Attention Is All You Need` 等）、表格是否包 `.table-scroll`（窄表/卡片表只给 warning，需人工确认不会溢出）。 |
| `check-reading-mode.cjs` | 阅读模式的静态结构、主线例外、持久化与锚点展开；同时断言当前 CSS 缓存版本字符串。 |
| `check-chapter03-lab.cjs` | 第 3 篇位置编码实验台的数值、模式切换与关键交互不变量；含浮点容差回归（11×11=121 组，`2.8000000000000003` 与 `2.8` 必须判等）和真正不同的正对照。 |
| `check-chapter04-lab.cjs` | 第 4 篇交换座位实验：座位槽不随人走、位置均值、`w=0/0.5/1/<0.5/读句` 等动态分支。 |
| `check-ch10-expanded.cjs` | 第 10 篇扩大候选回归（宪法 16）：把第 6 篇三候选与第 8 篇三题放在同一严格判据下枚举，`±1/±2/±3` 整数范围解数为 `0/0/7`，并校验报告例矩阵。 |
| `check-research-defs.cjs` | 研究台状态定义、数学不变量和 Python 复算（含属性测试）。r14 起含第 15 篇常数行塌平（任意 `c` 经 LN 后为 `β`、`[1,1,1,0]` 不塌）、第 16 篇 `0/2` 合法分下错误填 0 为 `10.65%` 与正确掩码 `11.92/88.08`、第 17 篇断交叉 `C=D=前缀` 与关位置后交换回答对齐。 |
| `check-ch18-export-python.cjs` | 第 18 篇“下载 Python”的真实导出链路，见第 3 节。 |
| `check-graduation-c.cjs` | 方案 C 毕业实验页 `graduation-c.html` 的六幕结构、三入口与核心前向数值。 |

`tools/transformer_18_reference.py` 是早期独立参考脚本（`mode='raw'`、没有 `zero_source` 开关），与当前 JS 导出模板已经漂移，**不能**用它直接复现清零实验的 `13.6162` 等数值。权威的可运行导出以 `check-ch18-export-python.cjs` 生成的 `base + buildPython(...)` 为准。

## 3. 第 18 篇 Python 导出测试（B3a/B3b）

页面 `<pre id="py2">` 只展示 `buildPython()` 生成的设置与接词循环；浏览器真正下载的文件由 `savepy()` 拼接：

```js
(base + '\n') + $('py2').textContent
```

`check-ch18-export-python.cjs` 不另写模型，而是：

1. 从 `js/ch18-playground.js` 源码提取 `base`、`loop` 字符串字面量和 `buildPython` 函数；
2. 注入 `loop/how/weight/zeroPos/seq/vocab/traceSteps` 等自由变量，在 `vm` 中按场景调用；
3. 按真实下载方式拼成 `base + '\n' + generated`，写临时 `.py`；
4. 用 `python3` 实跑，检查退出码、`NameError/Traceback`、布尔大小写、`case/mode/temperature/forced_choices` 注入、贪心与强制轨迹、温度单调性。

覆盖场景至少包括：`raw`、`fit`、`zero_source=True`、交换句 B、删词 C、强制选“妹妹”、非默认温度。

发布前的人工 B3b：用浏览器真实点击“下载完整 Python”，分别保存**保留位置**和**清零位置**两份文件，在独立 Python 进程运行，并与页面显示的分数/概率比对。当前基线（校准模式、前缀“书借给了”）：

- 保留：妹妹 `2.0000`、小明 `0.0000`，第 1 步选妹妹、随后句号；
- 清零：妹妹 `13.6162`、小明 `-11.3892`，生成退化为重复词；
- 校准最大系数绝对值约 `479.659`。

这些数变化时按 `mathematical-conventions.md` 第 9 节同步。

## 4. 数值与血缘同步

改任何锁定教学数，正文、交互 JS、Python 模板、`chapter-lineage.js`、测试断言要一起改。`js/chapter-lineage.js` 是各篇“数字来历”弹层的数据源；当某篇坐标、污染值、维度口径变化时（例如第 6 篇统一为含负方向的六词坐标），对应条目必须同步，并 bump 它的缓存版本。

## 5. 缓存版本规则

静态资源用 URL query 做缓存破坏，格式为 `?v=YYYYMMDD-标记`。

- 改 `css/style.css`：bump 全部 18 章的 `style.css?v=...`，并同步 `check-reading-mode.cjs` 里的版本断言，否则检查失败。
- 改 `js/chapter-lineage.js`：bump 引用它的章节（当前 15 章）的 `chapter-lineage.js?v=...-lineN`。
- 改其他交互脚本（如 `ch18-playground.js`、`demo-interact.js`、`research-*.js`）：bump 对应 `<script src>` 的版本。
- `chapters/preface.html` 等非 18 章页面可能停留在较早版本，不属于 `check-reading-mode` 扫描范围；只有在本次确实改动该文件或其依赖时才 bump，不做无意义全量替换。

## 6. 提交与发布

- 仓库：`https://github.com/peteryang0802/transformer-tutorial-site.git`，分支 `main`，推送后由 GitHub Pages 部署。
- 提交信息用中文，标题给版本号和主题，正文列关键改动与测试。
- **不要 `git add .` / `git add -A`。** 根目录带日期的 `审核报告-*.md`、`方法论审核与全书改造路线-*.md` 是本地工作稿；长期结论应提炼进 `docs/`，原始审核记录和一次性批次/决策稿默认不入库。是否把某份工作稿入库，以作者当次明确决定为准。
- 若直连 GitHub 超时，使用本机可用的代理推送；不要把代理地址写进 git 全局或仓库配置。
- 发布后在线抽查（见第 7 节），并在汇报中给出提交号（短 hash）。

## 7. 发布前人工/真机验收

自动化主要守数值、结构和 Python 可运行性；视觉与交互仍需在浏览器确认。

- 手机宽度 `320px` 和 `390px`：重点看宽表、代码块、下拉框、卡片式对照表是否横向溢出、行内公式是否被排版拆乱。
- 表格策略：数据列多用 `.table-scroll` 横滚；需要转卡片的表（如第 18 篇 `.compare-table`）在窄屏取消 `.table-scroll table` 的 `min-width`，单元格用正常文档流、`::before` 标签独占一行，避免 grid 把行内数学符号当成独立网格项。断点恢复后桌面表格应正常。
- 主路径点击：例句切换、参数滑块、交换、清零、温度、强制选词、下载 Python；解释文案必须随当前状态变化。
- 第 18 篇真实下载保留/清零两份 Python 独立运行（第 3 节）。
- 改动到的章节，确认折叠（`<details>`）顺序、实验台与结论的先后、四色标记只在该类内容首次出现处使用。

## 8. 已知缺口与后续候选

- 浏览器级“真实点击下载/主路径”端到端尚未自动化；B3b 目前靠发布前手动执行。
- `tools/transformer_18_reference.py` 与现网模板漂移，仅作历史参考。
- 方案 C“三入口毕业实验”已实现并随 `bba8bae` 上线为独立根目录页 `graduation-c.html`（拼接 `[E,p]W` / 相加 `E+P` / 无显式位置 `E` 三世界并列；六幕、λ 曲线、集合三阶段、计数器与三问），由 `check-graduation-c.cjs` 守；r14 随全书统一做浏览器与多视口验收。
- 尚未实现：批 E 自定义 score/weight 公式沙箱。
- 第 6 篇三候选可进一步做成零点居中、正分向右/负分向左的动态横向柱状图（不阻塞发布）。

## 9. 审核反例回归库（宪法 16–18，r14 固化）

第一册深度测评（基线提交 `4c9c94a`）暴露的问题，能自动化的已进上面的脚本；浏览器状态类暂时靠 CDP/人工，发布前必须过一遍。

| 反例 | 宪法条 | 固化方式 |
|---|---|---|
| 第 3 篇 `2.8000000000000003` 与 `2.8` 被字符串签名判为不同（121 组中 16 组误判） | 17 | `check-chapter03-lab.cjs` 容差递归比较 + 正对照；页面用真实座位号比较先后/距离。 |
| 第 6 篇加入“小明”后，第 10 篇仍按旧两候选枚举，“81 选 1”与放回小明打平矛盾 | 16 | `check-ch10-expanded.cjs` 同题组枚举 `0/0/7`；正文区分本篇六题与研究台自定义第六题。 |
| 第 15 篇 `[1,1,1,1]` 经 LN 塌成 `β`，被误读成“信息丢失/γβ 能还原均值” | 17、18 | `check-research-defs.cjs` 对 `c=0/1/2/100` 断言方差 0、最终全为 `β`，并断言 `[1,1,1,0]` 不塌；正文限定残差只保证“到加号”。 |
| 第 16 篇“错误填 0 约占三分之一”被当成一般结论；控件其实只改未来词分数 | 18 | `check-research-defs.cjs` 断言合法分 `0/2` 时为 `10.65%`、正确掩码 `11.92/88.08`；题干对准分数滑杆。 |
| 第 17 篇无原句接入却要求选出“妹妹”；“猜第二格变”未先给位置规则 | 18 | `check-research-defs.cjs` 守断交叉/关位置两条路径的数值；正文改为“两回是否相同 + 假设第一次选妹妹”，并在预测前声明“位置只加第二格”。 |
| 第 18 篇清零位置生成后取消清零再回放，轨迹缺 `zeroPos`，最大分差 `11.616232` | 17 | `ch18-playground.js` 把 `zeroPos` 写入 trace/evidence，回放恢复复选框；旧档缺字段时给“无法确认”警告。发布前用 CDP 走“清零→取轨迹→取消清零→回放”和反向各一次（参考临时脚本 `/tmp/cdp-ch18.cjs`，不入库）。 |
| 第 11 篇固定显示 `81.6%`，与随机模拟和理论值混用 | 16、18 | 同一批 20,000 组点积同时统计缩放前后；理论值 `5.487/34.300/81.456%`、128 格缩放后 `0.1694%` 在正文与卡片分列；前端随机不写死。 |

跨章节改动的通用要求：上游一旦扩大候选、坐标、词表行数或前提，先用宪法 16 排查下游所有枚举、研究台、导出和结论；零件级修改后按宪法 17 沿同一行真实前向连续跑一次；题干缺条件时按宪法 18 改成可推出的关系，或先补前提再让读者猜。
