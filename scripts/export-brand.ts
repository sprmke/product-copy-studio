import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, type Page } from '@playwright/test';

// One vector master and one browser render. No image-processing dependency or model call.
const publicDir = fileURLToPath(new URL('../web/public/', import.meta.url));
const master = await readFile(join(publicDir, 'brand/logo.svg'), 'utf8');
const font = await readFile(
  fileURLToPath(
    new URL(
      '../node_modules/@fontsource-variable/figtree/files/figtree-latin-wght-normal.woff2',
      import.meta.url,
    ),
  ),
);

const FONT_CSS = `@font-face{font-family:Figtree;src:url(data:font/woff2;base64,${font.toString('base64')});font-weight:300 900}`;
const PAGE_CSS = (background: string) =>
  `<style>${FONT_CSS}*{box-sizing:border-box}html,body{margin:0;width:100%;height:100%;background:${background};font-family:Figtree,sans-serif;color:#302E2C}svg{display:block;width:100%;height:100%}</style>`;

const mark = (size: number) =>
  `<div style="width:${String(size)}px;height:${String(size)}px;flex-shrink:0">${master}</div>`;

export async function exportBrand(page: Page) {
  async function render(
    name: string,
    width: number,
    height: number,
    content: string,
    background = 'transparent',
  ) {
    await page.setViewportSize({ width, height });
    await page.setContent(`${PAGE_CSS(background)}${content}`);
    await page.evaluate(() => document.fonts.ready);
    return page.screenshot({ path: join(publicDir, name), omitBackground: true });
  }

  const pngs = new Map<number, Buffer>();
  for (const size of [16, 32, 48, 64, 128, 180, 192, 256, 512, 1024]) {
    const name = size === 180 ? 'apple-touch-icon.png' : `icon-${String(size)}.png`;
    pngs.set(size, await render(`brand/${name}`, size, size, master));
  }

  // An opaque full-bleed tile with the symbol inside the maskable safe circle.
  const maskable = master
    .replace('<rect width="128" height="128" rx="32" fill="#345F85"/>', '')
    .replace(
      'fill="none">',
      'fill="none"><rect width="128" height="128" fill="#345F85"/><g transform="translate(16 16) scale(.75)">',
    )
    .replace('</svg>', '</g></svg>');
  await render('brand/icon-maskable-512.png', 512, 512, maskable);

  // ICO permits PNG payloads. Include native small sizes rather than scaling one bitmap.
  const sizes = [16, 32, 48];
  const header = Buffer.alloc(6 + sizes.length * 16);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(sizes.length, 4);
  let offset = header.length;
  const payloads: Buffer[] = [];
  for (const [index, size] of sizes.entries()) {
    const png = pngs.get(size);
    if (!png) throw new Error(`Missing icon ${String(size)}`);
    const entry = 6 + index * 16;
    header[entry] = size;
    header[entry + 1] = size;
    header.writeUInt16LE(1, entry + 4);
    header.writeUInt16LE(32, entry + 6);
    header.writeUInt32LE(png.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += png.length;
    payloads.push(png);
  }
  await writeFile(join(publicDir, 'favicon.ico'), Buffer.concat([header, ...payloads]));

  for (const dark of [false, true]) {
    const ink = dark ? '#FAF9F6' : '#302E2C';
    const label = dark ? 'dark' : 'light';
    const wordmark = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 620 128"><style>${FONT_CSS}</style>${master.replace('<svg ', '<svg width="128" height="128" ')}<text x="158" y="87" fill="${ink}" font-family="Figtree,sans-serif" font-weight="700" font-size="88" letter-spacing="-2">Copydesk</text></svg>`;
    await writeFile(join(publicDir, `brand/wordmark-${label}.svg`), wordmark);
    await render(`brand/wordmark-${label}.png`, 1240, 256, wordmark);
  }

  await render(
    'brand/social-preview.png',
    1200,
    630,
    `<main style="height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:28px">${mark(176)}<div style="font-size:76px;font-weight:700;letter-spacing:-3px">Copydesk</div><div style="font-size:25px;color:#57636B">Write. Check. Publish.</div></main>`,
    '#FAF9F6',
  );
  await render(
    'brand/thumbnail.png',
    600,
    600,
    `<main style="height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:32px">${mark(260)}<div style="font-size:60px;font-weight:700;letter-spacing:-2px">Copydesk</div></main>`,
    '#FAF9F6',
  );

  const sample = (dark: boolean) =>
    `<section style="padding:52px;background:${dark ? '#24221F' : '#FAF9F6'};color:${dark ? '#FAF9F6' : '#302E2C'};display:flex;flex-direction:column;gap:36px;justify-content:center"><div style="display:flex;align-items:center;gap:24px">${mark(104)}<b style="font-size:51px;letter-spacing:-2px">Copydesk</b></div><div style="display:flex;align-items:end;gap:30px">${[
      16, 32, 48, 64,
    ]
      .map(
        (size) =>
          `<div style="display:flex;flex-direction:column;gap:14px;align-items:center">${mark(size)}<span style="font-size:13px">${String(size)}px</span></div>`,
      )
      .join('')}</div></section>`;
  await render(
    'brand/brand-preview.png',
    1400,
    840,
    `<main style="height:100%;display:grid;grid-template-rows:420px 420px"><section style="display:flex;align-items:center;justify-content:center;gap:70px;background:#F0EFEC">${mark(260)}<div><div style="font-size:66px;font-weight:700;letter-spacing:-2px">Copydesk</div><p style="font-size:22px">The folded-paper C</p><div style="display:flex;gap:12px">${[
      '#345F85',
      '#FAF9F6',
      '#A8C9E3',
    ]
      .map(
        (color) =>
          `<span style="display:flex;flex-direction:column;gap:12px;font-size:15px"><i style="display:block;width:90px;height:40px;background:${color};border-radius:10px"></i>${color}</span>`,
      )
      .join(
        '',
      )}</div></div></section><div style="display:grid;grid-template-columns:1fr 1fr">${sample(false)}${sample(true)}</div></main>`,
  );
}

if (import.meta.main) {
  const browser = await chromium.launch();
  try {
    await exportBrand(await browser.newPage({ deviceScaleFactor: 1 }));
    console.log('Exported Copydesk brand assets from brand/logo.svg');
  } finally {
    await browser.close();
  }
}
