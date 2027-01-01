/* A forgotten student's notebook. Plain JavaScript, no build step. Progress is kept in this browser only. */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const el = h => { const t = document.createElement("template"); t.innerHTML = h.trim(); return t.content.firstElementChild; };
  const calm = matchMedia("(prefers-reduced-motion:reduce)").matches, KEY = "freshman-diary-1", clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rand = (a, b) => a + Math.random() * (b - a);
  const fresh = () => ({ at: 0, no: [], yes: false, ink: {}, sent: [], best: 0, clear: false, name: "", msg: "" });
  let M = fresh(); try { M = Object.assign(M, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch { }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(M)); } catch { } };

  /* ---------- sound: pencil, paper, a fuse going. Off until asked for ---------- */
  let ac = null, loud = false;
  const noise = (len, f, vol, q = 0.8) => { if (!loud) return; const b = ac.createBuffer(1, ac.sampleRate * len, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.sin((Math.PI * i) / d.length) * (0.6 + 0.4 * Math.sin(i / 900)); const s = ac.createBufferSource(), g = ac.createGain(), k = ac.createBiquadFilter(); k.type = "bandpass"; k.frequency.value = f; k.Q.value = q; g.gain.value = vol; s.buffer = b; s.connect(k).connect(g).connect(ac.destination); s.start(); };
  const ping = (f, len, vol, to) => { if (!loud) return; const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime; o.type = "triangle"; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(ac.destination); o.start(); o.stop(t + len); };
  const snd = { page: () => noise(0.45, 1500, 0.35), pencil: () => noise(0.12, 3800, 0.18, 2), fuse: () => { ping(150, 0.25, 0.12, 40); noise(0.06, 5200, 0.2); }, glass: () => { ping(2400, 0.3, 0.05, 1300); noise(0.1, 6000, 0.2); }, lamp: i => ping(420 + i * 60, 0.5, 0.06), soft: () => ping(620, 0.35, 0.06, 820) };

  /* ---------- writing ---------- */
  const w = (row, text, o = {}) => `<p class="w ${o.c || ""}" style="top:${row * 36 + (o.dy || 0)}px;left:${o.x || 0}px${o.r ? `;transform:rotate(${o.r}deg)` : ""}">${text.split("|").map(l => `<span>${l}</span>`).join("")}</p>`;
  const at = (x, y, wd, h, c = "", tag = "div", attr = "") => `<${tag} class="at ${c}" style="left:${x}px;top:${y}px;width:${wd}px" ${attr}>${h}</${tag}>`;
  const scrawl = `<svg viewBox="0 0 190 44" aria-hidden="true"><path d="M6 26C20 4 26 42 40 14S58 42 70 12 88 42 100 12 118 40 130 14 148 42 160 12 176 34 186 18M4 18C40 30 90 8 186 28M8 34C60 20 120 36 182 12" fill="none" stroke="#2c2a2b" stroke-width="5" stroke-linecap="round"/></svg>`;
  const owner = `<span class="scrawl"><b>Arlo Finch</b>${scrawl}</span>`;

  const NAMES = ["Captain Fuse", "Night Light", "The Dimmer", "Mothman (taken)", "Lampshade", "Nobody"];
  const PEOPLE = [["mum", "Mum", "“Can I help you, love?” At her own front door.", -2], ["junie", "Junie. Best friend since we were six", "Asked if this seat was free. Then took the chair.", 1.6], ["okafor", "Mr Okafor. Saved me the burnt buns", "Charges me for them now.", 1.4], ["cat", "Biscuit", "Still sits on my feet. Nobody told the cat.", -1.8]];
  const DRAFTS = [["Mum", "I passed physics. You don’t know why I’m telling you.", "who is this?"], ["Junie", "They’re showing the bad shark film on Friday.", "wrong number i think"], ["whoever finds this", "I was here.", null]];

  const PAGES = [
    { cover: 1, html: `<div class="at" style="left:96px;top:60px;width:430px"><svg class="art boil" viewBox="0 0 430 180" role="img" aria-label="Freshman Diary"><defs><path id="arc1" d="M14 92Q215 34 416 92"/><path id="arc2" d="M60 168Q215 118 370 168"/><pattern id="hat" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><rect width="5" height="5" fill="#3b2f1b"/><path d="M0 0V5" stroke="#eda921" stroke-width="6"/></pattern></defs><g font-family="Bowlby One" text-anchor="middle" fill="url(#hat)" stroke="#e9e4d8" stroke-width="2.2"><text font-size="61" textLength="404" lengthAdjust="spacingAndGlyphs"><textPath href="#arc1" startOffset="50%">FRESHMAN</textPath></text><text font-size="66" textLength="270" lengthAdjust="spacingAndGlyphs"><textPath href="#arc2" startOffset="50%">DIARY</textPath></text></g></svg></div>
      <div class="label"><div>property of ${owner}</div><div>if found, please leave it|</div><div>where it is. Nobody is looking.</div></div>${at(206, 480, 200, ART.mask())}${at(214, 770, 230, "open it", "", "button", 'data-go="1" style="left:190px;top:776px;width:230px;text-align:center;text-decoration:underline 2px #eda921;text-underline-offset:6px"')}`.replace("leave it|", "leave it") },

    { html: w(2, "Mon 1 Sept. Orientation", { c: "h u" }) + w(4, "Stood in the wrong queue for forty|minutes. Nobody told me. Nobody looks,|which is normal now. The name on my|locker card is blank. I watched the|printer do it.") +
      at(76, 346, 300, ART.arlo(), "poke", "button", 'aria-label="Poke him" id="poke"') + `<div class="say" id="say" style="left:290px;top:322px" aria-live="polite">um.</div>` + w(18, "me, row 14, about to fall asleep", { x: 70, c: "s", r: -2 }) + w(20, "P = V × I|light = 299,792,458 m/s", { c: "caps" }) + w(21, "me = going the other way", { x: 0, dy: 36, c: "caps" }) + at(388, 706, 62, ART.bulb()),
      on: p => { poke(p); } },

    { html: w(2, "Names I could use", { c: "h u" }) + w(3, "(since nobody is using mine)", { c: "s" }) + `<div class="names at" style="left:0;top:152px">${NAMES.map((n, i) => `<button data-n="${i}" aria-pressed="false">${n}</button>`).join("")}<button data-n="m" style="margin-top:12px">Moth<svg viewBox="0 0 150 62" aria-hidden="true"><path pathLength="1" d="M70 8C20 6 4 24 10 38C18 58 120 60 138 40C150 20 110 2 46 12" fill="none" stroke="#eda921" stroke-width="5" stroke-linecap="round"/></svg></button></div>` +
      w(4, "drawn to the light.|ruins your jumper.|seems right.", { x: 262, c: "s", r: -3, dy: 30 }) + at(92, 430, 270, `${ART.mask()}<canvas width="520" height="600"></canvas>`, "mask") + w(12, "costume:|curtain,|glue, my|own hands", { x: 364, c: "s", dy: 20 }) + at(0, 780, 200, ["#eda921", "#a4473a", "#4a5f83"].map((k, i) => `<button style="--k:${k}" aria-label="${["amber", "rust", "blue"][i]} crayon" aria-pressed="${!i}" data-k="${k}"></button>`).join(""), "inks") + w(21, "colour it in, I lost interest", { x: 186, dy: 32, c: "s" }),
      on: p => { names(p); crayon(p); } },

    { html: w(2, "What happens", { c: "h u" }) + w(4, "When I feel too much, the lights go|out. Not just mine. Everyone’s.|So I walk home the long way, and I|try to feel nothing for six lamps.") + at(0, 340, 472, `<svg class="art" viewBox="0 0 470 245" style="height:246px"><defs><linearGradient id="beam" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#eda921" stop-opacity=".8"/><stop offset="1" stop-color="#eda921" stop-opacity=".12"/></linearGradient></defs><g class="boil">${ART.street()}</g><g class="walk" id="walker" tabindex="0" role="slider" aria-label="Walk him home" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><rect x="-34" y="-122" width="68" height="134" fill="transparent"/>${ART.walker()}</g></svg>`) + w(17, "drag me home →", { c: "s" }) + `<p class="w" id="walked" style="top:648px"></p>` + w(21, "lumens lost = (feelings)²", { c: "caps" }) + at(330, 716, 130, ART.svg("0 0 130 100", ART.P("M8 4L8 92L124 92M8 88C50 88 84 80 96 10M100 24L96 10L86 20", 2)), "boil"), on: p => street(p) },

    { html: w(2, "People who knew me", { c: "h u" }) + w(3, "until 14 October. Eleven seconds of dark.|When the lights came back on, I hadn’t.", { c: "s" }) + `<div class="pics at" style="left:0;top:206px">${PEOPLE.map(([k, a, , r]) => `<button class="pic" data-p="${k}" style="--r:${r}deg">${ART.photo(k)}<em>${a}</em></button>`).join("")}</div>` + w(20, "(press one. it’s fine. they won’t mind.)", { c: "s", dy: 14 }) + w(21, "note: cats exempt. why?", { c: "caps", dy: 20 }), on: p => people(p) },

    { html: w(2, "Experiment 4", { c: "h u" }) + w(3, "How far away is far enough?") + at(86, 176, 300, [0, 1, 2, 3, 4].map(() => ART.bulb()).join(""), "bulbs") + at(0, 300, 472, `<svg class="art" viewBox="0 -130 472 140" style="height:140px"><g class="boil"><g id="them">${["M0 0", "M34 0", "M66 0"].map((_, i) => `<g transform="translate(${18 + i * 36} 0) scale(${1 - i * 0.07})">${ART.F("M-13 -40C-14 -62 14 -62 13 -40L11 0L-11 0Z", "var(--paper)")}${ART.P("M-10 0L-13 -42C-14 -62 14 -62 13 -42L10 0M0 -2L0 -30M-12 -82C-12 -100 12 -100 12 -82C12 -64 -12 -64 -12 -82M4 -78C7 -75 9 -76 10 -78", 2.3)}${ART.dot(3, -84, 1.7)}${ART.dot(9, -84, 1.7)}</g>`).join("")}</g><g id="sub">${ART.walker()}</g></g></svg>`) + `<input class="far" id="far" type="range" min="0" max="500" value="300" aria-label="Distance from other people in metres" style="left:0;top:448px">` +
      `<div class="tab caps" style="top:504px"><b>distance</b><b id="d1"></b><b>things broken</b><b id="d2"></b><b>last time anyone|</b><b id="d3"></b><b>said my name</b><b></b></div>`.replace("|", "") + `<p class="w" id="concl" style="top:684px;white-space:normal;width:472px"></p>` + w(21, "drag the dot", { c: "s", dy: 20 }), on: p => distance(p) },

    { html: w(2, "Silk, version 2.5", { c: "h u" }) + w(3, "holds 68 kg. holds one (1) of me.", { c: "s" }) + w(5, "T = mg + ma", { c: "caps" }) + w(7, "upside down,|the worries|fall out of|your pockets", { c: "s" }) + w(13, "worry, kg|rent 4|sorry 11|her laugh 0", { c: "caps" }) + w(18, "swing me hard →", { c: "s", r: -4 }) + `<svg class="at hangs" id="hang" viewBox="0 0 472 860" style="left:0;top:0;width:472px;height:860px;overflow:visible;pointer-events:none"><g id="pend"><path id="thr" fill="none" stroke="#2c2a2b" stroke-width="2"/><g id="hung" style="pointer-events:all"><g class="boil"><g transform="translate(-85 0) scale(.85)">${ART.hang()}</g></g></g></g></svg>`, on: p => swing(p) },

    { html: w(2, "Things I didn’t send", { c: "h u" }) + `<div class="phone" style="left:30px;top:128px"><div class="drafts">${DRAFTS.map((d, i) => `<button class="draft" data-i="${i}" aria-pressed="${!i}"><small>to ${d[0]}</small>${d[1]}</button>`).join("")}</div></div>` + `<button class="pill at" id="send" style="left:120px;top:500px">fold it and throw it</button><p class="w" id="back" style="top:612px;white-space:normal;width:472px" aria-live="polite">No signal. I use the window.</p>${w(21, "range: 40 m, or one stranger", { c: "caps" })}<div class="plane" id="plane">${ART.plane}</div>`, on: p => send(p) },

    { html: w(2, "Patrol, 2am", { c: "h u" }) + w(3, "Things fall. I’m usually nearby. That’s|either heroism or the reason they fall.", { c: "s" }) + `<div class="sky" id="sky" style="left:0;top:196px"><svg class="art boil" viewBox="0 0 472 520" style="position:absolute;inset:0;height:520px">${ART.P("M0 60L96 60M150 520L150 190L250 190L250 520M300 520L300 120L400 120L400 520M0 70L0 520M96 60L96 520M0 516L472 512", 1.8)}${[[20, 110], [56, 110], [20, 170], [56, 170], [20, 230], [56, 230], [166, 220], [210, 220], [166, 280], [210, 280], [316, 150], [358, 150], [316, 210], [358, 210], [316, 270], [358, 270]].map(([x, y]) => ART.P(`M${x} ${y}h24v32h-24z`, 1.2)).join("")}<g transform="translate(6 0)">${ART.perch()}</g></svg><svg class="thread" viewBox="0 0 472 520"></svg></div><p class="w" id="score" style="top:724px" aria-live="polite">Tap things before they land.</p><button class="pill at" id="go" style="left:120px;top:774px">go out</button>`, on: p => patrol(p), off: () => stopPatrol && stopPatrol() },

    { html: w(2, "14 Oct", { c: "h u" }) + `<div id="under">${w(5, "I keep writing that I break things.|Everyone breaks things.|Junie once broke my arm.|She signed the cast.")}${w(10, "I don’t think that was the problem.")}${w(12, "I think the problem is that I left|every room before anyone|could say it was fine.")}${w(17, "Nobody forgot me first.|I practised.")}</div><canvas class="scrib" width="944" height="1300" style="left:-8px;top:132px;width:488px;height:650px"></canvas><button class="link at" id="rub" style="left:96px;top:806px">rub out the scribble</button>`, on: p => scratch(p) },

    { html: `<svg class="string" viewBox="0 0 600 90" aria-hidden="true"><path d="M0 8Q75 62 150 20T300 24T450 18T600 10" fill="none" stroke="#2c2a2b" stroke-width="2.4"/>${[40, 95, 150, 205, 260, 315, 370, 425, 480, 540].map((x, i) => `<path class="sb" data-i="${i}" d="M${x} ${[36, 40, 21, 11, 14, 27, 34, 25, 10, 8][i] + 2}c-10 10-8 24 0 26c8-2 10-16 0-26z" stroke="#2c2a2b" stroke-width="2"/>`).join("")}</svg>` + w(3, "Is somebody reading this?", { c: "h" }) + w(5, "The pages keep turning when I’m not|touching them. The pencil moves.") + w(7, "If you’re there, write something.|I’ll be over here, not hoping.") +
      `<form class="note" id="note" style="top:360px"><label for="nm">your name</label><input id="nm" maxlength="18" autocomplete="off" required><label for="ms" style="margin-top:36px">anything you like</label><textarea id="ms" maxlength="80" rows="2"></textarea><button class="pill" style="margin-top:26px">leave it on the page</button><div style="font-size:23px;line-height:27px;margin-top:16px">Only kept in this browser. Nobody else sees it.</div></form><div id="reply" aria-live="polite"></div>`, on: p => reader(p) },

    { cover: 1, html: `${at(150, 150, 300, ART.svg("-60 -50 120 100", ART.moth().replace(/<\/?svg[^>]*>/g, "")), "lastmoth")}<div class="label" style="top:440px"><div>property of ${owner}</div><div id="with">If found, somebody read it.</div></div><button class="link at" id="again" style="left:130px;top:660px;width:360px">rub it all out, start again</button>`, on: p => { $("#with", p).textContent = M.name ? `and ${M.name}, who reads other people’s diaries` : "If found, somebody read it."; } },
  ];

  /* ---------- binding the book ---------- */
  const N = PAGES.length, pages = PAGES.map((d, i) => {
    const p = el(`<section class="page ${d.cover ? "cover" : "ruled"} ${i % 2 ? "l" : "r"}" aria-label="${i === 0 ? "Front cover" : i === N - 1 ? "Back cover" : "Page " + i}"></section>`);
    p.innerHTML = (d.cover ? "" : `<i class="hole" style="top:96px"></i><i class="hole" style="top:415px"></i><i class="hole" style="top:734px"></i>`) + (d.cover ? d.html : `<div class="c">${d.html}</div>`) + `<canvas class="scratch" width="900" height="1290"></canvas>`;
    let n = 0; $$(".w span", p).forEach(s => { const t = clamp(s.textContent.length * 0.022, 0.2, 0.9); s.style.setProperty("--t", t + "s"); s.style.setProperty("--d", 0.35 + n + "s"); n += t * 0.75; });
    $$(".ln", p).forEach((s, k) => s.style.setProperty("--d", 0.3 + Math.min(1.2, k * 0.012) + "s"));
    return p;
  });
  let wide = null, leaves = [], t = 0, started = new Set();
  const cur = () => (wide ? (t === 0 ? 0 : Math.min(N - 1, 2 * t - 1)) : t), seen = i => (wide ? i === 2 * t - 1 || i === 2 * t : i === t), last = () => (wide ? N / 2 : N - 1);
  function bind() {
    const W = innerWidth, H = innerHeight, now = W / H > 1.05 && W > 820; document.body.classList.toggle("narrow", !now); document.body.classList.toggle("flat", H < 560);
    const s = now ? Math.min((W - 210) / 1220, (H - 74) / 872) : Math.min((W - 14) / 622, (H - (H < 560 ? 60 : 172)) / 868);
    const b = $("#book"); b.style.setProperty("--s", s); b.style.setProperty("--by", (now ? -24 : H < 560 ? -22 : -78) + "px");
    if (now !== wide) {
      const keep = wide === null ? M.at : cur(); wide = now; t = wide ? Math.ceil(keep / 2) : Math.min(keep, N - 1);
      const box = $("#leaves"); leaves = []; box.textContent = "";
      for (let i = 0; i < N; i += wide ? 2 : 1) { const l = el(`<div class="leaf"><div class="face"></div><div class="face back"></div></div>`); l.children[0].append(pages[i]); if (wide) l.children[1].append(pages[i + 1]); else l.children[1].append(el(`<div class="page ruled l"></div>`)); box.append(l); leaves.push(l); }
      pages.forEach((p, i) => p.classList.toggle("l", wide && i % 2 === 1));
      box.style.transition = "none"; place(0); $("#wire").innerHTML = Array.from({ length: 22 }, (_, i) => `<i style="top:${26 + i * 37.4}px"></i>`).join("");
    } else slide();
  }
  const slide = () => $("#book").style.setProperty("--bx", (wide ? (t === 0 ? -300 : t === last() ? 300 : 0) : -300) * +$("#book").style.getPropertyValue("--s") + "px");
  function place(moving) {
    slide();
    leaves.forEach((l, i) => { const on = i < t; l.classList.toggle("turned", on); l.style.zIndex = l === moving ? 99 : on ? i + 1 : leaves.length - i; const near = wide ? i >= t - 2 && i <= t + 1 : i >= t - 1 && i <= t + 1; l.classList.toggle("off", !(near && (wide || i >= t || l === moving))); });
    pages.forEach((p, i) => { const v = seen(i); p.inert = !v; if (v && !p.classList.contains("on")) { p.classList.add("on", "fresh"); setTimeout(() => p.classList.remove("fresh"), 2900); if (!started.has(i) || PAGES[i].cover) { started.add(i); PAGES[i].on && PAGES[i].on(p); paint(i); } } else if (!v && p.classList.contains("on")) { p.classList.remove("on"); PAGES[i].off && PAGES[i].off(); } });
    M.at = cur(); save(); const a = M.at, z = wide ? Math.min(N - 2, a + 1) : a;
    $("#where").textContent = t === 0 ? "" : t === last() ? "the end" : wide && z !== a ? `${a} and ${z} of ${N - 2}` : `${a} of ${N - 2}`; $("#prev").disabled = t === 0; $("#next").disabled = t === last(); $("#next").textContent = t === 0 ? "open it" : "turn the page";
  }
  let busy = 0;
  function turn(d) { const n = clamp(t + d, 0, last()); if (n === t || performance.now() < busy) return; busy = performance.now() + (calm ? 0 : 420); document.body.classList.remove("drawing"); $("#t-pencil").setAttribute("aria-pressed", false); const l = leaves[d > 0 ? t : n]; t = n; snd.page(); place(l); setTimeout(() => place(0), calm ? 0 : 960); }

  /* ---------- 1: the face ---------- */
  const SAY = ["um.", "are you poking me?", "nobody does that.", "careful. things break.", "…", "ok. hi."]; let eyes = null;
  function poke(p) { const b = $("#poke", p), s = $("#say", p); let i = 0, z = 0; eyes = b; const doze = () => { clearTimeout(z); z = setTimeout(() => { b.classList.add("asleep"); s.textContent = "z z z"; }, 7000); }; doze(); b.onclick = () => { b.classList.remove("asleep"); i = (i + 1) % SAY.length; s.textContent = SAY[i]; snd.pencil(); doze(); }; }
  /* ---------- 2: names, and the crayon ---------- */
  function names(p) {
    $$(".names button", p).forEach(b => { const k = b.dataset.n, show = () => { if (k === "m") b.classList.toggle("yes", M.yes); else b.classList.toggle("no", M.no.includes(k)); b.setAttribute("aria-pressed", k === "m" ? M.yes : M.no.includes(k)); }; show();
      b.onclick = () => { snd.pencil(); if (k === "m") M.yes = !M.yes; else M.no = M.no.includes(k) ? M.no.filter(x => x !== k) : [...M.no, k]; if (M.no.length === NAMES.length) { M.yes = true; $$(".names button", p).at(-1).classList.add("yes"); } show(); save(); }; });
  }
  const local = (e, c, W, H) => { const r = c.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H]; };
  function strokes(c, W, H, fn, end) { let q = null; c.onpointerdown = e => { c.setPointerCapture(e.pointerId); q = local(e, c, W, H); fn(q, q, true); snd.pencil(); e.stopPropagation(); }; c.onpointermove = e => { if (!q) return; const n = local(e, c, W, H); fn(q, n); q = n; if (Math.random() < 0.12) snd.pencil(); }; c.onpointerup = c.onpointercancel = () => { if (q && end) end(); q = null; }; }
  function crayon(p) {
    const c = $(".mask canvas", p), g = c.getContext("2d"); let k = "#eda921"; g.setTransform(2, 0, 0, 2, -40, 0); g.clip(new Path2D(ART.maskD + "M62 206L48 214L44 242L58 270L88 286L122 294L150 296L178 294L212 286L242 270L256 242L252 214L230 206Z")); g.lineCap = "round";
    const go = (a, b) => { g.strokeStyle = k; for (let i = 0; i < 5; i++) { g.globalAlpha = rand(0.25, 0.6); g.lineWidth = rand(1, 3.6); const x = rand(-7, 7), y = rand(-7, 7); g.beginPath(); g.moveTo(a[0] + x, a[1] + y); g.lineTo(b[0] + x + 0.1, b[1] + y); g.stroke(); } };
    strokes(c, 260, 300, (a, b) => go([a[0] + 20, a[1]], [b[0] + 20, b[1]]));
    $$(".inks button", p).forEach(b => (b.onclick = () => { k = b.dataset.k; $$(".inks button", p).forEach(o => o.setAttribute("aria-pressed", o === b)); snd.pencil(); }));
  }
  /* ---------- 3: six lamps ---------- */
  function street(p) {
    const s = $("#walker", p), v = s.ownerSVGElement, lamps = $$(".lampo", p), wins = $$(".win", p), line = $("#walked", p); let x = 16, hot = false, stop = 0;
    const show = () => { s.setAttribute("transform", `translate(${x} 226) scale(.82)`); s.setAttribute("aria-valuenow", Math.round(((x - 16) / 434) * 100)); let n = 0; lamps.forEach(l => { const o = Math.abs(+l.dataset.x + 16 - x) < 40; if (o) n++; if (o && !l.classList.contains("out")) snd.fuse(); l.classList.toggle("out", o); }); wins.forEach(l => l.classList.toggle("out", Math.abs(+l.dataset.x - x) < 46)); const home = x > 440; v.classList.toggle("home", home); line.innerHTML = home ? "<span>Home. Nobody hurt.</span><span>Nobody there, either.</span>" : n ? "<span>“Hey! Who turned that off?”</span>" : ""; };
    const go = n => { x = clamp(n, 16, 450); s.classList.add("moving"); clearTimeout(stop); stop = setTimeout(() => s.classList.remove("moving"), 200); show(); };
    s.onpointerdown = e => { hot = true; s.setPointerCapture(e.pointerId); e.stopPropagation(); }; s.onpointermove = e => hot && go(local(e, v, 470, 245)[0]); s.onpointerup = s.onpointercancel = () => (hot = false);
    s.onkeydown = e => { const d = { ArrowRight: 12, ArrowLeft: -12 }[e.key]; if (d) { go(x + d); e.stopPropagation(); e.preventDefault(); } }; show();
  }
  /* ---------- 4: photographs ---------- */
  function people(p) { $$(".pic", p).forEach((b, i) => (b.onclick = () => { const [k, a, z] = PEOPLE[i], g = b.classList.toggle("flip"); if (k !== "cat") b.classList.toggle("gone", g); $("em", b).textContent = g ? z : a; g ? (k === "cat" ? snd.soft() : snd.fuse()) : snd.pencil(); if (k === "cat" && g) { const h = el(`<span class="pop" style="left:66px;top:40px;width:40px">${ART.heart}</span>`); b.append(h); setTimeout(() => h.remove(), 1300); } if (g && k === "junie") flicker(); })); }
  /* ---------- 5: how far ---------- */
  function distance(p) {
    const r = $("#far", p), B = $$(".bulbs .art", p), sub = $("#sub", p); let was = 0;
    const show = () => { const m = +r.value, n = m < 20 ? 5 : m < 60 ? 4 : m < 120 ? 3 : m < 200 ? 2 : m < 320 ? 1 : 0, k = 1.05 - (m / 500) * 0.72; B.forEach((b, i) => b.classList.toggle("bust", i < n)); if (n > was) snd.glass(); was = n; sub.setAttribute("transform", `translate(${138 + (m / 500) * 316} 0) scale(${k})`); $("#d1", p).textContent = m + " m"; $("#d2", p).textContent = `${n} of 5`; $("#d3", p).textContent = m < 20 ? "just now. shouting" : m < 120 ? "today, nearly" : m < 320 ? `${Math.round(m / 9)} days` : "can’t remember"; $("#concl", p).textContent = m < 20 ? "Everything breaks. Somebody laughed, though." : m < 200 ? "Could be worse. Somebody waved. I think at a bus." : m < 320 ? "Almost safe. Still one bulb. Still one." : m < 480 ? "Nothing breaks." : "Nothing breaks. Nothing anything."; };
    r.oninput = show; r.onpointerdown = e => e.stopPropagation(); show();
  }
  /* ---------- 6: a pendulum ---------- */
  let step6 = null;
  function swing(p) {
    const c = $(".c", p), g = $("#pend", p), h = $("#hung", p), thr = $("#thr", p), X = 296, L = 196, WORDS = ["rent", "physics quiz", "sorry", "the kettle", "14 Oct", "sorry again", "keys", "what if", "a bus ticket", "her laugh"]; let a = 0.35, v = 0, grab = false, next = 0, n = 0; const bits = [];
    const draw = () => { const x = X + Math.sin(a) * L, y = Math.cos(a) * L; thr.setAttribute("d", `M${X} 0Q${(X + x) / 2 + v * 200} ${y / 2} ${x} ${y}`); h.setAttribute("transform", `translate(${x} ${y}) rotate(${(-a * 180) / Math.PI})`); return [x, y]; };
    h.onpointerdown = e => { grab = true; h.setPointerCapture(e.pointerId); e.stopPropagation(); }; h.onpointermove = e => { if (!grab) return; const q = local(e, $("#hang", p), 472, 860), n = clamp(Math.atan2(q[0] - X, Math.max(60, q[1])), -0.95, 0.6); v = clamp((n - a) * 0.5, -0.07, 0.07); a = n; }; h.onpointerup = h.onpointercancel = () => (grab = false);
    step6 = now => { if (!grab) { v += -0.0023 * Math.sin(a); v *= 0.9965; a = clamp(a + v, -1, 0.66); if (calm) v *= 0.9; } const [x, y] = draw();
      if (Math.abs(v) > 0.021 && now > next && n < WORDS.length) { next = now + 420; const b = el(`<span class="bit">${WORDS[n++]}</span>`); c.append(b); bits.push({ b, x: clamp(x - 30, 0, 340), y: y + 70, vx: v * 50, vy: 0, r: 0, w: 0, f: 760 + ((n * 31) % 58), k: 0 }); snd.pencil(); }
      bits.forEach(o => { if (o.k > 3) return; o.vy += 0.42; o.x = clamp(o.x + o.vx, 0, 472 - o.b.offsetWidth); o.y += o.vy; o.r += o.vx * 1.2; if (o.y > o.f) { o.y = o.f; o.vy *= -0.38; o.vx *= 0.6; o.r *= 0.5; o.k++; } o.b.style.transform = `translate(${o.x}px,${o.y}px) rotate(${o.r}deg)`; }); };
    draw();
  }
  /* ---------- 7: paper planes ---------- */
  function send(p) {
    const D = $$(".draft", p), go = $("#send", p), out = $("#back", p), pl = $("#plane", p); let i = 0; const pick = k => { i = k; D.forEach((d, j) => d.setAttribute("aria-pressed", j === k)); };
    D.forEach((d, k) => (d.onclick = () => { pick(k); snd.pencil(); }));
    go.onclick = async () => { const k = i, lost = DRAFTS[k][2] === null, fly = (f, ms) => pl.animate(f.map(([x, y, r, s, o]) => ({ transform: `translate(${x}px,${y}px) rotate(${r}deg) scale(${s})`, opacity: o ?? 1 })), { duration: calm ? 1 : ms, easing: "ease-in-out", fill: "forwards" }).finished; go.disabled = true; out.textContent = ""; snd.page();
      await fly([[190, 480, 10, 0.4], [150, 420, 0, 1], [260, 260, -14, 1.1], [420, 60, -30, 0.8], [560, -140, -34, 0.5]], 1900);
      if (lost) { await new Promise(r => setTimeout(r, calm ? 0 : 1300)); out.textContent = "That one didn’t come back."; snd.soft(); } else { await fly([[-160, 120, 30, 0.6], [60, 330, 18, 1], [240, 560, 8, 1], [330, 690, 24, 1]], 1900); out.textContent = `It came back. Someone wrote on the wing: “${DRAFTS[k][2]}”`; snd.page(); pick((k + 1) % 3); } go.disabled = false; };
  }
  /* ---------- 8: patrol ---------- */
  let stopPatrol = null, step8 = null;
  function patrol(p) {
    const sky = $("#sky", p), th = $(".thread", p), go = $("#go", p), out = $("#score", p), K = Object.keys(ART.things), THANKS = ["“huh. lucky.”", "“was that wind?”", "“who threw that?”", "“ok, weird.”", "“did you see…” “see what?”"]; let live = [], got = 0, lost = 0, end = 0, next = 0, n = 0;
    const clean = () => { live.forEach(o => o.b.remove()); live = []; step8 = null; go.hidden = false; };
    const snag = o => { if (o.done) return; o.done = true; got++; snd.soft(); const l = document.createElementNS("http://www.w3.org/2000/svg", "line"); [["x1", 40], ["y1", 24], ["x2", o.x + 37], ["y2", o.y + 38]].forEach(([a, b]) => l.setAttribute(a, b)); th.append(l); setTimeout(() => l.remove(), 260); o.b.animate([{ transform: `translate(${o.x}px,${o.y}px)` }, { transform: "translate(12px,10px) scale(.3)", opacity: 0.2 }], { duration: 260, fill: "forwards" }).finished.then(() => o.b.remove()); const t = el(`<span class="pop" style="left:${clamp(o.x - 40, 0, 250)}px;top:${o.y}px">${THANKS[got % THANKS.length]}</span>`); sky.append(t); setTimeout(() => t.remove(), 1300); live = live.filter(q => q !== o); tell(); };
    const tell = () => (out.textContent = `caught ${got}, dropped ${lost}`);
    go.onclick = () => { got = lost = n = 0; next = 0; end = performance.now() + 22000; go.hidden = true; tell(); let prev = 0;
      step8 = now => { const dt = clamp((now - (prev || now)) / 16.7, 0, 3); prev = now;
        if (now > next && now < end) { next = now + Math.max(520, 1250 - n * 38); const b = el(`<button class="fall" aria-label="Catch the falling thing">${ART.thing(K[n % K.length])}</button>`), o = { b, x: rand(96, 392), y: 20, vy: 0.9 + n * 0.05, r: 0, w: rand(-2, 2) }; n++; b.onpointerdown = e => { e.stopPropagation(); snag(o); }; b.onclick = () => snag(o); sky.append(b); live.push(o); }
        live.slice().forEach(o => { o.vy += 0.028 * dt; o.y += o.vy * dt; o.r += o.w * dt; o.b.style.transform = `translate(${o.x}px,${o.y}px) rotate(${o.r}deg)`; if (o.y > 452) { lost++; live = live.filter(q => q !== o); o.b.style.pointerEvents = "none"; snd.glass(); o.b.animate({ opacity: [1, 0] }, 500).finished.then(() => o.b.remove()); tell(); } });
        if (now > end && !live.length) { M.best = Math.max(M.best, got); save(); clean(); go.textContent = "go out again"; out.textContent = `Caught ${got}. Dropped ${lost}. Thanked by: 0.`; } }; };
    stopPatrol = () => { if (step8) { clean(); out.textContent = "Tap things before they land."; } };
  }
  /* ---------- 9: rub it out ---------- */
  function scratch(p) {
    const c = $(".scrib", p), g = c.getContext("2d", { willReadFrequently: true }), b = $("#rub", p), done = now => { M.clear = true; save(); c.style.opacity = 0; c.style.pointerEvents = "none"; b.style.display = "none"; if (!now) snd.soft(); }; if (M.clear) return done(1);
    g.lineCap = g.lineJoin = "round"; g.strokeStyle = "#2c2a2b"; for (let k = 0; k < 11; k++) { g.lineWidth = rand(8, 17); g.globalAlpha = 0.8; g.beginPath(); let x = 20, y = 60 + k * 118; g.moveTo(x, y); for (let i = 0; i < 46; i++) g.quadraticCurveTo(20 + i * 20 + rand(-20, 20), y + (i % 2 ? -104 : 104) + rand(-16, 16), 30 + i * 20, y + (i % 2 ? 70 : -70) + rand(-12, 12)); g.stroke(); }
    for (let k = 0; k < 9; k++) { g.lineWidth = rand(7, 15); g.beginPath(); g.moveTo(rand(0, 900), rand(40, 1260)); for (let i = 0; i < 15; i++) g.bezierCurveTo(rand(-60, 1000), rand(-20, 1320), rand(-60, 1000), rand(-20, 1320), rand(20, 920), rand(40, 1260)); g.stroke(); }
    g.globalAlpha = 1; g.globalCompositeOperation = "destination-out"; const ink = () => { const d = g.getImageData(0, 0, 944, 1300).data; let n = 0; for (let i = 3; i < d.length; i += 404) if (d[i] > 60) n++; return n; }, all = ink();
    strokes(c, 944, 1300, (a, q) => { g.lineWidth = 92; g.beginPath(); g.moveTo(...a); g.lineTo(q[0] + 0.1, q[1]); g.stroke(); }, () => ink() < all * 0.5 && done()); b.onclick = () => done();
  }
  /* ---------- 10: somebody is ---------- */
  function lights(now) { document.body.classList.add("known"); $$(".sb").forEach((b, i) => setTimeout(() => { b.classList.add("lit"); now || snd.lamp(i); }, now ? 0 : 300 + i * 260)); document.documentElement.style.setProperty("--dim", 0.28); }
  function reply(p, now) {
    const L = ["You wrote in my diary. Very rude.", "Nothing broke.", "I’ve checked twice.", "My name’s Arlo. I haven’t written that", "down since October."], box = $("#reply", p); $("#note", p).remove(); box.textContent = ""; let d = 0;
    const add = (row, text, c) => { const q = el(`<p class="w ${c || ""}" style="top:${row * 36}px"><span></span></p>`), s = q.firstChild; s.textContent = text; s.style.setProperty("--t", "1.1s"); s.style.setProperty("--d", (now ? 0 : d) + "s"); d += c ? 0.9 : 1.5; box.append(q); };
    add(10, M.name + " was here.", "mine"); const words = M.msg.match(/.{1,36}(\s|$)|\S{1,36}/g) || []; words.slice(0, 3).forEach((l, i) => add(11 + i, l.trim(), "mine")); d += 1.2; L.forEach((l, i) => add(15 + i + (i > 2 ? 1 : 0), l)); add(22, `Same time tomorrow, ${M.name}?`); return d;
  }
  function reader(p) { if (M.name) { reply(p, 1); return; } $("#note", p).onsubmit = e => { e.preventDefault(); const n = $("#nm", p).value.trim(); if (!n) return; M.name = n; M.msg = $("#ms", p).value.trim(); save(); document.activeElement.blur(); flicker(); const d = reply(p); setTimeout(() => lights(), calm ? 0 : d * 420); }; }

  /* ---------- the pencil: draw on any page ---------- */
  function paint(i) { const c = $(".scratch", pages[i]), g = c.getContext("2d"); g.clearRect(0, 0, 900, 1290); g.lineCap = g.lineJoin = "round"; (M.ink[i] || []).forEach(s => { for (let k = 0; k < s.length - 2; k += 2) line(g, s[k], s[k + 1], s[k + 2] ?? s[k], s[k + 3] ?? s[k + 1]); }); }
  const line = (g, a, b, x, y) => { g.strokeStyle = PAGES[0] && g.canvas.parentNode.classList.contains("cover") ? "#e9e4d8" : "#31486e"; g.globalAlpha = 0.85; g.lineWidth = 3.6; g.beginPath(); g.moveTo(a * 1.5, b * 1.5); g.lineTo(x * 1.5 + 0.1, y * 1.5); g.stroke(); };
  pages.forEach((p, i) => { const c = $(".scratch", p), g = c.getContext("2d"); let s = null; strokes(c, 600, 860, (a, b, first) => { if (first) { s = [a[0] | 0, a[1] | 0]; (M.ink[i] ||= []).push(s); g.lineCap = "round"; } s.push(b[0] | 0, b[1] | 0); line(g, ...a, ...b); }, () => { while (JSON.stringify(M.ink).length > 9e5) M.ink[i].shift(); save(); }); });
  const tool = (id, art, name, fn, press) => { const b = el(`<button id="${id}" ${press ? 'aria-pressed="false"' : ""}>${art}<span>${name}</span></button>`); b.onclick = () => fn(b); $("#tools").append(b); };
  tool("t-pencil", ART.pencil, "draw", b => b.setAttribute("aria-pressed", document.body.classList.toggle("drawing")), 1);
  tool("t-rub", ART.rubber, "rub out", () => { pages.forEach((_, i) => { if (seen(i)) { delete M.ink[i]; paint(i); } }); save(); snd.pencil(); });
  tool("t-sound", ART.ear, "sound", b => { ac ||= new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); loud = !loud; b.setAttribute("aria-pressed", loud); snd.soft(); }, 1);

  /* ---------- lamp, moth, and everything that moves ---------- */
  const flicker = () => { if (calm) return; const c = document.body.classList; snd.fuse(); c.add("out"); setTimeout(() => c.remove("out"), 120); setTimeout(() => c.add("out"), 230); setTimeout(() => c.remove("out"), 520); };
  const bug = $("#bug"), lamp = $("#dark"); bug.innerHTML = ART.moth(); const L = { x: innerWidth / 2, y: innerHeight * 0.4, tx: innerWidth / 2, ty: innerHeight * 0.4, hold: 0 }, B = { x: -60, y: innerHeight * 0.3, vx: 3, vy: 0, a: 0, rest: 0 };
  addEventListener("pointermove", e => { L.tx = e.clientX; L.ty = e.clientY; L.hold = performance.now() + 4000; B.rest = 0; }, { passive: true }); addEventListener("pointerdown", e => { L.tx = e.clientX; L.ty = e.clientY; L.hold = performance.now() + 4000; const d = Math.hypot(B.x - e.clientX, B.y - e.clientY); if (d < 130) { B.vx += ((B.x - e.clientX) / (d + 1)) * 16; B.vy += ((B.y - e.clientY) / (d + 1)) * 16; } }, { passive: true });
  let boil = 0, tick = 0, acc = 0, prev = 0;
  function frame(now) {
    requestAnimationFrame(frame); const dt = Math.min(100, now - (prev || now)); prev = now; acc = Math.min(acc + dt, 66); if (now > L.hold) { L.tx = innerWidth * (0.5 + 0.2 * Math.sin(now / 5200)); L.ty = innerHeight * (0.4 + 0.1 * Math.cos(now / 4100)); }
    while (acc >= 16.6) { acc -= 16.6; tick++; L.x += (L.tx - L.x) * 0.07; L.y += (L.ty - L.y) * 0.07; if (!calm) { const a = now / 900, gx = L.x + Math.cos(a) * 120 - B.x, gy = L.y + Math.sin(a * 1.4) * 90 - 30 - B.y; B.vx = clamp((B.vx + gx * 0.0022 + rand(-0.55, 0.55)) * 0.955, -14, 14); B.vy = clamp((B.vy + gy * 0.0022 + rand(-0.6, 0.6)) * 0.955, -14, 14); B.x += B.vx; B.y += B.vy; } if (step6 && pages[6].classList.contains("on")) step6(now); }
    if (step8) step8(now); lamp.style.transform = `translate3d(${L.x.toFixed(1)}px,${L.y.toFixed(1)}px,0)`;
    bug.style.transform = `translate(${B.x - 37}px,${B.y - 30}px) rotate(${clamp(B.vx * 5, -50, 50)}deg)`; bug.style.setProperty("--f", calm ? 1 : (0.66 + 0.34 * Math.cos(now / 34)).toFixed(2));
    if (now - boil > 190 && !calm) { boil = now; document.body.dataset.b = (+(document.body.dataset.b || 0) + 1) % 3; if (eyes && pages[1].classList.contains("on")) { const r = eyes.getBoundingClientRect(), dx = L.x - (r.left + r.width / 2), dy = L.y - (r.top + r.height / 2), d = Math.hypot(dx, dy) + 1, k = Math.min(1, d / 160); $(".pup", eyes).style.transform = `translate(${(dx / d) * 5 * k}px,${(dy / d) * 3 * k}px)`; } }
  }

  /* ---------- hands on ---------- */
  $("#filters").innerHTML = [3, 11, 27].map((s, i) => `<filter id="b${i}" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence baseFrequency=".018" numOctaves="2" seed="${s}"/><feDisplacementMap in="SourceGraphic" scale="4"/></filter>`).join("");
  $("#desk").style.backgroundImage = `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="900" height="600"><filter id="g"><feTurbulence type="fractalNoise" baseFrequency=".004 .11" numOctaves="4" seed="8" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .07 0 0 0 0 .04 0 0 0 0 .02 1.5 0 0 0 -.42"/></filter><rect width="900" height="600" filter="url(#g)"/></svg>`)}")`;
  $("#prev").onclick = () => turn(-1); $("#next").onclick = () => turn(1); $("[data-go]", pages[0]).onclick = () => turn(1);
  $("#again", pages[N - 1]).onclick = () => { M = fresh(); save(); location.reload(); };
  addEventListener("keydown", e => { if (e.target.matches("input,textarea") || e.altKey || e.ctrlKey || e.metaKey) return; if (e.key === "ArrowRight" || e.key === "PageDown") turn(1); if (e.key === "ArrowLeft" || e.key === "PageUp") turn(-1); });
  let sw = null; $("#book").addEventListener("touchstart", e => { sw = document.body.classList.contains("drawing") || e.touches.length > 1 || e.target.closest("canvas,input,textarea,.walk,#hung,.fall") ? null : [e.touches[0].clientX, e.touches[0].clientY]; }, { passive: true });
  $("#book").addEventListener("touchend", e => { if (!sw) return; const x = e.changedTouches[0].clientX - sw[0], y = e.changedTouches[0].clientY - sw[1]; if (Math.abs(x) > 50 && Math.abs(x) > Math.abs(y) * 1.5) turn(x < 0 ? 1 : -1); }, { passive: true });
  let typing = 0; addEventListener("resize", () => { if (document.activeElement.matches("input,textarea")) { typing = 1; return; } bind(); }); addEventListener("focusout", () => { if (typing) { typing = 0; setTimeout(bind, 300); } });
  bind(); if (M.name) lights(1); requestAnimationFrame(frame); if (/[?&]test/.test(location.search)) window.DIARY = { turn, M, go: n => { t = n; place(0); }, get wide() { return wide; } };
})();
