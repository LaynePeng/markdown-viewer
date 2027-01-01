# Markdown Viewer v{{VERSION}}

## 新增：电子纸主题

- 「外观定制 → 主题」新增第三档 **电子纸**（与 浅色 / 深色 并列）
- 纸面 `#f3f1ea` + 墨色 `#1a1a18`（非纯黑，降低长时间阅读的刺眼感），次要文字 `#6b675c`，强调色收敛为单一墨蓝 `#35545e`
- 去掉所有装饰性效果：浮层阴影改为 1px 实线描边、顶栏与弹窗遮罩取消毛玻璃、动效全部关闭（瞬间切换）
- 代码高亮改为灰度配色（新增 `renderer/epaper-hl.css`），靠字重 / 斜体 / 明度区分层级，不再依赖彩色
- 正文使用衬线体（Georgia / 宋体），接近纸书与墨水屏的阅读观感；打印 / 导出 PDF 时自动切回无衬线并置为白底黑字
- Mermaid 图表在电子纸主题下切到 `neutral` 灰度配色
- 查找高亮、危险操作、收藏星标等在电子纸下统一改走墨色 / 墨蓝 / 暗红，不再突然跳出高饱和色块

## 修复

- 侧边栏收起后「展开侧栏」按钮不显示、最近打开为空时「清空最近打开」按钮仍显示 —— 这类用 `hidden` 属性控制的按钮被 `display: inline-flex` 样式覆盖，现补齐 `[hidden] { display: none !important; }`

## 下载

| 平台 | 文件 | 说明 |
| --- | --- | --- |
| Windows | `Markdown Viewer-{{VERSION}}-Setup.exe` | NSIS 安装包，安装后自动关联 `.md` 文件 |
| macOS (Apple Silicon) | `Markdown Viewer-{{VERSION}}-arm64.dmg` | 安装包 |
| macOS (Apple Silicon) | `Markdown Viewer-{{VERSION}}-arm64-mac.zip` | 免安装绿色版 |

> macOS 包为 ad-hoc 签名（未公证）。首次打开如提示「无法验证开发者」，右键应用 →「打开」，或在 系统设置 → 隐私与安全性 中点击「仍然打开」。

## 反馈

问题或建议欢迎到 [GitHub Issues](https://github.com/LaynePeng/markdown-viewer/issues) 反馈。
