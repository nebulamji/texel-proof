#!/usr/bin/env node
// texel-proof on your own machine: no server, no key.
//   texel-proof verify <output-id> <payment-tx>
//   texel-proof lint '{"model":"pruna-video","prompt":"…","seconds":5}'
import {verify, lint} from '../src/texel.js';

const [cmd, a, b] = process.argv.slice(2);
const print = o => console.log(JSON.stringify(o, null, 2));
if (cmd === 'verify' && a && b) print(await verify(a, b));
else if (cmd === 'lint' && a) print(await lint(a));
else {
  console.error('usage:\n  texel-proof verify <output-id> <payment-tx>\n  texel-proof lint \'<POST /outputs body as JSON>\'');
  process.exit(2);
}
