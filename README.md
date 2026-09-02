# Remix — Fridge → Feast

**WebMCP app for the OpenAI WebMCP Challenge.** A human and an agent cook
together: you list what's in your fridge, and an agent composes, re-themes and
re-arranges a live recipe board — through **tools it discovers on the page**.

**Live URL:** https://zawarudo-coder.github.io/remix-webmcp/
*(open it in ChatGPT's in-app browser — WebMCP works there out of the box — or
in Chrome with `chrome://flags/#enable-webmcp-testing`)*

## Why WebMCP

The app is not a passive dashboard. It **publishes its own UI as tools** via the
native WebMCP API (`document.modelContext.registerTool`) the moment it loads:

- `compose_recipes` — build the recipe board from the current pantry (optionally add ingredients first)
- `add_recipe` — insert a recipe card the agent composed itself ("agent pick")
- `set_palette` — re-theme the board (warm / cool / bold)
- `arrange` — re-order by best match, quickest, easiest
- `restyle` — live-edit any element of the page via selector + style map
- `get_board` / `get_pantry` — read-only snapshots (marked `readOnlyHint`) so the agent grounds its choices

Each tool **mutates the real DOM**, visibly, on the page both people and agents
are looking at. Human and agent share one canvas: the human adds ingredients,
the agent proposes cards, either of them can re-theme the room. That shared,
visible collaboration loop is the thing that was hard before WebMCP.

## How WebMCP is implemented

`index.html` registers the tools exactly per the
[WebMCP spec](https://webmachinelearning.github.io/webmcp/):

```js
await document.modelContext.registerTool({
  name: 'compose_recipes',
  description: '…',
  inputSchema: { type: 'object', properties: { … } },
  execute: async (input) => { …mutate the DOM…; return { ok: true, … }; },
  annotations: { readOnlyHint: false }
});
```

The page **feature-detects** the native API and never clobbers it — if
`document.modelContext` is the real browser object (ChatGPT in-app browser,
Chrome origin trial / flag) the tools are registered natively; otherwise the
page falls back to a clearly-labelled *demo mode* and still exposes the same
tool surface on `window.__mcp` so a plain stdio MCP server can drive it.

Matching is tolerant: input like `"tomatoes"`, `"soy sauce"`, `"basil"`,
`"poivron"` is normalised to canonical ingredients (`tomato`, `soy`, `herb`,
`pepper`), and pantry staples (oil, salt, water…) never block a match.

## Run locally

```bash
npm install            # once (playwright + MCP SDK)
npm run serve          # serves the app on http://localhost:8765/
# open http://localhost:8765/
```

### Optional: drive the live UI from any MCP host

`mcp-server.mjs` is a stdio MCP server that opens the page in headless Chromium
and re-exposes the app's 7 tools + 2 resources (`remix://recipes`,
`remix://pantry`) as `mcp_*` tools — so Claude Desktop, an eval harness or
Hermes can call Remix like any MCP server and see the real UI change.

```bash
node mcp-server.mjs    # env REMIX_URL overrides the app URL if needed
```

## Verify

```bash
npm run check:all      # headless render + MCP JSON-RPC end-to-end
```

- `visual-check.js` — headless render: cards present, no horizontal overflow, no console errors, screenshot
- `mcp-e2e-test.mjs` — MCP JSON-RPC over stdio: discovers tools, composes, adds an agent recipe, re-themes, reads a resource
- `style-audit.js` — design tokens audit (Fraunces headings, palette, grid)

## Files

- `index.html` — the whole app (UI + native WebMCP registration + local bridge)
- `mcp-server.mjs` — MCP stdio server driving the live UI
- `visual-check.js`, `mcp-e2e-test.mjs`, `style-audit.js` — verification scripts
- `remix-shot.png` — screenshot from `visual-check.js`

## License

MIT — see [LICENSE](LICENSE).
