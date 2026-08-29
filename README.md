# Remix — Fridge → Feast (WebMCP hackathon app)

App web statique + vrai **serveur MCP** pour l'OpenAI WebMCP Challenge. Tu listes
des ingrédients → un agent compose un moodboard de cartes recettes sur un canvas
libre, et **ré-thème / ré-arrange l'UI en live**. Concept consumer-facing, hors de
tout projet perso.

## Le leverage WebMCP
L'app n'est pas un dashboard passif : elle *publie* sa propre UI comme outils via
`document.modelContext` au chargement. Un serveur MCP stdio (`mcp-server.mjs`)
pilote cette instance live dans Chromium — donc n'importe quel hôte agent
(Claude Desktop, harness d'éval, Hermes) appelle Remix comme des `mcp_*` tools qui
**mutent le vrai DOM**. L'agent est co-designer, pas spectateur.

- **Tools (5)** : `compose_recipes`, `add_recipe`, `set_palette`, `arrange`, `restyle`
- **Resources (2)** : `remix://recipes`, `remix://pantry`

## Run
```bash
# 1. serve the static app
cd webmcp-treasury && python -m http.server 8765   # → http://localhost:8765/remix.html

# 2. (optional) connect any MCP host to the live UI
node mcp-server.mjs        # stdio MCP server driving the headless browser instance
```
Configurer dans un hôte MCP (ex. Claude Desktop / Hermes `mcp_servers`):
```yaml
mcp_servers:
  remix:
    command: "node"
    args: ["/chemin/vers/webmcp-treasury/mcp-server.mjs"]
    env: { REMIX_URL: "http://localhost:8765/remix.html" }
```

## Verify
```bash
node visual-check.js     # headless render: 9 cards, 3-col grid, 0 console errors, no overflowX
node mcp-e2e-test.mjs    # MCP JSON-RPC over stdio: discover 5 tools, drive UI, read resource → PASS
```

## Design (skill-driven)
Surface *Operate/Explore* (pas hero+3 cartes). Papier chaud `#faf6f0`, encre
`#2b2520`, accent tomate `#e2532b` + herb `#5b8c3e`, headings **Fraunces** (serif),
whisper-borders, multi-layer shadows. Responsive auto-fill grid.

## Files
- `remix.html` — app (UI + WebMCP surface)
- `mcp-server.mjs` — MCP stdio server driving the live UI
- `visual-check.js` — render verification (Playwright)
- `mcp-e2e-test.mjs` — MCP JSON-RPC end-to-end test
- `style-audit.js` — typed/color/font audit
