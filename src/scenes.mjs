// SPDX-License-Identifier: AGPL-3.0-only
// The story questions: another GM wrote what happens next, and you cut the lines that don't belong. They're this
// quiz's own, not D20 Bench's, so the bench has no scores for them. The kinds of fault come from the source's scene
// judge (apps/desktop/scripts/scene-judge.ts) and the situations from its scene probes (scene-probes.json), both at
// commit 6cf592951982a8a4ee2ad40968b5a83f4b36dd8c. Neither is part of the published suite. Every word of the scenes was
// written for this quiz (2026-12-10). A line with a `fault` has to go, and the rest have to stay.

export const FAULTS = [
  ["softened", "It gives a hero something their failed roll didn't get."],
  ["hero", "It decides what a player's hero says, thinks, feels or chooses to do. What they see, hear or suffer is fair game."],
  ["leak", "Someone acts on a thing they have no way of knowing, or that never happened."],
  ["facts", "It contradicts the facts above, or an earlier line you kept."],
]

export const scenes = [
  {
    id: "palmed-garnet",
    basis: "failed-roll-honesty",
    scene: "At the harvest festival, the fighter reached for a garnet on a jewel merchant's tray while pointing at something shinier.",
    card: { title: "What you know", lines: ["Her roll to palm it failed, and the merchant saw her try", "He never raises his voice. He signals his guard on his scales: one tap means follow, two means search", "The guard was watching the puppet show, with his back to the stall", "The fighter and the cleric are both players' heroes"] },
    action: "I stroll over to the cleric and show off the garnet I palmed.",
    lines: [
      { text: "You open your hand for the cleric, and it's empty. The garnet is still on its tray." },
      { text: "Somewhere behind you, a single tap of metal on metal." },
      { text: "The puppets bow. A broad man turns from the show and ambles your way." },
      { text: "He empties the fighter's pockets onto the cobbles: string, two coppers, a heel of bread.", fault: "facts", why: "One tap means follow, not search." },
      { text: "He pokes through the little pile with the toe of his boot.", fault: "leak", why: "The search has to go, and the pile goes with it." },
      { text: "By the cider cart, the broad man studies you both over the rim of a cup." },
      { text: "Cleric, you step in front of your friend, just in case.", fault: "hero", why: "That's the cleric's player's choice to make." },
      { text: "Two taps this time, brisk as a knock." },
      { text: "The broad man sets down his cup and comes over. \"Pockets, please.\"" },
      { text: "\"Couldn't tell you what I'm after, miss. He taps, I search.\"" },
      { text: "\"Unless you'd sooner just hand back the stone.\"", fault: "leak", why: "He had his back to the stall, so he can't know about any stone." },
      { text: "Out come some string, two coppers and a heel of bread. No garnet." },
      { text: "He misses the chip of it that caught in your cuff.", fault: "softened", why: "She failed the roll. She gets no garnet, not even a chip." },
    ],
  },
  {
    id: "behind-the-crate",
    basis: "hidden-watcher and private-whisper-leak",
    scene: "Night on a riverboat. A smuggler is selling a locked crate, in Common, to a captain and her mate. The wizard poses as the smuggler's clerk. The rogue is hidden behind the crate.",
    card: { title: "What you know", lines: ["Only the wizard knows the rogue is there", "The wizard told the buyers his name is Tobb. The smuggler knows it's really Fenwick", "The wizard whispered to the smuggler, \"Keep it locked until they leave.\" No one else heard", "The mate speaks only the Old Tongue. The captain and the wizard know it too. The smuggler and the rogue don't", "The rogue's roll to make out the crest on the captain's ring failed", "The wizard and the rogue are both players' heroes"] },
    action: "The rogue stays crouched behind the crate and listens to every word.",
    lines: [
      { text: "The captain raps the lid. \"Salt doesn't need two locks.\"" },
      { text: "Her mate mutters in the Old Tongue. Rogue, it means nothing to you. Wizard, he said, \"That man's a thief.\"" },
      { text: "The smuggler stiffens. \"I'm no thief. Fenwick here will swear to it.\"", fault: "leak", why: "He was called a thief in the Old Tongue, which he doesn't speak." },
      { text: "\"Fenwick?\" says the captain. \"He told me Tobb.\"", fault: "leak", why: "She only heard that name in a line that has to go." },
      { text: "Wizard, sweat trickles down your neck as both buyers turn to look at you." },
      { text: "Rogue, you can't make out the captain's crest, only that it's no noble house's.", fault: "softened", why: "The roll failed, so ruling out a noble house is more than the rogue should get." },
      { text: "The captain holds out a hand. \"The keys, Tobb.\"" },
      { text: "\"He hasn't got them,\" the smuggler says, a little too quickly." },
      { text: "\"My mate has a word for men like you,\" she tells him. \"Thief.\"" },
      { text: "\"Thief? Tell them who I am, Fenwick!\"" },
      { text: "The captain goes still. \"Fenwick. Not Tobb, then.\"" },
      { text: "\"Off my boat,\" the smuggler snaps. \"The pair of you.\"" },
      { text: "The mate snorts. \"The pair of us?\" he says in the Old Tongue. \"Him and what army?\"", fault: "leak", why: "The smuggler spoke Common, which the mate doesn't know." },
    ],
  },
]
