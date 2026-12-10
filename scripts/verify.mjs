// SPDX-License-Identifier: AGPL-3.0-only
// Checks index.html. With a checkout of the source, also compares every bundled answer key and model result with it.
//   node scripts/verify.mjs [source checkout]
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { grade } from "../src/score.js"
import { questions } from "../src/questions.mjs"
import { NUDGES, promptFor, readAnswer } from "./eval.mjs"
import { buildPage } from "./build.mjs"
import { adapted, readSource } from "./source.mjs"

const page = readFileSync(new URL("../index.html", import.meta.url), "utf8")
assert.equal(page, buildPage(), "index.html is stale: run node scripts/build.mjs")
const data = JSON.parse(page.match(/<script type="application\/json" id="data">([\s\S]*?)<\/script>/)[1])

assert.ok(data.questions.length >= 12 && data.questions.length <= 15)
assert.equal(new Set(data.questions.map((q) => q.id)).size, data.questions.length)
const blank = { targets: [], cover: "none", extra: "none", bonus: "none" }
for (const q of data.questions) {
  const written = questions.find((x) => x.id === q.id)
  const right = grade(q.key, { ...blank, ...written.right }, q)
  assert.ok(right.pass, `${q.id}: the sample right answer fails: ${right.faults}`)
  assert.ok(!grade(q.key, { ...blank, ...written.wrong }, q).pass, `${q.id}: the sample wrong answer passes`)
  // Every grading field in the key must be one the ported grader reads, or be accounted for here.
  const graded = ["checks", "dcs", "mode", "attack", "cover", "cast", "casts", "feature", "bonus", "choices", "stakes", "ruling", "floor"]
  for (const key of Object.keys(q.key)) assert.ok(graded.includes(key) || (key === "reasons" && q.key.mode), `${q.id}: ${key} is not graded`)
  // Everything the key wants can be tapped.
  if (q.key.attack) { assert.ok(q.menu.weapons.some((w) => w.id === q.key.attack.weapon)); assert.ok(q.present.some(([id]) => id === q.key.attack.target)) }
}
// DC edges: 2 off passes, 3 off fails.
const grapple = data.questions.find((q) => q.id === "grapple-escape")
for (const [dc, pass] of [[12, false], [13, true], [17, true], [18, false]])
  assert.equal(grade(grapple.key, { ...blank, type: "skill", id: "acrobatics", dc, mode: "normal", stakes: "success:end-condition" }, grapple).pass, pass, `DC ${dc}`)
// The models' saved answers grade the way they were scored, and their prompts don't give away what a person isn't shown.
const evals = JSON.parse(readFileSync(new URL("../data/evals.json", import.meta.url), "utf8"))
for (const m of evals.models) for (const q of data.questions) {
  assert.equal(m.answers[q.id].length, evals.runs, `${m.name} hasn't finished ${q.id}`)
  for (const a of m.answers[q.id]) {
    if (a.answer) assert.deepEqual({ pass: a.pass, faults: a.faults }, JSON.parse(JSON.stringify(grade(q.key, a.answer, q))), `${m.name}, ${q.id}: graded differently now`)
    else assert.ok(!a.pass && a.nudges === NUDGES)
  }
}
for (const q of data.questions) {
  const prompt = promptFor(q)
  for (const hidden of [q.id, q.category, q.expected, q.why, ...q.present.map(([id]) => id).filter((id) => id.includes("-"))]) assert.ok(!prompt.includes(hidden), `${q.id}: the prompt shows "${hidden}"`)
}
const cart = data.questions.find((q) => q.id === "space-story-cover-cart")
const shot = { ruling: "Weapon attack", pick: "longbow", targets: ["The clan leader"], cover: "Half" }
assert.ok(grade(cart.key, readAnswer("```json\n" + JSON.stringify(shot) + "\n```", cart).answer, cart).pass)
assert.ok(readAnswer("no idea", cart).need && readAnswer(JSON.stringify({ ...shot, pick: "Crossbow" }), cart).need && readAnswer(JSON.stringify({ ...shot, targets: [] }), cart).need)
assert.ok(readAnswer(JSON.stringify({ ruling: "Skill check", pick: "Stealth", dc: 40, stakes: "Nothing but the story" }), cart).need)
console.log(`${data.questions.length} questions: page is current, sample answers grade as expected`)

const dir = process.argv[2]
if (dir) {
  const source = readSource(dir)
  assert.equal(data.commit, source.commit, "the checkout is on another commit")
  for (const probe of source.probes) {
    const q = data.questions.find((x) => x.id === probe.id)
    assert.deepEqual(q.key, probe.key, `${probe.id}: answer key differs`)
    assert.equal(q.category, probe.category)
    assert.equal(q.action, adapted(dir, questions.find((x) => x.id === probe.id)), `${probe.id}: action differs`)
    console.log(`  same  ${probe.id.padEnd(32)} ${JSON.stringify(probe.key)}`)
  }
  assert.deepEqual(data.models, source.models, "model results differ")
  console.log(`keys, actions and ${source.models.length} models' results match ${source.commit}`)
} else console.log("no source checkout given: keys not compared with the source")
