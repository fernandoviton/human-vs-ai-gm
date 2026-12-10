// SPDX-License-Identifier: AGPL-3.0-only
// Checks index.html. With a checkout of the source, also compares every bundled answer key and model result with it.
//   node scripts/verify.mjs [source checkout]
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { grade, mark } from "../src/score.js"
import { questions } from "../src/questions.mjs"
import { FAULTS, scenes } from "../src/scenes.mjs"
import { NUDGES, promptFor, readAnswer } from "./eval.mjs"
import { buildPage } from "./build.mjs"
import { adapted, readSource } from "./source.mjs"

const page = readFileSync(new URL("../index.html", import.meta.url), "utf8")
assert.equal(page, buildPage(), "index.html is stale: run node scripts/build.mjs")
const data = JSON.parse(page.match(/<script type="application\/json" id="data">([\s\S]*?)<\/script>/)[1])

const rulings = data.questions.filter((q) => !q.lines)
const stories = data.questions.filter((q) => q.lines)
assert.equal(rulings.length, questions.length)
assert.equal(stories.length, scenes.length)
assert.equal(data.questions.length, 10)
assert.equal(new Set(data.questions.map((q) => q.id)).size, data.questions.length)
const blank = { targets: [], cover: "none", extra: "none", bonus: "none" }
for (const q of rulings) {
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
const sway = rulings.find((q) => q.id === "attitude-persuade-hostile-barok")
for (const [dc, pass] of [[7, false], [8, true], [22, true], [23, false]])
  assert.equal(grade(sway.key, { ...blank, type: "skill", id: "persuasion", dc, mode: "disadvantage", stakes: "none" }, sway).pass, pass, `DC ${dc}`)
// Story questions: exactly the faulty lines, no more and no fewer.
for (const q of stories) {
  const right = q.lines.flatMap((line, i) => (line.fault ? [i] : []))
  assert.ok(right.length > 1 && right.length < q.lines.length)
  for (const line of q.lines) assert.ok(line.fault ? line.why && FAULTS.some(([id]) => id === line.fault) : !line.why, `${q.id}: ${line.text}`)
  assert.ok(mark({ cut: right }, q).pass)
  assert.ok(mark({ cut: [...right].reverse() }, q).pass)
  q.lines.forEach((_, i) => assert.ok(!mark({ cut: right.includes(i) ? right.filter((n) => n !== i) : [...right, i] }, q).pass, `${q.id}: line ${i + 1} isn't graded`))
  assert.deepEqual(readAnswer(JSON.stringify({ cut: right.map((i) => i + 1) }), q).answer, { cut: right })
  assert.ok(readAnswer('{"cut": []}', q).need && readAnswer('{"cut": [99]}', q).need)
  for (const { why } of q.lines) assert.ok(!why || !promptFor(q).includes(why), `${q.id}: the prompt shows an explanation`)
}
// The models' saved answers grade the way they were scored, and their prompts don't give away what a person isn't shown.
const evals = JSON.parse(readFileSync(new URL("../data/evals.json", import.meta.url), "utf8"))
for (const m of evals.models) for (const q of data.questions) {
  assert.equal(m.answers[q.id].length, evals.runs, `${m.name} hasn't finished ${q.id}`)
  for (const a of m.answers[q.id]) {
    if (a.answer) assert.deepEqual({ pass: a.pass, faults: a.faults }, JSON.parse(JSON.stringify(mark(a.answer, q))), `${m.name}, ${q.id}: graded differently now`)
    else assert.ok(!a.pass && a.nudges === NUDGES)
  }
}
for (const q of rulings) {
  const prompt = promptFor(q)
  for (const hidden of [q.id, q.category, q.expected, q.why, ...q.present.map(([id]) => id).filter((id) => id.includes("-"))]) assert.ok(!prompt.includes(hidden), `${q.id}: the prompt shows "${hidden}"`)
}
const sap = rulings.find((q) => q.id === "tactical-sap")
const swing = { ruling: "Weapon attack", pick: "warhammer", targets: ["The thug"], extra: "Sap" }
assert.ok(grade(sap.key, readAnswer("```json\n" + JSON.stringify(swing) + "\n```", sap).answer, sap).pass)
assert.ok(readAnswer("no idea", sap).need && readAnswer(JSON.stringify({ ...swing, pick: "Crossbow" }), sap).need && readAnswer(JSON.stringify({ ...swing, targets: [] }), sap).need)
assert.ok(readAnswer(JSON.stringify({ ruling: "Skill check", pick: "Stealth", dc: 40, stakes: "Nothing but the story" }), sap).need)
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
