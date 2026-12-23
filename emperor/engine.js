/* EMPEROR: the rules, with no drawing in them. State is plain JSON so it can be saved.
   Every function takes the game G first. Works in the browser (window.E) and in Node. */
const E = (() => {
  const C = typeof CARDS !== "undefined" ? CARDS : require("./cards.js");
  const RK = ["c", "m", "n", "f"];
  const RULES = { rounds: 8, edges: { 3: 5, 4: 4, 5: 5 }, cap: 12, petal: 7, maj: 4, plotCost: 3, iouTake: 5, iouPay: 6, iouLoss: 4, judge: 3, redraw: 2 };

  /* ---------- small helpers ---------- */
  const rnd = G => { // mulberry32, state kept in G.seed
    let t = (G.seed = (G.seed + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const ri = (G, n) => Math.floor(rnd(G) * n);
  const pick = (G, a) => a[ri(G, a.length)];
  const shuffle = (G, a) => { for (let i = a.length - 1; i > 0; i--) { const j = ri(G, i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const total = p => RK.reduce((s, k) => s + p.res[k], 0);
  const most = p => RK.reduce((b, k) => (p.res[k] > p.res[b] ? k : b), "c");
  const gain = (p, o) => { for (const k in o) p.res[k] += o[k]; };
  const drop = (p, n) => { while (n-- > 0 && total(p)) p.res[most(p)]--; };
  const can = (p, cost) => Object.keys(cost).every(k => p.res[k] >= cost[k]);
  const spend = (p, cost) => { for (const k in cost) p.res[k] -= cost[k]; };
  const clampK = v => Math.max(-5, Math.min(5, v));
  const karma = (p, d) => { p.karma = clampK(p.karma + d); };
  const say = (G, pid, t, kind) => { G.log.push({ r: G.round, p: pid, t, kind: kind || "" }); if (G.log.length > 160) G.log.shift(); };

  /* ---------- board questions ---------- */
  const near = (a, b) => a !== b && (a === 8 || b === 8 || (a + 1) % 8 === b || (b + 1) % 8 === a);
  const count = (G, z, pid) => G.zones[z].slots.filter(s => s.p === pid).length;
  const loose = (G, z, pid) => G.zones[z].slots.filter(s => s.p === pid && !s.lock && !s.flame).length;
  const free = (G, z, flame) => G.zones[z].slots.filter(s => s.p === null && (flame === undefined || s.flame === flame)).length;
  const leader = (G, z) => {
    const n = G.players.map(p => count(G, z, p.id)), m = Math.max(...n);
    return m && n.filter(x => x === m).length === 1 ? n.indexOf(m) : null;
  };
  const sealed = (G, z) => G.zones[z].sealed === G.round;
  /* Karma 3+ is untouchable; a Stay Order does the same until your next turn */
  const safe = (G, pid) => G.players[pid].karma >= 3 || G.players[pid].stay;
  const seats = (G, pid) => G.zones.reduce((s, z, i) => s + z.slots.filter(x => x.lock && x.p === pid).length * (i === 8 ? 2 : 1), 0);

  /* ---------- setup ---------- */
  function create(opts) {
    const n = opts.players.length;
    const G = { v: 1, edge: RULES.edges[n], seed: opts.seed | 0, round: 1, phase: "pick", dial: 0, turn: 0, rebel: 0, log: [], zones: [], over: null, last: null };
    for (let z = 0; z < 9; z++)
      G.zones.push({ sealed: 0, owner: null, slots: Array.from({ length: RULES.petal }, (_, i) => ({ p: null, lock: false, flame: z < 8 && i >= 5 })) });
    const camps = shuffle(G, n === 3 ? ["S", "R", pick(G, ["S", "R"])] : n === 4 ? ["S", "S", "R", "R"] : ["S", "S", "R", "R", pick(G, ["S", "R"])]);
    G.rebel = ri(G, n);
    G.players = opts.players.map((o, i) => ({
      id: i, name: o.name, bot: !!o.bot, house: o.house ?? i, camp: camps[i], res: { c: 1, m: 1, n: 1, f: 1 }, karma: 0,
      masks: C.masks.map(m => m.id), conv: { S: 0, R: 0 }, plots: [], iou: "none", stay: false, pool: 0, poolZone: null,
      dared: false, marches: 0, exposed: false, known: [], mole: o.bot ? rnd(G) < 0.35 : false // moles spend the first half in the other camp
    }));
    // later seats start richer: 1, 2, 3... extra resources, clockwise from the first Rebel
    for (let k = 0; k < n; k++) { const p = G.players[(G.rebel + k) % n]; for (let j = 0; j <= k; j++) p.res[pick(G, RK)]++; }
    G.policy = shuffle(G, C.policies.map((_, i) => i));
    G.offer = [];
    G.plotDeck = shuffle(G, C.plots.flatMap(c => Array(c.n).fill(c.id)));
    G.headDeck = shuffle(G, C.headlines.map(h => h.id));
    G.crowdDeck = shuffle(G, C.crowds.map((_, i) => i));
    G.market = [G.crowdDeck.pop(), G.crowdDeck.pop(), G.crowdDeck.pop()];
    deal(G);
    say(G, null, "The court is seated. " + G.players[G.rebel].name + " is the first Rebel.");
    return G;
  }

  /* Three topics from three different suits */
  function deal(G) {
    G.offer = [];
    for (let i = 0; i < G.policy.length && G.offer.length < 3; i++)
      if (!G.offer.some(o => C.policies[o].z === C.policies[G.policy[i]].z)) G.offer.push(G.policy[i]);
    G.phase = "pick"; G.debate = null;
  }
  const drawPlot = (G, p) => {
    if (!G.plotDeck.length) G.plotDeck = shuffle(G, C.plots.flatMap(c => Array(c.n).fill(c.id)));
    const id = G.plotDeck.pop(); p.plots.push(id); return id;
  };

  /* ---------- 1. the Rebel picks a fight ---------- */
  function choose(G, card, call) {
    if (G.phase !== "pick" || !G.offer.includes(card)) return false;
    G.policy = G.policy.filter(x => x !== card);
    G.debate = { card, call, votes: {} };
    G.phase = "debate";
    say(G, G.rebel, `puts “${C.policies[card].t}” to the court and calls ${call.toUpperCase()}.`, "debate");
    return true;
  }
  function redraw(G) {
    const p = G.players[G.rebel];
    if (G.phase !== "pick" || total(p) < RULES.redraw) return false;
    drop(p, RULES.redraw);
    G.policy = G.policy.filter(x => !G.offer.includes(x)).concat(shuffle(G, G.offer.slice()));
    deal(G);
    say(G, G.rebel, "pays 2 resources for three new topics.");
    return true;
  }

  /* ---------- 2. everyone votes behind a mask ---------- */
  function vote(G, pid, mask, ans, lobby) {
    const p = G.players[pid];
    if (G.phase !== "debate" || G.debate.votes[pid] || !p.masks.includes(mask)) return false;
    lobby = Math.max(0, Math.min(2, lobby | 0, p.res.n));
    p.res.n -= lobby;
    G.debate.votes[pid] = { mask, ans, lobby };
    return true;
  }
  const allVoted = G => G.phase === "debate" && Object.keys(G.debate.votes).length === G.players.length;

  function put(G, z, pid) { // drop a free supporter on the first cool seat, if there is one
    const s = G.zones[z].slots.find(s => s.p === null && !s.flame);
    if (!s) return false;
    s.p = pid; settle(G, z); return true;
  }
  function ignite(G, z) {
    if (z === 8) return false;
    const s = G.zones[z].slots.find(s => s.p === null && !s.flame);
    if (!s) return false;
    s.flame = true; return true;
  }

  function resolve(G) {
    const D = G.debate, card = C.policies[D.card], z = card.z, n = G.players.length;
    const order = G.players.map((_, i) => (G.rebel + i) % n);
    const tally = { yes: 0, no: 0 }, notes = [];
    for (const i of order) { const v = D.votes[i]; v.weight = 1 + v.lobby + (v.mask === "bhakt" ? 1 : 0); tally[v.ans] += v.weight; }
    for (const i of order) if (D.votes[i].mask === "naxal") { const o = D.votes[i].ans === "yes" ? "no" : "yes"; tally[o] = Math.max(0, tally[o] - 1); }
    const win = tally.yes === tally.no ? D.votes[G.rebel].ans : tally.yes > tally.no ? "yes" : "no";
    const law = card[win];
    G.dial = Math.max(-G.edge, Math.min(G.edge, G.dial + (law.camp === "S" ? law.w : -law.w)));
    say(G, null, `The court says ${win.toUpperCase()}, ${tally.yes} to ${tally.no}. The Republic lurches ${law.camp === "S" ? "saffron" : "red"}.`, "law");
    // pay, conviction, karma
    for (const i of order) {
      const p = G.players[i], v = D.votes[i], a = card[v.ans], m = C.masks.find(x => x.id === v.mask);
      p.masks = p.masks.filter(x => x !== v.mask);
      gain(p, a.pay); p.conv[a.camp]++;
      const d = m.camp === a.camp ? 1 : -1; karma(p, d);
      v.karma = d;
    }
    // the Rebel's word
    const rb = G.players[G.rebel], rv = D.votes[G.rebel];
    if (rv.ans !== D.call) { karma(rb, -1); rv.karma--; notes.push(`${rb.name} called ${D.call.toUpperCase()} and voted ${rv.ans.toUpperCase()}. That costs 1 karma.`); }
    if (win === D.call) { notes.push(put(G, z, rb.id) ? `${rb.name} read the room: a free supporter in the ${C.zones[z].name}.` : `${rb.name} read the room, but there is no seat left to give.`); }
    else { drop(rb, 2); notes.push(`${rb.name} misread the room and loses 2 resources.`); }
    // masks
    for (const i of order) {
      const p = G.players[i], v = D.votes[i], others = G.players.filter(q => q.id !== i);
      if (v.mask === "bhakt") notes.push(`${p.name}'s Andh Bhakt voted twice.`);
      if (v.mask === "uncle") { const k = others.filter(q => D.votes[q.id].ans === v.ans).length; p.res.n += k; notes.push(`${p.name}'s Uncle forwards it: +${k} Noise.`); }
      if (v.mask === "bahubali") {
        const t = others.filter(q => loose(G, z, q.id) && !safe(G, q.id)).sort((a, b) => count(G, z, b.id) - count(G, z, a.id))[0];
        if (t) { G.zones[z].slots.find(s => s.p === t.id && !s.lock && !s.flame).p = null; notes.push(`${p.name}'s Bahubali throws out one of ${t.name}'s supporters.`); }
        else notes.push(`${p.name}'s Bahubali finds nobody to throw out.`);
      }
      if (v.mask === "baba") { if (v.ans === win && put(G, z, i)) notes.push(`${p.name}'s Godman converts a supporter in the ${C.zones[z].name}.`); else notes.push(`${p.name}'s Godman blesses nobody.`); }
      if (v.mask === "idealist") { if (v.ans !== win) { p.res.f += 3; notes.push(`${p.name}'s Idealist loses beautifully: +3 Faith.`); } else notes.push(`${p.name}'s Idealist won, and does not know what to do.`); }
      if (v.mask === "naxal") notes.push(`${p.name}'s Dimagi Naxal argues away a vote${ignite(G, z) ? " and sets a seat on fire" : ""}.`);
      if (v.mask === "comrade") { const t = others.slice().sort((a, b) => total(b) - total(a))[0]; let k = 0; while (k < 2 && total(t)) { const r = most(t); t.res[r]--; p.res[r]++; k++; } notes.push(`${p.name}'s Communist redistributes ${k} from ${t.name}.`); }
      if (v.mask === "liberal") { drawPlot(G, p); notes.push(`${p.name}'s Liberal hears a rumour: +1 conspiracy.`); }
    }
    // the law itself
    lawFx(G, law.fx, z, order.filter(i => D.votes[i].ans === win));
    D.win = win; D.tally = tally; D.notes = notes;
    G.phase = "verdict";
    crownCheck(G);
    return D;
  }
  function lawFx(G, fx, z, winners) {
    const P = G.players, by = f => P.slice().sort((a, b) => f(b) - f(a));
    if (fx === "tax") drop(by(total)[0], 2);
    if (fx === "relief") gain(by(p => -total(p))[0], { c: 1, n: 1, f: 1 });
    if (fx === "purge") P.forEach(p => { if (!safe(G, p.id)) { const s = G.zones[z].slots.find(s => s.p === p.id && !s.lock && !s.flame); if (s) s.p = null; } });
    if (fx === "boom") winners.forEach(i => P[i].res.c++);
    if (fx === "hush") P.forEach(p => { p.res.n = Math.max(0, p.res.n - 1); });
    if (fx === "rally") { const l = leader(G, z); if (l !== null) put(G, z, l); }
    if (fx === "curfew") G.zones[z].sealed = G.round;
    if (fx === "flame") ignite(G, z);
    if (fx === "liar") drop(by(p => -p.karma)[0], 2);
    if (fx === "saint") by(p => p.karma)[0].res.f += 2;
    if (fx === "draft") P.forEach(p => p.res.m++);
  }

  /* ---------- 3. the campaign ---------- */
  function startCampaign(G) {
    if (G.over) return;
    G.phase = "campaign"; G.turn = G.rebel; G.left = G.players.length; openTurn(G);
  }
  function openTurn(G) {
    const p = G.players[G.turn];
    p.stay = false; p.dared = false; p.pool = 0; p.poolZone = null;
    p.marches = p.conv.R >= 5 ? 2 : 1;
    p.res.m += Math.floor(p.conv.S / 2); p.res.n += Math.floor(p.conv.R / 2);
  }
  function endTurn(G) {
    if (G.phase !== "campaign") return;
    const p = G.players[G.turn];
    if (total(p) > RULES.cap) { const k = total(p) - RULES.cap; drop(p, k); say(G, p.id, `cannot hide it all and discards ${k}.`); }
    p.pool = 0; G.left--;
    if (crownCheck(G)) return;
    if (G.zones.every(z => z.owner !== null) || G.zones.slice(0, 8).every(z => z.slots.every(s => s.p !== null)) && G.left === 0) return reckon(G);
    if (G.left > 0) { G.turn = (G.turn + 1) % G.players.length; openTurn(G); return; }
    if (G.round >= RULES.rounds) return reckon(G);
    G.round++; G.rebel = (G.rebel + 1) % G.players.length; deal(G);
  }

  function buy(G, i) {
    const p = G.players[G.turn], c = C.crowds[G.market[i]];
    if (G.phase !== "campaign" || !c || p.pool || !can(p, c.cost)) return false;
    spend(p, c.cost); p.pool = c.k; p.poolZone = null;
    if (!G.crowdDeck.length) G.crowdDeck = shuffle(G, C.crowds.map((_, j) => j).filter(j => !G.market.includes(j)));
    G.market[i] = G.crowdDeck.pop();
    say(G, p.id, `hires “${c.name}”: ${c.k} supporter${c.k > 1 ? "s" : ""}.`);
    return true;
  }
  const canPlace = (G, z, flame) => {
    const p = G.players[G.turn];
    return G.phase === "campaign" && p.pool > 0 && !sealed(G, z) && free(G, z, flame) > 0 &&
      (p.poolZone === null ? z < 8 : p.poolZone === z);
  };
  /* returns null if illegal, else { headline } */
  function place(G, z, flame) {
    if (!canPlace(G, z, !!flame)) return null;
    const p = G.players[G.turn], s = G.zones[z].slots.find(s => s.p === null && s.flame === !!flame);
    s.p = p.id; p.pool--; p.poolZone = z;
    let h = null;
    if (flame) h = headline(G, p, z);
    settle(G, z);
    if (!p.pool || !free(G, z) || sealed(G, z)) { p.pool = 0; p.poolZone = null; }
    return { headline: h };
  }
  function headline(G, p, z) {
    if (!G.headDeck.length) G.headDeck = shuffle(G, C.headlines.map(h => h.id));
    const id = G.headDeck.pop(), h = C.headlines.find(x => x.id === id);
    if (id === "raid") p.res.c = Math.floor(p.res.c / 2);
    if (id === "onion") p.res.f = Math.max(0, p.res.f - 2);
    if (id === "tape") karma(p, -1);
    if (id === "blackout") G.players.forEach(q => (q.res.n = 0));
    if (id === "seal") G.zones[z].sealed = G.round;
    if (id === "leak") p.exposed = true;
    if (id === "washout") drop(p, 2);
    if (id === "viral") p.res.n += 3;
    if (id === "monsoon") gain(p, { f: 2, c: 1 });
    if (id === "cup") gain(p, { c: 1, m: 1, n: 1, f: 1 });
    if (id === "clean") { karma(p, 1); p.res.c += 2; }
    if (id === "wave") put(G, z, p.id);
    if (id === "defect") drawPlot(G, p);
    say(G, p.id, `makes the front page: “${h.t}”. ${h.fx}`, h.good ? "good" : "bad");
    return id;
  }
  /* Flip a majority the moment it exists */
  function settle(G, z) {
    const Z = G.zones[z]; if (Z.owner !== null) return;
    for (const p of G.players) {
      if (count(G, z, p.id) < RULES.maj) continue;
      Z.owner = p.id;
      // seat the ones on fire first: they could never move anyway
      Z.slots.filter(s => s.p === p.id).sort((a, b) => b.flame - a.flame).slice(0, RULES.maj).forEach(s => (s.lock = true));
      say(G, p.id, `takes the ${C.zones[z].name}. ${z === 8 ? 8 : 4} seats, for good.`, "seat");
      G.last = { seat: z, p: p.id };
      return;
    }
  }

  function barter(G, give, get) { // two of one for one of another
    const p = G.players[G.turn];
    if (G.phase !== "campaign" || give === get || p.res[give] < 2) return false;
    p.res[give] -= 2; p.res[get]++; return true;
  }
  function deal2(G, a, b, give, get) { // a gives `give` to b and receives `get`
    const A = G.players[a], B = G.players[b];
    if (a === b || !can(A, give) || !can(B, get)) return false;
    spend(A, give); gain(B, give); spend(B, get); gain(A, get);
    say(G, a, `strikes a deal with ${B.name}.`);
    return true;
  }
  function borrow(G) {
    const p = G.players[G.turn];
    if (G.phase !== "campaign" || p.iou !== "none") return false;
    gain(p, { c: 2, m: 1, n: 1, f: 1 }); p.iou = "open";
    say(G, p.id, "signs an I Owe You. Five resources now. Six to buy it back, or four seats at the end.", "bad");
    return true;
  }
  function repay(G) {
    const p = G.players[G.turn];
    if (G.phase !== "campaign" || p.iou !== "open" || total(p) < RULES.iouPay) return false;
    drop(p, RULES.iouPay); p.iou = "paid"; say(G, p.id, "buys back the I Owe You.", "good"); return true;
  }

  /* Gerrymander: move one loose supporter between neighbours, if you alone lead either end */
  function canMarch(G, a, b, who) {
    const me = G.turn, p = G.players[me];
    if (G.phase !== "campaign" || p.marches < 1 || !near(a, b) || sealed(G, a) || sealed(G, b)) return false;
    if (leader(G, a) !== me && leader(G, b) !== me) return false;
    if (!loose(G, a, who) || !free(G, b, false)) return false;
    return who === me || !safe(G, who);
  }
  function march(G, a, b, who) {
    if (!canMarch(G, a, b, who)) return false;
    G.zones[a].slots.find(s => s.p === who && !s.lock && !s.flame).p = null;
    G.zones[b].slots.find(s => s.p === null && !s.flame).p = who;
    G.players[G.turn].marches--;
    say(G, G.turn, `redraws the map: ${who === G.turn ? "a supporter" : G.players[who].name + "'s supporter"} moves from the ${C.zones[a].name} to the ${C.zones[b].name}.`);
    settle(G, b); return true;
  }

  /* The dice hall. Six cowries each. The loser may switch to loaded dice, once, for 2 karma. */
  function canDare(G, z, foe) {
    const me = G.turn, p = G.players[me];
    return G.phase === "campaign" && !p.dared && foe !== me && !sealed(G, z) && !safe(G, foe) && loose(G, z, me) > 0 && loose(G, z, foe) > 0;
  }
  const throwC = G => Array.from({ length: 6 }, () => (rnd(G) < 0.5 ? 1 : 0));
  function dare(G, z, foe) {
    if (!canDare(G, z, foe)) return null;
    const me = G.turn; G.players[me].dared = true;
    G.dare = { z, a: me, b: foe, ta: throwC(G), tb: throwC(G), loaded: null };
    judgeDare(G); return G.dare;
  }
  function judgeDare(G) {
    const d = G.dare, v = (t, pid) => t.reduce((a, b) => a + b, 0) + (G.players[pid].conv.S >= 4 ? 1 : 0);
    d.va = v(d.ta, d.a); d.vb = v(d.tb, d.b);
    d.win = d.va > d.vb ? d.a : d.b; d.lose = d.win === d.a ? d.b : d.a; // ties go to the defender
  }
  const canLoad = G => G.dare && G.dare.loaded === null && G.players[G.dare.lose].karma > -5;
  function load(G) { // loaded dice: best of two throws
    const d = G.dare; if (!canLoad(G)) return false;
    const who = d.lose, s = t => t.reduce((a, b) => a + b, 0), x = throwC(G), y = throwC(G), t = s(x) >= s(y) ? x : y;
    d.loaded = who; karma(G.players[who], -2);
    if (who === d.a) d.ta = t; else d.tb = t;
    judgeDare(G); return true;
  }
  function settleDare(G) {
    const d = G.dare; if (!d) return;
    const s = G.zones[d.z].slots.find(s => s.p === d.lose && !s.lock && !s.flame);
    if (s) s.p = d.win;
    say(G, d.win, `wins the throw in the ${C.zones[d.z].name}. ${G.players[d.lose].name}'s supporter changes sides.`, "dare");
    if (d.loaded !== null) say(G, d.loaded, "switched to loaded dice. Everyone saw.", "bad");
    settle(G, d.z); G.dare = null;
  }

  function buyPlot(G) {
    const p = G.players[G.turn];
    if (G.phase !== "campaign" || total(p) < RULES.plotCost || p.plots.length >= 4) return null;
    drop(p, RULES.plotCost); say(G, p.id, "buys a conspiracy."); return drawPlot(G, p);
  }
  const muzzled = p => p.karma >= 3; // too clean to scheme
  function canPlot(G, id, a = {}) {
    const p = G.players[G.turn];
    if (G.phase !== "campaign" || !p.plots.includes(id) || muzzled(p)) return false;
    if (id === "horse" || id === "bulldozer") return a.z !== undefined && a.foe !== undefined && a.foe !== p.id && !sealed(G, a.z) && !safe(G, a.foe) && loose(G, a.z, a.foe) > 0;
    if (id === "sting") return a.foe !== undefined && a.foe !== p.id;
    if (id === "fake") return a.dir === 1 || a.dir === -1;
    if (id === "freebie") return !p.pool;
    if (id === "booth") return free(G, 8) > 0 && !sealed(G, 8);
    return true;
  }
  function plot(G, id, a = {}) {
    if (!canPlot(G, id, a)) return false;
    const p = G.players[G.turn];
    p.plots.splice(p.plots.indexOf(id), 1); karma(p, -1);
    say(G, p.id, `plays ${C.plots.find(c => c.id === id).name}${a.foe !== undefined ? " on " + G.players[a.foe].name : ""}.`, "plot");
    if (id === "fake") G.dial = Math.max(-G.edge, Math.min(G.edge, G.dial + a.dir));
    if (id === "horse") { G.zones[a.z].slots.find(s => s.p === a.foe && !s.lock && !s.flame).p = p.id; settle(G, a.z); }
    if (id === "bulldozer") for (let k = 0; k < 2; k++) { const s = G.zones[a.z].slots.find(s => s.p === a.foe && !s.lock && !s.flame); if (s) s.p = null; }
    if (id === "freebie") { p.pool = 2; p.poolZone = null; }
    if (id === "donor") gain(p, { c: 3, n: 2 });
    if (id === "sting") { p.known.push(a.foe); karma(G.players[a.foe], -1); }
    if (id === "stay") p.stay = true;
    if (id === "booth") put(G, 8, p.id);
    if (id === "ordinance") G.dial -= Math.sign(G.dial) * Math.min(2, Math.abs(G.dial));
    if (id === "toolkit") G.players.forEach(q => { if (q.id !== p.id) drop(q, 1); });
    crownCheck(G);
    return true;
  }

  /* ---------- the two endings ---------- */
  function crownCheck(G) {
    if (G.over) return true;
    if (Math.abs(G.dial) < G.edge) return false;
    finish(G, G.dial > 0 ? "S" : "R"); return true;
  }
  const reckon = G => finish(G, null);
  function finish(G, crown) {
    const ks = G.players.map(p => p.karma), hi = Math.max(...ks), lo = Math.min(...ks);
    const rows = G.players.map(p => {
      const s = seats(G, p.id), debt = p.iou === "open" ? -RULES.iouLoss : 0;
      let j = 0; // the Republic rewards the honest; the crown rewards the liar
      if (hi !== lo) { if (p.karma === hi) j = crown ? -RULES.judge : RULES.judge; if (p.karma === lo) j = crown ? RULES.judge : -RULES.judge; }
      const crowd = G.zones.reduce((n, _, z) => n + count(G, z, p.id), 0);
      return { p: p.id, seats: s, judge: j, debt, sum: s + j + debt, crowd, ok: !crown || p.camp === crown };
    });
    rows.sort((a, b) => b.ok - a.ok || b.sum - a.sum || b.seats - a.seats || b.crowd - a.crowd || G.players[b.p].karma - G.players[a.p].karma);
    G.over = { crown, rows, winner: rows[0].p }; G.phase = "over";
    say(G, rows[0].p, crown ? `is crowned Emperor. The Republic is ${crown === "S" ? "saffron" : "red"} and finished.` : "wins the Republic. For now.", "seat");
  }

  /* ---------- bots ---------- */
  const other = c => (c === "S" ? "R" : "S");
  const sign = c => (c === "S" ? 1 : -1);
  /* Would my camp's crown make me Emperor? Bots judge camps by what they have seen voted. */
  function crownMood(G, p) {
    const mine = seats(G, p.id) + 0.4 * p.res.c, foes = G.players.filter(q => q.id !== p.id);
    const looks = q => (q.exposed || p.known.includes(q.id) ? q.camp : q.conv.S > q.conv.R ? "S" : q.conv.R > q.conv.S ? "R" : null);
    const bestAlly = Math.max(-1, ...foes.filter(q => looks(q) === p.camp).map(q => seats(G, q.id)));
    const bestAll = Math.max(...foes.map(q => seats(G, q.id)));
    if (mine >= bestAll + 4) return 0.2;            // already winning: keep the Republic alive
    return mine >= bestAlly ? 1 : 0.45;
  }
  function botChoose(G) {
    const p = G.players[G.rebel];
    let best = null;
    for (const c of G.offer) for (const call of ["yes", "no"]) {
      const card = C.policies[c], a = card[call], v = (a.camp === p.camp ? 1.5 * crownMood(G, p) * a.w : 0) + count(G, card.z, p.id) * 0.8 + (G.zones[card.z].owner === null ? 1 : -2) + rnd(G);
      if (!best || v > best.v) best = { v, c, call };
    }
    choose(G, best.c, best.call);
  }
  function botVote(G, pid) {
    const p = G.players[pid], card = C.policies[G.debate.card], mood = crownMood(G, p);
    // Hide in plain sight: the more a bot's record gives it away, the likelier it votes for the other side,
    // unless either crown is close enough for the vote to matter.
    const calm = Math.abs(G.dial) <= G.edge - 3 || G.dial === 0, tell = p.conv[p.camp] - p.conv[other(p.camp)];
    const bluff = calm && !p.exposed && rnd(G) < (p.mole && G.round <= 5 ? 0.85 : Math.min(0.75, 0.3 + 0.15 * Math.max(0, tell)));
    const val = ans => {
      const a = card[ans]; let v = (a.camp === p.camp ? 1 : -1) * a.w * (mood * 2 - 0.4);
      if (a.camp !== p.camp && G.dial * sign(p.camp) <= 2 - G.edge) v -= 6;            // the other camp is one law from the crown
      if (a.camp === p.camp && G.dial * sign(p.camp) + a.w >= G.edge) v += mood > 0.4 ? 6 : -4;
      for (const k in a.pay) v += a.pay[k] * (p.res[k] < 2 ? 0.5 : 0.25);
      if (bluff) v += a.camp === p.camp ? -2.5 : 2.5;
      if (pid === G.rebel && ans === G.debate.call) v += 2;
      return v + rnd(G) * 2.2;
    };
    const ans = val("yes") > val("no") ? "yes" : "no", camp = card[ans].camp;
    const wantClean = G.dial * sign(p.camp) < 2, likely = G.debate.call === ans;
    const mask = p.masks.map(id => {
      const m = C.masks.find(x => x.id === id); let v = rnd(G) * 1.6 + (m.camp === camp ? (wantClean ? 2.2 : 0.6) : wantClean ? -0.6 : 0.9);
      if (id === "bahubali" && !G.players.some(q => q.id !== pid && loose(G, card.z, q.id))) v -= 2;
      if (id === "baba") v += likely ? 1 : -1;
      if (id === "idealist") v += likely ? -1.5 : 1.5;
      return { id, v };
    }).sort((a, b) => b.v - a.v)[0].id;
    const urgent = Math.abs(G.dial) >= G.edge - 2 || pid === G.rebel;
    vote(G, pid, mask, ans, urgent && p.res.n >= 2 ? 1 + (p.res.n > 3 && rnd(G) < 0.5 ? 1 : 0) : 0);
  }
  function zoneWorth(G, z, pid, k) { // how good is it to put k supporters here?
    if (G.zones[z].owner !== null) { // only useful as a road to the Throne
      return G.zones[z].owner === pid && G.zones[8].owner === null && loose(G, z, pid) < 1 && free(G, z, false) ? 1.4 : -5;
    }
    if (sealed(G, z) || free(G, z) < 1) return -9;
    const mine = count(G, z, pid), need = RULES.maj - mine;
    if (free(G, z) < Math.min(k, need)) return free(G, z) ? -1 : -9;
    const reach = free(G, z) >= need;
    const foe = Math.max(...G.players.filter(q => q.id !== pid).map(q => count(G, z, q.id)));
    return (reach ? 3 : 0.5) + mine * 1.3 + (k >= need ? 5 : 0) + (foe === 3 && free(G, z) <= k + 1 ? 2 : 0) - foe * 0.4 + rnd(G);
  }
  const bestZone = (G, pid, k) => { let b = null; for (let z = 0; z < 8; z++) { const v = zoneWorth(G, z, pid, k); if (v > -4 && free(G, z) && !sealed(G, z) && (!b || v > b.v)) b = { z, v }; } return b; };

  /* Yields after each visible act so the table can animate it. A dare is yielded unresolved. */
  function* botCampaign(G) {
    const p = G.players[G.turn], me = p.id;
    if (p.iou === "none" && (G.round >= 3 && total(p) < 4 && rnd(G) < 0.5)) { borrow(G); yield { t: "iou" }; }
    // finish a throne, or walk towards it
    for (let k = 0; k < 2 && p.marches > 0; k++) {
      let b = null;
      for (let a = 0; a < 9; a++) for (let c = 0; c < 9; c++) for (const q of G.players) {
        if (!canMarch(G, a, c, q.id)) continue;
        let v = -1; const mc = count(G, c, q.id), ma = count(G, a, q.id);
        if (q.id === me) { if (G.zones[c].owner !== null) v = -2; else v = (c === 8 ? 2.2 : 0.4) + mc + (mc === 3 ? 6 : 0) - (G.zones[a].owner === null ? ma * 1.1 : 0); }
        else v = G.zones[a].owner === null && ma >= 2 && G.zones[c].owner !== null ? ma : -1;
        v += rnd(G) * 0.5; if (v > 0.8 && (!b || v > b.v)) b = { v, a, c, q: q.id };
      }
      if (!b) break; march(G, b.a, b.c, b.q); yield { t: "march", z: b.c };
    }
    // conspiracies
    for (const id of p.plots.slice()) {
      if (G.over) return; if (muzzled(p)) break;
      let a = null;
      if (id === "horse" || id === "bulldozer") {
        let b = null;
        for (let z = 0; z < 9; z++) for (const q of G.players) if (canPlot(G, id, { z, foe: q.id }) && G.zones[z].owner === null) { const v = count(G, z, q.id) + (id === "horse" ? 2 * (count(G, z, me) === 3) + count(G, z, me) : 0) + rnd(G); if (v > 1.8 && (!b || v > b.v)) b = { v, z, foe: q.id }; }
        a = b;
      } else if (id === "fake") { const s = sign(p.camp), mood = crownMood(G, p); if (G.dial * s <= 2 - G.edge || (mood > 0.4 && G.dial * s >= G.edge - 3)) a = { dir: s }; }
      else if (id === "ordinance") { if (G.dial * sign(p.camp) <= 2 - G.edge) a = {}; }
      else if (id === "sting") { const t = G.players.filter(q => q.id !== me && !p.known.includes(q.id)); if (t.length) a = { foe: pick(G, t).id }; }
      else if (id === "stay") { if (G.zones.some((z, i) => z.owner === null && loose(G, i, me) >= 2)) a = {}; }
      else a = {};
      if (a && plot(G, id, a)) { yield { t: "plot", id, foe: a.foe, z: a.z }; if (G.over) return; while (p.pool > 0) { const r = botPlace(G); if (!r) break; yield r; } }
    }
    // the dice hall
    if (!p.dared) {
      let b = null;
      for (let z = 0; z < 9; z++) for (const q of G.players) if (canDare(G, z, q.id)) {
        const m = count(G, z, me), f = count(G, z, q.id);
        const v = G.zones[z].owner !== null ? -1 : (m === 3 ? 3 : 0) + (f === 3 ? 2 : 0) + (m > 1 ? 0.4 : 0) - (f === 3 && m < 2 ? 0 : 0.5) + rnd(G) * 1.2;
        if (v > 1 && (!b || v > b.v)) b = { v, z, f: q.id };
      }
      if (b) { dare(G, b.z, b.f); yield { t: "dare" }; if (G.dare) { botLoad(G); settleDare(G); } }
    }
    // hire until broke
    for (let guard = 0; guard < 6; guard++) {
      let b = null;
      G.market.forEach((ci, i) => {
        const c = C.crowds[ci], swaps = planBarter(p, c.cost); if (!swaps) return;
        const z = bestZone(G, me, c.k); if (!z) return;
        const v = z.v + c.k * 1.5 - swaps.length * 0.6; if (!b || v > b.v) b = { v, i, swaps };
      });
      if (!b) break;
      b.swaps.forEach(([g, t]) => barter(G, g, t));
      if (!buy(G, b.i)) break; yield { t: "buy" };
      while (p.pool > 0) { const r = botPlace(G); if (!r) break; yield r; if (G.over) return; }
    }
    if (p.iou === "open" && total(p) >= RULES.iouPay && G.round >= 6) { repay(G); yield { t: "iou" }; }
    if (total(p) >= 5 && p.plots.length < 2 && !muzzled(p)) { buyPlot(G); yield { t: "buyplot" }; }
  }
  function botPlace(G) {
    const p = G.players[G.turn], z = p.poolZone !== null ? p.poolZone : (bestZone(G, p.id, p.pool) || {}).z;
    if (z === undefined) { p.pool = 0; return null; }
    const cool = free(G, z, false), hot = free(G, z, true);
    const flame = hot && (!cool || (p.pool === 1 && count(G, z, p.id) >= 1 && rnd(G) < 0.45));
    const r = place(G, z, !!flame); if (!r) { p.pool = 0; return null; }
    return { t: "place", z, headline: r.headline };
  }
  function planBarter(p, cost) { // fewest 2-for-1 swaps that make a price payable
    const r = { ...p.res }, swaps = [];
    for (const k in cost) while (r[k] < cost[k]) {
      const g = RK.filter(x => x !== k && r[x] - (cost[x] || 0) >= 2).sort((a, b) => r[b] - (cost[b] || 0) - r[a] + (cost[a] || 0))[0];
      if (!g || swaps.length > 2) return null; r[g] -= 2; r[k]++; swaps.push([g, k]);
    }
    return swaps;
  }
  function botLoad(G) { // should a losing bot cheat?
    if (!canLoad(G)) return false; const d = G.dare, p = G.players[d.lose]; if (!p.bot) return false;
    const big = Math.max(count(G, d.z, d.a), count(G, d.z, d.b)) >= 3;
    if (rnd(G) < (p.karma <= -2 ? 0.7 : big ? 0.5 : 0.12)) return load(G); return false;
  }
  function botDeal(G, bot, give, get) { // would this bot accept `give` in return for `get`?
    const p = G.players[bot], n = o => Object.values(o).reduce((a, b) => a + b, 0);
    if (!can(p, get)) return false;
    const worth = o => Object.entries(o).reduce((s, [k, v]) => s + v * (p.res[k] < 2 ? 1.3 : p.res[k] > 4 ? 0.7 : 1), 0);
    const lead = Math.max(...G.players.map(q => seats(G, q.id))) === seats(G, G.turn) && seats(G, G.turn) > 0;
    return n(give) > 0 && worth(give) >= worth(get) + (lead ? 0.9 : 0.1);
  }

  return { RULES, RK, create, choose, redraw, vote, allVoted, resolve, startCampaign, endTurn, buy, canPlace, place, barter, deal2, borrow, repay,
    canMarch, march, canDare, dare, canLoad, load, settleDare, buyPlot, canPlot, plot, muzzled, seats, count, loose, free, leader, sealed, safe, total, near,
    can, planBarter, botChoose, botVote, botCampaign, botLoad, botDeal };
})();
if (typeof module !== "undefined") module.exports = E;
