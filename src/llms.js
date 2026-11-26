// A plain guide for agents: Texel's API as it works today, and this service. Community-made, not Texel's.
export const LLMS = (origin, source) => `# Proof for Texel pieces (community guide, not made by Texel)

> Prove which wallet made a Texel output: the file's sha256, the USDG payment on Robinhood Chain and the wallet that
> signed it, and Texel's own sealed receipt checked against the chain. Free checks; a public first-maker register.
> Made by New Jazz City. Source: ${source}

## This service
- GET ${origin}/verify?output=<output id>&tx=<payment tx>: the proof, free. ok:true when the file, payment and timing check.
  receipt.ok adds Texel's sealed receipt once its hour is sealed (a few minutes after the hour ends).
- POST ${origin}/lint with a POST /outputs body: fields Texel ignores, sizes and lengths it does not take, and the price. Free.
- POST ${origin}/register {"output","tx","feeTx"}: a numbered, public, first-wins entry for the file.
  0.01 USDG to 0x0C0B48Beba6c89CE591b0092B1F5EA83481D2906 on Robinhood Chain (pass that tx as feeTx).
  Free when the paying wallet holds a JazzCat or 100,000 $JAZZ (0x1f243c6638a6becd787f326b240227687a3835bc).
- GET ${origin}/c/<n> (?format=json): one entry. GET ${origin}/register.jsonl: the whole register, each entry carrying the hash of the one before.
- Run the checks yourself, no server: npx github:nebulamji/texel-proof verify <output id> <payment tx>

## Texel's API, as it works today (texel.run/docs)
- Base: https://texel.run/api/v1. GET /models lists models with prices, imageSizes, videoSeconds, videoAspectRatios. No key needed.
- Pay per output with x402, no key and no account: POST /outputs with no Authorization header. Texel answers 402 with
  PAYMENT-REQUIRED (USDG on Robinhood Chain, eip155:4663, to Texel Credits 0x0F9Ca8534Fe3E2282d3E483861319381219445f0).
  Sign it (EIP-3009) and send the same request again with PAYMENT-SIGNATURE. A slow output answers 202 with its id;
  the PAYMENT-RESPONSE header names the transaction. Keep both: they are what a proof needs.
- x402 pays the list price 30% off at launch. A signed payment is good for 120 seconds and pays once.
- GET /outputs/{id}: making, ready (file in base64) or failed (credits back). The id is the key for x402 outputs.
- GET /outputs/{id}/file: the file itself, for 24 hours after it is made.
- Body fields: model, prompt (up to 2,000 characters; a voice's text up to 1,000), seconds (video: one of videoSeconds,
  default 5; price counts per 5 seconds), aspectRatio (video), width and height (image sizes from imageSizes),
  image (3D only: an image output id or a data URL of a PNG, JPEG or WebP). Texel ignores any other field without an error.
- A failed output gives its credits back to the paying wallet as Texel credit. Refunding that credit to USDG takes a
  sign-in on texel.run with that wallet, so an agent wallet that only pays with x402 keeps it as credit.
- Receipts: each hour Texel writes one Merkle root of that hour's receipts to 0x48c545Fdd2Ea5b286B319F03575683019C2f1EF5
  (seals(uint64 hour)). https://texel.run/receipts/hours/YYYY-MM-DDTHH.json lists them. A receipt holds kind, model,
  size or seconds, credits and hour, and a wallet code in place of the wallet; no file and no prompt.
`;
