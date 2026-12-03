# Screenshots

Portfolio images for the main [README](../../README.md). Captured from the local review UI with the mock provider, desktop at 1440 × 950 and phone at 390 × 844.

| File                          | View                                                     |
| ----------------------------- | -------------------------------------------------------- |
| `copydesk-hero.png`           | Accepted copy beside the batch, light mode               |
| `copydesk-proof-marks.png`    | An earlier try with "50% off" and "FDA approved" marked  |
| `copydesk-facts.png`          | Product facts, with the injected sentence struck through |
| `copydesk-rejected.png`       | A rejected product with its reasons and try timeline     |
| `copydesk-empty.png`          | First visit, before anything is written                  |
| `copydesk-dark.png`           | The accepted view in dark mode                           |
| `copydesk-mobile-batch.png`   | The batch at 390 px                                      |
| `copydesk-mobile-product.png` | A rejected product at 390 px                             |

## Re-capture

```bash
bun run capture:screenshots
```

The command builds the app, serves it with the mock provider on port 8800 and writes these files with the same names. It uses Playwright's Desktop Chrome at 1440 × 950 and 390 × 844, and needs no API key, so the copy is the committed mock output.

Do not edit the images by hand. If a view changes, update [`tests/e2e/capture-screenshots.spec.ts`](../../tests/e2e/capture-screenshots.spec.ts) and re-run.
