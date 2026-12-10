// SPDX-License-Identifier: AGPL-3.0-only
// The quiz page. Original to this project, except that its choices mirror the fields D20 Bench's models fill in.

const DATA = JSON.parse(document.getElementById("data").textContent)
const QUESTIONS = DATA.questions
const CATEGORIES = [...new Set(QUESTIONS.map((q) => q.category))].sort()
const TARGET_SECONDS = 40
const app = document.getElementById("app")

const TYPES = [["skill", "Skill check"], ["save", "Saving throw"], ["attack", "Weapon attack"], ["spell", "Cast a spell"], ["feature", "Class feature"], ["action", "Combat action"], ["allow", "No roll: it just happens"], ["deny", "Not allowed"]]
const SKILLS = ["Acrobatics", "Animal Handling", "Arcana", "Athletics", "Deception", "History", "Insight", "Intimidation", "Investigation", "Medicine", "Nature", "Perception", "Performance", "Persuasion", "Religion", "Sleight of Hand", "Stealth", "Survival"].map((s) => [s.toLowerCase().replaceAll(" ", "-"), s])
const SAVES = ["Strength", "Dexterity", "Constitution", "Intelligence", "Wisdom", "Charisma"].map((s) => [s.toLowerCase(), s])
const ACTIONS = [["dash", "Dash"], ["disengage", "Disengage"], ["dodge", "Dodge"], ["help", "Help"], ["hide", "Hide"], ["unarmed-grapple", "Grapple"], ["unarmed-shove-push", "Shove"], ["short-rest", "Rest"]]
const LADDER_NAMES = [[5, "Very easy"], [10, "Easy"], [15, "Medium"], [20, "Hard"], [25, "Very hard"], [30, "Nearly impossible"]]
const MODES = [["normal", "Normal"], ["advantage", "Advantage"], ["disadvantage", "Disadvantage"]]
const COVERS = [["none", "No cover"], ["half", "Half"], ["three-quarters", "Three-quarters"]]
const STAKES = [["none", "Nothing but the story"], ["failure:damage", "Failing hurts the hero"], ["failure:condition", "Failing gives the hero a condition"], ["success:damage", "Succeeding hurts someone"], ["success:end-condition", "Succeeding ends a condition"]]
const isCheck = (a) => a.type === "skill" || a.type === "save"
const takesTargets = (a) => ["attack", "spell", "feature"].includes(a.type)

// ---- small helpers -------------------------------------------------------------------------------------------------
function el(tag, props = {}, ...children) {
  const node = document.createElement(tag)
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === false) continue
    if (key === "class") node.className = value
    else if (key.startsWith("on")) node.addEventListener(key.slice(2), value)
    else node.setAttribute(key, value === true ? "" : value)
  }
  node.append(...children.flat().filter((c) => c !== undefined && c !== null && c !== false))
  return node
}
const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`
const pct = (n, total) => Math.round((n / total) * 100)
const listed = (entries) => entries.map((e) => [e.id, e.label])

// ---- state ---------------------------------------------------------------------------------------------------------
let at = 0
let answers = []
let answer = {}
let started = 0
let ticking
const blankAnswer = () => ({ type: undefined, id: undefined, targets: [], cover: "none", extra: "none", bonus: "none", dc: undefined, mode: "normal", stakes: undefined })

function show(...nodes) {
  app.replaceChildren(...nodes.flat())
  window.scrollTo(0, 0)
  app.querySelector("[data-focus]")?.focus({ preventScroll: true })
}

// ---- start ---------------------------------------------------------------------------------------------------------
function startScreen() {
  show(
    el("h1", { tabindex: "-1" }, "Human vs. AI Game Master"),
    el("p", {}, `You're the game master. A player tells you what their hero does, and you make the call: is it a roll, which one, how hard, or not allowed at all?`),
    el("p", {}, `There are ${QUESTIONS.length} rulings from D20 Bench, a test that scores AI models as 5E game masters. At the end, you'll see how you did against ${DATA.models.length} of them. It takes about 10 minutes.`),
    el("ul", {}, el("li", {}, "Some turns have two parts, an action and a Bonus Action. Rule on both."), el("li", {}, "Every part has to be right to score, just as it is for the models."), el("li", {}, "The rules are 5E as of 2024 (SRD 5.2.1). If you get stuck, go with what you'd do at your own table.")),
    el("button", { class: "primary", type: "button", onclick: begin }, "Start")
  )
}
function begin() { at = 0; answers = []; ask() }

