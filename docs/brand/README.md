# Brand assets

The logo is one SVG master: [`web/public/brand/logo.svg`](../../web/public/brand/logo.svg). Everything here is exported from it, never redrawn.

| File                      | Use                                   |
| ------------------------- | ------------------------------------- |
| `logo-mark.png`           | Mark for the README and docs (512 px) |
| `logo-wordmark-light.png` | Wordmark for light backgrounds        |
| `logo-wordmark-dark.png`  | Wordmark for dark backgrounds         |

The app's copy lives in `web/public/brand/`: the SVG master, favicon, PNG icons from 16 to 1024 px, Apple and Android icons, a maskable icon, a thumbnail, the two wordmarks and a 1200 × 630 social image. See [`brand-preview.png`](../../web/public/brand/brand-preview.png).

## Regenerate

```bash
bun run export:brand
```

The script renders from `logo.svg` with the Playwright Chromium used by the e2e suite. Update the master, rerun the export, then copy the mark and wordmarks here.
