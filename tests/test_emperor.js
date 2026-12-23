// Plays full bot games and checks the rules hold at every step. Run: node tests/test_emperor.js
const assert = require("assert");
const C = require("../emperor/cards.js"), E = require("../emperor/engine.js");
const GAMES = 400;
const byCamp = { S: 0, R: 0 }; let told = 0, asked = 0;

// the deck
assert.strictEqual(C.policies.length, 24);
for (let z = 0; z < 8; z++) assert.strictEqual(C.policies.filter(p => p.z === z).length, 3, "three cards per suit");
for (const p of C.policies) {
  assert(p.fact && p.src, p.t + " needs a fact and a source");
  assert.notStrictEqual(p.yes.camp, p.no.camp, p.t + ": the answers must belong to different camps");
  for (const a of [p.yes, p.no]) { assert(C.fx[a.fx], p.t); assert.strictEqual(Object.values(a.pay).reduce((x, y) => x + y), 3, p.t + " pays 3"); }
}
assert.strictEqual(C.masks.filter(m => m.camp === "S").length, 4);
assert.strictEqual(C.masks.filter(m => m.camp === "R").length, 4);

const check = (G, before) => {
  for (const p of G.players) {
    for (const k of E.RK) assert(Number.isInteger(p.res[k]) && p.res[k] >= 0, "resources stay whole and never go negative");
    assert(p.karma >= -5 && p.karma <= 5);
  }
  assert(Math.abs(G.dial) <= G.edge);
  G.zones.forEach((Z, z) => {
    assert.strictEqual(Z.slots.length, 7);
    const locked = Z.slots.filter(s => s.lock);
    assert.strictEqual(locked.length, Z.owner === null ? 0 : 4, "a majority locks exactly four");
    assert(locked.every(s => s.p === Z.owner));
    if (Z.owner === null) for (const p of G.players) assert(E.count(G, z, p.id) < 4, "a majority flips at once");
    if (before) before[z].forEach((s, i) => { if (s.lock || (s.flame && s.p !== null)) assert.strictEqual(Z.slots[i].p, s.p, "locked and burning seats never change hands"); });
  });
};
const snap = G => G.zones.map(Z => Z.slots.map(s => ({ ...s })));

for (const n of [3, 4, 5]) {
  let crowns = 0; const wins = Array(n).fill(0);
  for (let s = 0; s < GAMES; s++) {
    const G = E.create({ seed: s * 7919 + n, players: Array.from({ length: n }, (_, i) => ({ name: "P" + i, bot: true })) });
    const first = G.rebel, camps = new Set(G.players.map(p => p.camp));
    assert.strictEqual(camps.size, 2, "both camps are always in play");
    while (!G.over) {
      E.botChoose(G); G.players.forEach(p => E.botVote(G, p.id));
      let b = snap(G); E.resolve(G); check(G, b); if (G.over) break;
      E.startCampaign(G);
      while (G.phase === "campaign") { b = snap(G); for (const _ of E.botCampaign(G)) { check(G, b); b = snap(G); if (G.over) break; } if (!G.over) E.endTurn(G); check(G, b); }
      assert(G.round <= 8);
    }
    const w = G.players[G.over.winner]; byCamp[w.camp]++;
    for (const p of G.players) { asked += p.conv.S + p.conv.R; told += p.conv[p.camp]; }
    if (G.over.crown) { crowns++; assert.strictEqual(w.camp, G.over.crown, "only the crowned camp can win"); }
    assert.deepStrictEqual(JSON.parse(JSON.stringify(G)), G, "a game can be saved");
    wins[(G.over.winner - first + n) % n]++;
  }
  const pct = Math.round((100 * crowns) / GAMES);
  assert(pct >= 20 && pct <= 65, `coronations with ${n} players: ${pct}%`);
  assert(Math.max(...wins) < (1.45 * GAMES) / n, "no seat dominates: " + wins);
  console.log(`${n} players: ${GAMES} games, ${pct}% end in a coronation, wins by seat order ${wins.join("/")}`);
}
const share = byCamp.S / (byCamp.S + byCamp.R), honest = told / asked;
assert(share > 0.42 && share < 0.58, "neither camp is favoured: " + JSON.stringify(byCamp));
assert(honest > 0.55 && honest < 0.8, "bots bluff often enough to hide: " + honest);
console.log(`saffron wins ${Math.round(share * 100)}% of games, bots vote with their own camp ${Math.round(honest * 100)}% of the time`);
console.log("ALL PASSED");
