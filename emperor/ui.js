/* EMPEROR: the table. Draws the state, asks the humans, plays the bots. */
{
  const $ = id => document.getElementById(id), C = CARDS, KEY = "emperor-save-1";
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  let G = null, run = 0, fast = false, loud = true, view = 0, mode = null, seen = {}, fresh = new Set(), veil = false;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const wait = ms => new Promise(r => setTimeout(r, fast ? ms * 0.22 : ms));
  const humans = () => G.players.filter(p => !p.bot);
  const col = p => C.houses[p.house].color;
  const tok = p => ART.token(p.house, col(p));
  const pay = o => `<span class="pay">${Object.entries(o).map(([k, v]) => `<span>${v}${ART.res(k)}</span>`).join("")}</span>`;
  const payText = o => Object.entries(o).map(([k, v]) => `${v} ${C.res[k].name}`).join(", ");
  const camp = c => `<b class="${c}">${C.camps[c].one}</b>`;
  const zname = z => "the " + C.zones[z].name;

  /* ---------- sound: a dhol, a bell, some shells ---------- */
  let ac;
  function snd(kind) {
    if (!loud) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === "suspended") ac.resume();
      const t = ac.currentTime, hit = (f, d, v, type = "sine", at = 0, to = f * 0.45) => {
        const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t + at); o.frequency.exponentialRampToValueAtTime(to, t + at + d);
        g.gain.setValueAtTime(v, t + at); g.gain.exponentialRampToValueAtTime(0.001, t + at + d); o.connect(g).connect(ac.destination); o.start(t + at); o.stop(t + at + d);
      };
      if (kind === "place") hit(190, 0.16, 0.35);
      if (kind === "click") hit(900, 0.04, 0.06, "triangle");
      if (kind === "seat") [0, 0.13, 0.26, 0.34].forEach((a, i) => hit(i % 2 ? 260 : 120, 0.26, 0.45, "sine", a));
      if (kind === "vote") [0, 0.2, 0.4].forEach(a => hit(95, 0.3, 0.5, "sine", a));
      if (kind === "dice") for (let i = 0; i < 9; i++) hit(1500 + ((i * 677) % 1100), 0.05, 0.08, "square", i * 0.055);
      if (kind === "bad") hit(210, 0.5, 0.16, "sawtooth", 0, 70);
      if (kind === "crown") [220, 277, 330, 440].forEach((f, i) => hit(f, 1.8, 0.16, "triangle", i * 0.12, f * 0.99));
    } catch (e) { /* a silent table is still a table */ }
  }

  /* ---------- saving ---------- */
  const store = () => { try { G && !G.over ? localStorage.setItem(KEY, JSON.stringify(G)) : localStorage.removeItem(KEY); } catch (e) { } };
  const load = () => { try { const g = JSON.parse(localStorage.getItem(KEY)); return g && g.v === 1 && !g.over ? g : null; } catch (e) { return null; } };

  /* ---------- drawing the table ---------- */
  function draw() {
    if (!G) return;
    fresh = new Set();
    G.zones.forEach((Z, z) => Z.slots.forEach((s, i) => { const k = z + "-" + i, v = s.p === null ? "" : s.p + (s.lock ? "L" : ""); if (seen[k] !== undefined && seen[k] !== v && v) fresh.add(k); seen[k] = v; }));
    const hot = mode && mode.zones ? new Set(mode.zones()) : null;
    const keep = document.activeElement && document.activeElement.closest && document.activeElement.closest("#board .zone");
    const kz = keep && keep.dataset.z;
    $("board").innerHTML = ART.board(G, C, { esc, hot, fresh });
    if (kz) { const e = $("board").querySelector(`[data-z="${kz}"][tabindex]`); if (e) e.focus(); }
    drawDial(); drawPlayers(); drawLog(); drawPanel(); store();
  }
  function drawDial() {
    const e = G.edge, n = e * 2 + 1;
    const cells = Array.from({ length: n }, (_, i) => { const v = i - e, on = v && Math.sign(v) === Math.sign(G.dial) && Math.abs(v) <= Math.abs(G.dial); return `<i class="${v < 0 ? "r" : v > 0 ? "s" : ""}${on ? " on" : ""}${Math.abs(v) === e ? " end" : ""}"></i>`; }).join("");
    const left = e - Math.abs(G.dial), who = G.dial > 0 ? "S" : "R";
    const html = `<span class="R">Red crown</span><div class="track" role="img" aria-label="The Republic stands at ${Math.abs(G.dial)} of ${e} towards ${G.dial ? C.camps[who].name : "neither camp"}">${cells}<b style="left:${((G.dial + e + 0.5) / n) * 100}%"><svg viewBox="-20 -20 40 40"><circle r="19" fill="#140b0c"/><circle r="16" fill="#fbf1dd"/><g fill="none" stroke="#26418f" stroke-width="2"><circle r="10"/>${Array.from({ length: 12 }, (_, i) => `<path d="M0 0V-10" transform="rotate(${i * 30})"/>`).join("")}</g></svg></b></div><span class="S">Saffron crown</span>` +
      `<p>Round ${G.round} of ${E.RULES.rounds}. ${G.dial === 0 ? "The Republic is balanced." : `The Republic is ${left} step${left === 1 ? "" : "s"} from a ${G.dial > 0 ? "saffron" : "red"} crown.`}</p>`;
    const old = $("dial").querySelector("b"), from = old && old.style.left; $("dial").innerHTML = html;
    if (from) { const b = $("dial").querySelector("b"), to = b.style.left; b.style.left = from; b.getBoundingClientRect(); b.style.left = to; }
  }
  const kar = k => `<span class="kar" role="img" aria-label="karma ${k}">${[-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5].map(v => `<i class="${v === 0 ? "z" : v < 0 && k <= v ? "b" : v > 0 && k >= v ? "g" : ""}"></i>`).join("")}</span>`;
  function knows(p) { // may the person at the screen see this camp?
    if (G.over || p.exposed) return true; if (veil) return false;
    const me = G.players[view]; return !me.bot && (p.id === view || me.known.includes(p.id));
  }
  function drawPlayers() {
    const now = G.phase === "campaign" ? G.turn : G.phase === "pick" ? G.rebel : -1;
    $("players").innerHTML = G.players.map(p => `<div class="pl${p.id === now ? " now" : ""}">${tok(p)}<div class="nmx">${esc(p.name)}${!p.bot && humans().length === 1 ? " (you)" : ""}${p.id === G.rebel ? " · Rebel" : ""}${knows(p) ? ` · ${camp(p.camp)}` : ""}</div><div class="pts">${E.seats(G, p.id)}<small>seats</small></div>` +
      `<div class="meta">${E.RK.map(k => `<span>${p.res[k]}${ART.res(k)}</span>`).join("")}</div>` +
      `<div class="wide">${kar(p.karma)}<span>${p.karma >= 3 ? "Untouchable" : p.karma <= -3 ? "Rotten" : "Karma " + (p.karma > 0 ? "+" : "") + p.karma}</span><span>voted <b class="S">${p.conv.S}</b> / <b class="R">${p.conv.R}</b></span>${p.plots.length ? `<span>${p.plots.length} secret card${p.plots.length > 1 ? "s" : ""}</span>` : ""}${p.iou === "open" ? "<span>In debt, −4</span>" : ""}${p.stay ? "<span>Stay Order</span>" : ""}</div></div>`).join("");
  }
  function drawLog() {
    $("log").innerHTML = G.log.slice(-60).reverse().map(l => `<li>${l.p !== null ? `<b style="color:${col(G.players[l.p])}">${esc(G.players[l.p].name)}</b> ` : ""}${esc(l.t)}</li>`).join("");
  }
  function toast(t) { const d = document.createElement("div"); d.textContent = t; $("toast").replaceChildren(d); }

  /* ---------- your turn ---------- */
  const human = () => G.phase === "campaign" && !G.players[G.turn].bot && !veil && !G.over;
  function act(fn, sound) { const r = fn(); if (r === false || r === null) return; mode = null; snd(sound || "place"); after(); }
  function after() { // anything that can end a game or free supporters comes through here
    if (G.over) { draw(); return end(); }
    if (G.last) { const l = G.last; G.last = null; snd("seat"); toast(`${G.players[l.p].name} takes ${zname(l.seat)}`); }
    const p = G.players[G.turn];
    if (human() && p.pool > 0) mode = placeMode();
    draw();
  }
  function placeMode(hot = false) {
    const m = { t: "place", hot };
    m.zones = () => C.zones.map(z => z.id).filter(z => E.canPlace(G, z, false) || E.canPlace(G, z, true));
    m.tap = (z, seat) => {
      const burn = seat ? seat.dataset.f === "1" : m.hot, f = E.canPlace(G, z, burn) ? burn : !burn;
      const r = E.place(G, z, f); if (!r) return; snd(r.headline ? "bad" : "place");
      if (r.headline) { draw(); paper(r.headline, G.players[G.turn], z).then(after); } else after();
    };
    return m;
  }
  function pickMode(title, opts, none) { // a list of legal moves, shown on the board and in the panel
    const m = { t: "pick", title, opts, z: null, none };
    m.zones = () => [...new Set(opts.map(o => o.z).filter(z => z !== undefined))];
    m.tap = z => { const o = opts.filter(o => o.z === z); if (o.length === 1) o[0].go(); else { m.z = z; draw(); } };
    return m;
  }
  const each = f => { const r = []; for (let z = 0; z < 9; z++) for (const p of G.players) f(z, p, r); return r; };
  function marchMode() {
    const me = G.turn, src = each((z, p, r) => { for (let b = 0; b < 9; b++) if (E.canMarch(G, z, b, p.id)) { r.push({ z, label: `${p.id === me ? "Your supporter" : esc(p.name) + "'s supporter"} in ${zname(z)}`, go: () => { mode = to(z, p.id); draw(); } }); break; } });
    const to = (a, who) => pickMode("Move them where?", C.zones.map(z => z.id).filter(b => E.canMarch(G, a, b, who)).map(b => ({ z: b, label: `To ${zname(b)}`, go: () => act(() => E.march(G, a, b, who)) })));
    return pickMode("Whose supporter moves?", src, "You must have strictly the most supporters in one of the two provinces.");
  }
  const rivalMode = (title, ok, go, none) => pickMode(title, each((z, p, r) => { if (ok(z, p.id)) r.push({ z, label: `${esc(p.name)} in ${zname(z)}`, go: () => go(z, p.id) }); }), none);
  async function doDare(z, foe) { mode = null; E.dare(G, z, foe); await dareStage(); after(); }

  function drawPanel() {
    const P = $("panel"); if (G.over) { P.innerHTML = `<h3>${esc(G.players[G.over.winner].name)} wins</h3><p>The game is over.</p><button class="go" data-a="result">See the result</button>`; return; }
    const p = G.players[G.turn];
    if (!human()) {
      const w = G.phase === "campaign" ? `${esc(p.name)} is campaigning` : G.phase === "pick" ? `${esc(G.players[G.rebel].name)} is choosing a fight` : G.phase === "debate" ? "The court is voting" : "The law is read out";
      P.innerHTML = `<h3>${w}</h3>${secret()}<p>Watch the lotus. Four supporters in one province take it for good.</p>`; return;
    }
    let h = `<h3>${humans().length > 1 ? esc(p.name) + ", your" : "Your"} campaign</h3>`;
    if (mode) {
      if (mode.t === "place") h = `<h3>Place ${p.pool} supporter${p.pool > 1 ? "s" : ""}</h3><p>Tap a province. A hired group must all go to the same one.</p><div class="row"><button data-a="cool" aria-pressed="${!mode.hot}">Open seat</button><button data-a="hot" aria-pressed="${mode.hot}">${ART.flameIcon} Burning seat</button></div><p class="small" style="margin-top:10px">A burning seat can never be stolen or moved, but it draws a headline. Seven in thirteen are bad.</p><div class="opts">${mode.zones().map(z => `<button data-z="${z}">${C.zones[z].name}: you have ${E.count(G, z, p.id)}</button>`).join("")}</div>${mode.zones().length ? "" : `<p>No seat is open to them. They go home.</p>`}<div class="row" style="margin-top:10px"><button data-a="waste">Send them home</button></div>`;
      else if (mode.t === "pick") { const o = mode.opts.filter(o => mode.z === null || o.z === mode.z); h = `<h3>${mode.title}</h3>${o.length ? `<div class="opts">${o.map(x => `<button data-o="${mode.opts.indexOf(x)}">${x.label}</button>`).join("")}</div>` : `<p>No legal target. ${mode.none || ""}</p>`}<div class="row" style="margin-top:10px"><button data-a="cancel">Cancel</button></div>`; }
      else if (mode.t === "barter") h = `<h3>Black market</h3><p>Give two of one resource, get one of another.</p>${E.RK.map(g => `<h4>Give 2 ${C.res[g].name} (you have ${p.res[g]})</h4><div class="row">${E.RK.filter(k => k !== g).map(k => `<button data-b="${g}${k}" ${p.res[g] < 2 ? "disabled" : ""}>Get 1 ${ART.res(k)} ${C.res[k].name}</button>`).join("")}</div>`).join("")}<div class="row" style="margin-top:14px"><button data-a="cancel">Done</button></div>`;
      else if (mode.t === "deal") h = dealPanel(p);
      P.innerHTML = h; return;
    }
    const tot = E.total(p);
    h += secret() + `<div class="purse">${E.RK.map(k => `<div><b>${p.res[k]}${ART.res(k)}</b>${C.res[k].name}</div>`).join("")}</div>${tot > E.RULES.cap ? `<p>You hold ${tot}. Anything over ${E.RULES.cap} is lost when you end your turn.</p>` : ""}` +
      `<h4>Hire a crowd</h4><div class="market">${G.market.map((ci, i) => { const c = C.crowds[ci], ok = E.can(p, c.cost), sw = ok ? null : E.planBarter(p, c.cost); return `<button data-buy="${i}" ${ok || sw ? "" : "disabled"}><span>${c.name}${sw ? `<small>swaps ${sw.length * 2} spare for ${sw.length} missing</small>` : ""}</span><span class="n">${tok(p).repeat(c.k)}</span><span>${pay(c.cost)}</span></button>`; }).join("")}</div>` +
      `<h4>Fight</h4><div class="acts"><button data-a="dare" ${p.dared ? "disabled" : ""}>Dice hall<small>${p.dared ? "Done this turn" : "Gamble a supporter against a rival's"}</small></button><button data-a="march" ${p.marches ? "" : "disabled"}>Gerrymander<small>${p.marches ? `${p.marches} move${p.marches > 1 ? "s" : ""} left` : "Done this turn"}</small></button></div>` +
      `<h4>Deal</h4><div class="acts"><button data-a="deal">Trade<small>Offer a rival a swap</small></button><button data-a="barter">Black market<small>Any 2 for 1</small></button>${p.iou === "none" ? `<button data-a="iou">I Owe You<small>5 resources now, −4 seats unless repaid</small></button>` : p.iou === "open" ? `<button data-a="repay" ${tot < E.RULES.iouPay ? "disabled" : ""}>Repay debt<small>Costs any ${E.RULES.iouPay}</small></button>` : ""}<button data-a="buyplot" ${tot < E.RULES.plotCost || p.plots.length >= 4 ? "disabled" : ""}>Buy a conspiracy<small>Costs any ${E.RULES.plotCost}</small></button></div>` +
      (p.plots.length ? `<h4>Your conspiracies</h4>${E.muzzled(p) ? `<p class="small">Your karma is too clean to scheme. Drop below 3 first.</p>` : `<p class="small">Each one costs 1 karma.</p>`}<div class="plots">${p.plots.map((id, i) => { const c = C.plots.find(x => x.id === id); return `<button data-plot="${i}" aria-label="${c.name}. ${c.fx}" title="${c.fx}" ${E.muzzled(p) ? "disabled" : ""}>${ART.plotCard(c)}</button>`; }).join("")}</div>` : "") +
      `<div class="row endrow"><button class="go" data-a="end">End your turn</button></div>`;
    P.innerHTML = h;
  }
  const secret = () => { const me = G.players[view]; if (veil || me.bot || humans().length > 1 && !(human() && view === G.turn)) return ""; return `<div class="secret">You are secretly a ${camp(me.camp)}. If a ${me.camp === "S" ? "saffron" : "red"} crown falls, only ${C.camps[me.camp].name} can win.</div>`; };

  function dealPanel(p) {
    const m = mode, foes = G.players.filter(q => q.id !== p.id), q = G.players[m.foe], sel = (id, v) => `<select id="${id}" aria-label="${id === "gk" ? "You give" : "You get"}">${E.RK.map(k => `<option value="${k}" ${k === v ? "selected" : ""}>${C.res[k].name}</option>`).join("")}</select>`;
    const step = (key, n) => `<span class="step"><button data-st="${key}-" aria-label="less">−</button><b class="big" style="font-size:26px">${n}</b><button data-st="${key}+" aria-label="more">+</button></span>`;
    return `<h3>Offer a trade</h3><h4>With</h4><div class="row">${foes.map(f => `<button data-foe="${f.id}" aria-pressed="${f.id === m.foe}">${esc(f.name)}</button>`).join("")}</div><p class="small" style="margin-top:8px">${esc(q.name)} holds ${payText(q.res)}.</p><h4>You give (you have ${p.res[m.gk]})</h4><div class="row">${step("g", m.gn)}${sel("gk", m.gk)}</div><h4>You get</h4><div class="row">${step("t", m.tn)}${sel("tk", m.tk)}</div>${m.msg ? `<p style="margin-top:12px"><b>${esc(m.msg)}</b></p>` : ""}<div class="row" style="margin-top:14px"><button class="go" data-a="offer">Make the offer</button><button data-a="cancel">Done</button></div>`;
  }
  async function offer() {
    const m = mode, me = G.turn, q = G.players[m.foe], give = { [m.gk]: m.gn }, get = { [m.tk]: m.tn };
    if (m.gk === m.tk) m.msg = "Swap two different things.";
    else if (!E.can(G.players[me], give)) m.msg = "You do not have that much.";
    else if (!E.can(q, get)) m.msg = `${q.name} does not have that.`;
    else if (q.bot) { if (E.botDeal(G, q.id, give, get)) { E.deal2(G, me, q.id, give, get); m.msg = "Done. They smiled too quickly."; snd("place"); } else { m.msg = `${q.name} laughs at that.`; snd("bad"); } }
    else if (await ask(`${esc(q.name)}, do you accept?`, `<p>${esc(G.players[me].name)} gives you ${payText(give)} and wants ${payText(get)}.</p>`, ["Accept", "Refuse"]) === 0) { E.deal2(G, me, q.id, give, get); m.msg = "Done."; } else m.msg = `${q.name} refused.`;
    draw();
  }

  function playPlot(id) {
    const c = C.plots.find(x => x.id === id), go = a => act(() => E.plot(G, id, a), "bad");
    if (id === "horse" || id === "bulldozer") mode = rivalMode(c.name, (z, f) => E.canPlot(G, id, { z, foe: f }), (z, foe) => go({ z, foe }), "Rivals with karma 3 or a Stay Order are safe.");
    else if (id === "sting") mode = pickMode(c.name, G.players.filter(q => q.id !== G.turn).map(q => ({ label: `Follow ${esc(q.name)}`, go: () => { E.plot(G, id, { foe: q.id }); mode = null; snd("bad"); draw(); ask(`${esc(q.name)} is a ${C.camps[q.camp].one}`, `<p>${C.camps[q.camp].creed}</p><p>Only you know. They lose 1 karma.</p>`, ["Keep it quiet"]); } })));
    else if (id === "fake") mode = pickMode(c.name, [{ label: "Drag it 1 step saffron", go: () => go({ dir: 1 }) }, { label: "Drag it 1 step red", go: () => go({ dir: -1 }) }]);
    else { ask(c.name, `<div style="width:200px;margin:0 auto 12px">${ART.plotCard(c)}</div><p>${c.fx} It costs 1 karma.</p>${E.canPlot(G, id) ? "" : "<p><b>You cannot play it right now.</b></p>"}`, E.canPlot(G, id) ? ["Play it", "Keep it"] : ["Keep it"]).then(i => { if (i === 0 && E.canPlot(G, id)) go({}); }); return; }
    draw();
  }

  /* ---------- the stage: everything that needs the whole table's attention ---------- */
  let stageDone = null, back = null;
  function stage(html, wire) { // resolves when wire's done() is called
    back = back || document.activeElement;
    $("stagein").innerHTML = html; $("stage").hidden = false; $("unhide").hidden = true; $("stage").scrollTop = 0;
    const hd = $("stagein").querySelector("h2,h1"); if (hd) { hd.id = "sth"; $("stagein").setAttribute("aria-labelledby", "sth"); }
    $("stagein").focus({ preventScroll: true });
    return new Promise(res => { stageDone = v => { stageDone = null; $("stage").hidden = true; $("unhide").hidden = true; if (back && back.isConnected) back.focus({ preventScroll: true }); back = null; res(v); }; wire && wire(stageDone); });
  }
  const on = (sel, fn) => $("stagein").querySelectorAll(sel).forEach(b => b.addEventListener("click", () => fn(b)));
  const ask = (h, body, btns) => stage(`<h2>${h}</h2>${body}<div class="row">${btns.map((b, i) => `<button class="${i ? "" : "go"}" data-i="${i}">${b}</button>`).join("")}</div>`, done => on("[data-i]", b => { snd("click"); done(+b.dataset.i); }));
  const peek = `<button data-peek>Look at the board</button>`;
  const wirePeek = () => on("[data-peek]", () => { $("stage").hidden = true; $("unhide").hidden = false; $("unhide").focus(); });

  async function pass(p) { // hand the screen over, when more than one person is playing on it
    if (humans().length < 2) { view = p.id; return; }
    veil = true; draw();
    await ask(`Pass the screen to ${esc(p.name)}`, `<div style="width:min(240px,60%);margin:12px auto">${ART.backCard()}</div><p>Everyone else, look away. What comes next is secret.</p>`, [`I am ${esc(p.name)}`]);
    view = p.id; veil = false; draw();
  }

  function pickStage() {
    const p = G.players[G.rebel];
    return stage(`<h2>You are the Rebel. Pick a fight.</h2>${secret()}<p>Choose a topic and call the verdict out loud. If the court agrees with your call, you gain a supporter in that province. If it does not, you lose 2 resources. You may vote against your own call, for 1 karma.</p>` +
      `<div class="three">${G.offer.map(i => { const c = C.policies[i]; return `<div class="topic">${ART.policyCard(c)}<p><b>${C.zones[c.z].suit}.</b> ${c.q}</p><div class="row"><button data-c="${i}" data-v="yes">Call yes</button><button data-c="${i}" data-v="no">Call no</button></div></div>`; }).join("")}</div>` +
      `<div class="row"><button data-re ${E.total(p) < 2 ? "disabled" : ""}>Pay 2 for new topics</button>${peek}</div>`, done => {
      wirePeek();
      on("[data-c]", b => { E.choose(G, +b.dataset.c, b.dataset.v); snd("click"); done(true); });
      on("[data-re]", () => { E.redraw(G); snd("click"); done(false); });
    });
  }
  const half = (card, a, tag, extra = "") => { const o = card[a]; return `<${tag} class="half c${o.camp}" ${extra}><span class="big">${a === "yes" ? "Yes" : "No"}</span><q>${o.say}</q><span>${o.camp === "S" ? "Saffron" : "Red"} by ${o.w}. If it wins: ${C.fx[o.fx]}</span>${pay(o.pay)}</${tag}>`; };
  function voteStage(p) {
    const card = C.policies[G.debate.card], rb = G.players[G.rebel]; let ans = null, mask = null, lob = 0;
    const hint = () => {
      const m = mask && C.masks.find(x => x.id === mask);
      const k = m && ans ? (m.camp === card[ans].camp ? 1 : -1) - (p.id === G.rebel && ans !== G.debate.call ? 1 : 0) : 0;
      return (m ? `<b>${m.name}.</b> ${m.fx} ` : "Choose a mask. Each is worn once, then burned. ") + (k ? `<b>${k > 0 ? "+" : "−"}${Math.abs(k)} karma</b>: ${k > 0 ? "face and vote agree." : k === 0 ? "" : "you say one thing and vote another."}` : m && ans ? "<b>No change in karma.</b>" : "");
    };
    return stage(`<div class="debate">${ART.policyCard(card)}<div><h2>${card.q}</h2><p>${p.id === rb.id ? "You called" : esc(rb.name) + " calls"} <b>${G.debate.call.toUpperCase()}</b>. You are paid for your own answer, whoever wins.</p>${secret()}</div></div>` +
      `<div class="ans">${half(card, "yes", "button", `data-ans="yes" aria-pressed="false"`)}${half(card, "no", "button", `data-ans="no" aria-pressed="false"`)}</div>` +
      `<div class="masks">${C.masks.filter(m => p.masks.includes(m.id)).map(m => `<button class="pickcard" data-m="${m.id}" aria-pressed="false" aria-label="${m.name}. ${m.fx}" title="${m.fx}">${ART.maskCard(m)}</button>`).join("")}</div><div class="hintbox" id="hint" aria-live="polite">${hint()}</div>` +
      `<div class="row"><span>Lobby</span><span class="row" id="lob">${[0, 1, 2].map(n => `<button data-l="${n}" aria-pressed="${n === 0}" ${p.res.n < n ? "disabled" : ""}>${n ? `+${n} vote${n > 1 ? "s" : ""} for ${n} Noise` : "None"}</button>`).join("")}</span></div><div class="row" style="margin-top:14px"><button class="go" id="cast" disabled>Cast in secret</button>${peek}</div>`, done => {
      wirePeek();
      const ref = () => { $("hint").innerHTML = hint(); $("cast").disabled = !(ans && mask); };
      const press = (sel, b) => $("stagein").querySelectorAll(sel).forEach(x => { x.setAttribute("aria-pressed", x === b); x.classList.toggle("off", x !== b); });
      on("[data-ans]", b => { ans = b.dataset.ans; press("[data-ans]", b); snd("click"); ref(); });
      on("[data-m]", b => { mask = b.dataset.m; press("[data-m]", b); snd("click"); ref(); });
      on("[data-l]", b => { lob = +b.dataset.l; press("[data-l]", b); snd("click"); });
      $("cast").addEventListener("click", () => { E.vote(G, p.id, mask, ans, lob); done(); });
    });
  }
  function verdictStage() {
    const D = G.debate, card = C.policies[D.card], sum = D.tally.yes + D.tally.no, w = card[D.win];
    const lost = D.win === "yes" ? "no" : "yes"; snd("vote");
    return stage(`<h2>${D.win === "yes" ? "Yes. It becomes law." : "No. It dies here."}</h2><p>${card.q}</p><div class="bar" role="img" aria-label="Yes ${D.tally.yes}, no ${D.tally.no}"><div style="flex:${Math.max(D.tally.yes, 0.2)};background:${card.yes.camp === "S" ? "#ffb347" : "#ff8274"}">Yes ${D.tally.yes}</div><div style="flex:${Math.max(D.tally.no, 0.2)};background:${card.no.camp === "S" ? "#ffb347" : "#ff8274"}">No ${D.tally.no}</div></div>` +
      `<div class="votes">${G.players.map((p, i) => { const v = D.votes[p.id], m = C.masks.find(x => x.id === v.mask); return `<div class="v" style="animation-delay:${still ? 0 : i * 0.16}s">${ART.maskCard(m)}<b style="color:${col(p)}">${esc(p.name)}</b><span class="${card[v.ans].camp}">${v.ans === "yes" ? "Yes" : "No"}${v.weight > 1 ? " ×" + v.weight : ""}</span>, karma ${v.karma > 0 ? "+" : v.karma < 0 ? "−" : ""}${Math.abs(v.karma)}</div>`; }).join("")}</div>` +
      `<div class="fact"><span class="big">${card.fact}</span><span class="small">The real India. Source: ${card.src}</span></div>` +
      `<p><b>The law bites.</b> ${C.fx[w.fx]} The Republic moves ${w.w} step${w.w > 1 ? "s" : ""} ${w.camp === "S" ? "saffron" : "red"}.</p><ul class="notes">${D.notes.map(n => `<li>${esc(n)}</li>`).join("")}</ul><div class="row" style="margin-top:16px"><button class="go" id="on">${G.over ? "The crown falls" : "To the campaign"}</button>${peek}</div>`, done => { wirePeek(); $("on").addEventListener("click", () => done()); });
  }
  async function dareStage() {
    const show = first => {
      const d = G.dare, A = G.players[d.a], B = G.players[d.b], L = G.players[d.lose], can = !L.bot && E.canLoad(G);
      const side = (p, t, v, won) => `<div class="${won ? "won" : ""}">${`<div class="row" style="justify-content:center">${tok(p)}<b>${esc(p.name)}</b></div>`}<div class="throw">${t.map((u, i) => ART.cowrie(u).replace("<svg", `<svg style="animation-delay:${still ? 0 : i * 0.07}s"`)).join("")}</div><div class="big">${v}</div>${d.loaded === p.id ? "<span>Loaded dice</span>" : p.conv.S >= 4 ? "<span>Iron fist, +1</span>" : "<span>mouths up</span>"}</div>`;
      snd("dice");
      return stage(`<h2>${esc(A.name)} calls ${esc(B.name)} to the dice hall</h2><p>One supporter each in ${zname(d.z)}. Six cowries. Most mouths up wins both. Ties go to ${esc(B.name)}, who was dared.</p><div class="dice">${side(A, d.ta, d.va, d.win === d.a)}${side(B, d.tb, d.vb, d.win === d.b)}</div>` +
        `<p><b>${esc(G.players[d.win].name)} wins the throw.</b>${can ? ` ${esc(L.name)}, there is another set of dice up your sleeve. They cost 2 karma and everyone will know.` : ""}</p><div class="row">${can ? `<button class="go" data-r="1">Switch to loaded dice</button><button data-r="0">Lose with honour</button>` : `<button class="go" data-r="0">${first ? "Pay up" : "So be it"}</button>`}</div>`, done => on("[data-r]", b => done(b.dataset.r === "1")));
    };
    const d = G.dare; let again = await show(true), changed = false;
    if (again) changed = E.load(G); else if (G.players[d.lose].bot) changed = E.botLoad(G);
    if (changed) await show(false);
    E.settleDare(G);
  }
  const paper = (id, p, z) => { const h = C.headlines.find(x => x.id === id); snd(h.good ? "seat" : "bad"); return stage(`<div class="paper"><div class="small">The Daily Durbar, late city edition</div><hr><h2 class="big">${h.t}</h2><hr><p><b>${esc(p.name)}, in ${zname(z)}.</b> ${h.fx}</p><button class="go" id="on">Turn the page</button></div>`, done => $("on").addEventListener("click", () => done())); };

  /* What the voting record says about you, next to what you claimed to be */
  function mirror(p) {
    const own = p.conv[p.camp], all = p.conv.S + p.conv.R, against = all - own, name = C.camps[p.camp].one;
    const deed = `Voted ${p.camp === "S" ? "saffron" : "red"} ${own} time${own === 1 ? "" : "s"} in ${all}. `;
    if (against > own) return deed + (p.karma < 0 ? `A ${name} by secret oath only, and a liar about that too.` : `A ${name} who made a very sincere case for the other side.`);
    if (!against) return deed + (p.karma < 0 ? "Never wavered, and never once admitted it." : "Never wavered, never doubted, never listened.");
    return deed + (p.karma >= 3 ? "Kept the faith and showed their face." : p.karma <= -3 ? "The cause was real. So was everything done in its name." : "Principled, on most days.");
  }
  async function end() {
    const o = G.over, W = G.players[o.winner], c = o.crown; snd("crown"); store();
    const why = c ? `The Republic is over. Only the ${C.camps[c].name} could be crowned, and the crown pays liars.` : "The Republic held. Its judges reward the honest and punish the crooked.";
    const r = await stage(`<div class="debate"><svg class="card" viewBox="-100 -100 200 200" aria-hidden="true"><circle r="98" fill="#140b0c"/><circle r="92" fill="${col(W)}"/><g transform="translate(0 4) scale(.82)"><path d="M-78 44-92-30-46 2 0-62 46 2 92-30 78 44z" fill="#e9b23c" stroke="#140b0c" stroke-width="6"/><path d="M-80 44H80V62H-80z" fill="#c9241f" stroke="#140b0c" stroke-width="6"/></g></svg><div><h2>${c ? `${esc(W.name)} is Emperor` : `${esc(W.name)} wins the Republic`}</h2><p>${why}</p></div></div>` +
      `<div class="endgrid">${o.rows.map((x, i) => { const p = G.players[x.p]; return `<div class="end${i ? "" : " first"}${x.ok ? "" : " out"}">${tok(p)}<div><b>${esc(p.name)}</b>, ${camp(p.camp)}${x.ok ? "" : ", on the wrong side of history"}<br><span class="small">${x.seats} seats${x.judge ? `, karma ${p.karma > 0 ? "+" : ""}${p.karma} ${x.judge > 0 ? "earns" : "costs"} ${Math.abs(x.judge)}` : ""}${x.debt ? ", unpaid debt −4" : ""}<br>${mirror(p)}</span></div><span class="big">${x.sum}</span></div>`; }).join("")}</div><div class="row"><button class="go" data-i="0">Play again</button><button data-i="1">Look at the board</button></div>`, done => on("[data-i]", b => done(+b.dataset.i)));
    if (r === 0) toTitle();
  }

  /* ---------- the loop ---------- */
  async function loop() {
    const id = ++run, alive = () => id === run && G;
    while (alive() && !G.over) {
      if (G.phase === "pick") {
        const p = G.players[G.rebel]; mode = null; draw();
        if (p.bot) { await wait(700); if (!alive()) return; E.botChoose(G); draw(); await wait(300); }
        else { await pass(p); if (!alive()) return; while (alive() && G.phase === "pick") { await pickStage(); draw(); } }
      } else if (G.phase === "debate") {
        G.players.forEach(p => { if (p.bot && !G.debate.votes[p.id]) E.botVote(G, p.id); });
        for (const p of humans()) { if (G.debate.votes[p.id]) continue; await pass(p); if (!alive()) return; await voteStage(p); if (!alive()) return; store(); }
        if (humans().length > 1) veil = true;
        E.resolve(G); draw(); await verdictStage(); if (!alive()) return;
        G.last = null; if (!G.over) E.startCampaign(G); store();
      } else if (G.phase === "verdict") { E.startCampaign(G); }
      else if (G.phase === "campaign") {
        const p = G.players[G.turn];
        if (!p.bot) { await pass(p); if (!alive()) return; if (p.pool) mode = placeMode(); draw(); if (innerWidth <= 900) $("boardwrap").scrollIntoView({ block: "start" }); return; } // handlers take over until End turn
        draw(); await wait(500);
        for (const s of E.botCampaign(G)) {
          if (!alive()) return;
          if (s.t === "dare" && G.dare) {
            const d = G.dare;
            if (!G.players[d.b].bot) { view = humans().length > 1 ? view : d.b; draw(); await dareStage(); }
            else { E.botLoad(G); const n = G.players[G.dare.win].name, z = G.dare.z; E.settleDare(G); snd("dice"); toast(`${n} wins a throw in ${zname(z)}`); }
          }
          if (s.t === "place") snd("place");
          if (s.t === "plot") { snd("bad"); const c = C.plots.find(x => x.id === s.id); toast(`${p.name}: ${c.name}`); }
          if (s.headline) toast(C.headlines.find(h => h.id === s.headline).t);
          draw();
          if (G.last) { const l = G.last; G.last = null; snd("seat"); toast(`${G.players[l.p].name} takes ${zname(l.seat)}`); await wait(900); }
          await wait(s.t === "plot" || s.headline || s.t === "dare" ? 1300 : 520);
          if (!alive()) return; if (G.over) break;
        }
        if (!G.over) { E.endTurn(G); store(); }
      }
    }
    if (alive() && G.over) { mode = null; veil = false; draw(); end(); }
  }

  /* ---------- rules and gallery ---------- */
  const rules = () => stage(`<button class="top go" id="on">Close</button><h2>How to play</h2><p>Take seats by getting four supporters into a province. But watch the Republic: if it falls to a camp you do not belong to, your seats are worthless.</p><div class="rules">
    <section><h3>Your secret</h3><p>You are dealt a camp: Bhakt or Sickular. Nobody else sees it. You also hold all eight masks, four from each camp. Each is worn once.</p></section>
    <section><h3>1. The debate</h3><ul><li>The Rebel picks one of three topics and calls yes or no.</li><li>Everyone votes in secret, behind a mask. Spend Noise for extra votes. The Rebel's vote breaks ties.</li><li>You are paid for your own answer, whoever wins.</li><li>The winning answer drags the Republic towards its camp, and its law takes effect.</li><li>If the Rebel called it right, they gain a supporter there. If not, they lose 2 resources.</li></ul></section>
    <section><h3>2. The campaign</h3><p>Clockwise from the Rebel, do any of these in any order:</p><ul><li><b>Hire crowds</b> and place them. A group goes to one province.</li><li><b>Dice hall</b>, once a turn. Dare a rival who shares a province with you. Six cowries each, most mouths up steals the supporter. Ties go to the defender. The loser may switch to loaded dice, for 2 karma.</li><li><b>Gerrymander</b>, once a turn. If you alone lead a province, move one loose supporter between it and a neighbour. Anyone's supporter. The Throne neighbours all eight.</li><li><b>Trade</b> with anyone, swap 2 for 1 on the black market, or buy a conspiracy for any 3.</li><li><b>I Owe You</b>, once a game. Five resources now. Pay back 6 or lose 4 seats at the end.</li></ul></section>
    <section><h3>Seats</h3><p>${ART.token(0, C.houses[0].color, true)} Four supporters in a province lock for good. That is 4 seats. The Throne counts double, so it is worth 8, but you cannot place there directly: march in or capture a booth.</p><p>${ART.flameIcon} Burning seats can never be stolen or moved. Each one placed draws a headline, good or bad.</p></section>
    <section><h3>Karma</h3><p>If your mask and your vote belong to the same camp, gain 1. If they do not, lose 1. Conspiracies cost 1.</p><ul><li>At +3 or more nobody can touch your loose supporters, but you cannot scheme.</li><li>If the Republic survives, the best karma earns 3 seats and the worst loses 3.</li><li>If a crown falls it is the other way round.</li></ul></section>
    <section><h3>Conviction</h3><p>Every 2 saffron votes pay you 1 Muscle a turn. Every 2 red votes pay 1 Noise. Four saffron votes give +1 in the dice hall. Five red votes give a second gerrymander.</p></section>
    <section><h3>How it ends</h3><ul><li><b>A crown.</b> The Republic reaches either end. Only that camp can win. The most seats among them is Emperor.</li><li><b>The Republic survives.</b> After 8 rounds, or when the board is decided, the most seats wins.</li></ul><p>The ends are ${E.RULES.edges[3]} steps away with three players, ${E.RULES.edges[4]} with four and ${E.RULES.edges[5]} with five.</p></section></div>`, done => $("on").addEventListener("click", () => done()));
  const gallery = () => {
    const tabs = { Policies: C.policies.map(p => `<div>${ART.policyCard(p)}<b>${p.q}</b><span class="${p.yes.camp}">Yes:</span> ${p.yes.say}<br><span class="${p.no.camp}">No:</span> ${p.no.say}<br><br>${p.fact}<br><span class="small">Source: ${p.src}</span></div>`), Masks: C.masks.map(m => `<div>${ART.maskCard(m)}<b>${m.name}, ${C.camps[m.camp].one}</b>${m.tag}<br>${m.fx}</div>`), Conspiracies: C.plots.map(c => `<div>${ART.plotCard(c)}<b>${c.name} (${c.n} in the deck)</b>${c.tag}<br>${c.fx}</div>`), Headlines: C.headlines.map(h => `<div class="paper" style="margin:0;padding:14px"><h3 style="margin:0 0 6px;font-size:22px">${h.t}</h3>${h.fx}</div>`) };
    return stage(`<button class="top go" id="on">Close</button><h2>The cards</h2><div class="row">${Object.keys(tabs).map((t, i) => `<button data-t="${t}" aria-pressed="${!i}">${t}</button>`).join("")}</div><div class="gal" id="gal">${tabs.Policies.join("")}</div>`, done => {
      $("on").addEventListener("click", () => done());
      on("[data-t]", b => { on("[data-t]", () => { }); $("stagein").querySelectorAll("[data-t]").forEach(x => x.setAttribute("aria-pressed", x === b)); $("gal").innerHTML = tabs[b.dataset.t].join(""); });
    });
  };
  /* Rules or cards may be opened over a debate: put the debate back afterwards */
  async function over(fn) {
    if (!$("stage").hidden) return; const held = stageDone, node = held && [...$("stagein").childNodes], bk = back;
    if (held) { const f = document.createDocumentFragment(); node.forEach(n => f.appendChild(n)); back = null; await fn(); stageDone = held; back = bk; $("stagein").replaceChildren(f); $("unhide").hidden = false; } else await fn();
  }

  /* ---------- title ---------- */
  const NAMES = ["The Upstart", "Rani Vakrokti", "Seth Gupt", "Pandit Dhuandhar", "Comrade Kapda"];
  let seats = NAMES.map((n, i) => ({ name: n, kind: i === 0 ? "human" : i < 4 ? "bot" : "none" }));
  function drawSeats() {
    $("seats").innerHTML = seats.map((s, i) => `<div class="seat">${ART.token(i, C.houses[i].color)}<input id="name${i}" aria-label="Name of player ${i + 1}" maxlength="18" value="${esc(s.name)}" ${s.kind === "none" ? "disabled" : ""}><select id="kind${i}" aria-label="Player ${i + 1}">${[["human", "Person"], ["bot", "Bot"], ["none", "Empty"]].map(([v, t]) => `<option value="${v}" ${v === s.kind ? "selected" : ""}>${t}</option>`).join("")}</select></div>`).join("");
    $("start").disabled = seats.filter(s => s.kind !== "none").length < 3; $("start").textContent = $("start").disabled ? "You need three players" : "Take your seat";
  }
  function toTitle() { run++; G = null; mode = null; $("table").hidden = true; $("title").hidden = false; $("stage").hidden = true; $("unhide").hidden = true; stageDone = null; back = null; $("resume").hidden = !load(); scrollTo(0, 0); }
  function begin(g) { G = g; seen = {}; mode = null; veil = false; view = (humans()[0] || G.players[0]).id; $("title").hidden = true; $("table").hidden = false; scrollTo(0, 0); loop(); }

  if (/claude/.test(location.hostname)) $("print0").remove(); // the PDFs are only on the site and in the repository
  $("poster").innerHTML = ART.poster(); drawSeats(); $("resume").hidden = !load();
  $("seats").addEventListener("input", e => { const i = +e.target.id.slice(4); if (e.target.id.startsWith("name")) seats[i].name = e.target.value; });
  $("seats").addEventListener("change", e => { const i = +e.target.id.slice(4); if (e.target.id.startsWith("kind")) { seats[i].kind = e.target.value; drawSeats(); $("kind" + i).focus(); } });
  $("start").addEventListener("click", async () => {
    const list = seats.map((s, i) => ({ name: s.name.trim() || C.houses[i].short, bot: s.kind === "bot", house: i, kind: s.kind })).filter(s => s.kind !== "none");
    snd("vote"); const g = E.create({ seed: (Math.random() * 2 ** 31) | 0, players: list });
    const solo = g.players.filter(p => !p.bot);
    if (solo.length === 1) { const c = solo[0].camp; await ask(`You are a ${C.camps[c].one}`, `<div class="masks" style="grid-template-columns:repeat(4,minmax(0,1fr))">${C.masks.filter(m => m.camp === c).map(m => ART.maskCard(m)).join("")}</div><p>${C.camps[c].creed}</p><p>Nobody else knows. You may vote and dress like the other side for the whole game. But if a crown falls, only the ${C.camps[c].name} can wear it.</p>`, ["Enter the court"]); }
    begin(g);
  });
  $("resume").addEventListener("click", () => { const g = load(); if (g) begin(g); });
  for (const i of [0, 1]) { $("rules" + i).addEventListener("click", () => over(rules)); $("cards" + i).addEventListener("click", () => over(gallery)); }
  $("speed").addEventListener("click", () => { fast = !fast; $("speed").setAttribute("aria-pressed", fast); });
  $("sound").addEventListener("click", () => { loud = !loud; $("sound").setAttribute("aria-pressed", loud); });
  $("quit").addEventListener("click", () => over(async () => { if (await ask("Leave this game?", "<p>It stays saved on this device until you start another.</p>", ["Leave the table", "Keep playing"]) === 0) { store(); setTimeout(toTitle); } }));
  $("unhide").addEventListener("click", () => { $("stage").hidden = false; $("unhide").hidden = true; $("stagein").focus(); });

  const tap = (e, t) => { const z = t.closest(".zone.hot"); if (z && mode && mode.tap) mode.tap(+z.dataset.z, e.type === "click" ? t.closest("[data-s]") : null); };
  $("board").addEventListener("click", e => tap(e, e.target));
  $("board").addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); tap(e, e.target); } });
  $("panel").addEventListener("change", e => { if (mode && mode.t === "deal") { mode[e.target.id] = e.target.value; mode.msg = ""; draw(); } });
  $("panel").addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b || b.disabled) return; const d = b.dataset, p = G.players[G.turn];
    if (d.a === "result") return end();
    if (!human()) return;
    if (d.z) return mode.tap(+d.z, null);
    if (d.o) return mode.opts[+d.o].go();
    if (d.b) { if (E.barter(G, d.b[0], d.b[1])) snd("place"); return draw(); }
    if (d.buy) { const c = C.crowds[G.market[+d.buy]]; if (!E.can(p, c.cost)) (E.planBarter(p, c.cost) || []).forEach(([g, t]) => E.barter(G, g, t)); return act(() => E.buy(G, +d.buy)); }
    if (d.plot) return playPlot(p.plots[+d.plot]);
    if (d.foe) { mode.foe = +d.foe; mode.msg = ""; return draw(); }
    if (d.st) { const k = d.st[0] + "n"; mode[k] = Math.max(1, Math.min(6, mode[k] + (d.st[1] === "+" ? 1 : -1))); mode.msg = ""; return draw(); }
    snd("click");
    if (d.a === "cancel") mode = null;
    if (d.a === "cool" || d.a === "hot") mode = placeMode(d.a === "hot");
    if (d.a === "waste") { p.pool = 0; mode = null; }
    if (d.a === "dare") mode = rivalMode("Who do you dare?", (z, f) => E.canDare(G, z, f), doDare, "You both need a loose supporter in the same province. Karma 3 or a Stay Order keeps a rival out of the hall.");
    if (d.a === "march") mode = marchMode();
    if (d.a === "barter") mode = { t: "barter" };
    if (d.a === "deal") { const foe = G.players.find(q => q.id !== p.id).id; mode = { t: "deal", foe, gk: E.RK.reduce((a, k) => p.res[k] > p.res[a] ? k : a, "c"), gn: 1, tk: E.RK.reduce((a, k) => p.res[k] < p.res[a] ? k : a, "c"), tn: 1, msg: "" }; }
    if (d.a === "offer") return offer();
    if (d.a === "iou") return ask("Sign an I Owe You?", "<p>You get 2 Coin and 1 each of Muscle, Noise and Faith now. Pay back any 6 before the end, or lose 4 seats. You can do this once.</p>", ["Sign it", "Not yet"]).then(i => { if (i === 0) act(() => E.borrow(G)); });
    if (d.a === "repay") return act(() => E.repay(G));
    if (d.a === "buyplot") { const id = E.buyPlot(G); if (id) { draw(); const c = C.plots.find(x => x.id === id); return ask(c.name, `<div style="width:min(230px,60%);margin:0 auto 12px">${ART.plotCard(c)}</div><p><i>${c.tag}</i></p><p>${c.fx}</p>`, ["Hide it"]); } }
    if (d.a === "end") { mode = null; if (humans().length > 1) veil = true; E.endTurn(G); store(); return loop(); }
    draw();
  });

  /* survive a new version of the page being published mid-game */
  const hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) hot.snapshot(() => ({ G }));
  const boot = d => { if (d && d.G && !d.G.over && !G) begin(d.G); };
  if (hot && hot.ready) hot.ready(boot); else boot(hot && hot.data);
}
