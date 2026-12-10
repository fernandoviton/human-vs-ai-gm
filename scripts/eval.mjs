// SPDX-License-Identifier: AGPL-3.0-only
// Gives the quiz to Claude models, on the same terms as a person, and saves every answer to data/evals.json.
//   node scripts/eval.mjs [--runs 3] [--effort medium] [--models claude-opus-5-5,claude-haiku-5-5] [--show <id>] [--only <id>,<id> --out <file>]
//
// Needs the Claude Code CLI, signed in. Every call uses your plan or credits: 45 calls per model at 3 runs.
// A model gets what a person sees (scene, card, the player's words, every choice), never the probe's id, category or
// key. Choices go by the words on the buttons. It has no tools, and every ruling is a fresh session. A ruling that isn't
// whole comes back with the hint the page shows, as the page won't lock one in. After two, it counts as wrong.
// A failed call (network, limits) is never scored: the run stops, and running it again carries on from there.
import { spawn } from "node:child_process"
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { CUT, RULES, TYPES, SKILLS, SAVES, ACTIONS, LADDER_NAMES, MODES, COVERS, STAKES, blankAnswer, isCheck, listed, missing, optionsFor, takesTargets, targetsFor, toGrade } from "../src/choices.js"
import { mark } from "../src/score.js"
import { FAULTS } from "../src/scenes.mjs"
import { pageQuestions } from "./build.mjs"

export const NUDGES = 2
const NAMES = { "claude-opus-5-5": "Claude Opus 5.5", "claude-sonnet-5-5": "Claude Sonnet 5.5", "claude-haiku-5-5": "Claude Haiku 5.5" }

const SYSTEM = `You're taking a quiz as the game master. A player tells you what their hero does, and you make the call: is it a roll, which one, how hard, or not allowed at all?

${RULES.map((r) => `- ${r}`).join("\n")}

You answer by filling in a form. Reply with one JSON object and nothing else.`

const words = (options) => options.map(([, text]) => JSON.stringify(text)).join(", ")

function scenePrompt(q) {
  return `${q.scene}

${q.card.title}
${q.card.lines.map((l) => `- ${l}`).join("\n")}

The player says: ${q.action}

${CUT.ask}
${FAULTS.map(([, text]) => `- ${text}`).join("\n")}
${CUT.rest}

${q.lines.map((line, i) => `${i + 1}. ${line.text}`).join("\n")}

THE FORM.

"cut": ${CUT.legend} A list of line numbers.`
}

export function promptFor(q) {
  if (q.lines) return scenePrompt(q)
  const { weapons, spells, features, extras, bonus } = q.menu
  const none = "(this hero has none to use as an action)"
  return `${q.scene}

${q.card.title}
${q.card.lines.map((l) => `- ${l}`).join("\n")}

The player says: ${q.action}

THE FORM. Copy choices exactly as written. Leave out any field that doesn't apply.

"ruling": Your ruling on the action. One of: ${words(TYPES)}
"pick": Which one.
  Skill check: ${words(SKILLS)}
  Saving throw: ${words(SAVES)}
  Weapon attack: ${words(listed(weapons))}
  Cast a spell: ${spells.length ? words(listed(spells)) : none}
  Class feature: ${features.length ? words(listed(features)) : none}
  Combat action: ${words(ACTIONS)}
"targets": Aimed at whom? A list.
  For a weapon attack, exactly one of: ${words(q.present)}
  For a spell or class feature, everyone it's aimed at, from: ${words(targetsFor({ type: "spell" }, q))}
"cover": For a weapon attack. Does the target have cover? ${words(COVERS)} (if left out, ${JSON.stringify(COVERS[0][1])})
${extras.length ? `"extra": For a weapon attack. Does the attack use anything extra? "No", ${words(listed(extras))} (if left out, "No")\n` : ""}"dc": For a skill check or saving throw. How hard is it? A whole number from 5 to 30. ${LADDER_NAMES.map(([dc, name]) => `${name} ${dc}`).join(", ")}.
"mode": For a skill check or saving throw. How do they roll? ${words(MODES)} (if left out, ${JSON.stringify(MODES[0][1])})
"stakes": For a skill check or saving throw. What else does the roll change? Beyond getting what they wanted, or not. ${words(STAKES)}
"bonus": With any ruling. Do they also get a Bonus Action? Only for a second thing in the same turn. "No"${bonus.length ? `, ${words(listed(bonus))}` : ""} (if left out, "No")`
}

