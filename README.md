# texel-proof

**Prove you made it on Texel.** Texel's receipts don't hold your file or your wallet. `texel-proof` gives every piece you make on [Texel](https://texel.run) a proof anyone can check:

- **the file's fingerprint:** sha256 of the file Texel serves for your output;
- **the wallet that paid for it:** the USDG payment to Texel Credits on Robinhood Chain, signed by that wallet;
- **Texel's own receipt:** the matching receipt in Texel's sealed hour, with that hour's Merkle root rebuilt and checked against the chain.

It also catches request mistakes before you pay. Texel ignores fields it doesn't know without an error, and `lint` flags those, plus sizes and lengths Texel won't take, and gives you the price first.

Live at **https://texel-proof.departmentofjazz.workers.dev** · agents: [/llms.txt](https://texel-proof.departmentofjazz.workers.dev/llms.txt)

## Run it yourself (no server, no key)

```sh
npx github:nebulamji/texel-proof verify <output-id> <payment-tx>
npx github:nebulamji/texel-proof lint '{"model":"pruna-video","prompt":"a cat at a piano","seconds":5}'
```

You need the output id and the payment transaction. Both come back when you pay with x402: the id in the body, and the transaction in the `PAYMENT-RESPONSE` header. **Do it within a day:** Texel serves an output's file for 24 hours.

```js
import {verify, lint} from 'texel-proof';
const proof = await verify('vid_…', '0x…');   // {ok, id, says, file, paid, receipt, …}
```

## The service

| Route | What | Cost |
|---|---|---|
| `GET /verify?output=&tx=` | The proof. Its `id` is the sha256 of its canonical JSON, so the same piece always gets the same id. | free |
| `POST /lint` | Checks a `POST /outputs` body against Texel's live model list. | free |
| `POST /register` `{output, tx, feeTx}` | A numbered, public entry in the register. The first wallet to register a file holds it. | 0.01 USDG, free for JazzCat holders or 100,000 $JAZZ |
| `GET /c/{n}` | One entry, as a page (or `?format=json`). | free |
| `GET /stats` | What the service has done: pieces proven, wallets, checks, entries, by model. | free |
| `GET /register.jsonl` | The whole register, append-only. Each entry carries the hash of the one before. | free |

To register without holding, send 0.01 USDG on Robinhood Chain to `0x0C0B48Beba6c89CE591b0092B1F5EA83481D2906` and pass that transaction as `feeTx`. Each fee transaction pays for one entry. The register stores fingerprints only, never files.

## What a proof says, and what it doesn't

Texel's receipts hold the model, the size or seconds, the credits and the hour, with a wallet code in place of the wallet. They hold no file and no prompt. So the tie between a piece and a wallet is the payment itself: USDG from that wallet to Texel Credits, authorized by that wallet (EIP-3009), at the piece's price (list, or 30% off at launch), within 3 minutes of it.

A proof shows **which wallet paid to make the file**. It doesn't prove who wrote the prompt. The prompt's sha256 is recorded too, so a prompt shared later can be matched to it.

Texel seals each hour of receipts a few minutes after the hour ends. Until then, `receipt.ok` is false and the rest of the proof still stands.

## Deploy your own

```sh
npm i
npx wrangler d1 create texel-proof          # put its id in wrangler.toml
npx wrangler d1 execute texel-proof --remote --file schema.sql
npx wrangler deploy
```

## Contracts it reads (Robinhood Chain, 4663)

- USDG `0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168`
- Texel Credits `0x0F9Ca8534Fe3E2282d3E483861319381219445f0`
- Texel Receipts `0x48c545Fdd2Ea5b286B319F03575683019C2f1EF5` (`seals(uint64)`)

Made by [New Jazz City](https://newjazzcity.pages.dev) for people who make on Texel. Not made by or affiliated with Texel. MIT license.
