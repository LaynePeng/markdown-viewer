# Markdown Viewer v{{VERSION}}

## 修复：文件树「收起全部」不生效

按钮逻辑本身一直在执行，但缺少「子层只在 `.open` 时显示」的样式，导致文件夹展开过一次后就再也收不起来：

- 修复单个文件夹再次点击收起时，已加载的子节点仍然显示的问题（之前只改了图标和展开状态）
- 「收起全部」现在会真正隐藏所有已展开目录的子节点，并清空展开状态
- 补充集成测试，覆盖「单击收起」与「收起全部」两种场景下的子节点可见性

## 下载

| 平台 | 文件 | 说明 |
| --- | --- | --- |
| Windows | `Markdown Viewer-{{VERSION}}-Setup.exe` | NSIS 安装包，安装后自动关联 `.md` 文件 |
| macOS (Apple Silicon) | `Markdown Viewer-{{VERSION}}-arm64.dmg` | 安装包 |
| macOS (Apple Silicon) | `Markdown Viewer-{{VERSION}}-arm64-mac.zip` | 免安装绿色版 |

> macOS 包为 ad-hoc 签名（未公证）。首次打开如提示「无法验证开发者」，右键应用 →「打开」，或在 系统设置 → 隐私与安全性 中点击「仍然打开」。

## 反馈

问题或建议欢迎到 [GitHub Issues](https://github.com/LaynePeng/markdown-viewer/issues) 反馈。
