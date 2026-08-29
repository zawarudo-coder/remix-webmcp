const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.goto('http://localhost:8765/remix.html', { waitUntil: 'networkidle' });
  await page.click('#agent-btn'); await page.waitForTimeout(700);
  const audit = await page.evaluate(() => {
    const cs = el => getComputedStyle(el);
    const h3 = document.querySelector('#grid .card h3');
    const accent = cs(document.documentElement).getPropertyValue('--accent').trim();
    const comp = cs(document.querySelector('.compose-panel'));
    const cards = [...document.querySelectorAll('#grid .card')];
    const xs = [...new Set(cards.map(c => Math.round(c.getBoundingClientRect().x)))];
    return {
      fontsReady: document.fonts ? document.fonts.status : 'n/a',
      frauncesOnH3: h3 ? cs(h3).fontFamily : 'no h3',
      accentVar: accent,
      composeBg: comp.backgroundColor, composeBorder: comp.borderTopWidth + ' ' + comp.borderTopStyle,
      gridColumns: xs.length,
      cardFont: cards[0] ? cs(cards[0].querySelector('h3')).fontFamily : null,
      agentCardPresent: [...document.querySelectorAll('.chef')].some(e => e.textContent === 'agent pick'),
      bodyBg: cs(document.body).backgroundColor,
      pillText: document.querySelector('#mcp-pill').textContent
    };
  });
  console.log(JSON.stringify(audit, null, 2));
  await browser.close();
})();
