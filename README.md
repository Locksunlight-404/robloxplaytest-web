# RobloxPlaytest Website

Marketing and download landing page for **RobloxPlaytest** (Next.js App Router, TypeScript), ready to deploy on Vercel.

## Local Development

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Production Build

```bash
npm run lint
npm run build
npm start
```

## Deploying to Vercel

### Option 1: Vercel CLI (fastest)

```bash
cd robloxplaytest-web
vercel
vercel --prod
```

### Option 2: GitHub + Vercel Dashboard

1. Push `robloxplaytest-web` to a GitHub repository.
2. In the Vercel Dashboard, click **Add New Project** and import the repository.
3. Keep the default Next.js preset and click **Deploy**.

## Enabling the Download Button

The **Download for Windows** button is controlled by environment variables so you do not need to edit code once your zip or GitHub Release is ready:

| Variable | Example | Effect |
| --- | --- | --- |
| `NEXT_PUBLIC_DOWNLOAD_URL` | `https://github.com/you/robloxplaytest/releases/latest/download/RobloxPlaytest.zip` | Switches the button from **Download coming soon** to an active **Download for Windows** link. |
| `NEXT_PUBLIC_APP_VERSION` | `v1.0.0` | Shows the version label next to the download card. |
| `NEXT_PUBLIC_SITE_URL` | `https://robloxplaytest.vercel.app` | Sets the canonical base URL for Open Graph social cards. |

Set these under **Vercel Project Settings -> Environment Variables**, then redeploy.
