// Lightweight DOM stub to runtime-test app.js in Node (no browser).
const store = {};
const els = {};
class FakeEl {
  constructor(sel){ this.sel = sel; this._html=''; this.textContent=''; this.className=''; this.scrollTop=0; this.scrollHeight=0; this.style = { setProperty(){}, }; }
  set innerHTML(v){ this._html = v; } get innerHTML(){ return this._html; }
  appendChild(c){ /* noop */ }
  addEventListener(ev, fn){ this._ev = this._ev||{}; this._ev[ev]=fn; }
}
global.localStorage = { getItem:(k)=>store[k]??null, setItem:(k,v)=>{store[k]=v;} };
global.structuredClone = global.structuredClone || ((o)=>JSON.parse(JSON.stringify(o)));
global.document = {
  querySelector:(sel)=> els[sel] || (els[sel]=new FakeEl(sel)),
  createElement:()=> new FakeEl('div'),
  documentElement:{ style:{ setProperty(){} } },
  modelContext: undefined
};
global.window = { document: global.document };
global.console = console;

const fs = require('fs');
const code = fs.readFileSync(require('path').join(__dirname,'app.js'),'utf8');
eval(code);

(async () => {
  const mcp = global.window.__mcp;
  const toolNames = mcp._tools.map(t=>t.name);
  const resUris = mcp._resources.map(r=>r.uri);
  console.log('TOOLS('+mcp._tools.length+'):', toolNames.join(', '));
  console.log('RES('+mcp._resources.length+'):', resUris.join(', '));

  // Exercise a few tools
  const snap = await mcp.invoke('get_treasury_snapshot');
  console.log('snapshot.cash =', snap.cash, '| runway =', snap.runwayDays);

  const sim = await mcp.invoke('simulate_scenario', { burnMult: 0.85 });
  console.log('simulate -> runway', sim.runwayDays, 'risk', sim.riskScore);

  const tx = await mcp.invoke('add_transaction', { label: 'TEST', amt: 500000 });
  console.log('add_transaction -> cash', tx.cash);

  const res = await mcp.read('treasury://identity');
  console.log('resource identity =', res);

  const ok = mcp._tools.length===7 && mcp._resources.length===4 && typeof snap.cash==='number';
  console.log(ok ? '\nRESULT: PASS ✓' : '\nRESULT: FAIL ✗');
  process.exit(ok?0:1);
})();
