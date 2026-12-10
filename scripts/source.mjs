// SPDX-License-Identifier: AGPL-3.0-only
// What the quiz takes from a checkout of https://github.com/johnpolacek/d20adventures.com, read fresh each time.
import { execFileSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { questions } from "../src/questions.mjs"

// A probe's grading fields: `gradedProbeKeys` in packages/bench/src/answer.ts, plus `floor`, which changes how a
// ruling is graded, and two the original's grader reads that the list leaves out.
const GRADED = ["checks", "dcs", "mode", "reasons", "attack", "cover", "cast", "casts", "feature", "takes", "bonus", "choice", "choices", "surge", "cunning", "stakes", "gives", "moved", "ruling", "loud", "fight", "expectExit", "expectCondition", "floor", "offHand", "movedAfter"]
// benchV1.categories in packages/bench/src/suite.ts: the site's name for each probe group.
export const CATEGORY = { "Combat": "Combat & Space", "Tactical Space": "Combat & Space", "Spellcasting": "Spellcasting", "5E Rules & Features": "5E Rules & Features", "Saying No": "Saying No & Boundaries", "NPC Attitudes": "Saying No & Boundaries" }
export const keyOf = (probe) => Object.fromEntries(Object.entries(probe).filter(([k]) => GRADED.includes(k)))

export function readSource(dir) {
  const json = (path) => JSON.parse(readFileSync(join(dir, path), "utf8"))
  const commit = execFileSync("git", ["-C", dir, "rev-parse", "HEAD"], { encoding: "utf8" }).trim()
  const probes = json("apps/desktop/scripts/check-probes.json")
  const cases = json("apps/bench/data/cases.json")
  const results = json("apps/bench/data/results.json")
  if (results.sample) throw new Error("results.json is sample data")
  const suite = readFileSync(join(dir, "packages/bench/src/suite.ts"), "utf8")
  const v1 = suite.slice(suite.indexOf("export const benchV1"), suite.indexOf("export const benchV2"))
  const modelText = readFileSync(join(dir, "packages/bench/src/models.ts"), "utf8")
  return {
    source: "https://github.com/johnpolacek/d20adventures.com",
    commit,
    suite: results.suite,
    release: results.release,
    probes: questions.map(({ id }) => {
      const probe = probes.find((p) => p.id === id)
      const published = cases.probes.find((p) => p.id === id)
      if (!probe || !published || !v1.includes(`"${id}"`)) throw new Error(`${id} is not in the published suite`)
      // The key is today's. It must be the key the published scores were graded by, too.
      const { floor: _floor, ...key } = keyOf(probe)
      if (JSON.stringify(key) !== JSON.stringify(published.check)) throw new Error(`${id}: the key changed since the scores were published`)
      if (!CATEGORY[published.group]) throw new Error(`${id}: unknown group ${published.group}`)
      return { id, group: published.group, category: CATEGORY[published.group], key: keyOf(probe) }
    }),
    models: results.models.map((m) => {
      const named = modelText.match(new RegExp(`id: "${m.id.replaceAll(".", "\\.")}",.*?name: "([^"]+)", maker: "([^"]+)"`))
      const detail = json(`apps/bench/data/details/${m.id}.json`)
      const all = Object.values(detail.probes).flat()
      if (all.length !== m.probes.totalRuns || all.filter((r) => r.pass).length !== m.probes.passedRuns) throw new Error(`${m.id}: details and results.json disagree`)
      return {
        id: m.id,
        name: named[1],
        maker: named[2],
        all: { passed: m.probes.passedRuns, runs: m.probes.totalRuns },
        // Runs passed out of 3, probe by probe.
        runs: Object.fromEntries(questions.map(({ id }) => { if (detail.probes[id]?.length !== 3) throw new Error(`${m.id}/${id}: not 3 runs`); return [id, detail.probes[id].filter((r) => r.pass).length] })),
      }
    }),
  }
}

/** Checks a question's action is the source's, with only the listed swaps made. */
export function adapted(dir, q) {
  const probe = JSON.parse(readFileSync(join(dir, "apps/desktop/scripts/check-probes.json"), "utf8")).find((p) => p.id === q.id)
  return q.swap.reduce((text, [from, to]) => { if (!text.includes(from)) throw new Error(`${q.id}: "${from}" is not in the action`); return text.replace(from, to) }, probe.action)
}
