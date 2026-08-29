/* ============================================================================
 * TreasuryOps — Autonomous CFO for SMEs (WebMCP hackathon app)
 * No build step. State in memory + localStorage. Agent surface via
 * document.modelContext (registerTool / registerResource) so any WebMCP host
 * can drive and co-design this UI live.
 * ==========================================================================*/

(() => {
  'use strict';

  // ---- Seed data ----------------------------------------------------------
  const MODEL = {
    company: 'AfriPay SARL',
    currency: 'XOF',
    cash: 18450000,
    burn30: 9600000,
    inflow30: 13800000,
    runwayDays: 58,
    riskScore: 42, // 0 = safe, 100 = critical
    forecast: [
      { d: 'S-1', v: 20.1 }, { d: 'S', v: 18.45 }, { d: 'S+1', v: 16.9 },
      { d: 'S+2', v: 15.2 }, { d: 'S+3', v: 13.0 }, { d: 'S+4', v: 9.8 },
      { d: 'S+5', v: 6.1 }, { d: 'S+6', v: 3.4 }, { d: 'S+7', v: 1.2 },
      { d: 'S+8', v: -0.9 }
    ],
    transactions: [
      { id: 'T-2041', label: 'Orange Money settlement', cat: 'Collections', amt: 4200000, at: '2026-08-28' },
      { id: 'T-2040', label: 'Supplier: SOTRALIA', cat: 'Payables', amt: -2850000, at: '2026-08-27' },
      { id: 'T-2039', label: 'Payroll run', cat: 'Payroll', amt: -3900000, at: '2026-08-26' },
      { id: 'T-2038', label: 'MTN MoMo payout', cat: 'Collections', amt: 3120000, at: '2026-08-25' },
      { id: 'T-2037', label: 'VAT remittance', cat: 'Tax', amt: -1450000, at: '2026-08-24' },
      { id: 'T-2036', label: 'Client: Kola Logistics', cat: 'Collections', amt: 2580000, at: '2026-08-23' }
    ],
    risks: [
      { level: 'warn', text: 'Runway drops below 60 days in 4 weeks at current burn.' },
      { level: 'warn', text: 'Concentration: 61% of inflows from 2 mobile-money rails.' },
      { level: 'ok', text: 'Payroll covered through S+2 without new financing.' },
      { level: 'bad', text: 'Negative cash projected at S+8 without intervention.' }
    ]
  };

  let state = load() || structuredClone(MODEL);
  let theme = { variant: 'neon', primary: '#22c55e' };

  function load() {
    try { const s = localStorage.getItem('treasury-state'); return s ? JSON.parse(s) : null; }
    catch { return null; }
  }
  function save() { try { localStorage.setItem('treasury-state', JSON.stringify(state)); } catch {} }

  const $ = (sel) => document.querySelector(sel);
  const fmt = (n) => `${n.toLocaleString('fr-FR')} ${state.currency === 'XOF' ? 'FCFA' : state.currency}`;

  // ---- Console ------------------------------------------------------------
  function log(msg, kind = 'ln') {
    const c = $('#console');
    const line = document.createElement('div');
    line.className = `ln ${kind}`;
    const t = new Date().toLocaleTimeString('fr-FR', { hour12: false });
    line.textContent = `[${t}] ${msg}`;
    c.appendChild(line);
    c.scrollTop = c.scrollHeight;
  }

  // ---- Renderers ----------------------------------------------------------
  function renderKPIs() {
    const runwayDelta = state.runwayDays - 60;
    const net = state.inflow30 - state.burn30;
    const kpis = [
      { label: 'Cash Position', value: fmt(state.cash), delta: `Net 30d: ${fmt(net)}`, dir: net >= 0 ? 'up' : 'down' },
      { label: 'Monthly Burn', value: fmt(state.burn30), delta: `${(state.burn30 / state.cash * 100).toFixed(1)}% of cash`, dir: 'down' },
      { label: 'Runway', value: `${state.runwayDays} j`, delta: `${runwayDelta >= 0 ? '+' : ''}${runwayDelta} j vs target`, dir: runwayDelta >= 0 ? 'up' : 'down' },
      { label: 'Risk Score', value: `${state.riskScore}/100`, delta: state.riskScore < 50 ? 'Stable' : 'Elevated', dir: state.riskScore < 50 ? 'up' : 'down' }
    ];
    $('#kpis').innerHTML = kpis.map(k => `
      <div class="kpi">
        <div class="label">${k.label}</div>
        <div class="value">${k.value}</div>
        <div class="delta ${k.dir}">${k.delta}</div>
      </div>`).join('');
  }

  function renderRisk() {
    const score = state.riskScore;
    const badge = score < 40 ? { t: 'SAFE', c: 'var(--accent)' } : score < 70 ? { t: 'WATCH', c: 'var(--warn)' } : { t: 'CRITICAL', c: 'var(--danger)' };
    const rb = $('#risk-badge');
    rb.textContent = badge.t; rb.style.color = badge.c; rb.style.borderColor = badge.c;
    $('#risk-body').innerHTML = `
      <p>Composite health index weights liquidity, burn velocity and inflow concentration.</p>
      <ul class="risk-list">
        ${state.risks.map(r => `<li><span class="dot ${r.level}"></span><span>${r.text}</span></li>`).join('')}
      </ul>`;
  }

  function renderForecast() {
    const pts = state.forecast;
    const W = 520, H = 200, pad = 28;
    const xs = pts.map((_, i) => pad + (i * (W - 2 * pad)) / (pts.length - 1));
    const min = Math.min(...pts.map(p => p.v)), max = Math.max(...pts.map(p => p.v));
    const ys = pts.map(p => H - pad - ((p.v - min) / (max - min || 1)) * (H - 2 * pad));
    const zeroY = H - pad - ((0 - min) / (max - min || 1)) * (H - 2 * pad);
    const line = xs.map((x, i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${ys[i].toFixed(1)}`).join(' ');
    const area = `${line} L${xs[xs.length - 1].toFixed(1)},${H - pad} L${xs[0].toFixed(1)},${H - pad} Z`;
    const dots = pts.map((p, i) => `<circle cx="${xs[i].toFixed(1)}" cy="${ys[i].toFixed(1)}" r="3" fill="var(--accent)" />`).join('');
    const labels = pts.map((p, i) => `<text x="${xs[i].toFixed(1)}" y="${H - 8}" fill="var(--muted)" font-size="10" font-family="var(--font-mono)" text-anchor="middle">${p.d}</text>`).join('');
    $('#forecast').innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Cash forecast">
        <line x1="${pad}" y1="${zeroY.toFixed(1)}" x2="${W - pad}" y2="${zeroY.toFixed(1)}" stroke="var(--danger)" stroke-dasharray="3 3" stroke-width="1" opacity="0.6"/>
        <path d="${area}" fill="var(--accent)" opacity="0.12"/>
        <path d="${line}" fill="none" stroke="var(--accent)" stroke-width="2"/>
        ${dots}${labels}
      </svg>`;
    const first = pts[0].v, last = pts[pts.length - 1].v;
    $('#forecast-range').textContent = `${first.toFixed(1)}M → ${last.toFixed(1)}M FCFA (10 périodes)`;
  }

  function renderTransactions() {
    $('#txn-count').textContent = `${state.transactions.length} ops`;
    $('#transactions').innerHTML = state.transactions.map(t => `
      <div class="txn">
        <div><div class="t-label">${t.label}</div><div class="t-meta">${t.id} · ${t.cat} · ${t.at}</div></div>
        <div class="t-meta">${t.cat}</div>
        <div class="t-amt ${t.amt >= 0 ? 'pos' : 'neg'}">${t.amt >= 0 ? '+' : ''}${(t.amt / 1e6).toFixed(2)}M</div>
      </div>`).join('');
  }

  function renderAll() {
    $('#company-name').textContent = state.company;
    renderKPIs(); renderRisk(); renderForecast(); renderTransactions();
    save();
  }

  // ---- WebMCP surface (the leverage) -------------------------------------
  function registerTools() {
    const tools = [
      {
        name: 'get_treasury_snapshot',
        description: 'Return current cash, burn, runway, risk score and forecast as JSON.',
        inputSchema: { type: 'object', properties: {} },
        handler: async () => ({ company: state.company, cash: state.cash, burn30: state.burn30,
          inflow30: state.inflow30, runwayDays: state.runwayDays, riskScore: state.riskScore,
          forecast: state.forecast })
      },
      {
        name: 'flag_risk',
        description: 'Add a risk item (level: ok|warn|bad, text). Re-renders the risk panel.',
        inputSchema: { type: 'object', properties: { level: { type: 'string', enum: ['ok', 'warn', 'bad'] }, text: { type: 'string' } }, required: ['level', 'text'] },
        handler: async ({ level, text }) => { state.risks.unshift({ level, text }); renderRisk(); log(`tool→flag_risk(${level})`, 'tool'); return { ok: true, risks: state.risks.length }; }
      },
      {
        name: 'add_transaction',
        description: 'Append a transaction; negative amt = outflow. Updates KPIs + list.',
        inputSchema: { type: 'object', properties: { label: { type: 'string' }, cat: { type: 'string' }, amt: { type: 'number' } }, required: ['label', 'amt'] },
        handler: async ({ label, cat = 'Manual', amt }) => {
          const id = 'T-' + (2050 + state.transactions.length);
          state.transactions.unshift({ id, label, cat, amt, at: new Date().toISOString().slice(0, 10) });
          state.cash += amt;
          renderAll(); log(`tool→add_transaction(${label}, ${amt})`, 'tool'); return { ok: true, cash: state.cash };
        }
      },
      {
        name: 'apply_theme',
        description: 'Swap the global theme: set :root CSS vars. variant: neon|ice|amber.',
        inputSchema: { type: 'object', properties: { variant: { type: 'string', enum: ['neon', 'ice', 'amber'] }, primary: { type: 'string' } }, required: ['variant'] },
        handler: async ({ variant, primary }) => {
          const map = { neon: '#22c55e', ice: '#3b82f6', amber: '#f59e0b' };
          const p = primary || map[variant] || '#22c55e';
          const r = document.documentElement.style;
          r.setProperty('--accent', p); r.setProperty('--accent-foreground', variant === 'amber' ? '#1a1205' : '#02140a');
          theme = { variant, primary: p };
          log(`tool→apply_theme(${variant})`, 'tool'); return { ok: true, variant, primary: p };
        }
      },
      {
        name: 'toggle_layout',
        description: 'Change grid density: compact|wide|default.',
        inputSchema: { type: 'object', properties: { layout: { type: 'string', enum: ['compact', 'wide', 'default'] } }, required: ['layout'] },
        handler: async ({ layout }) => {
          const el = $('#layout'); el.className = 'layout-grid' + (layout === 'compact' ? ' layout-compact' : layout === 'wide' ? ' layout-wide' : '');
          log(`tool→toggle_layout(${layout})`, 'tool'); return { ok: true, layout };
        }
      },
      {
        name: 'restyle_component',
        description: 'Live-edit any element via CSS selector + style object (agent co-designer).',
        inputSchema: { type: 'object', properties: { selector: { type: 'string' }, styles: { type: 'object' } }, required: ['selector', 'styles'] },
        handler: async ({ selector, styles }) => {
          const el = document.querySelector(selector); if (!el) return { ok: false, error: 'not found: ' + selector };
          for (const [k, v] of Object.entries(styles)) el.style.setProperty(k.replace(/_/g, '-'), v);
          log(`tool→restyle(${selector})`, 'tool'); return { ok: true };
        }
      },
      {
        name: 'simulate_scenario',
        description: 'Stress-test: apply burn/inflow multiplier and recompute runway + forecast.',
        inputSchema: { type: 'object', properties: { burnMult: { type: 'number' }, inflowMult: { type: 'number' } }, required: ['burnMult'] },
        handler: async ({ burnMult = 1, inflowMult = 1 }) => {
          state.burn30 = Math.round(MODEL.burn30 * burnMult);
          state.inflow30 = Math.round(MODEL.inflow30 * inflowMult);
          const net = state.inflow30 - state.burn30;
          state.runwayDays = Math.max(0, Math.round(state.cash / (state.burn30 / 30)));
          state.riskScore = Math.min(100, Math.round(100 - state.runwayDays));
          renderAll(); log(`tool→simulate(burn×${burnMult}, inflow×${inflowMult})`, 'tool');
          return { ok: true, runwayDays: state.runwayDays, riskScore: state.riskScore, netMonthly: net };
        }
      }
    ];
    tools.forEach(t => ctx.registerTool(t.name, { description: t.description, inputSchema: t.inputSchema }, t.handler));
    return tools.length;
  }

  function registerResources() {
    const res = [
      { uri: 'treasury://snapshot', name: 'Treasury Snapshot', mime: 'application/json',
        read: async () => JSON.stringify({ cash: state.cash, burn30: state.burn30, runwayDays: state.runwayDays, riskScore: state.riskScore }, null, 2) },
      { uri: 'treasury://transactions', name: 'Transactions', mime: 'application/json',
        read: async () => JSON.stringify(state.transactions, null, 2) },
      { uri: 'treasury://forecast', name: 'Cash Forecast', mime: 'application/json',
        read: async () => JSON.stringify(state.forecast, null, 2) },
      { uri: 'treasury://identity', name: 'Company Identity', mime: 'text/plain',
        read: async () => `${state.company} · ${state.currency} · WebMCP Autonomous CFO` }
    ];
    res.forEach(r => ctx.registerResource(r.uri, r.name, { mimeType: r.mime }, r.read));
    return res.length;
  }

  // ---- Boot ---------------------------------------------------------------
  const ctx = (window.document.modelContext = window.document.modelContext || {});
  ctx._tools = ctx._tools || [];
  ctx._resources = ctx._resources || [];
  ctx.registerTool = (name, meta, handler) => { ctx._tools.push({ name, meta, handler }); };
  ctx.registerResource = (uri, name, meta, read) => { ctx._resources.push({ uri, name, meta, read }); };
  ctx.invoke = async (name, args) => { const t = ctx._tools.find(x => x.name === name); if (!t) throw new Error('unknown tool: ' + name); return t.handler(args || {}); };
  ctx.read = async (uri) => { const r = ctx._resources.find(x => x.uri === uri); if (!r) throw new Error('unknown resource: ' + uri); return r.read(); };

  const nTools = registerTools();
  const nRes = registerResources();

  renderAll();
  $('#tool-count').textContent = nTools;
  $('#res-count').textContent = nRes;
  $('#mcp-status').textContent = `WebMCP: ${nTools} tools · ${nRes} resources live`;
  log('TreasuryOps ready — document.modelContext exposed.');

  // ---- Agent demo (one-click, also callable from Hermes) -----------------
  window.runAgentDemo = async function () {
    log('AGENT: analysing cash position…', 'tool');
    const snap = await ctx.invoke('get_treasury_snapshot');
    if (snap.runwayDays < 60) {
      await ctx.invoke('flag_risk', { level: 'warn', text: 'Agent: runway under target — recommend receivables push.' });
      await ctx.invoke('simulate_scenario', { burnMult: 0.85 });
      log('AGENT: cut burn 15% → runway restored.', 'tool');
    }
    await ctx.invoke('add_transaction', { label: 'Agent: auto-collected receivable', cat: 'Collections', amt: 1800000 });
    await ctx.invoke('apply_theme', { variant: 'ice' });
    log('AGENT: demo complete ✓', 'tool');
  };
  $('#agent-demo').addEventListener('click', () => window.runAgentDemo());
  $('#reset-btn').addEventListener('click', () => {
    state = structuredClone(MODEL); theme = { variant: 'neon', primary: '#22c55e' };
    document.documentElement.style.setProperty('--accent', '#22c55e');
    $('#layout').className = 'layout-grid'; renderAll(); log('Reset to baseline.', 'ln');
  });

  // Expose for external WebMCP hosts (e.g. harness that calls window.__mcp)
  window.__mcp = ctx;
})();