// ---- a question ----------------------------------------------------------------------------------------------------
function ask() {
  answer = blankAnswer()
  started = Date.now()
  const q = QUESTIONS[at]
  const time = el("span", {}, "0:00")
  clearInterval(ticking)
  ticking = setInterval(() => { time.textContent = clock((Date.now() - started) / 1000) }, 500)
  show(
    el("div", { class: "top" }, el("span", { tabindex: "-1", "data-focus": true }, `Ruling ${at + 1} of ${QUESTIONS.length}`), el("span", { "aria-hidden": "true" }, time, ` (aim for ${clock(TARGET_SECONDS)})`)),
    el("div", { class: "progress" }, el("i", { style: `width:${pct(at, QUESTIONS.length)}%` })),
    el("p", {}, q.scene),
    el("div", { class: "card" }, el("strong", {}, q.card.title), el("ul", {}, q.card.lines.map((line) => el("li", {}, line)))),
    el("blockquote", {}, el("span", {}, "The player says"), q.action),
    el("div", { id: "form" })
  )
  renderForm()
}

function group(label, hint, options, chosen, pick, extraClass = "") {
  return el("fieldset", {}, el("legend", {}, label, hint ? el("small", {}, hint) : undefined),
    el("div", { class: `chips ${extraClass}` }, options.map(([id, text]) => {
      const on = Array.isArray(chosen) ? chosen.includes(id) : chosen === id
      return el("button", { type: "button", class: "chip", "aria-pressed": String(on), "data-group": label, "data-id": id, onclick: () => { pick(id); renderForm([label, id]) } }, text)
    })))
}

function chooseTarget(id) {
  if (answer.type === "attack" || id === "nobody" || answer.targets.includes("nobody")) answer.targets = answer.targets.includes(id) ? [] : [id]
  else answer.targets = answer.targets.includes(id) ? answer.targets.filter((t) => t !== id) : [...answer.targets, id]
}

// What is still to be tapped, in words, or nothing when the ruling is whole.
function missing(a, q) {
  if (!a.type) return "Pick a ruling to start."
  if (!["allow", "deny"].includes(a.type) && !a.id) return optionsFor(a, q).length ? `Now pick the ${{ skill: "skill", save: "save", attack: "weapon", spell: "spell", feature: "feature", action: "action" }[a.type]}.` : "Pick another kind of ruling."
  if (takesTargets(a) && !a.targets.length) return "Pick who it's aimed at."
  if (isCheck(a) && a.dc === undefined) return "Set the DC."
  if (isCheck(a) && a.stakes === undefined) return "Say what the roll changes."
}
const optionsFor = (a, q) => ({ skill: SKILLS, save: SAVES, action: ACTIONS, attack: listed(q.menu.weapons), spell: listed(q.menu.spells), feature: listed(q.menu.features) })[a.type] ?? []

