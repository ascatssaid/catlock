# Catlock · 寄往未来的信

把一封信在浏览器里封存为 `.catlock` 文件，到约定时间后再由 drand 时间信标解锁。

- 试玩：<https://ascatssaid.github.io/catlock/>
- 当前功能：封存、下载、载入、倒计时和到期解锁
- 隐私：正文只在浏览器本机加密；仓库不会保存任何人的信件内容

## 本地运行

需要 Node.js 22 和 pnpm：

```bash
corepack enable
pnpm install
pnpm dev
```

正式检查和构建：

```bash
pnpm check
pnpm build
```

## 重要文件

| 文件 | 用途 |
| --- | --- |
| `src/theme.css` | 主题配色变量 |
| `src/content.ts` | 页面文案配置 |
| `src/style.css` | 完整页面样式 |
| `src/main.ts` | 页面结构和时间锁逻辑 |
| `public/fonts/` | 字体等静态资源 |
| `.github/workflows/deploy.yml` | GitHub Pages 自动发布 |

## 许可证

- Catlock 源代码采用 [MIT License](./LICENSE)。
- `MrBedfort-Regular.ttf` 采用 [SIL Open Font License 1.1](./src/assets/OFL.txt)。
- 第三方依赖继续遵循各自的许可证。

## 技术说明

Catlock 使用 Vite、TypeScript、`tlock-js` 与 drand quicknet。GitHub Pages 只托管静态网页；信件正文不会被发送到 GitHub。

## 致谢
本项目的开发和设计由ChatGPT-Sol5.6协助完成
