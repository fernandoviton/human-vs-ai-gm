// SPDX-License-Identifier: AGPL-3.0-only
// Copies the answer keys and model results the quiz uses out of a checkout of the source repo into data/upstream.json.
//   git clone https://github.com/johnpolacek/d20adventures.com <dir>
//   node scripts/extract.mjs <dir>
// Reads JSON, and two TypeScript files as plain text. It runs none of the source's code.
import { writeFileSync } from "node:fs"
import { readSource } from "./source.mjs"

const dir = process.argv[2]
if (!dir) throw new Error("usage: node scripts/extract.mjs <source checkout>")
writeFileSync(new URL("../data/upstream.json", import.meta.url), JSON.stringify(readSource(dir), null, 2) + "\n")
console.log("wrote data/upstream.json")
