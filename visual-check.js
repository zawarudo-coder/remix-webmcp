const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push('PAGEERR: ' + e.message));
  await page.goto('http://localhost:8765/remix.html', { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  await page.click('#agent-btn');
  await page.waitForTimeout(700);
  await page.screenshot({ path: 'remix-shot.png', fullPage: true });

  const metrics = await page.evaluate(() => {
    const pick = sel => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.x), y: Math.round(r.y) }; };
    const cards = [...document.querySelectorAll('#grid .card')].map(c => { const r = c.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.x), y: Math.round(r.y) }; });
    return {
      viewport: { w: window.innerWidth, h: window.innerHeight },
      topbar: pick('.topbar'), compose: pick('.compose-panel'), grid: pick('.grid'),
      cardCount: cards.length, firstCard: cards[0] || null, lastCard: cards[cards.length - 1] || null,
      bodyScrollW: document.body.scrollWidth, docScrollW: document.documentElement.scrollWidth,
      tools: window.__mcp ? window.__mcp._tools.length : -1, resources: window.__mcp ? window.__mcp._resources.length : -1
    };
  });
  // detect "éclaté/exploded" layout: horizontal overflow beyond viewport
  const overflowX = metrics.bodyScrollW > metrics.viewport.w + 2;
  console.log(JSON.stringify({ ...metrics, overflowX, consoleErrors: errors }, null, 2));
  await browser.close();
})();
