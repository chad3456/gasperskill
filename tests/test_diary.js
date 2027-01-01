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
console.log("diary: ALL PASSED");
