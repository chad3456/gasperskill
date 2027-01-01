/* A forgotten student's notebook. Plain JavaScript, no build step. Progress is kept in this browser only. */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const el = h => { const t = document.createElement("template"); t.innerHTML = h.trim(); return t.content.firstElementChild; };
  const calm = matchMedia("(prefers-reduced-motion:reduce)").matches, KEY = "freshman-diary-1", clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rand = (a, b) => a + Math.random() * (b - a);
  const say = t => { const b = $("#say-so"); b.textContent = t; b.classList.add("up"); clearTimeout(say.t); say.t = setTimeout(() => b.classList.remove("up"), 7000); };
  const fresh = () => ({ at: 0, no: [], yes: false, ink: {}, sent: [], best: 0, clear: false, name: "", msg: "", mood: "fine", splat: {}, lines: {}, mine: [], stick: {}, v: 2 });
  let M = fresh(); try { const old = JSON.parse(localStorage.getItem(KEY) || "{}"); M = Object.assign(M, old); if (Object.keys(old).length && !old.v) { const ids = ["cover", "me", "names", "street", "people", "far", "silk", "unsent", "patrol", "oct", "reader", "end"]; M.ink = Object.fromEntries(Object.entries(M.ink).map(([k, v]) => [ids[k] || k, v])); M.at = [0, 1, 2, 3, 4, 6, 8, 10, 11, 12, 13, 14][M.at] || 0; } } catch { }
  let full = 0; const save = () => { try { localStorage.setItem(KEY, JSON.stringify(M)); full = 0; } catch { if (!full++) say("This browser won’t save any more. Nothing new is being kept. Save a copy from the contents page, or throw some stickers away."); } };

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

  const dangle = (x, len) => `<button class="dangle at" style="left:${x}px;top:-4px;width:64px;--len:${len}px" aria-label="Susan the spider"><i></i>${ART.svg("-42 -26 84 72", ART.spider)}</button>`;
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

  const hello = p => { $("#who", p).textContent = WHO ? `Someone called ${WHO} writes in the back. I’ve read all of it. I think we’d get on.` : "I bought this for its sixty pages. I’ve counted. It keeps growing one."; $("#hello", p).textContent = M.name ? `So I’ll keep writing, ${M.name}, and you can keep turning. No idea which of us is braver.` : "So I’ll keep writing, and you can keep turning, whoever you are. No idea which of us is braver."; };
  const NAMES = ["Captain Fuse", "Night Light", "The Dimmer", "Mothman (taken)", "Lampshade", "Nobody"];
  const PEOPLE = [["mum", "Mum", "“Can I help you, love?” At her own front door.", -2], ["junie", "Junie. Best friend since we were six", "Asked if this seat was free. Then took the chair.", 1.6], ["okafor", "Mr Okafor. Saved me the burnt buns", "Charges me for them now.", 1.4], ["cat", "Biscuit", "Still sits on my feet. Nobody told the cat.", -1.8]];
  const DRAFTS = [["Mum", "I passed physics. You don’t know why I’m telling you.", "who is this?"], ["Junie", "They’re showing the bad shark film on Friday.", "wrong number i think"], ["whoever finds this", "I was here.", null]];

  const PAGES = [
    { id: "cover", web: 1, cover: 1, html: `<div class="at" style="left:96px;top:60px;width:430px"><svg class="art boil" viewBox="0 0 430 180" role="img" aria-label="Freshman Diary"><defs><path id="arc1" d="M14 92Q215 34 416 92"/><path id="arc2" d="M60 168Q215 118 370 168"/><pattern id="hat" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><rect width="5" height="5" fill="#3b2f1b"/><path d="M0 0V5" stroke="#eda921" stroke-width="6"/></pattern></defs><g font-family="Bowlby One" text-anchor="middle" fill="url(#hat)" stroke="#e9e4d8" stroke-width="2.2"><text font-size="61" textLength="404" lengthAdjust="spacingAndGlyphs"><textPath href="#arc1" startOffset="50%">FRESHMAN</textPath></text><text font-size="66" textLength="270" lengthAdjust="spacingAndGlyphs"><textPath href="#arc2" startOffset="50%">DIARY</textPath></text></g></svg></div>
      <div class="label"><div>property of ${owner}</div><div>if found, please leave it|</div><div>where it is. Nobody is looking.</div></div>${at(206, 480, 200, ART.mask())}${at(214, 770, 230, "open it", "", "button", 'data-go="1" style="left:190px;top:776px;width:230px;text-align:center;text-decoration:underline 2px #eda921;text-underline-offset:6px"')}`.replace("leave it|", "leave it") },

    { id: "me", title: "Orientation", html: w(2, "Mon 1 Sept. Orientation", { c: "h u" }) + w(4, "Stood in the wrong queue for forty|minutes. Nobody told me. Nobody looks,|which is normal now. The name on my|locker card is blank. I watched the|printer do it.") +
      at(76, 346, 300, ART.arlo(), "poke", "button", 'aria-label="Poke him" id="poke"') + `<div class="say" id="say" style="left:290px;top:322px" aria-live="polite">um.</div>` + w(18, "me, row 14, about to fall asleep", { x: 70, c: "s", r: -2 }) + w(20, "P = V × I|light = 299,792,458 m/s", { c: "caps" }) + w(21, "me = going the other way", { x: 0, dy: 36, c: "caps" }) + at(388, 706, 62, ART.bulb()),
      on: p => { poke(p); } },

    { id: "names", web: 1, title: "Names I could use", html: w(2, "Names I could use", { c: "h u" }) + w(3, "(since nobody is using mine)", { c: "s" }) + `<div class="names at" style="left:0;top:152px">${NAMES.map((n, i) => `<button data-n="${i}" aria-pressed="false">${n}</button>`).join("")}<button data-n="m" style="margin-top:12px">Moth<svg viewBox="0 0 150 62" aria-hidden="true"><path pathLength="1" d="M70 8C20 6 4 24 10 38C18 58 120 60 138 40C150 20 110 2 46 12" fill="none" stroke="#eda921" stroke-width="5" stroke-linecap="round"/></svg></button></div>` +
      w(4, "drawn to the light.|ruins your jumper.|seems right.", { x: 262, c: "s", r: -3, dy: 30 }) + at(92, 430, 270, `${ART.mask()}<canvas width="520" height="600"></canvas>`, "mask") + w(12, "costume:|curtain,|glue, my|own hands", { x: 364, c: "s", dy: 20 }) + at(0, 780, 200, ["#eda921", "#a4473a", "#4a5f83"].map((k, i) => `<button style="--k:${k}" aria-label="${["amber", "rust", "blue"][i]} crayon" aria-pressed="${!i}" data-k="${k}"></button>`).join(""), "inks") + w(21, "colour it in, I lost interest", { x: 186, dy: 32, c: "s" }),
      on: p => { names(p); crayon(p); } },

    { id: "street", title: "What happens", html: w(2, "What happens", { c: "h u" }) + w(4, "When I feel too much, the lights go|out. Not just mine. Everyone’s.|So I walk home the long way, and I|try to feel nothing for six lamps.") + at(0, 340, 472, `<svg class="art" viewBox="0 0 470 245" style="height:246px"><defs><linearGradient id="beam" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#eda921" stop-opacity=".8"/><stop offset="1" stop-color="#eda921" stop-opacity=".12"/></linearGradient></defs><g class="boil">${ART.street()}</g><g class="walk" id="walker" tabindex="0" role="slider" aria-label="Walk him home" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><rect x="-34" y="-122" width="68" height="134" fill="transparent"/>${ART.walker()}</g></svg>`) + w(17, "drag me home →", { c: "s" }) + `<p class="w" id="walked" style="top:648px"></p>` + w(21, "lumens lost = (feelings)²", { c: "caps" }) + at(330, 716, 130, ART.svg("0 0 130 100", ART.P("M8 4L8 92L124 92M8 88C50 88 84 80 96 10M100 24L96 10L86 20", 2)), "boil"), on: p => street(p) },

    { id: "people", web: 1, title: "People who knew me", html: w(2, "People who knew me", { c: "h u" }) + w(3, "until 14 October. Eleven seconds of dark.|When the lights came back on, I hadn’t.", { c: "s" }) + `<div class="pics at" style="left:0;top:206px">${PEOPLE.map(([k, a, , r]) => `<button class="pic" data-p="${k}" style="--r:${r}deg">${ART.photo(k)}<em>${a}</em></button>`).join("")}</div>` + w(20, "(press one. it’s fine. they won’t mind.)", { c: "s", dy: 14 }) + w(21, "note: cats exempt. why?", { c: "caps", dy: 20 }), on: p => people(p) },

    { id: "mood", title: "How I am", get mood() { return M.mood; }, html: w(2, "How I am (circle one)", { c: "h u" }) + `<div class="moods at" style="left:0;top:118px;width:472px">${ENDLESS.MOODS.map(m => `<button data-m="${m}">${m}</button>`).join("")}</div>` + at(86, 232, 300, "", "", "button", 'id="mug" aria-label="His face"') + `<div class="at" id="says" style="left:0;top:540px;width:472px" aria-live="polite"></div>`, on: p => feel(p) },

    { id: "far", title: "Experiment 4", html: w(2, "Experiment 4", { c: "h u" }) + w(3, "How far away is far enough?") + at(86, 176, 300, [0, 1, 2, 3, 4].map(() => ART.bulb()).join(""), "bulbs") + at(0, 300, 472, `<svg class="art" viewBox="0 -130 472 140" style="height:140px"><g class="boil"><g id="them">${["M0 0", "M34 0", "M66 0"].map((_, i) => `<g transform="translate(${18 + i * 36} 0) scale(${1 - i * 0.07})">${ART.F("M-13 -40C-14 -62 14 -62 13 -40L11 0L-11 0Z", "var(--paper)")}${ART.P("M-10 0L-13 -42C-14 -62 14 -62 13 -42L10 0M0 -2L0 -30M-12 -82C-12 -100 12 -100 12 -82C12 -64 -12 -64 -12 -82M4 -78C7 -75 9 -76 10 -78", 2.3)}${ART.dot(3, -84, 1.7)}${ART.dot(9, -84, 1.7)}</g>`).join("")}</g><g id="sub">${ART.walker()}</g></g></svg>`) + `<input class="far" id="far" type="range" min="0" max="500" value="300" aria-label="Distance from other people in metres" style="left:0;top:448px">` +
      `<div class="tab caps" style="top:504px"><b>distance</b><b id="d1"></b><b>things broken</b><b id="d2"></b><b>last time anyone|</b><b id="d3"></b><b>said my name</b><b></b></div>`.replace("|", "") + `<p class="w" id="concl" style="top:684px;white-space:normal;width:472px"></p>` + w(21, "drag the dot", { c: "s", dy: 20 }), on: p => distance(p) },

    { id: "call", title: "The call I didn’t take", mood: "guilty", html: w(2, "The call I didn’t take", { c: "h u" }) + w(3, "14 October, 9:12pm. Grandad rang.|I was busy being in a mood, so I let it.|At 9:14 every light went out.") + at(24, 262, 130, ART.svg("0 0 180 240", ART.handset), "ring boil", "button", 'id="ring" aria-label="Play the voicemail"') + w(8, "1 new voicemail", { x: 190, c: "caps" }) + `<button class="pill at" id="play" style="left:190px;top:336px">play it</button><svg class="wave at" viewBox="0 0 270 40" style="left:190px;top:396px;width:270px;height:40px" aria-hidden="true"><path d="M0 20H270" fill="none" stroke="#2c2a2b" stroke-width="2.4" stroke-linecap="round"/></svg><div id="vm" aria-live="polite"></div>`, on: p => call(p), off: () => hush() },

    { id: "silk", title: "Silk, version 2.5", html: w(2, "Silk, version 2.5", { c: "h u" }) + w(3, "holds 68 kg. holds one (1) of me.", { c: "s" }) + w(5, "T = mg + ma", { c: "caps" }) + w(7, "upside down,|the worries|fall out of|your pockets", { c: "s" }) + w(13, "worry, kg|rent 4|sorry 11|her laugh 0", { c: "caps" }) + w(18, "swing me hard →", { c: "s", r: -4 }) + `<svg class="at hangs" id="hang" viewBox="0 0 472 860" style="left:0;top:0;width:472px;height:860px;overflow:visible;pointer-events:none"><g id="pend"><path id="thr" fill="none" stroke="#2c2a2b" stroke-width="2"/><g id="hung" style="pointer-events:all"><g class="boil"><g transform="translate(-85 0) scale(.85)">${ART.hang()}</g></g></g></g></svg>`, on: p => swing(p) },

    { id: "web", title: "Susan’s web", html: w(2, "Susan’s web", { c: "h u" }) + w(3, "Spider. Lives on my window. She hasn’t|forgotten me. We’d never met.", { c: "s" }) + `<svg class="orb at" id="orb" viewBox="0 0 472 500" style="left:0;top:200px;width:472px;height:500px"><g class="boil"><path class="ln threads" stroke-width="1.7"/></g><g id="susan">${ART.spider}</g></svg>` + `<p class="w" id="left" style="top:720px;white-space:normal;width:472px" aria-live="polite">Pull it. It holds. Tap what’s stuck in it.</p>`, on: p => orb(p) },

    { id: "unsent", title: "Things I didn’t send", html: w(2, "Things I didn’t send", { c: "h u" }) + `<div class="phone" style="left:30px;top:128px"><div class="drafts">${DRAFTS.map((d, i) => `<button class="draft" data-i="${i}" aria-pressed="${!i}"><small>to ${d[0]}</small>${d[1]}</button>`).join("")}</div></div>` + `<button class="pill at" id="send" style="left:120px;top:500px">fold it and throw it</button><p class="w" id="back" style="top:612px;white-space:normal;width:472px" aria-live="polite">No signal. I use the window.</p>${w(21, "range: 40 m, or one stranger", { c: "caps" })}<div class="plane" id="plane">${ART.plane}</div>`, on: p => send(p) },

    { id: "patrol", title: "Patrol, 2am", html: w(2, "Patrol, 2am", { c: "h u" }) + w(3, "Things fall. I’m usually nearby. That’s|either heroism or the reason they fall.", { c: "s" }) + `<div class="sky" id="sky" style="left:0;top:196px"><svg class="art boil" viewBox="0 0 472 520" style="position:absolute;inset:0;height:520px">${ART.P("M0 60L96 60M150 520L150 190L250 190L250 520M300 520L300 120L400 120L400 520M0 70L0 520M96 60L96 520M0 516L472 512", 1.8)}${[[20, 110], [56, 110], [20, 170], [56, 170], [20, 230], [56, 230], [166, 220], [210, 220], [166, 280], [210, 280], [316, 150], [358, 150], [316, 210], [358, 210], [316, 270], [358, 270]].map(([x, y]) => ART.P(`M${x} ${y}h24v32h-24z`, 1.2)).join("")}<g transform="translate(6 0)">${ART.perch()}</g></svg><svg class="thread" viewBox="0 0 472 520"></svg></div><p class="w" id="score" style="top:724px" aria-live="polite">Tap things before they land.</p><button class="pill at" id="go" style="left:120px;top:774px">go out</button>`, on: p => patrol(p), off: () => stopPatrol && stopPatrol() },

    { id: "oct", web: 1, mood: "guilty", title: "14 Oct", html: w(2, "14 Oct", { c: "h u" }) + `<div id="under">${w(5, "I keep writing that I break things.|Everyone breaks things.|Junie once broke my arm.|She signed the cast.")}${w(10, "I don’t think that was the problem.")}${w(12, "I think the problem is that I left|every room before anyone|could say it was fine.")}${w(17, "Nobody forgot me first.|I practised.")}</div><canvas class="scrib" width="944" height="1300" style="left:-8px;top:132px;width:488px;height:650px"></canvas><button class="link at" id="rub" style="left:96px;top:806px">rub out the scribble</button>`, on: p => scratch(p) },

    { id: "reader", title: "Is somebody reading this?", html: `<svg class="string" viewBox="0 0 600 90" aria-hidden="true"><path d="M0 8Q75 62 150 20T300 24T450 18T600 10" fill="none" stroke="#2c2a2b" stroke-width="2.4"/>${[40, 95, 150, 205, 260, 315, 370, 425, 480, 540].map((x, i) => `<path class="sb" data-i="${i}" d="M${x} ${[36, 40, 21, 11, 14, 27, 34, 25, 10, 8][i] + 2}c-10 10-8 24 0 26c8-2 10-16 0-26z" stroke="#2c2a2b" stroke-width="2"/>`).join("")}</svg>` + w(3, "Is somebody reading this?", { c: "h" }) + w(5, "The pages keep turning when I’m not|touching them. The pencil moves.") + w(7, "If you’re there, write something.|I’ll be over here, not hoping.") +
      `<form class="note" id="note" style="top:360px"><label for="nm">your name</label><input id="nm" maxlength="18" autocomplete="off" required><label for="ms" style="margin-top:36px">anything you like</label><textarea id="ms" maxlength="80" rows="2"></textarea><button class="pill" style="margin-top:26px">leave it on the page</button><div style="font-size:23px;line-height:27px;margin-top:16px">Only kept in this browser. Nobody else sees it.</div></form><div id="reply" aria-live="polite"></div>`, on: p => reader(p) },

    { id: "more", title: "Not the last page", web: 1, mood: "hopeful", html: w(2, "That was meant to be|the last page", { c: "h" }) + `<div class="w" id="hello" style="top:180px;white-space:normal;width:472px"></div>` + at(130, 400, 210, ART.arlo("hopeful")) + `<div class="w body" id="who" style="top:648px;white-space:normal"></div>` + w(21, "keep turning →", { c: "caps" }) + dangle(404, 74), on: p => { hello(p); } },
  ];

  /* ---------- the pages after the story: real notes first, then Arlo, for ever ---------- */
  let NOTES = [], WHO = ""; const S = PAGES.length, ruler = document.createElement("canvas").getContext("2d"), day = d => { const x = new Date(d); return isNaN(x) ? "" : x.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }); };
  const safe = (u, hosts) => { try { const x = new URL(u); return x.protocol === "https:" && hosts.some(h => x.hostname === h || x.hostname.endsWith("." + h)) ? x.href : ""; } catch { return ""; } };
  function useNotes(list) { ruler.font = '31px "Nanum Pen Script", cursive'; NOTES = (Array.isArray(list) ? list : []).filter(n => n && n.id && (n.text || n.image)).flatMap(n => ENDLESS.paginate(n, 462, 16, t => ruler.measureText(t).width)); }
  function noteSpec(q) {
    const n = q.note, url = safe(n.url, ["substack.com"]), img = q.part ? "" : safe(n.image, ["substack-post-media.s3.amazonaws.com", "substackcdn.com"]), rows = q.lines.filter(Boolean).length ? q.lines.length : 0, tall = (16 - rows) * 36 - 34, wd = Math.min(440, n.w && n.h ? ((tall - 20) * n.w) / n.h : 400), ht = n.w && n.h ? (wd * n.h) / n.w : tall - 20, top = 144 + (img ? Math.ceil((ht + 34) / 36) * 36 : 0), room = 756 - top - rows * 36, A = ["moth", "bulb", "spider", "walker"], sub = [n.about ? "re: " + n.about : "", q.parts > 1 ? `(${q.part + 1} of ${q.parts})` : ""].filter(Boolean).join(" ");
    return { id: q.id, web: 1, title: "Note, " + day(n.date), note: 1, html: w(2, day(n.date), { c: "h u" }) + (sub ? `<div class="about at" style="left:0;top:108px">${esc(sub)}</div>` : "") + (img ? `<button class="pic shotpic at" style="left:${(472 - wd - 20) / 2}px;top:150px;width:${wd + 20}px;--r:${n.id % 2 ? -0.8 : 0.9}deg" aria-label="Look closer at the picture"><img src="${esc(img)}" style="height:${ht}px" alt="Picture from this note" loading="lazy" referrerpolicy="no-referrer"></button>` : "") +
      (rows ? `<div class="typed at" dir="auto" style="left:0;top:${top}px">${q.lines.map(l => `<div>${esc(l) || "&nbsp;"}</div>`).join("")}</div>` : "") + (room > 230 ? (k => at(236 - (k === "bulb" ? 45 : 80), top + rows * 36 + (room - 150) / 2, k === "bulb" ? 90 : 160, doodle(k, 0)))(A[n.id % 4]) : "") + (url ? `<a class="link at s" style="left:0;top:756px" target="_blank" rel="noopener noreferrer" href="${esc(url)}">${esc(WHO ? WHO + ", on Substack" : "on Substack")} ↗</a>` : ""),
      on: p => { const b = $(".shotpic", p); if (b) b.onclick = () => { $("#look img").src = img; $("#look").showModal(); }; } };
  }
  const doodle = (k, n) => k === "face" ? "" : k === "bulb" ? ART.bulb() : k === "spider" ? ART.svg("-60 -50 120 110", ART.spider, "boil") : k === "moth" ? ART.moth() : k === "web" ? ART.svg("-60 -60 120 120", ART.P(ART.splat(50, n + 2), 1.6)) : k === "cat" ? ART.photo("cat") : k === "walker" ? ART.svg("-60 -125 120 130", ART.walker()) : k === "mask" ? ART.mask() : ART.thing(Object.keys(ART.things)[n % Object.keys(ART.things).length]);
  const SIZE = { face: 250, bulb: 130, spider: 170, moth: 210, web: 230, cat: 260, walker: 200, mask: 200, thing: 150 };
  function laterSpec(n) {
    const d = ENDLESS.later(n), wd = SIZE[d.draw], x = d.flip ? 472 - wd - 6 : 6, mid = 290;
    return { id: d.id, web: n % 2, title: "Day " + d.day, mood: d.mood, html: w(2, "Day " + d.day, { c: "h u" }) + `<div class="body at" style="left:0;top:144px">${d.start}</div><div class="body at" style="left:0;top:216px">${d.aside}</div>` +
      `<div class="at pet" style="left:${x}px;top:${mid + 20}px;width:${wd}px">${d.draw === "face" ? ART.arlo(d.mood) : doodle(d.draw, n)}</div>` + `<div class="at caps stat" style="left:${d.flip ? 0 : wd + 30}px;top:${mid + 70}px;width:${Math.max(150, 430 - wd)}px">feeling: ${d.mood}<br>away: ${d.far} m<br>bulbs lost: ${d.bulbs}</div>` +
      (d.ask ? `<div class="body at" style="left:0;top:576px">${d.end}</div><label class="body at mine" style="left:0;top:684px">${d.ask}<input class="yours" maxlength="60" autocomplete="off"></label>` : `<div class="body at" style="left:0;top:648px">${d.end}</div>`) + (n % 4 === 2 ? dangle(396, 120) : ""),
      on: p => { const q = $(".yours", p); if (q) { q.value = M.lines[d.id] || ""; q.oninput = () => { if (q.value) M.lines[d.id] = q.value; else delete M.lines[d.id]; save(); }; } } };
  }
  /* your own pages sit straight after the story, newest first */
  const base = () => S + M.mine.length;
  function mySpec(e) {
    const d = new Date(e.at), when = d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" }), clock = d.toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit", hour12: true }).replace(" ", "");
    return { id: "my" + e.id, web: 1, title: when, html: w(2, when, { c: "h u" }) + `<div class="about at" style="left:0;top:108px">${e.cont ? "(carried on)" : clock}</div><textarea class="mytext at" aria-label="Write on this page" placeholder="Dear diary," spellcheck="false"></textarea><button class="link at w s" data-do="tear" style="left:0;top:756px">tear it out</button><button class="link at w s" data-do="new" style="left:250px;top:756px">another new page</button>`,
      on: p => { const q = $(".mytext", p); q.value = e.text; const spill = () => q.isConnected && q.scrollHeight > q.clientHeight + 2 && carry(e, q); setTimeout(spill); q.oninput = () => { e.text = q.value; save(); spill(); }; $("[data-do=new]", p).onclick = newPage; let sure = 0; $("[data-do=tear]", p).onclick = v => { if (!sure && (e.text || M.stick[p.key] || M.ink[p.key])) { sure = 1; v.target.textContent = "really? tap again"; return; } const i = M.mine.indexOf(e); M.mine.splice(i, 1); ["ink", "splat", "stick"].forEach(k => delete M[k][p.key]); save(); snd.page(); rebuild(); jump(M.mine.length ? S + Math.min(i, M.mine.length - 1) : S - 1); }; } };
  }
  const spec = i => i < S ? PAGES[i] : i < base() ? mySpec(M.mine[i - S]) : i - base() < NOTES.length ? noteSpec(NOTES[i - base()]) : laterSpec(i - base() - NOTES.length);
  const find = key => { let n = PAGES.findIndex(d => d.id === key); if (n >= 0) return n; n = M.mine.findIndex(e => "my" + e.id === key); if (n >= 0) return S + n; n = NOTES.findIndex(q => q.id === key); return n >= 0 ? base() + n : key.startsWith("day") ? base() + NOTES.length + +key.slice(3) : -1; };
  /* the pages after the story have moved: make them again, and put you back where you were, mid-word if need be */
  const rebuild = () => [...made.keys()].forEach(i => i >= S && made.delete(i));
  function settle(key, caret) { const a = document.activeElement, mid = caret === undefined && a && a.matches(".mytext,.yours") ? a.selectionStart : caret; rebuild(); const i = find(key); jump(i < 0 ? cur() : i); if (mid !== undefined && i >= 0) { const q = $(".mytext,.yours", made.get(i)); if (q) { q.focus({ preventScroll: true }); q.setSelectionRange(mid, mid); } } }
  const pageId = () => Date.now().toString(36) + ((Math.random() * 1296) | 0).toString(36);
  function newPage() { const e = { id: pageId(), at: new Date().toISOString(), text: "" }; M.mine.unshift(e); save(); setTool(""); snd.page(); settle("my" + e.id, 0); }
  /* the page is full: whatever doesn't fit carries on overleaf */
  function carry(e, q) {
    const all = q.value, caret = q.selectionStart; let lo = 0, hi = all.length; while (lo < hi) { const m = (lo + hi + 1) >> 1; q.value = all.slice(0, m); q.scrollHeight > q.clientHeight + 2 ? (hi = m - 1) : (lo = m); }
    const gap = Math.max(all.lastIndexOf(" ", lo), all.lastIndexOf("\n", lo)), cut = gap > lo - 60 && gap > 0 ? gap : lo, skip = /\s/.test(all[cut] || "") ? 1 : 0, rest = all.slice(cut + skip), root = e.cont || e.id, i = M.mine.indexOf(e); let n = M.mine[i + 1];
    e.text = q.value = all.slice(0, cut); if (!n || n.cont !== root) { n = { id: pageId(), at: e.at, text: "", cont: root }; M.mine.splice(i + 1, 0, n); } n.text = rest + (n.text && !/\s$/.test(rest) ? " " : "") + n.text; save();
    if (document.activeElement !== q) return settle(made.get(cur()).key); const over = caret > cut; settle("my" + (over ? n : e).id, over ? Math.max(0, caret - cut - skip) : caret);
  }

  /* ---------- binding the book. Pages are made as you reach them and let go behind you ---------- */
  const made = new Map();
  function page(i) {
    if (made.has(i)) return made.get(i);
    const d = spec(i), p = el(`<section class="page ${d.cover ? "cover" : "ruled"}" aria-label="${i === 0 ? "Front cover" : "Page " + i}"></section>`); p.spec = d; p.key = d.id; p.num = i; p.inert = true;
    p.innerHTML = (d.cover ? "" : `<i class="hole" style="top:96px"></i><i class="hole" style="top:415px"></i><i class="hole" style="top:734px"></i>`) + (d.web ? `<svg class="corner" viewBox="0 0 110 110" aria-hidden="true"><path class="ln threads" stroke-width="1.5"/></svg>` : "") + (d.cover ? d.html : `<div class="c">${d.html}</div>`) + `<div class="stickers"></div><svg class="shots" viewBox="0 0 600 860" aria-hidden="true"></svg><canvas class="scratch" width="900" height="1290"></canvas>`;
    let n = 0; $$(".w span", p).forEach(s => { const t = clamp(s.textContent.length * 0.022, 0.2, 0.9); s.style.setProperty("--t", t + "s"); s.style.setProperty("--d", 0.35 + n + "s"); n += t * 0.75; });
    $$(".ln:not(.threads)", p).forEach((s, k) => s.style.setProperty("--d", 0.3 + Math.min(1.2, k * 0.012) + "s"));
    $$(".dangle", p).forEach(b => (b.onclick = () => { b.classList.add("up"); snd.soft(); setTimeout(() => b.classList.remove("up"), 2600); }));
    scratchpad(p); made.set(i, p); return p;
  }
  let wide = null, t = 0; const leaves = new Map(), box = $("#leaves");
  const shown = () => (wide ? [2 * t - 1, 2 * t] : [t]).filter(i => i >= 0), cur = () => Math.max(0, shown()[0]), live = () => shown().map(i => made.get(i)).filter(Boolean);
  function leaf(k) {
    if (leaves.has(k)) return leaves.get(k);
    const l = el(`<div class="leaf off"><div class="face"></div><div class="face back"></div></div>`), put = (f, i) => { const p = page(i); p.classList.toggle("l", wide && i % 2 === 1); l.children[f].append(p); };
    if (wide) { put(0, 2 * k); put(1, 2 * k + 1); } else { put(0, k); l.children[1].append(el(`<div class="page ruled l"></div>`)); }
    l.classList.toggle("turned", k < t); box.append(l); leaves.set(k, l); return l;
  }
  function bind() {
    const W = innerWidth, H = innerHeight, now = W / H > 1.05 && W > 820; document.body.classList.toggle("narrow", !now); document.body.classList.toggle("flat", H < 560);
    const s = now ? Math.min((W - 210) / 1220, (H - 74) / 872) : Math.min((W - 14) / 622, (H - (H < 560 ? 60 : 172)) / 868);
    const b = $("#book"); b.style.setProperty("--s", s); b.style.setProperty("--by", (now ? -24 : H < 560 ? -22 : -78) + "px");
    if (now !== wide) { const keep = wide === null ? M.at : cur(); wide = now; $("#wire").innerHTML = Array.from({ length: 22 }, (_, i) => `<i style="top:${26 + i * 37.4}px"></i>`).join(""); jump(keep); } else slide();
  }
  function jump(i) { leaves.forEach(l => l.remove()); leaves.clear(); t = wide ? Math.ceil(i / 2) : i; place(0); }
  const slide = () => $("#book").style.setProperty("--bx", (wide && t ? 0 : -300) * +$("#book").style.getPropertyValue("--s") + "px");
  function place(moving) {
    slide(); for (let k = Math.max(0, t - 2); k <= t + 1; k++) leaf(k);
    leaves.forEach((l, k) => { const on = k < t; if (Math.abs(k - t) > 3 && l !== moving) { l.remove(); leaves.delete(k); return; } l.classList.toggle("turned", on); l.style.zIndex = l === moving ? 999 : 100 - Math.abs(k - t) - (on ? 0 : 1); l.classList.toggle("off", !(k >= t - 2 && k <= t + 1 && (wide || k >= t || l === moving))); });
    const now = shown(); made.forEach((p, i) => { const v = now.includes(i); p.inert = !v;
      if (v && !p.classList.contains("on")) { p.classList.add("on", "fresh"); setTimeout(() => p.classList.remove("fresh"), 2900); if (!p.begun) { p.begun = true; if (p.spec.web) corner(p); p.spec.on && p.spec.on(p); paint(p); stuck(p); } }
      else if (!v && p.classList.contains("on")) { p.classList.remove("on"); p.spec.off && p.spec.off(); }
      if (i >= S && Math.abs(i - cur()) > 12) made.delete(i); });
    M.at = cur(); save(); light(); const a = now[0], z = now.at(-1); $("#where").textContent = t === 0 ? "contents" : a !== z ? `${a} and ${z}` : `${a}`; $("#where").setAttribute("aria-label", t === 0 ? "Contents" : `Page ${$("#where").textContent}. Open contents`); $("#prev").disabled = t === 0; $("#next").textContent = t === 0 ? "open it" : "turn the page";
  }
  let busy = 0;
  function turn(d) { const n = Math.max(0, t + d); if (n === t || performance.now() < busy) return; busy = performance.now() + (calm ? 0 : 420); setTool(""); const l = leaf(d > 0 ? t : n); l.offsetWidth; t = n; snd.page(); place(l); setTimeout(() => place(0), calm ? 0 : 960); }
  /* the lamp takes on whatever he is feeling */
  const light = () => { const p = live().find(p => p.spec.mood); document.body.dataset.mood = p ? p.spec.mood : ""; const k = { panicking: 9, angry: 6.5, lonely: 3, tired: 2.5 }[document.body.dataset.mood] || 4; $$("feDisplacementMap").forEach(f => f.setAttribute("scale", k)); };

  /* ---------- webs: a net of springs you can pull, pluck and let go ---------- */
  function net(path, W, H, cx, cy, R, S, N, a0, a1, seed) {
    const ring = a1 - a0 > 6, V = [{ x: cx, y: cy, u: 0, v: 0, p: 0, q: 0 }], at = (s, n) => (n ? V[1 + ((s + S) % S) * N + n - 1] : V[0]), r = k => { const v = Math.sin(seed + k * 78.2) * 43758.5; return v - Math.floor(v); };
    for (let s = 0; s < S; s++) { const a = a0 + ((a1 - a0) * (s + (ring ? (r(s) - 0.5) * 0.35 : 0))) / (ring ? S : S - 1), m = R * (ring ? 0.94 + r(s + 30) * 0.16 : 0.85 + r(s + 30) * 0.15); for (let n = 1; n <= N; n++) { const f = Math.pow(n / N, 0.88) * m; V.push({ x: cx + Math.cos(a) * f, y: cy + Math.sin(a) * f, u: 0, v: 0, p: 0, q: 0, pin: n === N, s, n }); } }
    if (!ring) V[0].pin = true; const P = o => `${(o.x + o.u).toFixed(1)} ${(o.y + o.v).toFixed(1)}`;
    const draw = () => { let d = ""; for (let s = 0; s < S; s++) { d += "M" + P(V[0]); for (let n = 1; n <= N; n++) d += "L" + P(at(s, n)); } for (let n = 1; n < N; n++) for (let s = 0; s < (ring ? S : S - 1); s++) { const a = at(s, n), b = at(s + 1, n), c = at(0, 0), mx = (a.x + a.u + b.x + b.u) / 2, my = (a.y + a.v + b.y + b.v) / 2; d += `M${P(a)}Q${(mx + (c.x - mx) * 0.13).toFixed(1)} ${(my + (c.y - my) * 0.13).toFixed(1)} ${P(b)}`; } path.setAttribute("d", d); };
    let awake = 0, held = null; draw();
    return { V, near: (x, y) => V.reduce((b, o) => { const d = Math.hypot(o.x + o.u - x, o.y + o.v - y); return !o.pin && d < b[1] ? [o, d] : b; }, [null, 1e9]),
      hold(o, x, y) { held = o; if (o) { const u = x - o.x, v = y - o.y, d = Math.hypot(u, v), k = d > 80 ? 80 / d : 1; o.u = u * k; o.v = v * k; } awake = 1; },
      pluck(x, y, dx, dy, rad) { V.forEach(o => { if (o.pin) return; const d = Math.hypot(o.x + o.u - x, o.y + o.v - y); if (d < rad) { o.p += clamp(dx, -9, 9) * (1 - d / rad); o.q += clamp(dy, -9, 9) * (1 - d / rad); } }); awake = 1; },
      step() { if (!awake) return false; let e = 0; for (const o of V) { if (o.pin || o === held) continue; let u = 0, v = 0, k = 0; const add = a => { u += a.u; v += a.v; k++; }; if (o === V[0]) for (let s = 0; s < S; s++) add(at(s, 1)); else { add(at(o.s, o.n - 1)); add(at(o.s, o.n + 1)); if (ring || o.s) add(at(o.s - 1, o.n)); if (ring || o.s < S - 1) add(at(o.s + 1, o.n)); }
          o.p = (o.p + (u / k - o.u) * 0.34 - o.u * 0.03) * 0.93; o.q = (o.q + (v / k - o.v) * 0.34 - o.v * 0.03) * 0.93; } for (const o of V) { if (o.pin || o === held) continue; o.u = clamp(o.u + o.p, -85, 85); o.v = clamp(o.v + o.q, -85, 85); e += Math.abs(o.p) + Math.abs(o.q) + Math.abs(o.u) * 0.05; } awake = held || e > 0.15; draw(); return true; } };
  }
  const twang = y => ping(230 + clamp(y, 0, 500), 0.7, 0.05, 180 + clamp(y, 0, 500) * 0.8);
  function corner(p) { const s = $(".corner", p), g = net($(".threads", s), 110, 110, 110, 0, 104, 6, 5, Math.PI / 2, Math.PI, p.num * 3.7), was = [0, 0]; p.steps = [...(p.steps || []), () => g.step()];
    const go = (e, k) => { let [x, y] = local(e, s, 110, 110); if (p.classList.contains("l")) x = 110 - x; if (x > -12 && y < 122) { if (k || Math.hypot(x - was[0], y - was[1]) > 3) { if (k) { snd.soft(); twang(y * 4); } g.pluck(x, y, k ? 7 : (x - was[0]) * 0.45, k ? 7 : (y - was[1]) * 0.45, k ? 60 : 26); } } was[0] = x; was[1] = y; };
    p.addEventListener("pointermove", e => go(e)); p.addEventListener("pointerdown", e => go(e, 1)); }

  /* ---------- 1: the face ---------- */
  const SAY = ["um.", "are you poking me?", "nobody does that.", "careful. things break.", "…", "ok. hi."]; 
  function poke(p) { const b = $("#poke", p), s = $("#say", p); let i = 0, z = 0; const doze = () => { clearTimeout(z); z = setTimeout(() => { b.classList.add("asleep"); s.textContent = "z z z"; }, 7000); }; doze(); b.onclick = () => { b.classList.remove("asleep"); b.innerHTML = ART.arlo(["tired", "tired", "fine", "guilty", "lonely", "hopeful"][(i + 1) % SAY.length]); i = (i + 1) % SAY.length; s.textContent = SAY[i]; snd.pencil(); doze(); }; }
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
  /* ---------- feelings: what he says, and what it is ---------- */
  const SAYS = { fine: ["“Never better. Love a queue.”", "If I’m funny first, nobody asks."], guilty: ["“Wasn’t me.”", "It was me. It’s always a bit me."], lonely: ["“I like the quiet.”", "I said good morning to a vending machine."], panicking: ["“Back in a sec.”", "Three exits. Eleven bulbs. No air."], angry: ["“No, no. It’s fine.”", "I catch them and they look straight through me."], tired: ["“Just resting my eyes.”", "Patrol till four. Lecture at nine."], hopeful: ["“It’s nothing.”", "Someone held the door today. For me, I think."] };
  function feel(p) {
    const B = $$(".moods button", p), mug = $("#mug", p), out = $("#says", p), show = m => { M.mood = m; save(); B.forEach(b => b.setAttribute("aria-pressed", b.dataset.m === m)); mug.innerHTML = ART.arlo(m); mug.className = "at mug-" + m; out.innerHTML = `<div class="caps">out loud</div><div class="body">${SAYS[m][0]}</div><div class="caps" style="margin-top:36px">actually</div><div class="body">${SAYS[m][1]}</div>`; };
    B.forEach(b => (b.onclick = () => { show(b.dataset.m); light(); b.dataset.m === "panicking" ? flicker() : snd.pencil(); })); mug.onclick = () => B[(B.findIndex(b => b.dataset.m === M.mood) + 1) % B.length].click(); show(SAYS[M.mood] ? M.mood : "fine");
  }
  /* ---------- the voicemail ---------- */
  let hush = () => { };
  function call(p) {
    const LINES = ["“Only me. No need to ring back.”", "“Wear a coat, it’s turning.”", "“You’re a good lad. I don’t say it.”", "“If you can help, help. That’s all it is.”", "“Right. Bye then. Bye. How do I, is it the r…”"], go = $("#play", p), ring = $("#ring", p), vm = $("#vm", p), wave = $(".wave path", p); let T = [], on = 0;
    const flat = () => wave.setAttribute("d", "M0 20H270"), stop = () => { T.forEach(clearTimeout); T = []; on = 0; ring.classList.remove("buzz"); flat(); go.disabled = false; go.textContent = vm.children.length ? "play it again" : "play it"; }; hush = stop;
    const line = (row, text, c = "") => { const q = el(`<p class="w ${c}" style="top:${row * 36}px"><span style="--t:1.3s"></span></p>`); q.firstChild.textContent = text; vm.append(q); };
    const play = () => { if (on) return; stop(); vm.textContent = ""; on = 1; go.disabled = true; go.textContent = "playing"; ring.classList.add("buzz"); snd.soft(); const gap = calm ? 500 : 2100; LINES.forEach((l, i) => T.push(setTimeout(() => line(13 + i, l, "s"), 300 + i * gap))); T.push(setTimeout(() => { line(19, "I can put out a whole city."); line(20, "I can’t get back two minutes."); stop(); }, 700 + LINES.length * gap)); };
    go.onclick = ring.onclick = play; let k = 0; p.steps = [() => { if (on && ++k % 5 === 0) { let d = "M0 20"; for (let x = 6; x <= 270; x += 6) d += `L${x} ${(20 + Math.sin(x / 9 + k) * rand(1, 17)).toFixed(0)}`; wave.setAttribute("d", d); } }];
  }
  /* ---------- Susan's web ---------- */
  function orb(p) {
    const s = $("#orb", p), c = $(".c", p), out = $("#left", p), su = $("#susan", p), g = net($(".threads", s), 472, 500, 236, 250, 232, 15, 9, 0, Math.PI * 2, 5), WORD = ["sorry", "what if", "14 Oct", "rent", "my fault", "too late"], at = [[2, 6], [5, 4], [7, 7], [10, 5], [12, 7], [14, 3]]; let job = null, x = 236, y = 250, a = 0, gone = 0, held = null, last = [0, 0];
    const stuck = WORD.map((t, i) => { const o = g.V[1 + at[i][0] * 9 + at[i][1] - 1], b = el(`<button class="stuck"></button>`); b.textContent = t; b.setAttribute("aria-label", `Ask Susan to cut “${t}” loose`); c.append(b); const q = { b, o, r: rand(-14, 14) }; b.onclick = () => { job = q; g.pluck(o.x, o.y, 0, 7, 60); twang(o.y); }; return q; });
    const place = q => (q.b.style.transform = `translate(${q.o.x + q.o.u}px,${q.o.y + q.o.v + 200}px) translate(-50%,-50%) rotate(${q.r}deg)`);
    const cut = q => { q.done = true; gone++; snd.soft(); g.pluck(q.o.x, q.o.y, 0, -9, 90); const from = q.b.style.transform; q.b.disabled = true; q.b.animate([{ transform: from }, { transform: `translate(${q.o.x}px,900px) translate(-50%,-50%) rotate(${q.r * 6}deg)` }], { duration: calm ? 1 : 1100, easing: "cubic-bezier(.5,0,1,.6)", fill: "forwards" }).finished.then(() => q.b.remove()); out.textContent = gone < WORD.length ? ["She doesn’t ask what it was.", "One at a time, apparently.", "She’s never once wanted thanking.", "Halfway. She’s not counting. I am.", "One left. The old one."][gone - 1] : "Nothing left in it. First time since October. She’s started again already."; };
    s.onpointerdown = e => { const q = local(e, s, 472, 500), [o, d] = g.near(...q); if (o && d < 60) { held = o; s.setPointerCapture(e.pointerId); g.hold(o, ...q); twang(q[1]); } e.stopPropagation(); }; s.onpointermove = e => { const q = local(e, s, 472, 500); if (held) g.hold(held, ...q); else g.pluck(...q, (q[0] - last[0]) * 0.3, (q[1] - last[1]) * 0.3, 34); last = q; }; s.onpointerup = s.onpointercancel = () => { if (held) { twang(held.y); g.hold(null); held = null; } };
    const step = () => { g.step(); stuck.forEach(q => q.done || place(q)); const home = g.V[0], T = job ? [job.o.x + job.o.u, job.o.y + job.o.v] : [home.x + home.u, home.y + home.v], dx = T[0] - x, dy = T[1] - y, d = Math.hypot(dx, dy), v = job ? 3.1 : Math.min(2, d); if (d > 1.5) { const k = Math.min(1, v / d); x += dx * k; y += dy * k; if (d > 12) a += ((((Math.atan2(dy, dx) * 180) / Math.PI + 90 - a + 540) % 360) - 180) * 0.14; } else if (!job) a *= 0.9; if (job && d < 14) { cut(job); job = null; } su.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${a.toFixed(1)}) scale(.82)`); su.classList.toggle("run", d > 12); }; p.steps = [step]; step();
  }

  /* ---------- 5: how far ---------- */
  function distance(p) {
    const r = $("#far", p), B = $$(".bulbs .art", p), sub = $("#sub", p); let was = 0;
    const show = () => { const m = +r.value, n = m < 20 ? 5 : m < 60 ? 4 : m < 120 ? 3 : m < 200 ? 2 : m < 320 ? 1 : 0, k = 1.05 - (m / 500) * 0.72; B.forEach((b, i) => b.classList.toggle("bust", i < n)); if (n > was) snd.glass(); was = n; sub.setAttribute("transform", `translate(${138 + (m / 500) * 316} 0) scale(${k})`); $("#d1", p).textContent = m + " m"; $("#d2", p).textContent = `${n} of 5`; $("#d3", p).textContent = m < 20 ? "just now. shouting" : m < 120 ? "today, nearly" : m < 320 ? `${Math.round(m / 9)} days` : "can’t remember"; $("#concl", p).textContent = m < 20 ? "Everything breaks. Somebody laughed, though." : m < 200 ? "Could be worse. Somebody waved. I think at a bus." : m < 320 ? "Almost safe. Still one bulb. Still one." : m < 480 ? "Nothing breaks." : "Nothing breaks. Nothing anything."; };
    r.oninput = show; r.onpointerdown = e => e.stopPropagation(); show();
  }
  /* ---------- 6: a pendulum ---------- */
  
  function swing(p) {
    const c = $(".c", p), g = $("#pend", p), h = $("#hung", p), thr = $("#thr", p), X = 296, L = 196, WORDS = ["rent", "physics quiz", "sorry", "the kettle", "14 Oct", "sorry again", "keys", "what if", "a bus ticket", "her laugh"]; let a = 0.35, v = 0, grab = false, next = 0, n = 0; const bits = [];
    const draw = () => { const x = X + Math.sin(a) * L, y = Math.cos(a) * L; thr.setAttribute("d", `M${X} 0Q${(X + x) / 2 + v * 200} ${y / 2} ${x} ${y}`); h.setAttribute("transform", `translate(${x} ${y}) rotate(${(-a * 180) / Math.PI})`); return [x, y]; };
    h.onpointerdown = e => { grab = true; h.setPointerCapture(e.pointerId); e.stopPropagation(); }; h.onpointermove = e => { if (!grab) return; const q = local(e, $("#hang", p), 472, 860), n = clamp(Math.atan2(q[0] - X, Math.max(60, q[1])), -0.95, 0.6); v = clamp((n - a) * 0.5, -0.07, 0.07); a = n; }; h.onpointerup = h.onpointercancel = () => (grab = false);
    p.steps = [now => { if (!grab) { v += -0.0023 * Math.sin(a); v *= 0.9965; a = clamp(a + v, -1, 0.66); if (calm) v *= 0.9; } const [x, y] = draw();
      if (Math.abs(v) > 0.021 && now > next && n < WORDS.length) { next = now + 420; const b = el(`<span class="bit">${WORDS[n++]}</span>`); c.append(b); bits.push({ b, x: clamp(x - 30, 0, 340), y: y + 70, vx: v * 50, vy: 0, r: 0, w: 0, f: 760 + ((n * 31) % 58), k: 0 }); snd.pencil(); }
      bits.forEach(o => { if (o.k > 3) return; o.vy += 0.42; o.x = clamp(o.x + o.vx, 0, 472 - o.b.offsetWidth); o.y += o.vy; o.r += o.vx * 1.2; if (o.y > o.f) { o.y = o.f; o.vy *= -0.38; o.vx *= 0.6; o.r *= 0.5; o.k++; } o.b.style.transform = `translate(${o.x}px,${o.y}px) rotate(${o.r}deg)`; }); }];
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
    const sky = $("#sky", p), th = $(".thread", p), go = $("#go", p), out = $("#score", p), K = Object.keys(ART.things), THANKS = ["“huh. lucky.”", "“was that wind?”", "“who threw that?”", "“ok, weird.”", "“did you see…” “see what?”"]; let air = [], got = 0, lost = 0, end = 0, next = 0, n = 0;
    const clean = () => { air.forEach(o => o.b.remove()); air = []; step8 = null; go.hidden = false; };
    const snag = o => { if (o.done) return; o.done = true; got++; snd.soft(); const l = document.createElementNS("http://www.w3.org/2000/svg", "line"); [["x1", 40], ["y1", 24], ["x2", o.x + 37], ["y2", o.y + 38]].forEach(([a, b]) => l.setAttribute(a, b)); th.append(l); setTimeout(() => l.remove(), 260); o.b.animate([{ transform: `translate(${o.x}px,${o.y}px)` }, { transform: "translate(12px,10px) scale(.3)", opacity: 0.2 }], { duration: 260, fill: "forwards" }).finished.then(() => o.b.remove()); const t = el(`<span class="pop" style="left:${clamp(o.x - 40, 0, 250)}px;top:${o.y}px">${THANKS[got % THANKS.length]}</span>`); sky.append(t); setTimeout(() => t.remove(), 1300); air = air.filter(q => q !== o); tell(); };
    const tell = () => (out.textContent = `caught ${got}, dropped ${lost}`);
    go.onclick = () => { got = lost = n = 0; next = 0; end = performance.now() + 22000; go.hidden = true; tell(); let prev = 0;
      step8 = now => { const dt = clamp((now - (prev || now)) / 16.7, 0, 3); prev = now;
        if (now > next && now < end) { next = now + Math.max(520, 1250 - n * 38); const b = el(`<button class="fall" aria-label="Catch the falling thing">${ART.thing(K[n % K.length])}</button>`), o = { b, x: rand(96, 392), y: 20, vy: 0.9 + n * 0.05, r: 0, w: rand(-2, 2) }; n++; b.onpointerdown = e => { e.stopPropagation(); snag(o); }; b.onclick = () => snag(o); sky.append(b); air.push(o); }
        air.slice().forEach(o => { o.vy += 0.028 * dt; o.y += o.vy * dt; o.r += o.w * dt; o.b.style.transform = `translate(${o.x}px,${o.y}px) rotate(${o.r}deg)`; if (o.y > 452) { lost++; air = air.filter(q => q !== o); o.b.style.pointerEvents = "none"; snd.glass(); o.b.animate({ opacity: [1, 0] }, 500).finished.then(() => o.b.remove()); tell(); } });
        if (now > end && !air.length) { M.best = Math.max(M.best, got); save(); clean(); go.textContent = "go out again"; out.textContent = `Caught ${got}. Dropped ${lost}. Thanked by: 0.`; } }; };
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
  function reader(p) { if (M.name) { reply(p, 1); $$(".sb", p).forEach(b => b.classList.add("lit")); return; } $("#note", p).onsubmit = e => { e.preventDefault(); const n = $("#nm", p).value.trim(); if (!n) return; M.name = n; M.msg = $("#ms", p).value.trim(); save(); document.activeElement.blur(); flicker(); const d = reply(p); live().forEach(q => $("#hello", q) && hello(q)); setTimeout(() => lights(), calm ? 0 : d * 420); }; }

  /* ---------- the pencil: draw on any page ---------- */
  const line = (g, a, b, x, y) => { g.strokeStyle = g.canvas.parentNode.classList.contains("cover") ? "#e9e4d8" : "#31486e"; g.globalAlpha = 0.85; g.lineWidth = 3.6; g.beginPath(); g.moveTo(a * 1.5, b * 1.5); g.lineTo(x * 1.5 + 0.1, y * 1.5); g.stroke(); };
  function paint(p) { const c = $(".scratch", p), g = c.getContext("2d"); g.clearRect(0, 0, 900, 1290); g.lineCap = g.lineJoin = "round"; (M.ink[p.key] || []).forEach(s => { for (let k = 0; k < s.length - 2; k += 2) line(g, s[k], s[k + 1], s[k + 2] ?? s[k], s[k + 3] ?? s[k + 1]); }); $(".shots", p).innerHTML = (M.splat[p.key] || []).map(a => shot(a)).join(""); }
  function scratchpad(p) { const c = $(".scratch", p), g = c.getContext("2d"); let s = null; strokes(c, 600, 860, (a, b, first) => { if (first) { s = [a[0] | 0, a[1] | 0]; (M.ink[p.key] ||= []).push(s); g.lineCap = "round"; } s.push(b[0] | 0, b[1] | 0); line(g, ...a, ...b); }, () => { while (JSON.stringify(M.ink).length > 9e5 && M.ink[p.key].length) M.ink[p.key].shift(); save(); }); }
  /* ---------- the web shooter ---------- */
  const shot = ([x, y, n], now) => `<g transform="translate(${x} ${y})"><path class="ln ${now ? "hit" : ""}" d="${ART.splat(34 + (n % 22), n)}" stroke-width="1.8"/></g>`;
  const setTool = m => { ["drawing", "webbing"].forEach(c => document.body.classList.toggle(c, c === m)); $("#t-pencil").setAttribute("aria-pressed", m === "drawing"); $("#t-web").setAttribute("aria-pressed", m === "webbing"); };
  $("#book").addEventListener("pointerdown", e => { if (!document.body.classList.contains("webbing") || !e.target.matches("canvas.scratch")) return; e.stopPropagation(); e.preventDefault(); const p = e.target.parentNode, [x, y] = local(e, e.target, 600, 860), a = [x | 0, y | 0, (Math.random() * 999) | 0], L = (M.splat[p.key] ||= []); L.push(a); if (L.length > 30) { L.shift(); } save(); paint(p); $(".shots", p).lastElementChild.firstElementChild.classList.add("hit"); noise(0.16, 2600, 0.3, 1.4); twang(y / 2);
    const th = $("#silk"), x0 = innerWidth * (e.clientX < innerWidth / 2 ? 0.7 : 0.3), q = `M${x0} ${innerHeight + 10}Q${(x0 + e.clientX) / 2} ${(innerHeight + e.clientY) / 2 + 60} ${e.clientX} ${e.clientY}`; th.innerHTML = `<path d="${q}" pathLength="1"/>`; const o = th.firstChild; o.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0, offset: 0.3 }, { strokeDashoffset: 0, opacity: 1, offset: 0.6 }, { strokeDashoffset: 0, opacity: 0 }], { duration: calm ? 1 : 620, fill: "forwards" });
    if (Math.hypot(B.x - e.clientX, B.y - e.clientY) < 80) { B.stuck = performance.now() + 2800; B.x = e.clientX; B.y = e.clientY; B.vx = B.vy = 0; } }, true);
  /* ---------- stickers: drag them anywhere, on any page ---------- */
  const PIC = "freshman-pic-", pics = { ids: () => { try { return Object.keys(localStorage).filter(k => k.startsWith(PIC)).map(k => k.slice(PIC.length)).sort(); } catch { return []; } }, get: id => { try { return JSON.parse(localStorage.getItem(PIC + id)); } catch { return null; } },
    /* leave room so pictures can never crowd out the writing */
    put: (id, o) => { try { const v = JSON.stringify(o); let n = v.length; for (const k of Object.keys(localStorage)) n += localStorage.getItem(k).length; if (n > 3.6e6) return false; localStorage.setItem(PIC + id, v); return true; } catch { return false; } }, drop: id => { try { localStorage.removeItem(PIC + id); } catch { } } };
  const okPic = o => o && typeof o.u === "string" && /^data:image\/(png|webp|jpeg);base64,[\w+/=]+$/.test(o.u) && o.a > 0;
  function face(k) { if (STICKERS.ALL[k]) return el(`<div class="face-s">${STICKERS.ALL[k][1]}</div>`); const o = k.startsWith("pic:") && pics.get(k.slice(4)); if (!okPic(o)) return null; const d = el(`<div class="face-s photo"></div>`); d.style.aspectRatio = o.a; d.style.backgroundImage = `url(${o.u})`; if (o.n > 1) { d.classList.add("flick"); d.style.setProperty("--n", o.n); } return d; }
  let picked = null, lastPage = null; const drop = () => { if (!picked) return; picked.b.classList.remove("held"); $$(".stkbar").forEach(b => b.remove()); picked = null; };
  function stuck(p) { const box = $(".stickers", p); box.textContent = ""; (M.stick[p.key] || []).forEach(o => put(p, o)); }
  function put(p, o) {
    const f = face(o.k); if (!f) return null; const name = STICKERS.ALL[o.k] ? STICKERS.ALL[o.k][0] : "Your picture", b = el(`<div class="stk" tabindex="0" role="button"></div>`); b.setAttribute("aria-label", `${name} sticker. Arrow keys move it, plus and minus resize, Delete removes`); b.append(f); $(".stickers", p).append(b);
    const list = M.stick[p.key], show = () => { o.x = clamp(o.x, 10, 590); o.y = clamp(o.y, 10, 850); o.s = clamp(o.s, 0.35, 4); b.style.width = 130 * o.s + "px"; b.style.transform = `translate(${o.x}px,${o.y}px) translate(-50%,-50%) rotate(${o.r}deg)`; const bar = $(".stkbar", p); if (bar && picked && picked.b === b) { const half = b.offsetHeight / 2; bar.style.left = clamp(o.x, 190, 410) + "px"; bar.style.top = (o.y + half + 76 > 850 ? Math.max(6, o.y - half - 74) : o.y + half + 12) + "px"; } };
    const act = { smaller: () => (o.s /= 1.2), bigger: () => (o.s *= 1.2), turn: () => (o.r = (o.r + 15) % 360), bin: () => { list.splice(list.indexOf(o), 1); if (!list.length) delete M.stick[p.key]; drop(); b.remove(); } };
    const pick = () => { if (picked && picked.b === b) return; drop(); picked = { b }; b.classList.add("held"); b.parentNode.append(b); const bar = el(`<div class="stkbar" role="toolbar" aria-label="Change this sticker">${Object.keys(act).map(k => `<button data-a="${k}">${k}</button>`).join("")}</div>`); bar.onpointerdown = e => e.stopPropagation(); bar.onclick = e => { const a = act[e.target.dataset.a]; if (a) { a(); snd.pencil(); save(); show(); } }; $(".stickers", p).append(bar); show(); };
    let g = null; b.onpointerdown = e => { e.stopPropagation(); e.preventDefault(); b.focus({ preventScroll: true }); pick(); const [x, y] = local(e, p, 600, 860); g = [o.x - x, o.y - y]; b.setPointerCapture(e.pointerId); }; b.onpointermove = e => { if (!g) return; const [x, y] = local(e, p, 600, 860); o.x = x + g[0]; o.y = y + g[1]; show(); }; b.onpointerup = b.onpointercancel = () => { if (g) { g = null; save(); } }; b.onfocus = pick;
    b.onkeydown = e => { const m = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -8], ArrowDown: [0, 8] }[e.key]; if (m) { o.x += m[0]; o.y += m[1]; } else if (e.key === "+" || e.key === "=") act.bigger(); else if (e.key === "-") act.smaller(); else if (e.key === "Delete" || e.key === "Backspace") act.bin(); else if (e.key === "Escape") { drop(); b.blur(); } else return; e.preventDefault(); e.stopPropagation(); save(); show(); };
    show(); b.pick = pick; return b;
  }
  $("#book").addEventListener("pointerdown", e => { const p = e.target.closest(".page"); if (p) lastPage = p; if (!e.target.closest(".stk,.stkbar")) drop(); }, true);
  const sheet = $("#sheet"), make = $("#make");
  function addSticker(k) { sheet.close(); const on = live(), p = on.includes(lastPage) ? lastPage : on.find(q => q.key.startsWith("my")) || on.at(-1), n = (M.stick[p.key] ||= []).length, o = { k, x: 320 + ((n * 47) % 130) - 60, y: 420 + ((n * 61) % 160) - 80, s: k.startsWith("pic:") ? 1.9 : 1, r: Math.round(rand(-9, 9)) }; M.stick[p.key].push(o); save(); const b = put(p, o); if (b) { snd.soft(); b.animate([{ opacity: 0, scale: 1.5 }, { opacity: 1, scale: 1 }], { duration: calm ? 1 : 220 }); b.pick(); } }
  function openSheet() {
    setTool(""); drop(); const g = $("#sheet-all"), m = $("#sheet-mine"); if (!g.children.length) Object.entries(STICKERS.ALL).forEach(([k, [name]]) => { const b = el(`<button></button>`); b.setAttribute("aria-label", name); b.append(face(k)); b.onclick = () => addSticker(k); g.append(b); });
    m.textContent = ""; pics.ids().forEach(id => { const f = face("pic:" + id); if (!f) return; const d = el(`<div class="own"><button aria-label="Your picture"></button><button class="x" aria-label="Throw this picture away">×</button></div>`); d.firstChild.append(f); d.firstChild.onclick = () => addSticker("pic:" + id); let sure = 0; d.lastChild.onclick = () => { if (!sure) { sure = 1; d.lastChild.textContent = "bin?"; return; } pics.drop(id); Object.keys(M.stick).forEach(k => { M.stick[k] = M.stick[k].filter(o => o.k !== "pic:" + id); if (!M.stick[k].length) delete M.stick[k]; }); save(); d.remove(); live().forEach(stuck); }; m.append(d); }); if (!sheet.open) sheet.showModal();
  }
  /* ---------- your own picture or clip, redrawn in pencil ---------- */
  let raw = null, mkN = 0; const cv = $("#make canvas"), cx = cv.getContext("2d", { willReadFrequently: true });
  async function frames(file) {
    const url = URL.createObjectURL(file), grab = (src, W, H, max) => { const k = Math.min(1, max / Math.max(W, H)), c = document.createElement("canvas"); c.width = Math.max(1, Math.round(W * k)); c.height = Math.max(1, Math.round(H * k)); const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(src, 0, 0, c.width, c.height); return g.getImageData(0, 0, c.width, c.height); };
    try {
      if (!file.type.startsWith("video/")) { const i = new Image(); i.src = url; await i.decode(); return [grab(i, i.naturalWidth || 400, i.naturalHeight || 400, 460)]; }
      const v = document.createElement("video"); v.muted = true; v.playsInline = true; v.preload = "auto"; v.src = url; const wait = (ev, ms) => new Promise((ok, no) => { const t = setTimeout(no, ms); v.addEventListener(ev, () => { clearTimeout(t); ok(); }, { once: true }); v.addEventListener("error", no, { once: true }); }); v.load(); await wait("loadeddata", 15000);
      const span = Math.min(3, isFinite(v.duration) ? v.duration : 3), out = []; for (let i = 0; i < 10; i++) { const s = wait("seeked", 6000); v.currentTime = Math.max(0.001, (span * i) / 10); await s; out.push(grab(v, v.videoWidth, v.videoHeight, 250)); } return out;
    } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
  }
  const drawn = i => { const f = raw[i % raw.length]; if (!$("#mk-line").checked) return f; return new ImageData(STICKERS.sketch(f.data, f.width, f.height, +$("#mk-amount").value / 100).data, f.width, f.height); };
  let cells = [], flipT = 0; const preview = () => { clearInterval(flipT); cells = raw.map((_, i) => drawn(i)); cv.width = cells[0].width; cv.height = cells[0].height; mkN = 0; const go = () => cx.putImageData(cells[mkN++ % cells.length], 0, 0); go(); if (cells.length > 1 && !calm) flipT = setInterval(go, 130); $("#mk-amount").disabled = !$("#mk-line").checked; };
  const bad = t => { $("#sheet-say").textContent = t; };
  $("#pick").onchange = async e => { const f = e.target.files[0]; e.target.value = ""; if (!f) return; bad("Sharpening the pencil…"); try { raw = await frames(f); bad(""); $("#mk-line").checked = true; $("#mk-amount").value = 50; make.showModal(); preview(); } catch { bad(f.type.startsWith("video/") ? "Couldn’t open that clip here. An MP4 a few seconds long usually works." : "Couldn’t open that one. A JPG or PNG usually works."); } };
  $("#mk-line").onchange = $("#mk-color").onchange = preview; $("#mk-amount").oninput = preview; $("#mk-no").onclick = () => make.close(); make.onclose = () => clearInterval(flipT);
  $("#mk-ok").onclick = () => { const c = document.createElement("canvas"), n = cells.length, { width: W, height: H } = cells[0]; c.width = W * n; c.height = H; cells.forEach((d, i) => c.getContext("2d").putImageData(d, W * i, 0)); const id = pageId(); make.close(); if (!pics.put(id, { u: c.toDataURL("image/webp", 0.8), a: +(W / H).toFixed(4), n })) { bad("No room left for pictures in this browser. Throw one away first."); return; } addSticker("pic:" + id); };
  /* ---------- take the notebook with you ---------- */
  function copyOut() { const P = {}; pics.ids().forEach(id => (P[id] = pics.get(id))); const a = document.createElement("a"), u = URL.createObjectURL(new Blob([JSON.stringify({ freshmanDiary: 2, saved: new Date().toISOString(), M, pics: P })], { type: "application/json" })); a.href = u; a.download = `freshman-diary-${new Date().toISOString().slice(0, 10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 4000); }
  /* only ever adds: nothing already in this notebook is replaced */
  async function copyIn(file) {
    const j = JSON.parse(await file.text()); if (!j || j.freshmanDiary !== 2 || !j.M) throw 0; const have = new Set(M.mine.map(e => e.id)), num = v => typeof v === "number" && isFinite(v); let lost = 0;
    (Array.isArray(j.M.mine) ? j.M.mine : []).forEach(e => { if (e && /^[a-z0-9]{1,24}$/.test(e.id) && !have.has(e.id) && typeof e.text === "string" && !isNaN(new Date(e.at))) M.mine.push({ id: e.id, at: e.at, text: e.text, ...(/^[a-z0-9]{1,24}$/.test(e.cont || "") ? { cont: e.cont } : {}) }); });
    const order = new Map(M.mine.map((e, i) => [e, i])); M.mine.sort((a, b) => new Date(b.at) - new Date(a.at) || order.get(a) - order.get(b));
    Object.entries(j.pics || {}).forEach(([id, o]) => { if (/^[a-z0-9]{1,24}$/.test(id) && okPic(o) && !pics.get(id) && !pics.put(id, { u: o.u, a: +o.a, n: clamp(o.n | 0, 1, 24) })) lost++; });
    Object.entries(j.M.stick || {}).forEach(([k, l]) => { if (!M.stick[k] && Array.isArray(l)) M.stick[k] = l.filter(o => o && typeof o.k === "string" && [o.x, o.y, o.s, o.r].every(num)).map(({ k, x, y, s, r }) => ({ k, x, y, s, r })); });
    Object.entries(j.M.ink || {}).forEach(([k, l]) => { if (!M.ink[k] && Array.isArray(l)) M.ink[k] = l.filter(s => Array.isArray(s) && s.every(num)); }); Object.entries(j.M.lines || {}).forEach(([k, v]) => { if (!M.lines[k] && typeof v === "string") M.lines[k] = v.slice(0, 60); });
    save(); made.clear(); jump(M.mine.length ? S : cur()); return lost;
  }
  $("#copy-out").onclick = copyOut; $("#copy-in").onchange = async e => { const f = e.target.files[0]; e.target.value = ""; if (!f) return; try { const lost = await copyIn(f); dlg.close(); if (lost) say(`${lost} of the pictures didn’t fit in this browser.`); } catch { say("That isn’t a copy of this diary."); } };
  $("#sheet-no").onclick = () => sheet.close(); sheet.onclick = e => { if (e.target === sheet) sheet.close(); };
  /* open in two tabs: take the newer writing rather than saving over it */
  addEventListener("storage", e => { if (e.key !== KEY || !e.newValue) return; try { const at = made.get(cur()), key = at ? at.key : "cover"; M = Object.assign(fresh(), JSON.parse(e.newValue)); M.at = cur(); settle(key); } catch { } });

  const tool = (id, art, name, fn, press) => { const b = el(`<button id="${id}" ${press ? 'aria-pressed="false"' : ""}>${art}<span>${name}</span></button>`); b.onclick = () => fn(b); $("#tools").append(b); };
  tool("t-page", ART.svg("0 0 60 74", `<path d="M8 6L44 6L54 18L54 68L8 68Z" fill="#efece3" stroke="#1d1613" stroke-width="2.4" stroke-linejoin="round"/><path d="M44 6L44 18L54 18M31 28L31 54M18 41L44 41" fill="none" stroke="#1d1613" stroke-width="3" stroke-linecap="round"/>`), "write", () => newPage());
  tool("t-stick", ART.svg("0 0 60 74", `<path d="M30 8L38 27L58 28L42 41L48 61L30 50L12 61L18 41L2 28L22 27Z" fill="#eda921" stroke="#1d1613" stroke-width="2.6" stroke-linejoin="round"/>`), "stickers", openSheet);
  tool("t-pencil", ART.pencil, "draw", b => setTool(b.getAttribute("aria-pressed") === "true" ? "" : "drawing"), 1);
  tool("t-web", ART.shooter, "web", b => setTool(b.getAttribute("aria-pressed") === "true" ? "" : "webbing"), 1);
  tool("t-rub", ART.rubber, "rub out", () => { live().forEach(p => { delete M.ink[p.key]; delete M.splat[p.key]; paint(p); }); save(); snd.pencil(); });
  tool("t-sound", ART.ear, "sound", b => { ac ||= new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); loud = !loud; b.setAttribute("aria-pressed", loud); snd.soft(); }, 1);

  /* ---------- lamp, moth, and everything that moves ---------- */
  const flicker = () => { if (calm) return; const c = document.body.classList; snd.fuse(); c.add("out"); setTimeout(() => c.remove("out"), 120); setTimeout(() => c.add("out"), 230); setTimeout(() => c.remove("out"), 520); };
  const bug = $("#bug"), lamp = $("#dark"); bug.innerHTML = ART.moth(); const L = { x: innerWidth / 2, y: innerHeight * 0.4, tx: innerWidth / 2, ty: innerHeight * 0.4, hold: 0 }, B = { x: -60, y: innerHeight * 0.3, vx: 3, vy: 0, a: 0, rest: 0 };
  addEventListener("pointermove", e => { L.tx = e.clientX; L.ty = e.clientY; L.hold = performance.now() + 4000; B.rest = 0; }, { passive: true }); addEventListener("pointerdown", e => { L.tx = e.clientX; L.ty = e.clientY; L.hold = performance.now() + 4000; const d = Math.hypot(B.x - e.clientX, B.y - e.clientY); if (d < 130) { B.vx += ((B.x - e.clientX) / (d + 1)) * 16; B.vy += ((B.y - e.clientY) / (d + 1)) * 16; } }, { passive: true });
  let boil = 0, tick = 0, acc = 0, prev = 0;
  function frame(now) {
    requestAnimationFrame(frame); const dt = Math.min(100, now - (prev || now)); prev = now; const P6 = live(); acc = Math.min(acc + dt, 66); if (now > L.hold) { L.tx = innerWidth * (0.5 + 0.2 * Math.sin(now / 5200)); L.ty = innerHeight * (0.4 + 0.1 * Math.cos(now / 4100)); }
    while (acc >= 16.6) { acc -= 16.6; tick++; L.x += (L.tx - L.x) * 0.07; L.y += (L.ty - L.y) * 0.07; if (B.stuck > performance.now()) { B.x += rand(-1.6, 1.6); B.y += rand(-1.6, 1.6); } else if (!calm) { const a = now / 900, gx = L.x + Math.cos(a) * 120 - B.x, gy = L.y + Math.sin(a * 1.4) * 90 - 30 - B.y; B.vx = clamp((B.vx + gx * 0.0022 + rand(-0.55, 0.55)) * 0.955, -14, 14); B.vy = clamp((B.vy + gy * 0.0022 + rand(-0.6, 0.6)) * 0.955, -14, 14); B.x += B.vx; B.y += B.vy; } P6.forEach(p => p.steps && p.steps.forEach(f => f(now))); }
    if (step8) step8(now); lamp.style.transform = `translate3d(${L.x.toFixed(1)}px,${L.y.toFixed(1)}px,0)`;
    bug.style.transform = `translate(${B.x - 37}px,${B.y - 30}px) rotate(${clamp(B.vx * 5, -50, 50)}deg)`; bug.style.setProperty("--f", calm ? 1 : (0.66 + 0.34 * Math.cos(now / 34)).toFixed(2));
    if (now - boil > 190 && !calm) { boil = now; document.body.dataset.b = (+(document.body.dataset.b || 0) + 1) % 3; for (const p of P6) { const pup = $(".arlo .pup", p); if (!pup) continue; const r = pup.ownerSVGElement.getBoundingClientRect(), dx = L.x - (r.left + r.width / 2), dy = L.y - (r.top + r.height / 2), d = Math.hypot(dx, dy) + 1, k = Math.min(1, d / 160); pup.style.transform = `translate(${(dx / d) * 5 * k}px,${(dy / d) * 3 * k}px)`; } }
  }

  /* ---------- hands on ---------- */
  $("#filters").innerHTML = [3, 11, 27].map((s, i) => `<filter id="b${i}" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence baseFrequency=".018" numOctaves="2" seed="${s}"/><feDisplacementMap in="SourceGraphic" scale="4"/></filter>`).join("");
  $("#desk").style.backgroundImage = `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="900" height="600"><filter id="g"><feTurbulence type="fractalNoise" baseFrequency=".004 .11" numOctaves="4" seed="8" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .07 0 0 0 0 .04 0 0 0 0 .02 1.5 0 0 0 -.42"/></filter><rect width="900" height="600" filter="url(#g)"/></svg>`)}")`;
  $("#prev").onclick = () => turn(-1); $("#next").onclick = () => turn(1); $("[data-go]", page(0)).onclick = () => turn(1);
  /* ---------- contents, for a book with no last page ---------- */
  const dlg = $("#contents"), go = i => { dlg.close(); setTool(""); snd.page(); jump(i); };
  $("#where").onclick = () => {
    const ul = $("#toc"); ul.textContent = ""; const row = (i, text) => { const b = el(`<li><button><span></span><b></b></button></li>`); $("span", b).textContent = text; $("b", b).textContent = i || ""; b.firstChild.onclick = () => go(i); ul.append(b); }, n = base() + NOTES.length;
    PAGES.forEach((d, i) => row(i, d.title || "Front cover")); M.mine.forEach((e, k) => { if (!e.cont) row(S + k, "You, " + mySpec(e).title); }); let was = ""; NOTES.forEach((q, k) => { const m = new Date(q.note.date).toLocaleDateString("en-GB", { month: "short", year: "numeric" }); if (m !== was) row(base() + k, `${WHO || "Notes"}, ${m}`); was = m; });
    const d = Math.max(0, cur() - n), list = [...new Set([0, ...[-1, 0, 1, 2].map(k => Math.floor(d / 10) * 10 + k * 10)])].filter(k => k >= 0); list.forEach(k => row(n + k, "Day " + ENDLESS.later(k).day + (k === list.at(-1) ? ", and on, and on" : ""))); dlg.showModal();
  };
  $("#shut").onclick = () => dlg.close(); dlg.onclick = e => { if (e.target === dlg) dlg.close(); };
  let sure = 0; $("#again").onclick = e => { if (!sure) { sure = 1; e.target.textContent = "really? your pages go too"; return; } M = fresh(); pics.ids().forEach(pics.drop); save(); location.reload(); };
  addEventListener("keydown", e => { if (document.querySelector("dialog[open]") || e.target.matches("input,textarea") || e.altKey || e.ctrlKey || e.metaKey) return; if (e.key === "ArrowRight" || e.key === "PageDown") turn(1); if (e.key === "ArrowLeft" || e.key === "PageUp") turn(-1); });
  let sw = null; $("#book").addEventListener("touchstart", e => { sw = document.body.matches(".drawing,.webbing") || e.touches.length > 1 || e.target.closest("canvas,input,textarea,.walk,#hung,.fall,.orb,.stk,.stkbar") ? null : [e.touches[0].clientX, e.touches[0].clientY]; }, { passive: true });
  $("#book").addEventListener("touchend", e => { if (!sw) return; const x = e.changedTouches[0].clientX - sw[0], y = e.changedTouches[0].clientY - sw[1]; if (Math.abs(x) > 50 && Math.abs(x) > Math.abs(y) * 1.5) turn(x < 0 ? 1 : -1); }, { passive: true });
  let typing = 0; addEventListener("resize", () => { if (document.activeElement.matches("input,textarea")) { typing = 1; return; } bind(); }); addEventListener("focusout", () => { if (typing) { typing = 0; setTimeout(bind, 300); } });
  /* notes: live from Substack if the site can reach it, else the copy saved with the site */
  const read = (u, ms) => fetch(u, { signal: AbortSignal.timeout(ms) }).then(r => (r.ok ? r.json() : Promise.reject())).catch(() => ({ notes: [] })), web = location.protocol !== "file:";
  const pen = document.fonts.load('31px "Nanum Pen Script"').catch(() => 0), saved = web ? read("notes.json", 8000) : Promise.resolve({ notes: [] }), fresher = web ? read("/api/notes/", 9000) : saved;
  let sig = ""; const shelve = l => {
    const k = JSON.stringify(l.map(n => [n.id, n.text])); if (k === sig || !l.length) return; sig = k; const p = made.get(cur()), key = p && cur() >= S ? p.key : ""; useNotes(l); if (wide === null) return;
made.forEach((q, i) => i < S && $("#hello", q) && hello(q)); if (cur() >= S - 5) settle(key || PAGES[cur()].id); else rebuild();
  };
  const ready = Promise.all([saved, pen]).then(([a]) => { WHO = a.name || ""; shelve(a.notes); return fresher.then(b => { if (b.notes.length) shelve(ENDLESS.merge(a.notes, b.notes)); }); });
  const first = Promise.all([saved, pen]).then(() => new Promise(r => setTimeout(r)));
  $("#look").onclick = () => $("#look").close();
  const begin = () => { bind(); if (M.name) lights(1); requestAnimationFrame(frame); };
  /* only wait for the notes if that is where you left off */
  if (M.at >= S) Promise.race([first, new Promise(r => setTimeout(r, 2500))]).then(begin); else begin();
  if (/[?&]test/.test(location.search)) window.DIARY = { turn, get M() { return M; }, go: n => jump(wide ? Math.max(0, 2 * n - 1) : n), jump, S, get E() { return base() + NOTES.length; }, get B() { return base(); }, useNotes: l => { useNotes(l); [...made.keys()].forEach(i => i >= S && made.delete(i)); }, get at() { return cur(); }, get nodes() { return [leaves.size, made.size]; }, get wide() { return wide; } };
})();
