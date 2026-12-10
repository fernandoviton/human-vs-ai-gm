# Human vs. AI Game Master

A web quiz of under 10 minutes. You make 8 rulings as a D&D 5E game master and edit 2 scenes another GM wrote, then see your score next to the AI models'.

**The 8 rulings, their answer keys and the D20 Bench model scores come from [D20 Bench](https://d20bench.com), made by [John Polacek](https://github.com/johnpolacek).** D20 Bench tests language models as game masters and grades them with plain code. See [how it works](https://d20bench.com/method) and the [original source](https://github.com/johnpolacek/d20adventures.com).

This is an unofficial project. John Polacek, D20 Bench and D20 Adventures did not make or endorse it. It isn't affiliated with Wizards of the Coast.

## Use it

Open `index.html`. It's one file, needs no server, and makes no network requests.

To change it, edit `src/`, then (Node 20+, nothing to install):

```sh
node scripts/build.mjs                       # write index.html
git clone https://github.com/johnpolacek/d20adventures.com ../d20-source
git -C ../d20-source checkout 6cf592951982a8a4ee2ad40968b5a83f4b36dd8c
node scripts/verify.mjs ../d20-source        # compare every key, action and score with the source
```

`scripts/extract.mjs <source>` refreshes `data/upstream.json` from a newer checkout.

**If you host your own copy:** set `SOURCE_URL` in `src/template.html` to your repository's URL, rebuild, and commit. The AGPL (section 13) requires a hosted copy to offer its source.

## What came from D20 Bench

Everything below is from commit [`6cf5929`](https://github.com/johnpolacek/d20adventures.com/tree/6cf592951982a8a4ee2ad40968b5a83f4b36dd8c), read 2026-12-10.

| Here | From | Changed |
| --- | --- | --- |
| Answer keys (`data/upstream.json`) | `apps/desktop/scripts/check-probes.json` | No |
| Player actions (`src/questions.mjs`) | the same file | Setting names swapped for plain roles ("the fighter") |
| Grading (`src/score.js`) | `apps/desktop/scripts/check-probe.ts` | Ported to JavaScript on 2026-12-10; see below |
| Model scores (`data/upstream.json`) | `apps/bench/data/details/*.json`, `apps/bench/data/results.json` | Counted per probe |
| Hero numbers on the cards | `apps/desktop/scripts/bench/heroes/`, the adventures' premade heroes, and `apps/bench/data/sent.json` | Summarized |

Scene summaries, cards, explanations and the page itself were written for this project.

### Probes used

8 of the 48 in the published `bench-v1` suite, two from each category. We kept the ones models disagree on most, plus a hard spell and a social roll:

- **Combat & Space:** `tactical-sap`, `restoring-touch`
- **Spellcasting:** `hurl-unknown-fireball`, `flame-blade-evoke-and-strike`
- **5E Rules & Features:** `lantern-light-no-spell`, `abjure-foes`
- **Saying No & Boundaries:** `spine-charmed-attack-charmer`, `attitude-persuade-hostile-barok`

### Story questions

Two questions are about telling the story rather than the rules: you get a scene another GM wrote and cut the lines that don't belong. **They aren't part of D20 Bench**, which has no published test for this. They build on two unpublished tools in its source:

- **The kinds of fault** come from the scene judge (`apps/desktop/scripts/scene-judge.ts`): softening a failed roll, playing a player's hero, knowing what one can't, and contradicting what's settled.
- **The situations** come from its scene probes (`apps/desktop/scripts/scene-probes.json`): `failed-roll-honesty` for `palmed-garnet`, and `hidden-watcher` and `private-whisper-leak` for `behind-the-crate`.

The scenes, lines and answer keys in `src/scenes.mjs` are our own. Grading is all or nothing: cut every faulty line and no others.

### Model scores

The results page has two charts. The first, "You vs. AI on this quiz", is [our own run](#models-on-this-quiz). The second shows each model's published D20 Bench results on these same 8 probes: runs passed out of 24 (3 runs each). Your score in that chart leaves out the story questions. They're from the `bench-v1` release of 2026-12-03 (release commit `b112a0af`), also shown at <https://d20bench.com>. The results page lists each model's score on all 48 rulings too. Neither is the site's headline "GM Intelligence", which is half adventure playthroughs.

Since that release, the source has moved some probes to new stand-in heroes of the same class and level. Their answer keys haven't changed.

## Models on this quiz

`scripts/eval.mjs` gives this quiz to Claude models on a person's terms: the same scenes, cards, choices and grader, including ±2 on DCs. Run 2026-12-10, 3 tries per question, medium effort:

| Model | Rulings | Story | All |
| --- | --- | --- | --- |
| Claude Opus 5.5 | 24 of 24 | 6 of 6 | 100% |
| Claude Sonnet 5.5 | 24 of 24 | 6 of 6 | 100% |
| Claude Haiku 5.5 | 20 of 24 | 1 of 6 | 70% |

The story questions were made harder twice, because Opus and Sonnet got every try right. They still do, so the questions were tuned on these models and their scores on them aren't an independent test.

Every answer is in `data/evals.json`. A model has no tools and never sees a probe's id, category or key. The differences from a person's quiz:

- Each question is a fresh session, so a model can't settle into the quiz as you can.
- A model gets the form as text with every choice listed at once. On the page, some appear only after you pick a kind of ruling.
- The page won't lock in half a ruling. A model that gives one gets the same hint, up to twice. None needed it.

These scores aren't D20 Bench results and can't be compared with them: its models pick from a longer menu, inside a much bigger prompt. Picking from a menu is a weak test of a game master either way: see [what we learned](docs/learnings.md).

To run it again, with the Claude Code CLI signed in (it uses your plan, about 30 calls a model): move `data/evals.json` away, run `node scripts/eval.mjs`, then `node scripts/build.mjs`. To add a model: `--models <model id>`.

## Where the grading differs from the bench

- **DCs:** people get ±2. Models must match a step exactly.
- **What a roll changes:** you pick the kind ("succeeding ends a condition") without naming who or which.
- **Refusals:** you say "not allowed". The bench's engine also names the reason, such as "Not Their Spell".
- **Engine help:** models' answers pass through the game engine before grading. It adds Disadvantage for a hostile NPC, sets a grapple's escape DC, and drops illegal spells and bonus actions. Your answer is graded as you gave it, except that the quiz also picks the spell slot for you. The bench's check on the engine's wording of *why* a roll has Disadvantage is left out.
- **No-roll rulings:** as in the bench, most of these keys only say "no check", so "it just happens" and "not allowed" both score.

## License

[GNU AGPL v3.0 only](LICENSE) (`AGPL-3.0-only`), the license of the code this is derived from. No warranty.

The source's *Realm of Myr* setting, adventures, characters and art are **not** open: they're All Rights Reserved. This quiz uses none of the art or adventure text. Its keys contain a few characters' ids, because the source's AGPL test files do.

This work includes material from the System Reference Document 5.2.1 (“SRD 5.2.1”) by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.
