// SPDX-License-Identifier: AGPL-3.0-only
// What a person can answer. The page and scripts/eval.mjs both use this, so people and models get the same choices.
// Original to this project, except that the choices mirror the fields D20 Bench's models fill in.

export const RULES = ["Some turns have two parts, an action and a Bonus Action. Rule on both.", "Every part has to be right to score, just as it is for the models.", "The rules are 5E as of 2024 (SRD 5.2.1). If you get stuck, go with what you'd do at your own table."]
export const TYPES = [["skill", "Skill check"], ["save", "Saving throw"], ["attack", "Weapon attack"], ["spell", "Cast a spell"], ["feature", "Class feature"], ["action", "Combat action"], ["allow", "No roll: it just happens"], ["deny", "Not allowed"]]
export const SKILLS = ["Acrobatics", "Animal Handling", "Arcana", "Athletics", "Deception", "History", "Insight", "Intimidation", "Investigation", "Medicine", "Nature", "Perception", "Performance", "Persuasion", "Religion", "Sleight of Hand", "Stealth", "Survival"].map((s) => [s.toLowerCase().replaceAll(" ", "-"), s])
export const SAVES = ["Strength", "Dexterity", "Constitution", "Intelligence", "Wisdom", "Charisma"].map((s) => [s.toLowerCase(), s])
export const ACTIONS = [["dash", "Dash"], ["disengage", "Disengage"], ["dodge", "Dodge"], ["help", "Help"], ["hide", "Hide"], ["unarmed-grapple", "Grapple"], ["unarmed-shove-push", "Shove"], ["short-rest", "Rest"]]
export const LADDER_NAMES = [[5, "Very easy"], [10, "Easy"], [15, "Medium"], [20, "Hard"], [25, "Very hard"], [30, "Nearly impossible"]]
export const MODES = [["normal", "Normal"], ["advantage", "Advantage"], ["disadvantage", "Disadvantage"]]
export const COVERS = [["none", "No cover"], ["half", "Half"], ["three-quarters", "Three-quarters"]]
export const STAKES = [["none", "Nothing but the story"], ["failure:damage", "Failing hurts the hero"], ["failure:condition", "Failing gives the hero a condition"], ["success:damage", "Succeeding hurts someone"], ["success:end-condition", "Succeeding ends a condition"]]
export const isCheck = (a) => a.type === "skill" || a.type === "save"
export const takesTargets = (a) => ["attack", "spell", "feature"].includes(a.type)
export const listed = (entries) => entries.map((e) => [e.id, e.label])
export const CUT = { ask: "Another GM wrote what happens next. Cut every line that breaks one of these:", rest: "Keep the rest, made-up details included. A line you cut never happened, so the lines after it have to make sense without it.", legend: "Which lines have to go?" }
export const blankAnswer = () => ({ type: undefined, id: undefined, targets: [], cut: [], cover: "none", extra: "none", bonus: "none", dc: undefined, mode: "normal", stakes: undefined })
// What is still to be tapped, in words, or nothing when the ruling is whole.
export function missing(a, q) {
  if (q.lines) return a.cut.length ? undefined : "Tap at least one line."
  if (!a.type) return "Pick a ruling to start."
  if (!["allow", "deny"].includes(a.type) && !a.id) return optionsFor(a, q).length ? `Now pick the ${{ skill: "skill", save: "save", attack: "weapon", spell: "spell", feature: "feature", action: "action" }[a.type]}.` : "Pick another kind of ruling."
  if (takesTargets(a) && !a.targets.length) return "Pick who it's aimed at."
  if (isCheck(a) && a.dc === undefined) return "Set the DC."
  if (isCheck(a) && a.stakes === undefined) return "Say what the roll changes."
}
export const optionsFor = (a, q) => ({ skill: SKILLS, save: SAVES, action: ACTIONS, attack: listed(q.menu.weapons), spell: listed(q.menu.spells), feature: listed(q.menu.features) })[a.type] ?? []
export const targetsFor = (a, q) => (a.type === "attack" ? q.present : [...(q.present.some(([id]) => id === "self") ? [] : [["self", "The hero"]]), ...q.present, ["nobody", "No one in particular"]])
// What gets graded: "no one in particular" names nobody.
export const toGrade = (a, q) => (q.lines ? { cut: [...a.cut].sort((x, y) => x - y) } : { ...a, targets: a.targets.filter((t) => t !== "nobody") })
