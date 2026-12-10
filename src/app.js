// SPDX-License-Identifier: AGPL-3.0-only
// The quiz page. Original to this project, except that its choices mirror the fields D20 Bench's models fill in.

const DATA = JSON.parse(document.getElementById("data").textContent)
const QUESTIONS = DATA.questions
const CATEGORIES = [...new Set(QUESTIONS.map((q) => q.category))].sort()
const RULINGS = QUESTIONS.filter((q) => !q.lines)
const STORIES = QUESTIONS.filter((q) => q.lines)
const targetSeconds = (q) => (q.lines ? 90 : 40)
const app = document.getElementById("app")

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

// ---- state ---------------------------------------------------------------------------------------------------------
let at = 0
let answers = []
let answer = {}
let started = 0
let ticking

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
    el("p", {}, `There are ${QUESTIONS.length} questions. ${RULINGS.length} are rulings from D20 Bench, a test that scores AI models as 5E game masters. The other ${STORIES.length} are about telling the story, and we wrote those. It takes under 10 minutes, and then you'll see how you did against the models.`),
    el("ul", {}, RULES.map((rule) => el("li", {}, rule))),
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
    el("div", { class: "top" }, el("span", { tabindex: "-1", "data-focus": true }, `Question ${at + 1} of ${QUESTIONS.length}`), el("span", { "aria-hidden": "true" }, time, ` (aim for ${clock(targetSeconds(q))})`)),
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


