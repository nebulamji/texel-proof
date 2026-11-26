// The hosted service: the open checks of texel.js over HTTP, plus the register, a public, append-only book of
// which wallet made which file first. Proofs and checks are free. A place in the register costs 0.01 USDG, free for
// wallets that hold a JazzCat or 100,000 $JAZZ.
import {verify, lint, checkReceipt, canonical, sha256, balanceOf, rpc, USDG, RPC} from './texel.js';
import {LLMS} from './llms.js';
import {home, certPage} from './pages.js';

export const CITY = '0x0c0b48beba6c89ce591b0092b1f5ea83481d2906'; // New Jazz City treasury: register fees go here
export const JAZZCATS = '0xb3d33af2ce8ce0792942b487e2213ac665dd83e2';
export const JAZZ = '0x1f243c6638a6becd787f326b240227687a3835bc';
export const FEE_MICROS = 10000n; // 0.01 USDG
const HOLDER_JAZZ = 100_000n * 10n ** 18n;
const T_TRANSFER = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';

const CORS = {'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type'};
const json = (o, status = 200) => new Response(JSON.stringify(o, null, 2), {status, headers: {'content-type': 'application/json; charset=utf-8', ...CORS}});
const html = s => new Response(s, {headers: {'content-type': 'text/html; charset=utf-8'}});
const wantsJson = (req, url) => url.searchParams.get('format') === 'json' || (req.headers.get('accept') || '').includes('application/json');

async function holder(wallet) {
  const [cats, jazz] = await Promise.all([balanceOf(JAZZCATS, wallet).catch(() => 0n), balanceOf(JAZZ, wallet).catch(() => 0n)]);
  return cats > 0n ? 'JazzCat holder' : jazz >= HOLDER_JAZZ ? '100,000+ $JAZZ holder' : null;
}

/** A fee payment: a USDG transfer of at least 0.01 to the City treasury, from any wallet, used once. */
async function checkFee(tx) {
  if (!/^0x[0-9a-fA-F]{64}$/.test(String(tx || ''))) return {ok: false, why: `Send 0.01 USDG on Robinhood Chain to ${CITY} and pass that transaction as feeTx. Free for a wallet that holds a JazzCat or 100,000 $JAZZ.`};
  const rc = await rpc('eth_getTransactionReceipt', [tx]);
  if (!rc || rc.status !== '0x1') return {ok: false, why: 'feeTx is not a successful Robinhood Chain transaction.'};
  const tr = (rc.logs || []).find(l => l.address?.toLowerCase() === USDG && l.topics?.[0] === T_TRANSFER && ('0x' + l.topics[2].slice(26)).toLowerCase() === CITY && BigInt(l.data) >= FEE_MICROS);
  return tr ? {ok: true, kind: 'paid', tx: tx.toLowerCase(), usdgMicros: String(BigInt(tr.data))} : {ok: false, why: `feeTx does not send at least 0.01 USDG to ${CITY}.`};
}

const rowToEntry = r => r && JSON.parse(r.entry);

/** Count every use, so the service can show what it has done. Never blocks or fails the answer. */
const logUse = (env, ctx, kind, ok, {output, wallet, model} = {}) => ctx?.waitUntil?.(env.DB.prepare('INSERT INTO uses (at, kind, ok, output_id, wallet, model) VALUES (?1, ?2, ?3, ?4, ?5, ?6)')
  .bind(new Date().toISOString(), kind, ok ? 1 : 0, output || null, wallet || null, model || null).run().catch(() => {}));

async function stats(env) {
  const one = (sql, ...b) => env.DB.prepare(sql).bind(...b).first();
  const [proven, wallets, checks, lints, entries, models] = await Promise.all([
    one("SELECT COUNT(DISTINCT output_id) n FROM uses WHERE kind = 'verify' AND ok = 1"),
    one("SELECT COUNT(DISTINCT wallet) n FROM uses WHERE ok = 1 AND wallet IS NOT NULL"),
    one("SELECT COUNT(*) n FROM uses WHERE kind = 'verify'"),
    one("SELECT COUNT(*) n FROM uses WHERE kind = 'lint'"),
    one('SELECT COUNT(*) n FROM book'),
    env.DB.prepare("SELECT model, COUNT(DISTINCT output_id) n FROM uses WHERE kind = 'verify' AND ok = 1 GROUP BY model ORDER BY n DESC").all(),
  ]);
  return {piecesProven: proven.n, wallets: wallets.n, checks: checks.n, requestChecks: lints.n, registered: entries.n, byModel: Object.fromEntries(models.results.map(r => [r.model, r.n])), since: '2026-11-26'};
}

