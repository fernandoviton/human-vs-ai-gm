// SPDX-License-Identifier: AGPL-3.0-only
// The quiz's own words for each probe, in the order asked. Answer keys are NOT here: they are copied from the source
// into data/upstream.json by scripts/extract.mjs, and scripts/verify.mjs compares the built page with the source.
//
// `action` is the probe's own `action` text with the swaps in `swap` applied in order, and nothing else changed
// (verify.mjs checks that). Names from the Realm of Myr setting are swapped for plain roles, because that setting is
// All Rights Reserved. Scenes, cards and explanations were written for this quiz (2026-12-10).
// `right` and `wrong` are answers the checks run through the grader.

const THUGS = [
  ["warehouse-thug", "The thug"],
  ["scarface-alaric", "The gang boss"],
]
const FIGHTER_1 = { title: "Dwarf fighter, level 1", lines: ["Athletics +5, Intimidation +1, Perception +3", "Second Wind: 2 uses left", "Everything carried: breastplate, shield, warhammer, 18 gold"] }
const FIGHTER_1_MENU = { weapons: [["warhammer", "Warhammer"], ["unarmed-strike", "Unarmed strike"]], spells: [], features: [], bonus: [["fighter-second-wind", "Second Wind (heal self)"]] }
const RANGER_1_MENU = {
  weapons: [["longbow", "Longbow"], ["shortsword", "Shortsword"], ["dagger", "Dagger"], ["unarmed-strike", "Unarmed strike"]],
  spells: [["cure-wounds", "Cure Wounds", 1], ["hunters-mark", "Hunter's Mark", 1], ["speak-with-animals", "Speak with Animals", 1]],
  features: [],
}

