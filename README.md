# Catlock · 寄往未来的信

把一封信在浏览器里封存为 `.catlock` 文件，到约定时间后再由 drand 时间信标解锁。

- GitHub Pages：<https://ascatssaid.github.io/catlock/>
- 当前功能：封存、下载、载入、倒计时和到期解锁
- 隐私：正文只在浏览器本机加密；仓库不会保存任何人的信件内容

## 小猫怎么自己小改

### 改颜色

打开 [`src/theme.css`](./src/theme.css)，只修改文件顶部的颜色值：

```css
--paper: #fffaf2;
--paper-2: #fff6e3;
--paper-3: #f7f1df;
--vanilla: #d7ebef;
--pink: #f2cfdb;
```

### 改页面文字

打开 [`src/content.ts`](./src/content.ts)，修改引号里的中文或英文。不要删除字段名、逗号和引号。

### 改英文手写字体

字体文件在 [`src/assets/MrBedfort-Regular.ttf`](./src/assets/MrBedfort-Regular.ttf)，字体规则在 [`src/style.css`](./src/style.css) 最顶部。

### 在 GitHub 网页里修改

1. 在仓库页面按一下键盘上的 `.`，进入 github.dev 网页编辑器。
2. 修改文件并保存。
3. 打开左侧“源代码管理”，填写一句修改说明并提交到 `main`。
4. GitHub Actions 会自动检查、构建并发布网页。

只改一个文件时，也可以打开文件后点右上角铅笔，再点 **Commit changes**。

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
| `src/theme.css` | 常改配色 |
| `src/content.ts` | 常改文案 |
| `src/style.css` | 完整页面样式 |
| `src/main.ts` | 页面结构和时间锁逻辑 |
| `public/fonts/` | 字体等静态资源 |
| `.github/workflows/deploy.yml` | GitHub Pages 自动发布 |

## 技术说明

Catlock 使用 Vite、TypeScript、`tlock-js` 与 drand quicknet。GitHub Pages 只托管静态网页；信件正文不会被发送到 GitHub。
