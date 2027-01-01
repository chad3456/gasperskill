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
console.log("diary: ALL PASSED");
