// SPDX-License-Identifier: AGPL-3.0-only
// Builds index.html, one self-contained page, from src/ and data/upstream.json. No dependencies: node scripts/build.mjs
import { readFileSync, writeFileSync } from "node:fs"
import { questions } from "../src/questions.mjs"
import { FAULTS, scenes } from "../src/scenes.mjs"

export const STORY = "Telling the Story"
// Half the rulings, a story question, then the same again.
const inOrder = (rulings, stories) => stories.flatMap((story, i) => [...rulings.slice((i * rulings.length) / stories.length, ((i + 1) * rulings.length) / stories.length), story])
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8")

/** Pass counts from data/evals.json, without the answers themselves. */
function evalSummary() {
  const { at, runs, models } = JSON.parse(read("data/evals.json"))
  return { at, runs, models: models.map((m) => ({ name: m.name, passes: Object.fromEntries(Object.entries(m.answers).map(([id, list]) => [id, list.filter((a) => a.pass).length])) })) }
}

export function pageQuestions() {
  return pageData(false).questions
}

export function pageData(withEvals = true) {
  const upstream = JSON.parse(read("data/upstream.json"))
  const bonusOf = ([id, label]) => { const [feature, target] = id.split("@"); return { id, label, feature, ...(target ? { target } : {}) } }
  return {
    commit: upstream.commit,
    release: upstream.release,
    models: upstream.models,
    ...(withEvals ? { evals: evalSummary() } : {}),
    faults: FAULTS,
    questions: inOrder(questions.map(({ swap: _swap, right: _right, wrong: _wrong, usedAfterBonus, menu, ...q }) => {
      const { id: _id, ...source } = upstream.probes.find((p) => p.id === q.id)
      return {
        ...q,
        ...source,
        menu: {
          weapons: menu.weapons.map(([id, label]) => ({ id, label })),
          spells: menu.spells.map(([id, label, level]) => ({ id, label, level, ...(id === usedAfterBonus ? { usedAfterBonus: true } : {}) })),
          features: menu.features.map(([id, label]) => ({ id, label })),
          extras: (menu.extras ?? []).map(([id, label]) => ({ id, label })),
          bonus: menu.bonus.map(bonusOf),
        },
      }
    }), scenes.map(({ basis: _basis, ...q }) => ({ ...q, category: STORY }))),
  }
}

export function buildPage() {
  const script = [read("src/score.js"), read("src/choices.js"), read("src/app.js")].join("\n").replace(/^export /gm, "")
  const parts = { STYLE: read("src/style.css"), DATA: JSON.stringify(pageData()).replaceAll("<", "\\u003c"), SCRIPT: script }
  return read("src/template.html").replace(/\/\*(STYLE|DATA|SCRIPT)\*\//g, (_, name) => parts[name])
}

if (process.argv[1]?.endsWith("build.mjs")) {
  writeFileSync(new URL("../index.html", import.meta.url), buildPage())
  console.log("wrote index.html")
}
