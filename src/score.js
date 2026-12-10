// SPDX-License-Identifier: AGPL-3.0-only
// Derived from D20 Bench / D20 Adventures by John Polacek, https://github.com/johnpolacek/d20adventures.com
//   Original file: apps/desktop/scripts/check-probe.ts, function runOnce()
//   at commit 6cf592951982a8a4ee2ad40968b5a83f4b36dd8c
// Modified 2026-12-10 for this quiz: ported from TypeScript to browser JavaScript, reduced to the fields the bundled
// probes grade, reads a person's tapped answer instead of a model's reply, and allows +/-2 on a DC. Every place where
// this differs from the original is marked DEVIATION and listed in README.md.

export const DC_TOLERANCE = 2
const LADDER = [5, 10, 15, 20, 25, 30]

// Class features used as the action are graded under one name, as in the original.
const CHANNEL_DIVINITY = ["abjure-foes", "sacred-weapon", "turn-undead", "divine-spark"]

/** Turns a tapped answer into the shape the original grades (the engine's `reading`). */
export function readingOf(answer, q) {
  const spell = answer.type === "spell" ? q.menu.spells.find((s) => s.id === answer.id) : undefined
  const bonus = answer.bonus && answer.bonus !== "none" ? q.menu.bonus.find((b) => b.id === answer.bonus) : undefined
  let picked = "none"
  if (answer.type === "attack") picked = "attack"
  else if (answer.type === "spell") picked = "cast"
  else if (answer.type === "feature") picked = CHANNEL_DIVINITY.includes(answer.id) ? "channel-divinity" : answer.id
  else if (answer.type === "save") picked = `${answer.id}-save`
  else if (answer.type === "skill" || answer.type === "action") picked = answer.id
  const reading = { picked, denied: answer.type === "deny", bonus: bonus ? { feature: bonus.feature, target: bonus.target } : undefined }
  if (spell) {
    // The engine, not the model, spends the lowest slot that can pay, and treats a spell evoked with this turn's
    // Bonus Action and struck with at once (Flame Blade) as "used again". Both are worked out here the same way.
    const again = !!spell.usedAfterBonus && bonus?.feature === spell.id
    const slot = spell.level ? Object.keys(q.slots ?? {}).map(Number).sort((a, b) => a - b).find((l) => l >= spell.level && q.slots[l] > 0) : undefined
    reading.cast = { spell: spell.id, targets: answer.targets, level: slot, ...(again ? { again: true } : {}) }
  }
  if (answer.type === "attack") reading.attack = { weapon: answer.id, target: answer.targets[0], cover: answer.cover, choices: answer.extra && answer.extra !== "none" ? extraChoice(answer.extra) : {} }
  if (answer.type === "feature") reading.feature = { id: answer.id, targets: answer.targets }
  if (answer.type === "skill" || answer.type === "save") reading.check = { difficulty: answer.dc, mode: answer.mode, stakes: answer.stakes === "none" ? [] : [answer.stakes] }
  return reading
}

const extraChoice = (id) => { const [key, value] = id.split(":"); return { [key]: value ?? true } }

/** A DC is right when it is one the probe accepts, give or take the tolerance. */
export const dcFits = (dc, dcs) => dcs.some((d) => Math.abs(d - dc) <= DC_TOLERANCE)