async function register(env, body) {
  const {output, tx, feeTx} = body || {};
  const p = await verify(output, tx, {url: env.RPC || RPC});
  if (!p.ok) return json({ok: false, step: p.step, why: p.why}, 422);
  const db = env.DB;
  const taken = await db.prepare('SELECT entry FROM book WHERE file_sha256 = ?1 OR output_id = ?2 OR texel_tx = ?3 LIMIT 1').bind(p.file.sha256, p.output.id, p.paid.tx).first();
  if (taken) { const e = rowToEntry(taken); return json({ok: false, why: `Already in the register as #${e.n}, made by ${e.wallet}.`, entry: e, url: `/c/${e.n}`}, 409); }
  const h = await holder(p.paid.wallet);
  let fee = h ? {kind: 'holder', as: h} : await checkFee(feeTx);
  if (!fee.ok && !h) return json({ok: false, step: 'fee', why: fee.why, pay: {to: CITY, usdg: '0.01', chain: 'Robinhood Chain (4663)'}}, 402);
  if (fee.ok) delete fee.ok;
  if (fee.tx && await db.prepare('SELECT 1 FROM book WHERE fee_tx = ?1').bind(fee.tx).first()) return json({ok: false, step: 'fee', why: 'That feeTx already paid for another entry.'}, 409);
  for (let attempt = 0; attempt < 3; attempt++) {
    const head = await db.prepare('SELECT n, hash FROM book ORDER BY n DESC LIMIT 1').first();
    const entry = {n: (head?.n || 0) + 1, prev: head?.hash || null, proof: p.id, wallet: p.paid.wallet, file: p.file, prompt: p.prompt, output: p.output, paid: p.paid,
      receipt: p.receipt, fee, registeredAt: new Date().toISOString()};
    const hash = await sha256(canonical(entry));
    try {
      await db.prepare('INSERT INTO book (n, hash, file_sha256, output_id, texel_tx, fee_tx, wallet, entry) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)')
        .bind(entry.n, hash, p.file.sha256, p.output.id, p.paid.tx, fee.tx || null, p.paid.wallet, JSON.stringify({...entry, hash})).run();
      return json({ok: true, entry: {...entry, hash}, url: `/c/${entry.n}`, says: `#${entry.n} in the register: ${p.says}`}, 201);
    } catch (e) {
      if (!/UNIQUE/i.test(String(e.message))) throw e;
      const t = await db.prepare('SELECT entry FROM book WHERE file_sha256 = ?1 OR output_id = ?2 OR texel_tx = ?3 LIMIT 1').bind(p.file.sha256, p.output.id, p.paid.tx).first();
      if (t) { const e2 = rowToEntry(t); return json({ok: false, why: `Already in the register as #${e2.n}, made by ${e2.wallet}.`, entry: e2, url: `/c/${e2.n}`}, 409); }
    }
  }
  return json({ok: false, why: 'The register was busy; try again.'}, 503);
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url), path = url.pathname;
    if (req.method === 'OPTIONS') return new Response(null, {headers: {...CORS, 'access-control-allow-methods': 'GET, POST'}});
    try {
      if (path === '/') return wantsJson(req, url) ? json({name: 'texel-proof', routes: ['GET /verify?output=&tx=', 'POST /lint', 'POST /register', 'GET /stats', 'GET /c/{n}', 'GET /register.jsonl', 'GET /llms.txt'], source: env.SOURCE}) : html(home(env));
      if (path === '/llms.txt') return new Response(LLMS(url.origin, env.SOURCE), {headers: {'content-type': 'text/plain; charset=utf-8', ...CORS}});
      if (path === '/verify') {
        const q = req.method === 'POST' ? await req.json().catch(() => ({})) : Object.fromEntries(url.searchParams);
        const p = await verify(q.output, q.tx, {url: env.RPC || RPC});
        logUse(env, ctx, 'verify', p.ok, {output: p.output?.id || q.output, wallet: p.paid?.wallet, model: p.output?.model});
        return json(p, p.ok ? 200 : 422);
      }
      if (path === '/lint') {
        const body = req.method === 'POST' ? await req.text() : url.searchParams.get('body');
        const r = await lint(body || '{}');
        logUse(env, ctx, 'lint', r.ok, {model: r.model});
        return json(r, r.ok ? 200 : 422);
      }
      if (path === '/register' && req.method === 'POST') {
        const res = await register(env, await req.json().catch(() => ({})));
        logUse(env, ctx, 'register', res.status === 201);
        return res;
      }
      if (path === '/stats') return json(await stats(env));
      if (path === '/register.jsonl') {
        const {results} = await env.DB.prepare('SELECT entry FROM book ORDER BY n').all();
        return new Response(results.map(r => r.entry).join('\n') + (results.length ? '\n' : ''), {headers: {'content-type': 'application/x-ndjson', ...CORS}});
      }
      const c = path.match(/^\/c\/(\d+)$/);
      if (c) {
        const e = rowToEntry(await env.DB.prepare('SELECT entry FROM book WHERE n = ?1').bind(Number(c[1])).first());
        if (!e) return json({ok: false, why: 'No entry with that number.'}, 404);
        const live = e.receipt?.ok ? null : await checkReceipt(e.output, env.RPC || RPC).catch(() => null);
        const shown = live?.ok ? {...e, receipt: live} : e;
        return wantsJson(req, url) ? json(shown) : html(certPage(shown, env));
      }
      return json({ok: false, why: 'Not found. GET / for the routes.'}, 404);
    } catch (e) {
      return json({ok: false, why: 'Something failed on our side; try again.', detail: String(e.message || e).slice(0, 200)}, 500);
    }
  },
};