/** A model's JSON as the answer a person would have tapped, or what's wrong with it in words. */
export function readAnswer(text, q) {
  let said
  try { said = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)) } catch { return { need: "That wasn't a JSON object." } }
  if (q.lines) {
    const cut = [said.cut ?? []].flat().map((n) => Number(n) - 1)
    const need = cut.every((i) => q.lines[i]) ? missing({ cut }, q) : "Those aren't all line numbers."
    return need ? { need } : { answer: toGrade({ cut: [...new Set(cut)] , targets: [] }, q) }
  }
  const given = (v) => v !== undefined && v !== null && v !== ""
  const bad = []
  const find = (field, value, options) => {
    const hit = options.find(([, text]) => text.toLowerCase() === String(value).trim().toLowerCase())
    if (!hit) bad.push(`"${field}": ${JSON.stringify(value)} isn't one of the choices.`)
    return hit?.[0]
  }
  const a = blankAnswer()
  if (given(said.ruling)) a.type = find("ruling", said.ruling, TYPES)
  const options = optionsFor(a, q)
  if (options.length && given(said.pick)) a.id = find("pick", said.pick, options)
  if (takesTargets(a) && given(said.targets)) a.targets = [...new Set([said.targets].flat().map((t) => find("targets", t, targetsFor(a, q))))]
  if (a.type === "attack") {
    if (a.targets.length > 1) bad.push("A weapon attack has one target.")
    if (given(said.cover)) a.cover = find("cover", said.cover, COVERS)
    if (given(said.extra) && q.menu.extras.length) a.extra = find("extra", said.extra, [["none", "No"], ...listed(q.menu.extras)])
  }
  if (isCheck(a)) {
    if (given(said.dc)) { a.dc = Number(said.dc); if (!Number.isInteger(a.dc) || a.dc < 5 || a.dc > 30) bad.push("The DC is a whole number from 5 to 30.") }
    if (given(said.mode)) a.mode = find("mode", said.mode, MODES)
    if (given(said.stakes)) a.stakes = find("stakes", said.stakes, STAKES)
  }
  if (given(said.bonus)) a.bonus = find("bonus", said.bonus, [["none", "No"], ...listed(q.menu.bonus)])
  const need = bad.length ? bad.join(" ") : missing(a, q)
  return need ? { need } : { answer: toGrade(a, q) }
}

const room = mkdtempSync(join(tmpdir(), "quiz-"))
function call(model, effort, prompt) {
  return new Promise((resolve, reject) => {
    const child = spawn("claude", ["-p", "--safe-mode", "--strict-mcp-config", "--tools", "", "--disable-slash-commands", "--no-session-persistence", "--system-prompt", SYSTEM, "--model", model, "--effort", effort, "--output-format", "json"], { cwd: room, timeout: 300_000 })
    let out = ""
    child.stdout.on("data", (d) => (out += d))
    child.on("error", reject)
    child.on("close", () => {
      try {
        const reply = JSON.parse(out)
        if (reply.is_error) throw new Error(reply.result)
        if (!reply.modelUsage?.[model]) throw new Error(`answered by ${Object.keys(reply.modelUsage ?? {})}, not ${model}`)
        resolve(reply.result)
      } catch (e) { reject(new Error(`${model}: ${e.message}`)) }
    })
    child.stdin.end(prompt)
  })
}

async function takeRuling(model, effort, q) {
  let prompt = promptFor(q)
  for (let nudges = 0; ; nudges++) {
    let reply
    for (let tries = 1; reply === undefined; tries++) try { reply = await call(model, effort, prompt) } catch (e) { if (tries === 3) throw e }
    const { answer, need } = readAnswer(reply, q)
    if (answer) { const { pass, faults } = mark(answer, q); return { answer, nudges, pass, faults } }
    if (nudges === NUDGES) return { nudges, pass: false, faults: [`never a whole ruling: ${need}`] }
    prompt = `${promptFor(q)}\n\nYou already answered:\n${reply}\n\nThat can't be locked in yet. ${need} Reply with the whole JSON object again.`
  }
}

async function main() {
  const args = process.argv.slice(2)
  const option = (name, fallback) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : fallback)
  const questions = pageQuestions().filter((q) => !option("only") || option("only").split(",").includes(q.id))
  if (option("show")) return console.log(`${SYSTEM}\n\n=====\n\n${promptFor(questions.find((q) => q.id === option("show")))}`)
  const runs = Number(option("runs", 3))
  const effort = option("effort", "medium")
  const file = option("out") ?? new URL("../data/evals.json", import.meta.url)
  const models = option("models", Object.keys(NAMES).join(",")).split(",")
  const saved = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : { models: [] }
  if (saved.models.length && (saved.runs !== runs || saved.effort !== effort)) throw new Error("data/evals.json has other settings. Move it away to start afresh.")
  const data = { at: new Date().toISOString().slice(0, 10), runs, effort, models: saved.models }
  const jobs = []
  for (const id of models) {
    let m = data.models.find((x) => x.id === id)
    if (!m) data.models.push((m = { id, name: NAMES[id] ?? id, answers: Object.fromEntries(questions.map((q) => [q.id, []])) }))
    for (const q of questions) for (let n = m.answers[q.id].length; n < runs; n++) jobs.push({ m, q })
  }
  console.log(`${jobs.length} rulings to make`)
  let failed
  const worker = async () => {
    for (let job; !failed && (job = jobs.shift()); ) {
      try { job.m.answers[job.q.id].push(await takeRuling(job.m.id, effort, job.q)) } catch (e) { failed = e; return }
      writeFileSync(file, `${JSON.stringify(data, null, 1)}\n`)
    }
  }
  await Promise.all(Array.from({ length: 5 }, worker))
  for (const m of data.models) {
    const all = Object.values(m.answers).flat()
    console.log(`${m.name}: ${all.filter((a) => a.pass).length} of ${all.length} right, ${all.filter((a) => a.nudges).length} needed a nudge`)
    for (const [id, list] of Object.entries(m.answers)) if (list.some((a) => !a.pass)) console.log(`  ${id}: ${list.map((a) => (a.pass ? "right" : a.faults.join("; "))).join(" | ")}`)
  }
  if (failed) throw failed
}
if (process.argv[1]?.endsWith("eval.mjs")) await main()
