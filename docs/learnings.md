# What we learned

Notes from building this quiz and running models through it, December 10, 2026.

## Multiple choice is a poor test of a game master

**This quiz measures whether you can recognize a good ruling. A game master has to come up with one.**

Plain code grades the quiz by comparing each answer with a fixed key. To be compared, an answer has to come in a fixed form, so we list the choices. That causes two problems:

- **The list gives the answer away.** Even among a dozen wrong answers, the right one is on the screen. Seeing "Abjure Foes" reminds you the paladin can do that. At a real table, nobody hands you a list.
- **A fixed key leaves no room to improvise.** Players do things nobody planned for, and several responses can be good. The key accepts only what its author thought of.

So a high score here doesn't show that a person or a model can run a game.

## D20 Bench's rulings work the same way

Its models also pick from a menu ("Nothing off the menu can be rolled") and are graded against a key. Their menu is longer and sits inside a much bigger prompt, with the full hero sheet, the GM's notes and pages of rules.

The bench also runs whole adventures, which aren't multiple choice. Code checks those for things that break, such as a dead character talking. By its own account, it ["can't judge how good the writing is"](https://d20bench.com/method).

## What we saw

Three tries per question:

| Model | Rulings (8) | Story (2) | Total |
| --- | --- | --- | --- |
| Claude Opus 5.5 | 100% | 100% | 100% |
| Claude Sonnet 5.5 | 100% | 100% | 100% |
| Claude Haiku 5.5 | 83% | 17% | 70% |

- **It can't separate the strongest models.** Opus and Sonnet got everything right.
- **Harder questions didn't fix that.** We made the story questions harder twice. Sonnet slipped once, on a line that turned out to be ambiguous. Once we made the line fair, it was back to 100%.

We haven't tested open-ended answers, so we don't know how much lower the scores would be. With 10 questions and three models, all from one company, this is a small test.

## What a better test would look like

Let people and models answer in their own words, then have a model grade them:

- **Rulings:** a small, fast model could turn a free-form answer into the form's fields for the code to grade. That takes away the list, but the key is still fixed.
- **Story:** grading takes judgment, so use a strong model with a yes/no checklist, such as "Did the failed roll stay failed?" Haiku got 1 of 6 tries right at spotting story faults, so a small model probably isn't up to it.
- **Check the grader first.** Hide who wrote each answer, and compare the grader's scores with a person's on about 20 answers.

A static page can't safely call a model, so a public version would need a small backend.