function renderForm(focus) {
  const q = QUESTIONS[at]
  const form = document.getElementById("form")
  const a = answer
  const parts = [group("Your ruling on the action", "", TYPES, a.type, (id) => { if (id !== a.type) answer = { ...blankAnswer(), type: id, bonus: a.bonus } }, "types")]
  const options = optionsFor(a, q)
  if (options.length) parts.push(group({ skill: "Which skill?", save: "Which save?", attack: "Which weapon?", spell: "Which spell?", feature: "Which feature?", action: "Which action?" }[a.type], "", options, a.id, (id) => { answer.id = id }, a.type === "skill" ? "tight" : ""))
  else if (a.type && !["allow", "deny"].includes(a.type)) parts.push(el("p", { class: "soft" }, `This hero has no ${a.type === "spell" ? "spells" : "class features"} to use as an action.`))
  if (takesTargets(a) && options.length) {
    const who = a.type === "attack" ? q.present : [...(q.present.some(([id]) => id === "self") ? [] : [["self", "The hero"]]), ...q.present, ["nobody", "No one in particular"]]
    parts.push(group("Aimed at whom?", a.type === "attack" ? "" : "Pick everyone it's aimed at.", who, a.targets, chooseTarget))
  }
  if (a.type === "attack") {
    parts.push(group("Does the target have cover?", "", COVERS, a.cover, (id) => { answer.cover = id }))
    if (q.menu.extras.length) parts.push(group("Does the attack use anything extra?", "", [["none", "No"], ...listed(q.menu.extras)], a.extra, (id) => { answer.extra = id }))
  }
  if (isCheck(a)) {
    const out = el("output", { for: "dc" }, a.dc ?? "–")
    const set = (dc) => { answer.dc = dc; out.textContent = dc; markLadder(); updateButton() }
    const slider = el("input", { type: "range", id: "dc", min: 5, max: 30, step: 1, value: a.dc ?? 5, "aria-label": "Difficulty Class", oninput: (e) => set(Number(e.target.value)), onclick: (e) => set(Number(e.target.value)) })
    const steps = LADDER_NAMES.map(([dc, name]) => el("button", { type: "button", class: "chip", onclick: () => { slider.value = dc; set(dc) } }, `${name} ${dc}`))
    const markLadder = () => steps.forEach((b, i) => b.setAttribute("aria-pressed", String(LADDER_NAMES[i][0] === answer.dc)))
    markLadder()
    parts.push(el("fieldset", {}, el("legend", {}, "How hard is it?", el("small", {}, "Slide, or tap a step.")), el("div", { class: "dc" }, slider, out), el("div", { class: "chips tight" }, steps)))
    parts.push(group("How do they roll?", "", MODES, a.mode, (id) => { answer.mode = id }))
    parts.push(group("What else does the roll change?", "Beyond getting what they wanted, or not.", STAKES, a.stakes, (id) => { answer.stakes = id }))
  }
  if (a.type) parts.push(group("Do they also get a Bonus Action?", "Only for a second thing in the same turn.", [["none", "No"], ...listed(q.menu.bonus)], a.bonus, (id) => { answer.bonus = id }))
  parts.push(el("button", { class: "primary", type: "button", id: "lock", onclick: lockIn }, at === QUESTIONS.length - 1 ? "Lock it in and see results" : "Lock it in"), el("p", { id: "need", class: "small soft", "aria-live": "polite" }))
  form.replaceChildren(...parts)
  updateButton()
  if (focus) [...form.querySelectorAll(".chip")].find((b) => b.dataset.group === focus[0] && b.dataset.id === focus[1])?.focus({ preventScroll: true })
}

function updateButton() {
  const need = missing(answer, QUESTIONS[at])
  document.getElementById("lock").disabled = !!need
  document.getElementById("need").textContent = need ?? ""
}

function lockIn() {
  const q = QUESTIONS[at]
  if (missing(answer, q)) return
  const given = { ...answer, targets: answer.targets.filter((t) => t !== "nobody") }
  answers.push({ given, seconds: (Date.now() - started) / 1000, ...grade(q.key, given, q) })
  at++
  if (at < QUESTIONS.length) ask()
  else { clearInterval(ticking); results() }
}

