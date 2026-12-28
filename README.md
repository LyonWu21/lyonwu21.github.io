# Yuto. — Personal Homepage & Blog

基于 **Astro** 与 **GitHub Pages** 构建的个人主页与博客，采用「极简开发者风 + 杂志式排版」设计，用于记录科研思考、项目实践、技术笔记与生活随笔。

## 特性

- **强类型内容层**：使用 Astro Content Collections（Zod Schema）管理文章、项目与近期动态时间线。
- **科研与技术写作**：原生支持 MDX、KaTeX 数学公式渲染、Shiki 浅/深双主题代码高亮（带语言标签与一键复制按钮）。
- **视觉与交互体验**：暖白 / 深炭双主题切换（防闪烁）、View Transitions 平滑页面切换、构建期自动目录（TOC）与滚动高亮、文章分类筛选与数量统计。
- **SEO 与兼容**：`/feed.xml` RSS 订阅、`sitemap-index.xml`、Open Graph / Twitter Card，以及旧文章路径 `/gittutorial/` 到 `/articles/git-tutorial/` 的静态重定向。

## 本地开发

```bash
npm install
npm run dev      # 启动本地开发服务器
npm run check    # 运行 Astro / TypeScript 类型检查
npm run build    # 构建静态站点至 dist/
npm run preview  # 预览 dist/ 构建产物
```

## 内容目录

- **文章**：`src/content/posts/*.md` 或 `*.mdx`
- **项目**：`src/data/projects.yaml`
- **时间线**：`src/data/timeline.yaml`
- **站点与导航配置**：`src/config.ts`
- **静态资源**：`public/`

## 部署

推送到 `main` 分支会自动触发 `.github/workflows/deploy.yml`，完成构建并部署至 [https://lyonwu21.github.io](https://lyonwu21.github.io)。
