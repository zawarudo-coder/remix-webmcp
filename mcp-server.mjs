// Remix MCP server (stdio) — drives the live WebMCP app in headless Chromium.
// Any MCP host (Claude Desktop, an eval harness, Hermes) can now call Remix's
// 5 tools + 2 resources as first-class mcp_* tools that mutate the real UI.
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { chromium } from 'playwright';
import { z } from 'zod';

const APP_URL = process.env.REMIX_URL || 'http://localhost:8765/remix.html';
const log = (m) => process.stderr.write(`[remix-mcp] ${m}\n`);

// Convert the subset of JSON-schema the app uses -> Zod raw shape.
function jsonToZod(schema = {}) {
  const shape = {};
  for (const [k, v] of Object.entries(schema.properties || {})) {
    let zt;
    if (v.enum) zt = z.enum(v.enum);
    else if (v.type === 'number') zt = z.number();
    else if (v.type === 'array') zt = z.array(z.any());
    else if (v.type === 'object') zt = z.object({}).passthrough();
    else zt = z.string();
    shape[k] = (schema.required || []).includes(k) ? zt : zt.optional();
  }
  return shape;
}

async function main() {
  log('launching chromium…');
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const page = await browser.newPage();
  await page.goto(APP_URL, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__mcp && window.__mcp._tools.length > 0, { timeout: 15000 });
  log('app loaded');

  const meta = await page.evaluate(() => ({
    tools: window.__mcp._tools.map(t => ({ name: t.name, description: t.description, inputSchema: t.meta.inputSchema })),
    resources: window.__mcp._resources.map(r => ({ uri: r.uri, name: r.name, mime: r.meta.mimeType }))
  }));
  log(`${meta.tools.length} tools, ${meta.resources.length} resources discovered`);

  const server = new McpServer({ name: 'remix-treasury', version: '1.0.0' });

  for (const t of meta.tools) {
    server.registerTool(t.name, { description: t.description, inputSchema: jsonToZod(t.inputSchema) },
      async (args) => {
        const result = await page.evaluate(({ n, a }) => window.__mcp.invoke(n, a), { n: t.name, a: args || {} });
        return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
      });
  }

  for (const r of meta.resources) {
    server.registerResource(r.uri, r.uri, { title: r.name, mimeType: r.mime },
      async (uri) => {
        const text = await page.evaluate((u) => window.__mcp.read(u), uri.href || uri.toString());
        return { contents: [{ uri: r.uri, mimeType: r.mime, text }] };
      });
  }

  const transport = new StdioServerTransport();
  await server.connect(transport);
  log('MCP stdio server connected — ready');

  const shutdown = async () => { try { await browser.close(); } catch {} process.exit(0); };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((e) => { log('FATAL ' + e.stack); process.exit(1); });