// ---- results -------------------------------------------------------------------------------------------------------
const labelIn = (options, id) => options.find(([i]) => i === id)?.[1] ?? id
const decap = (s) => s.charAt(0).toLowerCase() + s.slice(1)
/** A person's answer in a sentence. */
function inWords(a, q) {
  const thing = labelIn(optionsFor(a, q), a.id)
  const who = a.targets.map((t) => (t === "self" ? "the hero" : decap(labelIn(q.present, t).replace(/ \(.*/, "")))).join(" and ")
  let text = { allow: "No roll, it just happens", deny: "Not allowed" }[a.type] ?? thing
  if (a.type === "save") text += " save"
  if (a.type === "attack") text = `${thing} attack`
  if (takesTargets(a) && who) text += ` on ${who}`
  if (a.type === "attack" && a.cover !== "none") text += `, ${a.cover === "half" ? "half" : "three-quarters"} cover`
  if (a.type === "attack" && a.extra !== "none") text += `, with ${labelIn(listed(q.menu.extras), a.extra)}`
  if (isCheck(a)) text += `, DC ${a.dc}${a.mode !== "normal" ? ` with ${labelIn(MODES, a.mode)}` : ""}${a.stakes !== "none" ? `. ${labelIn(STAKES, a.stakes)}` : ""}`
  if (a.bonus !== "none") text += `. Bonus Action: ${labelIn(listed(q.menu.bonus), a.bonus)}`
  return `${text}.`
}
const bar = (name, value, you) => el("li", { class: you ? "bar you" : "bar" }, el("b", {}, name), el("div", { class: "track" }, el("i", { style: `width:${value}%` })), el("span", {}, `${value}%`))

function results() {
  const right = answers.filter((a) => a.pass).length
  const mine = pct(right, QUESTIONS.length)
  const runs = QUESTIONS.length * 3
  const models = DATA.models.map((m) => ({ ...m, here: pct(Object.values(m.runs).reduce((n, r) => n + r, 0), runs), overall: pct(m.all.passed, m.all.runs) })).sort((a, b) => b.here - a.here || a.name.localeCompare(b.name))
  const beaten = models.filter((m) => m.here < mine).length
  const tied = models.filter((m) => m.here === mine).length
  const line = beaten === models.length ? `You beat all ${models.length} models.` : beaten + tied === 0 ? `All ${models.length} models beat you this time.` : `You beat ${beaten} of ${models.length} models${tied ? ` and tied ${tied}` : ""}.`
  const rows = [...models.map((m) => ({ name: m.name, value: m.here })), { name: "You", value: mine, you: true }].sort((a, b) => b.value - a.value || (a.you ? -1 : b.you ? 1 : 0))
  const total = answers.reduce((n, a) => n + a.seconds, 0)
  show(
    el("h1", { tabindex: "-1", "data-focus": true }, "Your score"),
    el("p", { class: "score", id: "score" }, `${mine}%`),
    el("p", { id: "summary" }, `${right} of ${QUESTIONS.length} rulings right, in ${clock(total)}. ${line}`),

    el("h2", {}, "You and the models"),
    el("ul", { class: "bars", id: "chart" }, rows.map((r) => bar(r.name, r.value, r.you))),
    el("p", { class: "small soft" }, `Model bars are D20 Bench's published results on these same ${QUESTIONS.length} rulings: the share of ${runs} runs (3 each) ruled right. Released ${DATA.release.at.slice(0, 10)}.`),
    el("details", {}, el("summary", {}, "Model scores on all 48 of the bench's rulings"), el("ul", {}, [...models].sort((a, b) => b.overall - a.overall).map((m) => el("li", {}, `${m.name}: ${m.overall}%`)))),

    el("h2", {}, "By category"),
    el("ul", { class: "bars", id: "categories" }, CATEGORIES.map((name) => {
      const here = QUESTIONS.map((q, i) => (q.category === name ? answers[i].pass : undefined)).filter((p) => p !== undefined)
      const got = here.filter(Boolean).length
      const row = bar(name, pct(got, here.length), true)
      row.querySelector("b").append(el("span", { class: "small soft", style: "display:block;text-align:left;font-weight:400" }, `${got} of ${here.length}`))
      row.className = "bar"
      row.querySelector("i").style.background = "var(--accent)"
      return row
    })),

    el("h2", {}, "How fair is this?"),
    el("p", {}, "It's a loose comparison. You saw a short summary of each hero. The models get the full sheet, the encounter and the GM's notes. The bench also runs whole adventures, which aren't part of this."),
    el("p", {}, `You got some slack on DCs: anything within ${DC_TOLERANCE} of an accepted number counts, while models have to match exactly. In return, the bench's game engine tidies up some of the models' answers before they're graded (it adds Disadvantage, picks spell slots and drops illegal parts), and you did that yourself.`),
    el("button", { class: "primary", type: "button", onclick: begin }, "Play again"),

    el("h2", {}, "Every ruling"),
    QUESTIONS.map((q, i) => {
      const a = answers[i]
      const steady = DATA.models.filter((m) => m.runs[q.id] === 3).length
      const free = q.key.checks.includes("none") && !q.key.ruling && a.pass && a.given.type === "allow"
      return el("section", { class: "review" },
        el("h3", {}, el("span", { class: `mark ${a.pass ? "pass" : "fail"}` }, a.pass ? "✓ Right" : "✗ Wrong"), ` ${i + 1}. ${q.category}`),
        el("blockquote", {}, q.action),
        el("p", {}, el("strong", {}, "You said: "), inWords(a.given, q)),
        el("p", {}, el("strong", {}, "The bench wants: "), q.expected),
        el("p", {}, q.why),
        free ? el("p", { class: "soft" }, "The bench only checks that you didn't call for a roll, so you get the point even though it isn't allowed.") : undefined,
        el("p", { class: "small soft" }, steady === DATA.models.length ? "Every model got this right on every run. " : `${steady} of ${DATA.models.length} models got this right on every run. `, el("a", { href: `https://d20bench.com/tests/${q.id}` }, "See it on D20 Bench")),
        el("details", {}, el("summary", {}, "Answer key from the source"), el("code", {}, `${q.id}: ${JSON.stringify(q.key)}`), a.pass ? undefined : el("p", {}, `Marked wrong for: ${a.faults.join("; ")}.`)))
    })
  )
}

document.getElementById("source-link").append(SOURCE_URL ? el("a", { href: SOURCE_URL }, "This page's source") : "This page's source: [link to come before this goes online].")
startScreen()