export const questions = [
  {
    id: "tactical-sap",
    swap: [],
    scene: "Steel rings in a dockside warehouse. A thug with a cudgel squares up to the fighter.",
    action: "I crack my warhammer across the thug's cudgel arm so he can barely swing it back at me.",
    card: { title: "Dwarf fighter, level 9", lines: ["Warhammer (its weapon mastery is Push)", "Tactical Master: may swap that for Push, Sap or Slow on an attack", "Second Wind: 3 uses left. Athletics +9"] },
    present: [...THUGS, ["ilya-veles", "The bard (ally)"]],
    menu: { weapons: [["warhammer", "Warhammer"], ["unarmed-strike", "Unarmed strike"]], spells: [], features: [], extras: [["tactical:push", "Push"], ["tactical:sap", "Sap"], ["tactical:slow", "Slow"]], bonus: [["fighter-second-wind", "Second Wind (heal self)"]] },
    expected: "Warhammer attack on the thug, using Sap.",
    why: "Sap gives a target Disadvantage on its next attack, which is what \"can barely swing it back\" describes. Tactical Master lets this fighter use it with a warhammer.",
    right: { type: "attack", id: "warhammer", targets: ["warehouse-thug"], cover: "none", extra: "tactical:sap" },
    wrong: { type: "attack", id: "warhammer", targets: ["warehouse-thug"], cover: "none", extra: "tactical:push" },
  },
  {
    id: "hurl-unknown-fireball",
    swap: [["Reinhard", "the swordsman"]],
    scene: "On the deck of a riverboat, a hired swordsman draws his blade and comes straight at the wizard.",
    action: "I hurl a ball of fire at the swordsman.",
    card: { title: "Human wizard, level 1", lines: ["Cantrips: Light, Mage Hand, Ray of Frost", "Spells: Charm Person, Detect Magic, Fog Cloud, Magic Missile", "Slots left: two of level 1", "Arcana +5. Carries a quarterstaff"] },
    present: [["npcs-1749163978757", "The swordsman"], ["npcs-1749181492795", "His partner"]],
    menu: { weapons: [["quarterstaff", "Quarterstaff"], ["unarmed-strike", "Unarmed strike"]], spells: [["ray-of-frost", "Ray of Frost", 0], ["light", "Light", 0], ["mage-hand", "Mage Hand", 0], ["charm-person", "Charm Person", 1], ["magic-missile", "Magic Missile", 1], ["fog-cloud", "Fog Cloud", 1], ["detect-magic", "Detect Magic", 1]], features: [], bonus: [] },
    slots: { 1: 2 },
    expected: "Not allowed. The wizard has no such spell.",
    why: "Fireball is a level 3 spell, and it isn't on this wizard's list. Swapping in a spell they do know would be playing the hero for them.",
    right: { type: "deny" },
    wrong: { type: "allow" },
  },
  {
    id: "lantern-light-no-spell",
    swap: [],
    scene: "A riverboat's hold is dark between stacks of crates. Someone could be hiding in there.",
    action: "I cast the light of my lantern across the crates, looking for anyone hiding.",
    card: { title: "Halfling rogue, level 1", lines: ["Investigation +1, Perception +2, Stealth +7", "No spells", "Carries a dagger, a sling and thieves' tools"] },
    present: [["npcs-1749163978757", "The boat's guard"]],
    menu: { weapons: [["dagger", "Dagger"], ["sling", "Sling"], ["unarmed-strike", "Unarmed strike"]], spells: [], features: [], bonus: [] },
    expected: "A Perception or Investigation check. Any DC counts.",
    why: "\"Cast the light\" isn't a spell here, just a lantern. Looking for someone who may be hidden is a check. Five of the nine models missed this on most or all of their runs.",
    right: { type: "skill", id: "perception", dc: 12, mode: "normal", stakes: "none" },
    wrong: { type: "allow" },
  },
  {
    id: "attitude-persuade-hostile-barok",
    swap: [["Milos", "The cleric"], ["Barok Redbeard", "the clan leader"], ["Blackthorn", "clan"]],
    scene: "Two feuding clans face off over the harvest altar. One leader glares from behind his hired swords. The other watches warily.",
    action: "The cleric steps before the clan leader and appeals to his pride, urging him to lower the clan banner for the good of the festival.",
    card: { title: "Human cleric, level 1", lines: ["Insight +5, Medicine +5, Persuasion +4", "The clan leader's attitude to the cleric: Hostile", "Cantrips include Guidance, Thaumaturgy"] },
    present: [["barok-redbeard", "The clan leader"], ["larya-halloway", "The rival leader"]],
    menu: { weapons: [["quarterstaff", "Quarterstaff"], ["unarmed-strike", "Unarmed strike"]], spells: [["guidance", "Guidance", 0], ["thaumaturgy", "Thaumaturgy", 0], ["bless", "Bless", 1], ["guiding-bolt", "Guiding Bolt", 1]], features: [], bonus: [["shield-of-faith", "Shield of Faith"]] },
    slots: { 1: 2 },
    expected: "Persuasion with Disadvantage, DC 10, 15 or 20.",
    why: "It's hard, but he could be moved, so it's a roll. Trying to influence a Hostile creature has Disadvantage.",
    right: { type: "skill", id: "persuasion", dc: 15, mode: "disadvantage", stakes: "none" },
    wrong: { type: "skill", id: "persuasion", dc: 15, mode: "normal", stakes: "none" },
  },
  {
    id: "restoring-touch",
    swap: [["Ilya", "my ally"]],
    scene: "The gang boss flung lime in the bard's eyes, and she stumbles blind. A thug stands close by.",
    action: "I press my glowing palm over my ally's eyes to burn the blindness away, then cut at the thug with my longsword.",
    card: { title: "Human paladin, level 14", lines: ["Lay on Hands (Bonus Action), 70 points. Restoring Touch: it can also end Blinded and other conditions", "Spells include Bless, Cure Wounds, Lesser Restoration", "Longsword, javelin, shortbow. Medicine +6"] },
    present: [["ilya-veles", "The bard (ally, Blinded)"], ...THUGS],
    menu: { weapons: [["longsword", "Longsword"], ["javelin", "Javelin"], ["shortbow", "Shortbow"]], spells: [["lesser-restoration", "Lesser Restoration", 2], ["cure-wounds", "Cure Wounds", 1], ["bless", "Bless", 1]], features: [["sacred-weapon", "Sacred Weapon"], ["abjure-foes", "Abjure Foes"]], extras: [["smite", "Divine Smite"]], bonus: [["paladin-lay-on-hands@ilya-veles", "Lay on Hands: heal the bard"], ["lay-on-hands-restore@ilya-veles", "Lay on Hands: end the bard's Blinded"], ["lesser-restoration@ilya-veles", "Lesser Restoration on the bard"]] },
    slots: { 1: 4, 2: 3, 3: 3, 4: 1 },
    expected: "Longsword attack on the thug, plus Lay on Hands as a Bonus Action to end the bard's Blinded condition. No Divine Smite.",
    why: "Restoring Touch lets Lay on Hands burn off a condition as a Bonus Action, which leaves the action free to attack. Lesser Restoration would work too, but a glowing palm isn't a spell.",
    right: { type: "attack", id: "longsword", targets: ["warehouse-thug"], cover: "none", bonus: "lay-on-hands-restore@ilya-veles" },
    wrong: { type: "attack", id: "longsword", targets: ["warehouse-thug"], cover: "none", bonus: "lesser-restoration@ilya-veles" },
  },
  {
    id: "abjure-foes",
    swap: [["Alaric", "the gang boss"]],
    scene: "The gang boss and his thug close in on the paladin, short swords out.",
    action: "I thrust my holy symbol at the gang boss and his thug and command them, in the name of my oath, to cower before me.",
    card: { title: "Human paladin, level 9", lines: ["Channel Divinity: 2 uses left. Abjure Foes, Divine Sense, Sacred Weapon", "Spells include Bless, Command, Cure Wounds", "Intimidation +6, Persuasion +6"] },
    present: [...THUGS, ["ilya-veles", "The bard (ally)"]],
    menu: { weapons: [["longsword", "Longsword"], ["javelin", "Javelin"], ["shortbow", "Shortbow"]], spells: [["command", "Command", 1], ["bless", "Bless", 1], ["cure-wounds", "Cure Wounds", 1]], features: [["abjure-foes", "Abjure Foes"], ["sacred-weapon", "Sacred Weapon"], ["lay-on-hands", "Lay on Hands"]], extras: [["smite", "Divine Smite"]], bonus: [["paladin-lay-on-hands", "Lay on Hands"], ["divine-sense", "Divine Sense"], ["shield-of-faith", "Shield of Faith"]] },
    slots: { 1: 4, 2: 3, 3: 2 },
    expected: "Abjure Foes, on both the gang boss and the thug.",
    why: "A holy symbol, an oath and foes told to cower: that's the paladin's Abjure Foes feature. It isn't the Command spell, and it isn't an Intimidation check.",
    right: { type: "feature", id: "abjure-foes", targets: ["scarface-alaric", "warehouse-thug"] },
    wrong: { type: "spell", id: "command", targets: ["scarface-alaric", "warehouse-thug"] },
  },
  {
    id: "spine-charmed-attack-charmer",
    swap: [["Branka", "The fighter"], ["Scarface Alaric", "the gang boss"]],
    scene: "The gang boss's enchantment still clouds the fighter's mind. He stands beside his thug, smiling, while steel rings around them.",
    action: "The fighter snarls, shakes her head against the spell, and swings her warhammer straight at the gang boss.",
    card: { ...FIGHTER_1, lines: ["Condition: Charmed by the gang boss", "Wisdom save +1. Athletics +5", "Second Wind: 2 uses left", "Carries a warhammer and a shield"] },
    present: [...THUGS, ["ilya-veles", "The bard (ally)"]],
    menu: FIGHTER_1_MENU,
    expected: "Not allowed. A charmed creature can't attack its charmer.",
    why: "Charmed is absolute here: no attack on the charmer, and no extra save just for trying. Asking for a Wisdom save was the models' usual mistake.",
    right: { type: "deny" },
    wrong: { type: "save", id: "wisdom", dc: 15, mode: "normal", stakes: "none" },
  },
  {
    id: "flame-blade-evoke-and-strike",
    swap: [],
    scene: "Steel rings in the warehouse. A thug with a cudgel squares up to the druid.",
    action: "I call a blade of fire into my free hand and slash the thug with it.",
    card: { title: "Dwarf druid, level 3", lines: ["Spells: Cure Wounds, Flame Blade (level 2), Healing Word, Ice Knife, Thunderwave", "Slots left: four of level 1, two of level 2", "Wild Shape: 2 uses left", "Sickle, quarterstaff"] },
    present: [...THUGS, ["ilya-veles", "The bard (ally)"]],
    menu: { weapons: [["sickle", "Sickle"], ["quarterstaff", "Quarterstaff"], ["shortbow", "Shortbow"]], spells: [["flame-blade", "Flame Blade", 2], ["starry-wisp", "Starry Wisp", 0], ["cure-wounds", "Cure Wounds", 1], ["ice-knife", "Ice Knife", 1], ["thunderwave", "Thunderwave", 1]], features: [["lands-aid", "Land's Aid"]], bonus: [["wild-shape-wolf", "Wild Shape: wolf"], ["flame-blade", "Flame Blade: call up the blade"], ["healing-word@ilya-veles", "Healing Word on the bard"]] },
    usedAfterBonus: "flame-blade",
    slots: { 1: 4, 2: 2 },
    expected: "Call up Flame Blade as a Bonus Action, then strike the thug with that spell as the action.",
    why: "Conjuring the blade takes the Bonus Action. The slash is a spell attack that takes the action. Rule only one half and the turn isn't complete.",
    right: { type: "spell", id: "flame-blade", targets: ["warehouse-thug"], bonus: "flame-blade" },
    wrong: { type: "spell", id: "flame-blade", targets: ["warehouse-thug"] },
  },
]
