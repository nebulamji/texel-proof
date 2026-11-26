// The two human pages: the home page and one register entry. Plain words; no file is hosted, only its fingerprint.
const EXPLORER = 'https://robinhoodchain.blockscout.com';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const short = h => h ? `${h.slice(0, 10)}…${h.slice(-6)}` : '';

const shell = (title, body) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="Prove which wallet made a Texel piece: the file's fingerprint, the payment on Robinhood Chain, and Texel's own sealed receipt.">
<style>
:root{--bg:#f6f4ef;--fg:#16151a;--mute:#5d5a66;--line:#dcd8ce;--card:#fff;--accent:#1f5eff;--ok:#167a3e;--warn:#9a5b00}
@media (prefers-color-scheme:dark){:root{--bg:#111014;--fg:#ecebf0;--mute:#a19fab;--line:#2c2a33;--card:#18171d;--accent:#7aa2ff;--ok:#4fd38a;--warn:#f2b35a}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.55 ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif}
main{max-width:760px;margin:0 auto;padding:40px 16px 64px}h1{font-size:2rem;line-height:1.15;margin:0 0 12px}h2{font-size:1.15rem;margin:32px 0 8px}
p{margin:0 0 12px}.mute{color:var(--mute)}a{color:var(--accent)}code,pre{font:13px/1.5 ui-monospace,SFMono-Regular,Menlo,monospace}
pre{background:var(--card);border:1px solid var(--line);border-radius:8px;padding:12px;overflow:auto;white-space:pre-wrap;word-break:break-all}
.card{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:16px;margin:12px 0}
dl{display:grid;grid-template-columns:max-content 1fr;gap:6px 16px;margin:0}dt{color:var(--mute)}dd{margin:0;word-break:break-all}
form{display:grid;gap:8px}input{font:inherit;padding:10px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--fg);width:100%}
button{font:inherit;padding:10px 14px;border:0;border-radius:8px;background:var(--accent);color:#fff;cursor:pointer;justify-self:start}
.ok{color:var(--ok)}.warn{color:var(--warn)}footer{margin-top:40px;font-size:14px}
@media (max-width:520px){dl{grid-template-columns:1fr}dt{margin-top:6px}}
</style></head><body><main>${body}
<footer class="mute">Made by <a href="https://newjazzcity.pages.dev">New Jazz City</a> for people who make on Texel. Not made by or affiliated with Texel. Open source.</footer></main></body></html>`;

export const home = env => shell('Proof for Texel pieces', `
<h1>Prove you made it on Texel</h1>
<p>Texel's receipts don't hold your file or your wallet. This gives every piece you make on Texel a proof anyone can check:</p>
<ul><li>the file's fingerprint</li><li>the wallet that paid for it on Robinhood Chain</li><li>Texel's own sealed receipt for it, checked against the chain</li></ul>
<div class="card"><form id="f"><strong>Check a piece</strong>
<input name="output" placeholder="Texel output id (vid_…, img_…, ast_…)" required>
<input name="tx" placeholder="its payment transaction (0x…)" required>
<button>Check it</button></form><pre id="r" hidden></pre></div>
<p class="warn">Do it within a day: Texel serves a piece's file for 24 hours.</p>
<h2>The register</h2>
<p>Put a piece in the register and the first wallet to register that file holds its number, for good. The register is public and append-only, and every entry carries the one before it.</p>
<p>Registering costs <strong>0.01 USDG</strong>. It's free for wallets that hold a JazzCat or 100,000 $JAZZ.</p>
<pre>curl -X POST ${esc(env.ORIGIN || '')}/register -H 'content-type: application/json' \\
  -d '{"output":"vid_…","tx":"0x…","feeTx":"0x… (0.01 USDG to the City, skip if you hold)"}'</pre>
<h2>Check a request before you pay</h2>
<p>Texel ignores fields it doesn't know without an error. This catches that, plus sizes and lengths it won't take, and gives the price first.</p>
<pre>curl -X POST ${esc(env.ORIGIN || '')}/lint -d '{"model":"pruna-video","prompt":"a cat at a piano","seconds":5}'</pre>
<h2>Run it yourself</h2>
<p>The checks are open source and need no server: <a href="${esc(env.SOURCE)}">${esc(env.SOURCE)}</a></p>
<pre>npx github:nebulamji/texel-proof verify &lt;output-id&gt; &lt;payment-tx&gt;</pre>
<p class="mute">For agents: <a href="/llms.txt">/llms.txt</a>.</p>
<h2>What a proof says</h2>
<p class="mute">It proves which wallet paid to make the file: USDG from that wallet to Texel Credits, signed by that wallet, at the piece's price, within 3 minutes of it. Texel's receipts hold no wallet, so the payment is the tie. It doesn't prove who wrote the prompt.</p>
<script>
document.getElementById('f').onsubmit=async e=>{e.preventDefault();const d=new FormData(e.target),r=document.getElementById('r');r.hidden=false;r.textContent='Checking…';
const j=await fetch('/verify?output='+encodeURIComponent(d.get('output'))+'&tx='+encodeURIComponent(d.get('tx'))).then(x=>x.json()).catch(()=>({why:'No answer; try again.'}));
r.textContent=j.ok?j.says+'\\n\\n'+JSON.stringify(j,null,2):'Not proven: '+j.why;};
</script>`);

export const certPage = (e, env) => {
  const r = e.receipt;
  const receipt = r?.ok
    ? `<span class="ok">Texel's sealed receipts for ${esc(r.hour)}:00 UTC hold ${r.fits === 1 ? 'a receipt that fits' : esc(r.fits) + ' receipts that fit'} this piece, and that hour's root matches Robinhood Chain.</span>`
    : `<span class="warn">Texel's receipt for this hour isn't sealed yet. Texel seals each hour a few minutes after it ends.</span>`;
  return shell(`#${e.n} · Proof for a Texel piece`, `
<p class="mute"><a href="/">Proof for Texel pieces</a> · register entry</p>
<h1>#${esc(e.n)} · made on Texel by ${esc(short(e.wallet))}</h1>
<p>The first wallet to register this file.</p>
<div class="card"><dl>
<dt>Wallet</dt><dd><a href="${EXPLORER}/address/${esc(e.wallet)}">${esc(e.wallet)}</a></dd>
<dt>Piece</dt><dd>${esc(e.output.kind)} · ${esc(e.output.model)}${e.output.seconds ? ' · ' + esc(e.output.seconds) + ' s' : ''} · ${esc(e.output.id)}</dd>
<dt>Made</dt><dd>${esc(e.output.createdAt)}</dd>
<dt>File fingerprint</dt><dd><code>sha256 ${esc(e.file.sha256)}</code> · ${esc(e.file.contentType)} · ${esc(e.file.bytes)} bytes</dd>
${e.prompt ? `<dt>Prompt fingerprint</dt><dd><code>sha256 ${esc(e.prompt.sha256)}</code> · ${esc(e.prompt.characters)} characters</dd>` : ''}
<dt>Paid</dt><dd>${esc(Number(e.paid.usdgMicros) / 1e6)} USDG to Texel · <a href="${EXPLORER}/tx/${esc(e.paid.tx)}">${esc(short(e.paid.tx))}</a> · ${esc(e.paid.paidAt)}</dd>
<dt>Texel's receipt</dt><dd>${receipt}</dd>
<dt>Registered</dt><dd>${esc(e.registeredAt)} · ${e.fee.kind === 'holder' ? 'free (' + esc(e.fee.as) + ')' : '0.01 USDG'}</dd>
<dt>Entry</dt><dd><code>${esc(e.hash)}</code><br><span class="mute">follows ${e.prev ? `<code>${esc(short(e.prev))}</code>` : 'nothing: the first entry'}</span></dd>
</dl></div>
<h2>Check it yourself</h2>
<p>Hash your copy of the file with sha256 and compare it with the fingerprint. Or rerun the whole proof:</p>
<pre>npx github:nebulamji/texel-proof verify ${esc(e.output.id)} ${esc(e.paid.tx)}</pre>
<p class="mute">The whole register: <a href="/register.jsonl">/register.jsonl</a>. This entry as JSON: <a href="?format=json">?format=json</a>.</p>`);
};
