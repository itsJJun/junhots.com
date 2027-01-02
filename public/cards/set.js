// The card set: number, id, drawing, rarity, name, joke, numbers (Slam, Chill, Tilt) and scene.
// The server reads this list too (src/cards-set.js). Never rename or remove an id: viewers own them.
// clip: what the card's clip from the stream shows; the file is /img/cards/clips/<id>.mp4 (README: "Card clips")
// act: what he is caught doing (and does again when the card is tapped); at: the moment on the card
const C = (n, id, hero, tier, name, line, stats, art, more = {}) => ({
  n,
  id,
  hero,
  tier,
  name,
  line,
  stats,
  art,
  ...more,
});
export const CARDS = [
  C(1, "murky", "murky", "common", "Murky", "Died nine times. Had a great game.", [3, 9, 1], "sea", {
    act: "slam",
    at: 0.36,
  }),
  C(2, "lucio", "lucio", "common", "Lúcio", "Turns it up. Nobody asked.", [5, 8, 2], "disco", {
    act: "highfive",
    at: 1.25,
  }),
  C(3, "valla", "valla", "common", "Valla", "Stutter steps to the fridge.", [5, 5, 5], "hills", {
    act: "slam",
    at: 0.5,
  }),
  C(4, "raynor", "raynor", "common", "Raynor", "Right click. Right click. Win.", [6, 7, 3], "space"),
  C(5, "jaina", "jaina", "common", "Jaina", "Cold hands. Colder takes.", [7, 4, 6], "snow"),
  C(6, "muradin", "muradin", "common", "Muradin", "Jumped in first. Ask why later.", [8, 6, 3], "snow", {
    act: "slam",
    at: 0.4,
  }),
  C(7, "lili", "lili", "common", "Li Li", "Runs at people with tea.", [2, 9, 4], "hills"),
  C(8, "tracer", "tracer", "common", "Tracer", "Was here. Left. Is here again.", [4, 3, 7], "city", {
    act: "slam",
    at: 0.36,
  }),
  C(9, "rehgar", "rehgar", "common", "Rehgar", "Good boy. Great heal.", [6, 6, 4], "hills"),
  C(10, "nova", "nova", "common", "Nova", "Seen by everyone. Thinks otherwise.", [6, 8, 5], "space"),
  C(11, "etc", "etc", "common", "E.T.C.", "Five man mosh. Two of them minions.", [7, 7, 6], "disco", {
    act: "slam",
    at: 0.36,
  }),
  C(12, "brightwing", "brightwing", "common", "Brightwing", "Friend! Friend! Dead friend.", [2, 8, 3], "hills"),
  C(13, "thrall", "thrall", "common", "Thrall", "One wolf short of a combo.", [7, 5, 6], "hills", {
    act: "slam",
    at: 0.4,
  }),
  C(14, "johanna", "johanna", "common", "Johanna", "Takes the hit. Keeps the receipt.", [8, 8, 2], "hell"),
  C(15, "stitches", "stitches", "rare", "Stitches", "Skipped lunch. Found a keyboard.", [8, 7, 4], "town", {
    act: "gorge",
    at: 0.42,
  }),
  C(16, "genji", "genji", "rare", "Genji", "Needs healing. Typed it six times.", [6, 2, 9], "city", {
    act: "dragonblade",
    at: 1.2,
  }),
  C(17, "anubarak", "anubarak", "rare", "Anub'arak", "Wrapped. Like a gift.", [8, 5, 4], "snow", {
    act: "cocoon",
    at: 1.2,
  }),
  C(18, "junkrat", "junkrat", "rare", "Junkrat", "Hit someone. By accident.", [7, 3, 8], "city", {
    act: "riptire",
    at: 1.2,
  }),
  C(19, "medivh", "medivh", "rare", "Medivh", "Great portal. Nobody took it.", [3, 6, 7], "town", {
    act: "leylineseal",
    at: 0.36,
  }),
  C(20, "zarya", "zarya", "rare", "Zarya", "Lost the R key. Found it.", [9, 6, 5], "space", {
    act: "expulsionzone",
    at: 2.0,
  }),
  C(21, "orphea", "orphea", "rare", "Orphea", "Fed the chaos. It's still hungry.", [6, 4, 6], "void", {
    act: "eternalfeast",
    at: 1.2,
  }),
  C(22, "diablo", "diablo", "epic", "Diablo", "The apocalypse. Now with popcorn.", [10, 5, 6], "hell", {
    act: "apocalypse",
    at: 1.62,
  }),
  C(23, "deathwing", "deathwing", "epic", "Deathwing", "Doesn't fit in the chair.", [10, 2, 8], "hell", {
    act: "slam",
    at: 0.36,
  }),
  C(24, "auriel", "auriel", "epic", "Auriel", "Died. Came back. Died again.", [4, 9, 2], "sky", {
    clip: "Jun's Auriel on Garden of Terror, December 8",
    act: "resurrect",
    at: 1.2,
  }),
  C(25, "kelthuzad", "kelthuzad", "epic", "Kel'Thuzad", "Chained two. Told everyone.", [9, 3, 7], "snow", {
    act: "frostblast",
    at: 1.2,
  }),
  C(26, "xalatath", "xalatath", "epic", "Xal'atath", "New here. Already winning.", [9, 7, 3], "void", {
    act: "voideruption",
    at: 1.2,
  }),
  C(27, "micdrop", "samuro", "legendary", "Mic drop", "Won the game. Said two letters.", [7, 10, 1], "stage", {
    clip: "Jun's Samuro on Volskaya Foundry, November 20",
    act: "mic",
    at: 2.42,
    moment: true,
  }),
  C(28, "queuenap", "random", "legendary", "Queue nap", "Estimated wait: yes.", [1, 10, 1], "night", {
    act: "wait",
    at: 3.1,
    skip: 68,
    moment: true,
  }),
  C(29, "tableflip", "thrall", "legendary", "Table flip", "Went next. So did the table.", [10, 1, 10], "burst", {
    clip: "Jun's Thrall on Tomb of the Spider Queen, December 2",
    act: "flip",
    at: 0.86,
    moment: true,
  }),
  C(
    30,
    "junillidan",
    "junillidan",
    "legendary",
    "Jun as Illidan",
    "You are not prepared. Neither is chat.",
    [9, 6, 8],
    "stream",
    { act: "roar", at: 0.5, moment: true, clip: "Jun's Illidan on Alterac Pass, December 27" },
  ),
];
export const TIERS = {
  common: { name: "Common", edge: "#f3e8d3", dark: "#cdbd9f", glow: "#f3e8d3" },
  rare: { name: "Rare", edge: "#3f9bff", dark: "#1f63c9", glow: "#5db0ff" },
  epic: { name: "Epic", edge: "#a45cff", dark: "#6c2fc4", glow: "#b47aff" },
  legendary: { name: "Legendary", edge: "#ffb52e", dark: "#c97a0c", glow: "#ffc44d" },
};
export const STATS = ["Slam", "Chill", "Tilt"];
