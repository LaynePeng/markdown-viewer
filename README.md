# Markdown Viewer

一个基于 Electron 的本地 Markdown 阅读器：轻量、原生、绿色（免安装）。

## 功能

- 拖入 `.md` 文件或整个文件夹即可阅读，左侧自动生成文件树
- 左侧活动栏可切换 **文件树 / 收藏夹 / 文档大纲 / 最近打开** 四个视图；再次点击当前图标或按 `⌘B` 收起侧边栏，阅读区占满窗口，侧边栏宽度可拖动调整
- 文件夹可打星收藏，收藏夹里点一下即可打开；收藏与最近记录都支持单条移除
- 文档大纲按标题层级生成，点击跳转并按滚动位置高亮当前章节
- 双击文件 / 命令行传参 / 已运行时再次打开，均能直接定位到文件
- 支持 GitHub 风格渲染（`marked` + `github-markdown-css`），代码高亮（`highlight.js`）
- 支持 [Mermaid](https://mermaid.js.org/) 图表，点击图表或图片可弹出放大视图（滚轮缩放、拖拽平移、适应窗口）
- 支持打印与导出 PDF（`⌘/Ctrl+P` / `⌘/Ctrl+Shift+P`）：先弹内置打印预览（按页渲染、可缩放），确认后打印或导出；Mermaid 图表与图片一并输出
- 浅色 / 深色主题切换，字号与内容宽度可调，支持自定义 CSS
- 打包后自动关联 `.md` / `.markdown` / `.mdown` / `.mkd` 文件

## 使用

```bash
npm install
npm start
```

打开单个文件：

```bash
npm start -- /path/to/file.md
```

## 打包

`tools/` 下提供了各平台的打包脚本（均会自动同步前端依赖）：

| 平台 | 脚本 | 产物 |
| --- | --- | --- |
| macOS | `tools/build-macos.sh` | zip + dmg |
| Linux | `tools/build-linux.sh` | AppImage + deb |
| Windows | `tools/build-windows.ps1` | NSIS 安装包 (.exe) |

也可以在 `package.json` 中运行对应命令：`npm run pack:mac` / `pack:linux` / `pack:win`。

macOS 脚本支持指定架构：`./tools/build-macos.sh --arm64`（Apple Silicon）/ `--x64`（Intel）/ `--universal`（双架构），不传默认当前机器架构。

> 说明：Windows 建议在 Windows 机器上执行打包脚本；macOS 交叉打包 Windows 需另装 wine。
>
> macOS 包为 ad-hoc 签名（无 Apple 开发者证书，无法公证）。首次打开如提示「无法验证开发者」，请右键应用 →「打开」，或在 系统设置 → 隐私与安全性 中点击「仍然打开」；如提示「已损坏」，运行 `xattr -dr com.apple.quarantine "/Applications/Markdown Viewer.app"` 后重试。
>
> 网络受限环境（企业代理/自签证书）：脚本默认使用 npmmirror 镜像下载 Electron 及构建二进制；若仍报 `unable to verify the first certificate`，加 `--insecure` 参数跳过 TLS 校验（PowerShell 用 `-Insecure`）。

### GitHub Actions 构建（推荐）

仓库已配置 `.github/workflows/build-installers.yml`，无需本地环境即可产出 Windows NSIS 安装包与 macOS arm64 包：

1. 推送到 GitHub 后打开 **Actions** 页 → **Build Installers** → **Run workflow**（手动触发）
2. 构建完成后在运行详情页底部 **Artifacts** 下载：
   - `markdown-viewer-windows` — Windows 安装包 (.exe)
   - `markdown-viewer-macos-arm64` — macOS zip + dmg（Apple Silicon）

打 `v*` 标签（如 `v1.2.2`）推送时会自动触发构建。

## 依赖同步

前端静态资源（marked / highlight.js / mermaid / 样式）从 `node_modules` 拷贝到 `renderer/vendor/`，更新依赖后重新运行：

```bash
node scripts/build-hljs.cjs   # 打包 highlight.js（内置 25 种语言）
node scripts/sync-vendor.cjs  # 同步其余静态资源（含 pdf.js）
```

## 技术栈

- [Electron](https://www.electronjs.org/) + [electron-builder](https://www.electron.build/)
- [marked](https://marked.js.org/) / [highlight.js](https://highlightjs.org/) / [mermaid](https://mermaid.js.org/)