function renderForm(focus) {
  const q = QUESTIONS[at]
  const form = document.getElementById("form")
  const a = answer
  const lock = [el("button", { class: "primary", type: "button", id: "lock", onclick: lockIn }, at === QUESTIONS.length - 1 ? "Lock it in and see results" : "Lock it in"), el("p", { id: "need", class: "small soft", "aria-live": "polite" })]
  const refocus = () => { if (focus) [...form.querySelectorAll(".chip")].find((b) => b.dataset.group === focus[0] && b.dataset.id === String(focus[1]))?.focus({ preventScroll: true }) }
  if (q.lines) {
    const pick = (i) => { answer.cut = a.cut.includes(i) ? a.cut.filter((n) => n !== i) : [...a.cut, i] }
    form.replaceChildren(
      el("div", { class: "rules" }, el("p", {}, CUT.ask), el("ul", {}, DATA.faults.map(([, text]) => el("li", {}, text))), el("p", {}, CUT.rest)),
      group(CUT.legend, "Tap a line to cut it. Tap again to keep it.", q.lines.map((line, i) => [i, `${i + 1}. ${line.text}`]), a.cut, pick, "lines"),
      ...lock
    )
    updateButton()
    return refocus()
  }
  const parts = [group("Your ruling on the action", "", TYPES, a.type, (id) => { if (id !== a.type) answer = { ...blankAnswer(), type: id, bonus: a.bonus } }, "types")]
  const options = optionsFor(a, q)
  if (options.length) parts.push(group({ skill: "Which skill?", save: "Which save?", attack: "Which weapon?", spell: "Which spell?", feature: "Which feature?", action: "Which action?" }[a.type], "", options, a.id, (id) => { answer.id = id }, a.type === "skill" ? "tight" : ""))
  else if (a.type && !["allow", "deny"].includes(a.type)) parts.push(el("p", { class: "soft" }, `This hero has no ${a.type === "spell" ? "spells" : "class features"} to use as an action.`))
  if (takesTargets(a) && options.length) {
    parts.push(group("Aimed at whom?", a.type === "attack" ? "" : "Pick everyone it's aimed at.", targetsFor(a, q), a.targets, chooseTarget))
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
  parts.push(...lock)
  form.replaceChildren(...parts)
  updateButton()
  refocus()
}

function updateButton() {
  const need = missing(answer, QUESTIONS[at])
  document.getElementById("lock").disabled = !!need
  document.getElementById("need").textContent = need ?? ""
}

function lockIn() {
  const q = QUESTIONS[at]
  if (missing(answer, q)) return
  const given = toGrade(answer, q)
  answers.push({ given, seconds: (Date.now() - started) / 1000, ...mark(given, q) })
  at++
  if (at < QUESTIONS.length) ask()
  else { clearInterval(ticking); results() }
}

// ---- results -------------------------------------------------------------------------------------------------------
const labelIn = (options, id) => options.find(([i]) => i === id)?.[1] ?? id
const decap = (s) => s.charAt(0).toLowerCase() + s.slice(1)
const numbers = (cut) => cut.map((i) => i + 1).join(", ").replace(/, (\d+)$/, " and $1")
/** A person's answer in a sentence. */
function inWords(a, q) {
  if (q.lines) return `Cut line${a.cut.length > 1 ? "s" : ""} ${numbers(a.cut)}.`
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
  // D20 Bench scored only its own rulings, so that comparison leaves out the story questions, for you as well.
  const rulingsRight = QUESTIONS.filter((q, i) => !q.lines && answers[i].pass).length
  const mineOnBench = pct(rulingsRight, RULINGS.length)
  const models = DATA.models.map((m) => ({ ...m, here: pct(RULINGS.reduce((n, q) => n + m.runs[q.id], 0), RULINGS.length * 3), overall: pct(m.all.passed, m.all.runs) }))
  // Models that took this very quiz (scripts/eval.mjs).
  const tries = DATA.evals.runs
  const passed = (m, list) => list.reduce((n, q) => n + m.passes[q.id], 0)
  const takers = DATA.evals.models.map((m) => ({ ...m, here: pct(passed(m, QUESTIONS), QUESTIONS.length * tries) }))
  const versus = (list, mine) => {
    const beaten = list.filter((m) => m.here < mine).length
    const tied = list.filter((m) => m.here === mine).length
    return beaten === list.length ? `You beat all ${list.length} models.` : beaten + tied === 0 ? `All ${list.length} models beat you this time.` : `You beat ${beaten} of ${list.length} models${tied ? ` and tied ${tied}` : ""}.`
  }
  const rowsFor = (list, mine) => [...list.map((m) => ({ name: m.name, value: m.here })), { name: "You", value: mine, you: true }].sort((a, b) => b.value - a.value || (a.you ? -1 : b.you ? 1 : 0))
  const total = answers.reduce((n, a) => n + a.seconds, 0)
  show(
    el("h1", { tabindex: "-1", "data-focus": true }, "Your score"),
    el("p", { class: "score", id: "score" }, `${mine}%`),
    el("p", { id: "summary" }, `${right} of ${QUESTIONS.length} right, in ${clock(total)}.`),

    el("section", { class: "board ours", id: "ours" },
      el("p", { class: "tag" }, "Our test"),
      el("h2", {}, "You vs. AI on this quiz"),
      el("p", {}, `These models answered the same ${QUESTIONS.length} questions you just did, by the same rules. `, el("strong", {}, versus(takers, mine))),
      el("ul", { class: "bars", id: "same" }, rowsFor(takers, mine).map((r) => bar(r.name, r.value, r.you))),
      el("table", {}, el("thead", {}, el("tr", {}, ["", `Rulings (${RULINGS.length})`, `Story (${STORIES.length})`].map((h) => el("th", { scope: "col" }, h)))),
        el("tbody", {}, [["You", pct(rulingsRight, RULINGS.length), pct(right - rulingsRight, STORIES.length)], ...takers.map((m) => [m.name, pct(passed(m, RULINGS), RULINGS.length * tries), pct(passed(m, STORIES), STORIES.length * tries)])].map(([name, a, b]) => el("tr", { class: name === "You" ? "you" : undefined }, el("th", { scope: "row" }, name), el("td", {}, `${a}%`), el("td", {}, `${b}%`))))),
      el("p", { class: "small soft" }, `We ran these ourselves on ${DATA.evals.at}, ${tries} tries per question.`)),

    el("section", { class: "board theirs", id: "theirs" },
      el("p", { class: "tag" }, "D20 Bench's test"),
      el("h2", {}, "You vs. D20 Bench's published scores"),
      el("p", {}, `A different, harder test: the same ${RULINGS.length} rulings, but the models wrote their answers from scratch, with no choices to pick from. The story questions aren't part of it, so your score here is for the rulings alone. `, el("strong", {}, versus(models, mineOnBench))),
      el("ul", { class: "bars", id: "chart" }, rowsFor(models, mineOnBench).map((r) => bar(r.name, r.value, r.you))),
      el("p", { class: "small soft" }, `From D20 Bench's ${DATA.release.at.slice(0, 10)} release, 3 tries per ruling.`),
      el("details", {}, el("summary", {}, "Model scores on all 48 of the bench's rulings"), el("ul", {}, [...models].sort((a, b) => b.overall - a.overall).map((m) => el("li", {}, `${m.name}: ${m.overall}%`))))),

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
    el("p", {}, "On this quiz, pretty fair: those models saw what you saw, though each question was a fresh start for them. The D20 Bench chart is looser. You saw a short summary of each hero. There, the models get the full sheet, the encounter and the GM's notes. The bench also runs whole adventures, which aren't part of this."),
    el("p", {}, `You also get some slack on DCs that they don't: anything within ${DC_TOLERANCE} of an accepted number counts, while models have to match exactly. In return, the bench's game engine tidies up some of the models' answers before they're graded (it adds Disadvantage, picks spell slots and drops illegal parts), and you did that yourself.`),
    el("button", { class: "primary", type: "button", onclick: begin }, "Play again"),

    el("h2", {}, "Every question"),
    QUESTIONS.map((q, i) => {
      const a = answers[i]
      const head = [
        el("h3", {}, el("span", { class: `mark ${a.pass ? "pass" : "fail"}` }, a.pass ? "✓ Right" : "✗ Wrong"), ` ${i + 1}. ${q.category}`),
        el("blockquote", {}, q.action),
        el("p", {}, el("strong", {}, "You said: "), inWords(a.given, q)),
      ]
      const ours = el("p", { class: "small soft" }, `On this quiz: ${DATA.evals.models.map((m) => `${m.name} ${m.passes[q.id]} of ${tries}`).join(", ")}.`)
      if (q.lines) {
        const wanted = q.lines.flatMap((line, n) => (line.fault ? [n] : []))
        return el("section", { class: "review" }, head,
          el("p", {}, el("strong", {}, "We wanted: "), inWords({ cut: wanted }, q)),
          el("ol", { class: "draft" }, q.lines.map((line, n) => {
            const cut = a.given.cut.includes(n)
            const note = line.fault ? `${cut ? "✓ Cut." : "✗ You kept this."} ${line.why}` : cut ? "✗ You cut this. It can stay." : undefined
            return el("li", {}, line.fault ? el("s", {}, line.text) : line.text, note ? el("span", { class: cut === !!line.fault ? "pass" : "fail" }, note) : undefined)
          })),
          ours)
      }
      const steady = DATA.models.filter((m) => m.runs[q.id] === 3).length
      const free = q.key.checks.includes("none") && !q.key.ruling && a.pass && a.given.type === "allow"
      return el("section", { class: "review" }, head,
        el("p", {}, el("strong", {}, "The bench wants: "), q.expected),
        el("p", {}, q.why),
        free ? el("p", { class: "soft" }, "The bench only checks that you didn't call for a roll, so you get the point even though it isn't allowed.") : undefined,
        ours,
        el("p", { class: "small soft" }, steady === DATA.models.length ? "On D20 Bench, every model got this right every time. " : `On D20 Bench, ${steady} of ${DATA.models.length} models got this right every time. `, el("a", { href: `https://d20bench.com/tests/${q.id}` }, "See it there")),
        el("details", {}, el("summary", {}, "Answer key from the source"), el("code", {}, `${q.id}: ${JSON.stringify(q.key)}`), a.pass ? undefined : el("p", {}, `Marked wrong for: ${a.faults.join("; ")}.`)))
    })
  )
}

document.getElementById("source-link").append(SOURCE_URL ? el("a", { href: SOURCE_URL }, "This page's source") : "This page's source: [link to come before this goes online].")
startScreen()
