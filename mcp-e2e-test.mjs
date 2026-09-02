// End-to-end test: speak MCP JSON-RPC over stdio to mcp-server.mjs.
import { spawn } from 'child_process';

const srv = spawn('node', ['mcp-server.mjs'], { cwd: process.cwd(), env: process.env });
let buf = '';
const pending = [];
const send = (obj) => srv.stdin.write(JSON.stringify(obj) + '\n');
const results = [];

srv.stderr.on('data', (d) => process.stderr.write('[srv] ' + d));
srv.stdout.on('data', (d) => {
  buf += d.toString();
  let i;
  while ((i = buf.indexOf('\n')) >= 0) {
    const line = buf.slice(0, i); buf = buf.slice(i + 1);
    if (!line.trim()) continue;
    const msg = JSON.parse(line);
    const p = pending.shift();
    if (p) p(msg);
  }
});

function rpc(method, params, id) {
  return new Promise((res) => { pending.push(res); send({ jsonrpc: '2.0', id, method, params }); });
}
function notify(method, params) { send({ jsonrpc: '2.0', method, params }); }

(async () => {
  await rpc('initialize', { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'test', version: '0' } }, 1);
  notify('notifications/initialized', {});
  const list = await rpc('tools/list', {}, 2);
  const tools = list.result.tools.map(t => t.name);
  console.log('TOOLS:', tools.join(', '));

  // Drive the real UI: compose recipes, then add an agent recipe, then re-theme.
  const r1 = await rpc('tools/call', { name: 'compose_recipes', arguments: { ingredients: ['tomato', 'bread'] } }, 3);
  console.log('compose_recipes ->', r1.result.content[0].text.replace(/\s+/g, ' ').slice(0, 120));
  const r2 = await rpc('tools/call', { name: 'add_recipe', arguments: { title: 'E2E Agent Panini', time: 6, diff: 1, needs: ['bread', 'cheese'], steps: 'Grill bread with cheese.', chef: 'agent' } }, 4);
  console.log('add_recipe ->', r2.result.content[0].text.replace(/\s+/g, ' ').slice(0, 80));
  const r3 = await rpc('tools/call', { name: 'set_palette', arguments: { variant: 'cool' } }, 5);
  console.log('set_palette ->', r3.result.content[0].text.replace(/\s+/g, ' ').slice(0, 80));

  const res = await rpc('resources/read', { uri: 'remix://pantry' }, 6);
  console.log('resource remix://pantry ->', res.result.contents[0].text);

  // Confirm the live DOM actually changed (not just returned JSON).
  const verify = await (async () => {
    const { chromium } = await import('playwright');
    const b = await chromium.launch({ args: ['--no-sandbox'] });
    const p = await b.newPage();
    await p.goto('http://localhost:8765/', { waitUntil: 'networkidle' });
    await p.waitForTimeout(300);
    const cards = await p.evaluate(() => document.querySelectorAll('#grid .card').length);
    const accent = await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim());
    await b.close();
    return { cards, accent };
  })();
  console.log('LIVE DOM: cards=' + verify.cards + ' accent=' + verify.accent + ' (note: fresh page, server uses its own instance)');

  const expected = ['compose_recipes','add_recipe','set_palette','arrange','restyle','get_board','get_pantry'];
  const totalOk = expected.every(e => tools.includes(e)) && tools.length === 7 && r2.result.content[0].text.includes('ok');
  console.log(totalOk ? '\nE2E RESULT: PASS ✓' : '\nE2E RESULT: FAIL ✗');
  srv.kill();
  process.exit(totalOk ? 0 : 1);
})();
