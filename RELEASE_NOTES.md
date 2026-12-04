# Markdown Viewer v{{VERSION}}

## 修复：块公式 `$$...$$` 后跟文字时无法渲染

当 `$$` 闭合符号后面不是换行（而是说明文字、空格等）时，整段公式不会被识别为行间公式，而是原样输出源码。例如：

```markdown
$$TC_{\text{cold}} = R \cdot C_s$$ - 冷启动单位成本：
```

现已修正块级公式的匹配规则，`$$` 闭合后允许紧跟文字或空格，上述写法可正常渲染。

## 优化：安装包体积

- 前端渲染库（`mermaid` / `katex` / `plantuml` 等）仅在构建期用于同步到 `renderer/vendor/`，已从 `dependencies` 移至 `devDependencies`
- 打包时不再将冗余的 `node_modules` 打入应用，`app.asar` 由 146 MB 降至约 9.7 MB

> 开发者注意：由于已无生产依赖，首次开发或打包前需执行 `npm install`（含 devDependencies）。

## 下载

| 平台 | 文件 | 说明 |
| --- | --- | --- |
| Windows | `Markdown Viewer-{{VERSION}}-Setup.exe` | NSIS 安装包，安装后自动关联 `.md` 文件 |
| macOS (Apple Silicon) | `Markdown Viewer-{{VERSION}}-arm64.dmg` | 安装包 |
| macOS (Apple Silicon) | `Markdown Viewer-{{VERSION}}-arm64-mac.zip` | 免安装绿色版 |

> macOS 包为 ad-hoc 签名（未公证）。首次打开如提示「无法验证开发者」，右键应用 →「打开」，或在 系统设置 → 隐私与安全性 中点击「仍然打开」。

## 反馈

问题或建议欢迎到 [GitHub Issues](https://github.com/LaynePeng/markdown-viewer/issues) 反馈。
