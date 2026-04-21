# GitHub Branch Status Card

A self-hosted Vercel service that generates a dynamic SVG card showing the branch status of any GitHub repository.
Embed it directly in your README with a single `![](url)` — no commit pollution, always up-to-date.

## Usage (after deployment)

```markdown
[![Branch Status](https://YOUR-APP.vercel.app/api/branch-status?repo=owner/repo)](https://github.com/owner/repo/branches)
```

### Query Parameters

| Parameter    | Default | Description |
|-------------|---------|-------------|
| `repo`       | (required) | `owner/repo` — target repository |
| `base`       | `main` | Base branch to compare against |
| `stale_days` | `30`   | Days without commits to be considered stale |
| `exclude`    | —       | Comma-separated glob patterns to exclude (e.g. `dependabot/*,renovate/*`) |
| `theme`      | `light` | `light` or `dark` |

### Examples

```
# Dark theme, 7-day stale threshold, exclude bots
/api/branch-status?repo=XDU-IRobot/embedded-2026-h7&theme=dark&stale_days=7&exclude=dependabot/*,renovate/*
```

## Deployment

### 前置条件

- 一个 [Vercel 账号](https://vercel.com/signup)（免费 Hobby 即可）
- 项目已推送到 GitHub / GitLab / Bitbucket

### 步骤

**1. 把项目推送到 GitHub**

```bash
git init
git add .
git commit -m "init"
gh repo create branch-status-card --public --push
# 或者手动在 GitHub 建仓库后 git remote add origin ... && git push -u origin main
```

**2. 在 Vercel 导入项目**

1. 打开 [vercel.com/new](https://vercel.com/new)，点击 **Import** 找到你刚推送的仓库
2. Framework Preset 会自动识别为 **Next.js**，无需修改
3. 展开 **Environment Variables**，添加：

   | Name | Value |
   |------|-------|
   | `GITHUB_TOKEN` | 你的 GitHub Personal Access Token（只需 `public_repo` 读权限，用于提高 API 速率限制；公开仓库不加也能用，但每小时只有 60 次请求） |

4. 点击 **Deploy**，等待约 1 分钟即完成

**3. 获取你的访问地址**

部署完成后，Vercel 会给你一个域名，形如：

```
https://branch-status-card-xxxx.vercel.app
```

打开该地址可看到交互式生成器页面，填入仓库名后会自动生成预览和 Markdown 片段。

**4. 创建 GitHub Token（可选但推荐）**

1. 打开 [github.com/settings/tokens](https://github.com/settings/tokens) → **Generate new token (classic)**
2. 勾选 `public_repo`（或对私有仓库勾选 `repo`）
3. 复制 token，填入 Vercel 的环境变量 `GITHUB_TOKEN`

---

## 在 README 中使用

将下方 Markdown 粘贴到目标仓库的 `README.md`，替换 URL 和仓库名：

```markdown
[![Branch Status](https://YOUR-APP.vercel.app/api/branch-status?repo=owner/repo&theme=light)](https://github.com/owner/repo/branches)
```

更多参数示例：

```markdown
<!-- 深色主题，7 天过期阈值，排除 bot 分支 -->
[![Branch Status](https://YOUR-APP.vercel.app/api/branch-status?repo=owner/repo&theme=dark&stale_days=7&exclude=dependabot/*,renovate/*)](https://github.com/owner/repo/branches)
```

> **提示**：GitHub 会通过自己的图片代理缓存 SVG，刷新可能有延迟。若需强制刷新，可在 URL 末尾加 `&t=<时间戳>`，但这会绕过 Vercel 的缓存。

### 1. Fork / clone this repo

```bash
git clone https://github.com/YOUR_ORG/branch-status-card.git
cd branch-status-card
npm install
```

### 2. Deploy to Vercel

```bash
npx vercel --prod
```

Or connect the repo in the [Vercel Dashboard](https://vercel.com/new).

### 3. Set environment variables

In your Vercel project → **Settings → Environment Variables**, add:

| Name | Value |
|------|-------|
| `GITHUB_TOKEN` | A GitHub [fine-grained personal access token](https://github.com/settings/tokens?type=beta) with **Read-only access to repository metadata and code** for the target repos. Without a token the service falls back to the unauthenticated rate limit (60 req/h). |

### 4. Local development

```bash
cp .env.example .env.local
# fill in GITHUB_TOKEN
npm run dev
# open http://localhost:3000/api/branch-status?repo=owner/repo
```

## Architecture

```
pages/api/branch-status.ts   — Next.js API route (entry point)
lib/github.ts                — GitHub REST API calls (branches + compare)
lib/svg.ts                   — Pure SVG card generator (no foreignObject)
```

Vercel caches responses at the CDN edge for 30 minutes (`s-maxage=1800`) and serves stale content while revalidating.
This means even with many README viewers, GitHub API calls are minimal.

## Rate limits

| Auth     | Limit |
|----------|-------|
| No token | 60 req/h (shared across all visitors) |
| With `GITHUB_TOKEN` | 5 000 req/h |

The service calls `1 + N` API requests per render (1 branch list + N compare calls, where N = number of branches).
With a 30-minute CDN cache the effective call rate for a typical repo with ~10 branches is very low.
