# ShadowVeil

**让代码隐入暗影** —— 纯浏览器端的在线代码混淆平台：JavaScript / Python / Shell 三语言，双栏编辑器，
所有混淆都在你的浏览器里完成，源码不上传、不落盘，站点本身只是一堆静态文件。

> 本项目 fork 自 [eooce/ShadowVeil](https://github.com/eooce/ShadowVeil)（MIT 协议），保留原作者署名、
> 界面与三套引擎；服务端（Fastify + SQLite + API Key + Worker 线程池）已被移除，改为
> **Web Worker + 静态托管**，可零成本跑在 Cloudflare Pages 上。

线上演示：<https://shadowveil-c5i.pages.dev/>

---

## 为什么改成纯浏览器端

原版把混淆放在 Node 服务端的 `worker_threads` 里跑。搬到 Cloudflare Pages/Workers 时这条路走不通：
免费版单次请求的 CPU 时间上限只有 10ms，而 `javascript-obfuscator` 在 `standard` / `max` 档
通常要 50–300ms，一定触发 Error 1102。

于是整个引擎被搬进浏览器的 Web Worker：

| | 原版 | 本版 |
|---|---|---|
| 运行位置 | Node 服务端 worker 线程 | 浏览器 Web Worker |
| 源码去向 | POST 到 `/api/v1/obfuscate` | 不出本机，无任何请求 |
| 存储 | SQLite（Key / 用量） | 无 |
| 限流 | 匿名 10 次/分钟、Key 100 次/分钟 | 无限制 |
| 部署 | Docker + 进程常驻 | 静态文件，Pages / 任意 CDN |
| 成本 | 需要一台服务器 | ¥0 |

改造中唯一需要小心的是**输出必须与原版逐字节一致**，所以：
Python 的 `zlib.deflateSync` 换成等价的 `pako.deflate`（同样是 zlib 包装格式，
Python 端仍可用 `zlib.decompress(base64.b64decode(...))` 解开）；
Shell 的 `Buffer` 换成 `TextEncoder` + 手写 Base64；`setImmediate` 换成 `setTimeout`。

## 三套引擎

| 语言 | 等级 | 做法 |
|---|---|---|
| JavaScript | `light` / `standard`（默认） / `max` | `javascript-obfuscator` 三档预设：压缩+十六进制标识符 / 字符串数组加密+控制流扁平化 / 全量混淆（含 `debugProtection`、关闭 console 输出） |
| Python | `light` / `high`（默认） | 自研 Python 词法分析器 → 变量重命名、字符串 base64 加密、整数改写、注释剥离，再套 1~2 层 zlib+base64 自解压外壳 |
| Shell | `base64`（默认） / `high` | `echo "<b64>" \| base64 -d \| bash`，或 bashfuscator 风格的多层变换（base64 + ROT13 + 八进制 printf + 变量拼接） |

引擎只做词法与编码级变换，**从不执行**用户代码。

## 本地开发

```bash
npm install
npm run build        # 用 esbuild 把引擎打包成 public/js/obfuscator-worker.js
npm run build:css    # 用 Tailwind CLI 生成 public/css/tailwind.css
npm run serve        # python3 -m http.server 8788 --directory public
```

打开 <http://localhost:8788>。仓库里已提交构建产物，所以不装 Node 也能直接静态托管。

### 测试

```bash
npm test                        # 三语言全部等级：真实跑 node / python3 / bash，比对输出
node scripts/test-worker-bundle.mjs   # 在 Worker 全局环境里加载打包产物并跑一遍
```

`npm test` 覆盖 Python（light/high × 6 个样本：f-string、类、转义、隐式拼接、关键字参数、match）、
Shell（base64/high × heredoc、算术、循环）、JavaScript（light/standard/max），
以及语法错误识别。每个样本都会把混淆产物交给真正的运行时执行，并与原代码输出逐字比对。

## 部署到 Cloudflare Pages

**方式一：连接 Git（推荐）**

1. Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git
2. 选择 `xhly98/ShadowVeil`，分支 `main`
3. 构建命令：留空（产物已提交）或 `npm run build`
4. 输出目录：`public`
5. Save and Deploy → `https://<project>.pages.dev/`

**方式二：直接上传**

`public/` 里的文件就是成品，拖进 Pages 的 Direct Upload 即可。

没有 Functions、没有 D1/KV/R2 绑定、没有环境变量，免费额度完全够用。

## 目录

```
public/                     # 静态站点（Pages 输出目录）
  index.html                # 混淆工作区
  docs.html                 # 使用文档
  pricing.html about.html   # 定价 / 关于
  css/{base,tailwind,custom}.css
  js/app.js                 # 页面逻辑 + Web Worker 调度
  js/editor.js              # Monaco / 移动端文本框
  js/obfuscator-worker.js   # 构建产物：三套引擎 + 依赖（1.6MB）
  assets/logo.svg favicon.svg
src/
  core/index.js             # 统一入口：语言 + 等级 → 混淆结果 + 统计
  core/javascript.js        # javascript-obfuscator 预设封装
  core/python/tokenizer.js  # 手写 Python 3 词法分析器
  core/python/obfuscator.js # 重命名 / 字符串加密 / 数字混淆 / 自解压外壳
  core/shell.js             # base64 与多层变换
  core/presets.js           # 等级元数据与 JS 预设
  core/bytes.js             # 跨运行时的 UTF-8 / Base64
  browser/worker.js         # Worker 入口（消息协议）
  styles/app.css            # Tailwind 入口
build.mjs                   # esbuild 打包脚本
tailwind.config.mjs
scripts/                    # 测试与一次性改写脚本
```

## 界面

深空霓虹暗色主题（可切亮色）、Monaco 双栏编辑器、JavaScript/Python/Shell 切换、
等级滑块、`Ctrl/⌘ + Enter` 混淆、复制 / 下载 / 全屏、原始大小 → 输出大小 + 压缩率 + 耗时徽章、
上传本地文件（≤200KB，只读入编辑器）、内容自动识别语言、URL 记录 `lang` 与 `level`、手机端原生文本框。

## 协议

[MIT](LICENSE)，原始版权归 [eooce](https://github.com/eooce/ShadowVeil) 所有。
