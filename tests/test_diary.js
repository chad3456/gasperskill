// node tests/test_diary.js : the endless pages and the note cutter
const assert = require("assert"), E = require("../diary/endless.js");
const seen = new Set(); let prev = null;
for (let n = 0; n < 5000; n++) {
  const d = E.later(n); assert.deepStrictEqual(d, E.later(n), "same page every time");
  for (const k of ["start", "aside", "end", "mood", "draw"]) assert(d[k], `page ${n} has no ${k}`);
  assert(d.far >= 1, "never no distance"); assert.notStrictEqual(d.mood, prev, `mood repeats at ${n}`); prev = d.mood;
  if (n < 252) { const k = d.start + d.end; assert(!seen.has(k), `start and end pair repeats at ${n}`); seen.add(k); }
}
let recent = []; for (let n = 0; n < 400; n++) { const a = E.later(n).aside; assert(!recent.includes(a), `aside repeats within 5 pages at ${n}`); recent = [...recent, a].slice(-5); }
const m = s => [...s].length * 10;
assert.deepStrictEqual(E.wrap("one two three\n\nfour", 80, m), ["one two", "three", "", "four"]);
assert(E.wrap("https://example.com/" + "x".repeat(90), 200, m).every(l => m(l) <= 200), "long links are broken");
const text = Array.from({ length: 300 }, (_, i) => "word" + i).join(" "), cut = E.paginate({ id: 1, text }, 400, 15, m);
assert(cut.length > 1 && cut.every(p => p.lines.length <= 15)); assert.strictEqual(cut.flatMap(p => p.lines).join(" "), text, "no words lost");
assert.strictEqual(E.paginate({ id: 2, text: "" }, 400, 15, m).length, 1);
const N = (id, d) => ({ id, date: `2026-12-${d}` }), ids = a => a.map(n => n.id).join();
assert.strictEqual(ids(E.merge([N(5, 20), N(4, 15), N(3, 10), N(1, "01")], [N(6, 25), N(5, 20), N(3, 10)])), "6,5,3,1", "new one added, deleted one gone, old ones kept");
assert.strictEqual(ids(E.merge([N(1, 10)], [])), "1", "Substack down keeps the saved copy");
const T = require("../api/notes.js").tidy([{ type: "comment", comment: { id: 1, user_id: 9, date: "x", body: " hi ", attachments: [{ type: "post", post: { title: "T" } }] } }, { type: "comment", comment: { id: 2, user_id: 8, body: "someone else" } }, { type: "chat" }, { type: "comment", comment: { id: 3, user_id: 9, body: "", attachments: [{ type: "missing" }] } }], 9, "me");
assert.deepStrictEqual(T, [{ id: 1, date: "x", text: "hi", url: "https://substack.com/@me/note/c-1", about: "T" }]);
/* cards: nine in the set, each in exactly one pack, and nothing odd gets in from outside */
{
  const src = require("fs").readFileSync(require("path").join(__dirname, "../diary/cards.js"), "utf8"), CARDS = new Function("ART", "STICKERS", src + ";return CARDS")({ splat: () => "" }, { ALL: {} });
  assert.deepStrictEqual(CARDS.PACKS.flat().sort(), [...CARDS.IDS].sort(), "every card is in one pack");
  for (const id of CARDS.IDS) { const c = CARDS.built(id); assert(c.name.length <= 16 && c.words.length <= 80 && CARDS.TYPES[c.type], id); }
  const c = CARDS.clean({ name: "<b>" + "x".repeat(50), type: "silk", hp: 9e9, art: "../evil", a: [9, "hi", -4], b: [9, "yo", "12"], shiny: "yes", extra: 1 });
  assert.deepStrictEqual([c.name.length, c.hp, c.art, c.a, c.b[2], c.shiny, c.extra], [16, 300, "kid", [1, "hi", 0], 12, 1, undefined]);
  assert(!CARDS.html(c, "").includes("<b><b>") && CARDS.clean({ type: "constructor", a: [], b: [] }) === null && CARDS.clean(null) === null);
}
console.log("diary: ALL PASSED");
