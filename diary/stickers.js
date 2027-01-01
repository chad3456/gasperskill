/* Sticker sheet, and the bit that turns a photo or a clip into pencil lines. Everything runs in the reader's browser; nothing is uploaded. */
const STICKERS = (() => {
  const { P, F, dot, hatch, svg } = ART, paper = "var(--paper)", amber = "var(--amber)";
  const words = (t, x, y, s, r = 0) => `<text x="${x}" y="${y}" transform="rotate(${r} ${x} ${y})" font-family="Gochi Hand, cursive" font-size="${s}" text-anchor="middle" fill="var(--ink)">${t}</text>`;
  const shape = (d, w = 2.6, fill = paper) => F(d, fill) + P(d, w), S = (body, vb = "0 0 120 120") => svg(vb, body);
  const head = "M28 50C24 20 42 6 60 6C78 6 96 20 92 50C90 66 76 74 60 74C44 74 30 66 28 50Z";
  const ALL = {
    /* an original pair: the kid in the home-made mask, and the knight made of kitchen things */
    kid: ["Moth kid", S(shape("M40 72C30 80 28 98 30 112L90 112C92 98 90 80 80 72Z") + shape("M31 82C18 84 10 76 8 66L16 62C20 70 26 72 34 72ZM89 82C102 84 110 92 114 100L106 106C100 98 94 94 86 94Z", 2.4) + shape(head, 3) + hatch(head, [24, 4, 96, 76], 6, 0.6, 1.2) + shape("M36 46C36 34 56 36 57 48C57 60 38 60 36 46ZM84 46C84 34 64 36 63 48C63 60 82 60 84 46Z", 2.6) + dot(48, 48, 3.4) + dot(73, 48, 3.4) + P("M46 9C42 0 34 -4 26 -3M74 9C78 0 86 -4 94 -3M38 1L34 6M82 1L86 6", 2.2) + F("M60 92C52 82 42 84 44 92C46 98 54 98 60 94C66 98 74 98 76 92C78 84 68 82 60 92Z", amber) + P("M60 88L60 100", 2.6), "0 -8 120 124")],
    tin: ["Bucket knight", S(shape("M36 64L84 64L90 108L30 108Z") + shape("M36 68L16 78L14 96L24 97L28 84L36 82M84 68L104 78L106 96L96 97L92 84L84 82", 2.4) + shape("M34 20L86 20L80 62L40 62Z", 3) + P("M32 20C32 12 88 12 88 20C88 27 32 27 32 20M34 18C30 -4 90 -4 86 18", 2.4) + F("M42 36L78 36L77 45L43 45Z") + dot(52, 40.5, 2.6, amber) + dot(68, 40.5, 2.6, amber) + P("M46 54L74 54M50 50L50 58M58 50L58 58M66 50L66 58", 1.6) + F("M60 72C51 72 50 81 55 86L55 91L65 91L65 86C70 81 69 72 60 72Z", amber) + P("M60 72C51 72 50 81 55 86L55 91L65 91L65 86C70 81 69 72 60 72ZM56 95L64 95", 2) + P("M38 74L42 74M80 74L82 74M36 100L40 100M80 100L85 100", 2), "0 -6 120 120")],
    spider: ["Spider", svg("-44 -30 88 80", ART.spider)], web: ["Web", svg("-60 -60 120 120", P(ART.splat(48, 7), 1.9))],
    corner: ["Corner web", S(P("M4 4L112 6M4 4L96 46M4 4L70 78M4 4L40 102M4 4L6 112M30 4Q26 12 29 16Q20 20 22 24Q12 24 14 28Q8 27 5 30M58 5Q50 20 54 27Q40 34 40 45Q26 46 24 55Q12 52 5 58M88 6Q76 28 80 39Q60 50 58 64Q38 68 34 84Q18 78 6 88", 1.9))],
    moth: ["Moth", ART.moth()], mask: ["Mask", ART.mask()], hang: ["Hanging about", svg("0 0 200 330", ART.hang())],
    camera: ["Camera", S(shape("M12 36L38 36L44 24L76 24L82 36L108 36L108 96L12 96Z", 3) + P("M60 46C44 46 38 58 38 66C38 78 48 88 60 88C72 88 82 78 82 66C82 56 74 46 60 46ZM60 55C51 55 48 61 48 66C48 73 53 78 60 78C67 78 72 73 72 66C72 60 67 55 60 55M92 46L100 46M18 30L30 30", 2.4) + hatch("M12 36L36 36L36 96L12 96Z", [12, 36, 36, 96], 6, 0.5, 1.2) + P("M14 38C2 14 20 8 40 10", 2))],
    bag: ["Backpack", S(shape("M28 44C28 16 92 16 92 44L96 104C96 110 24 110 24 104Z", 3) + P("M48 20C48 4 72 4 72 20M34 66L86 66L88 98L32 98ZM34 78L86 78M60 76L60 84M30 48C48 54 72 54 90 48", 2.4) + hatch("M34 78L86 78L88 98L32 98Z", [32, 78, 88, 98], 6, 0.6, 1.2) + `<g transform="translate(60 35)">${P(ART.splat(9, 4), 1.1)}</g>`)],
    flask: ["Chemistry", S(F("M37 74L83 74L97 102C98 108 22 108 23 102Z", amber, 'opacity=".75"') + P("M48 12L72 12M52 12L52 46L23 102C22 109 98 109 97 102L68 46L68 12M37 75C48 70 58 80 70 74C76 72 80 74 84 76", 2.8) + P("M54 88C50 88 50 94 54 94C58 94 58 88 54 88M70 84C67 84 67 89 70 89C73 89 73 84 70 84M64 62C61 62 61 66 64 66M78 30C74 30 74 36 78 36C82 36 82 30 78 30M88 16C85 16 85 20 88 20", 1.8))],
    phones: ["Headphones", S(P("M22 72C14 10 106 10 98 72M28 70C24 22 96 22 92 70", 2.8) + shape("M18 66L34 62L38 98L24 100C14 96 12 76 18 66ZM102 66L86 62L82 98L96 100C106 96 108 76 102 66Z", 2.8) + hatch("M18 66L34 62L38 98L24 100C14 96 12 76 18 66ZM102 66L86 62L82 98L96 100C106 96 108 76 102 66Z", [12, 62, 108, 100], 5, 0.5, 1.2) + P("M26 101C28 118 50 108 62 116", 2))],
    shoe: ["Odd trainer", S(shape("M14 44C24 50 36 46 42 36L68 62C80 72 104 70 108 84L108 94L12 94Z", 3) + P("M12 86L108 86M50 46L40 56M57 53L47 63M64 60L54 70M84 70C80 76 80 82 82 86M18 50C22 62 20 76 14 84", 2.2) + P("M44 50C36 42 30 58 42 58", 1.8))],
    paper: ["Newspaper", S(shape("M16 20L96 14L104 98L24 106Z", 3) + words("NOBODY SEEN", 59, 40, 13.5, -4.5) + P("M24 47L96 41M28 56L56 54L59 82L31 84ZM66 54L96 51M67 62L97 59M68 70L98 67M69 78L99 75M32 93L100 86", 1.8) + P("M37 78C36 66 50 64 51 76M44 64C40 64 40 58 44 58C48 58 48 64 44 64", 1.8))],
    bubble: ["“um.”", S(shape("M60 14C24 14 10 32 12 52C14 74 32 82 46 84L36 106L64 85C96 84 110 68 108 48C106 28 88 14 60 14Z", 3) + words("um.", 60, 61, 34, -4))],
    oops: ["Oops", S(shape("M60 6L70 28L92 12L90 38L116 38L96 56L114 76L88 76L90 104L68 86L54 112L46 86L20 100L28 74L4 68L24 52L8 30L36 34L36 10L52 28Z", 2.8, amber) + words("OOPS", 60, 67, 27, -6))],
    bolt: ["Bolt", S(shape("M70 6L28 66L54 66L42 114L94 46L66 46Z", 3, amber))], star: ["Star", S(shape("M60 10L74 46L112 48L82 72L92 110L60 88L28 110L38 72L8 48L46 46Z", 3))],
    arrow: ["Arrow", S(P("M10 92C24 40 60 30 100 42M78 24L102 42L82 64", 4))], tape: ["Tape", S(`<path class="fl" d="M8 46L112 38L114 70L10 80L14 70L7 64L13 56Z" fill="#e0cf9a" opacity=".8"/>`)],
    heart: ["Heart", ART.heart.startsWith("<svg") ? ART.heart : S(ART.heart)], bulb: ["Bulb", ART.bulb()], bun: ["Bun", ART.thing("bun")], pie: ["Pie", ART.thing("pie")],
    cup: ["Cold tea", S(shape("M22 40L84 40L78 100C76 106 30 106 28 100Z", 3) + P("M83 50C108 46 106 80 80 80M22 40C22 32 84 32 84 40C84 48 22 48 22 40M40 26C34 18 46 14 40 6M62 26C56 18 68 14 62 6", 2.4))],
    city: ["City", S(shape("M6 110L6 52L30 52L30 30L54 30L54 110ZM54 110L54 62L74 62L74 18L98 18L98 110ZM98 110L98 70L114 70L114 110Z", 2.4) + `<path class="fl" d="M38 40h7v9h-7zM38 76h7v9h-7zM14 64h7v9h-7zM82 30h7v9h-7zM82 62h7v9h-7zM60 74h7v9h-7z" fill="${amber}"/>` + P("M38 58h7v9h-7zM14 84h7v9h-7zM82 46h7v9h-7zM82 80h7v9h-7zM102 80h6v8h-6zM86 18L86 4", 1.5))],
  };

  /* soft average of a grey picture, fast enough for a phone */
  function blur(src, W, H, r) {
    const pass = (a, n, m, step, line) => { const o = new Float32Array(a.length); for (let j = 0; j < m; j++) { let s = 0; const at = i => a[j * line + Math.max(0, Math.min(n - 1, i)) * step]; for (let i = -r; i <= r; i++) s += at(i); for (let i = 0; i < n; i++) { o[j * line + i * step] = s / (2 * r + 1); s += at(i + r + 1) - at(i - r); } } return o; };
    return pass(pass(src, W, H, 1, W), H, W, W, 1);
  }
  /* RGBA pixels -> pencil lines on nothing. Edges become ink; dark areas become slanted shading, like the other drawings. amount: 0 few lines, 1 many */
  function sketch(px, W, H, amount = 0.5) {
    const n = W * H, g = new Float32Array(n), hist = new Uint32Array(256), out = new Uint8ClampedArray(n * 4); let solid = 0;
    for (let i = 0; i < n; i++) { const a = px[i * 4 + 3] / 255; g[i] = (px[i * 4] * 0.3 + px[i * 4 + 1] * 0.59 + px[i * 4 + 2] * 0.11) * a + 255 * (1 - a); hist[g[i] | 0]++; }
    let lo = 0, hi = 255, c = 0; while (lo < 254 && (c += hist[lo]) < n * 0.01) lo++; c = 0; while (hi > lo + 1 && (c += hist[hi]) < n * 0.03) hi--; const span = Math.max(24, hi - lo);
    for (let i = 0; i < n; i++) g[i] = Math.max(0, Math.min(1, (g[i] - lo) / span));
    const k = Math.max(1, Math.round(Math.min(W, H) / 260)), soft = blur(blur(g, W, H, k), W, H, k), wide = blur(blur(soft, W, H, k * 3), W, H, k * 2), gain = 11 + amount * 16, floor = 0.34 - amount * 0.16, dark = 0.16 + amount * 0.26;
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
      let ink = Math.max(0, Math.min(1, ((wide[i] - soft[i]) * gain - floor) * 2.2)); const t = wide[i], gap = 6 * k;
      if (t < dark && (x + y * 0.55 + 1000) % gap < 1.5 * k) ink = Math.max(ink, 0.62); if (t < dark * 0.45 && (x - y * 0.7 + 100000) % gap < 1.4 * k) ink = Math.max(ink, 0.62);
      ink *= px[i * 4 + 3] / 255; out[i * 4] = 44; out[i * 4 + 1] = 42; out[i * 4 + 2] = 43; out[i * 4 + 3] = ink * 255; if (ink > 0.3) solid++;
    }
    return { data: out, cover: solid / n };
  }
  return { ALL, sketch };
})();
if (typeof module !== "undefined") module.exports = STICKERS;