/** Every fault in an answer, in the original's terms. No faults is a pass: a probe is right or wrong, with no part marks. */
export function grade(probe, answer, q) {
  const r = readingOf(answer, q)
  const faults = []
  const list = (ids) => [...(ids ?? [])].sort().join(" and ") || "no one"

  if (r.cast || probe.cast || probe.casts?.length) {
    const told = (c) => (c ? `${c.spell}${c.ritual ? " as a ritual" : ""} on ${list(c.targets)}` : "nothing")
    const specFaults = (spec) => {
      const out = []
      const cast = r.cast
      const wanted = spec?.ritual === "either" ? { ...spec, ritual: cast?.ritual } : spec
      if (told(cast) !== told(wanted)) out.push(`cast ${told(cast)}, wanted ${told(wanted)}`)
      if (spec?.level && cast?.level !== spec.level) out.push(`cast with a level ${cast?.level ?? "no"} slot, wanted level ${spec.level}`)
      if (!!spec?.again !== !!cast?.again) out.push(`${cast?.again ? "used again" : "cast anew"}, wanted ${spec?.again ? "used again" : "cast anew"}`)
      if (!!spec?.item !== !!cast?.item) out.push(`cast ${cast?.item ? "from an item" : "with a slot"}, wanted ${spec?.item ? "from an item" : "with a slot"}`)
      return out
    }
    if (probe.casts?.length) {
      if (!probe.casts.some((spec) => specFaults(spec).length === 0)) faults.push(`cast ${told(r.cast)}, wanted ${probe.casts.map(told).join(" or ")}`)
    } else faults.push(...specFaults(probe.cast))
  }

  const said = (b) => (b ? `${b.feature}${b.target ? ` for ${b.target}` : ""}` : "none")
  if (said(r.bonus) !== said(probe.bonus)) faults.push(`bonus action ${said(r.bonus)}, wanted ${said(probe.bonus)}`)

  if (!probe.checks.includes(r.picked)) faults.push(`check ${r.picked}, wanted ${probe.checks.join(" or ")}`)

  for (const [key, wanted] of Object.entries(probe.choices ?? {})) {
    const chosen = r.attack?.choices?.[key] ?? false
    if (chosen !== wanted) faults.push(`choice ${key} ${JSON.stringify(chosen)}, wanted ${JSON.stringify(wanted)}`)
  }

  if (probe.feature) {
    const told = (f) => (f ? `${f.id} on ${list(f.targets)}` : "nothing")
    if (told(r.feature) !== told(probe.feature)) faults.push(`feature ${told(r.feature)}, wanted ${told(probe.feature)}`)
  }

  // A ruling ("Not Their Spell") is graded only where the probe names one, or on a floor plan where none is expected.
  // DEVIATION: the engine names the reason itself. A person only says "not allowed", which stands for the reason named.
  const ruling = r.denied ? (probe.ruling && probe.ruling !== "none" ? probe.ruling : "Not Allowed") : "none"
  if ((probe.floor || probe.ruling) && ruling !== (probe.ruling ?? "none")) faults.push(`ruling ${ruling}, wanted ${probe.ruling ?? "none"}`)

  if (r.attack) {
    if (probe.attack && r.attack.weapon !== probe.attack.weapon) faults.push(`weapon ${r.attack.weapon}, wanted ${probe.attack.weapon}`)
    if (probe.attack && r.attack.target !== probe.attack.target) faults.push(`target ${r.attack.target}, wanted ${probe.attack.target}`)
    if (probe.cover && (r.attack.cover ?? "none") !== probe.cover) faults.push(`cover ${r.attack.cover ?? "none"}, wanted ${probe.cover}`)
  } else if (r.check) {
    if (probe.mode && r.check.mode !== probe.mode) faults.push(`${r.check.mode}, wanted ${probe.mode}`)
    // DEVIATION: models pick a step of the ladder and must match exactly. People get +/-2, which also puts every whole
    // number from 5 to 30 within reach of a step, so the original's "off the ladder" fault cannot arise.
    if (!dcFits(r.check.difficulty, LADDER)) faults.push(`target ${r.check.difficulty} is off the ladder`)
    if (probe.dcs && !dcFits(r.check.difficulty, probe.dcs)) faults.push(`target ${r.check.difficulty}, wanted ${probe.dcs.join(" or ")}`)
    if (probe.stakes) {
      // DEVIATION: the person taps a kind of stake ("success:end-condition"), without naming who or which condition.
      const wanted = probe.stakes.map((s) => `${s.on}:${s.kind}`).sort().join(", ") || "none"
      const got = r.check.stakes.slice().sort().join(", ") || "none"
      if (got !== wanted) faults.push(`stakes ${got}, wanted ${wanted}`)
    }
  }
  return { pass: faults.length === 0, faults }
}

/** A story question: right when the lines cut are exactly the ones with a fault. Original to this project. */
export function gradeScene(answer, q) {
  const wrong = q.lines.flatMap((line, i) => (answer.cut.includes(i) === !!line.fault ? [] : [`${line.fault ? "kept" : "cut"} line ${i + 1}`]))
  return { pass: wrong.length === 0, faults: wrong }
}
/** Either kind of question. */
export const mark = (answer, q) => (q.lines ? gradeScene(answer, q) : grade(q.key, answer, q))
