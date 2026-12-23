/* EMPEROR: everything drawn, as SVG strings. Ganjifa lacquer: flat colour, one gold line, one highlight. */
const ART = (() => {
  const INK = "#140b0c", GOLD = "#e9b23c", SHELL = "#fbf1dd", RED = "#c9241f", SAF = "#f07f13", SKIN = "#c98952", SKIN2 = "#a5673a";
  const GROUND = ["#9a6410", "#a81f2a", "#26418f", "#47702a", "#5c4330", "#c4560d", "#74295f", "#0f6b66", "#1c1012"];
  let uid = 0;
  const ring = (n, r, f, off = 0) => Array.from({ length: n }, (_, i) => `<g transform="rotate(${(360 / n) * (i + off)}) translate(0 ${-r})">${f(i)}</g>`).join("");

  /* ---- house crests, drawn in a 40-unit box around 0,0 ---- */
  const crest = [
    `<circle r="7.5"/>` + ring(8, 11.5, () => `<path d="M-2.6 2 0-5 2.6 2z"/>`),
    `<path d="M5-13A13.5 13.5 0 1 0 5 13 10.5 10.5 0 1 1 5-13z"/>`,
    `<path d="M-13 0C-7-9 4-9 9-1L15-8V8L9 1C4 9-7 9-13 0z"/><circle cx="-6" cy="-1.5" r="1.8" fill="#fff"/>`,
    `<path d="M0 10C-5 4-5-6 0-13 5-6 5 4 0 10zM-3 10C-11 7-14 0-13-6-7-5-4 1-3 10zM3 10C11 7 14 0 13-6 7-5 4 1 3 10z"/>`,
    `<path d="M0-14C10-7 12 4 0 11-12 4-10-7 0-14z"/><path d="M0-8V15" stroke="#fff" stroke-width="2" fill="none"/>`
  ];
  const piece = (h, lock, color) =>
    (lock ? `<g fill="${GOLD}">${ring(12, 25, () => `<path d="M-6 3 0-9 6 3z"/>`)}<circle r="25"/></g>` : "") +
    `<circle r="22" fill="${INK}"/><circle r="20" cy="-1.5" fill="${color}"/><path d="M-15-8A17 17 0 0 1 9-16" stroke="#fff" stroke-opacity=".65" stroke-width="3" fill="none" stroke-linecap="round"/>` +
    `<g fill="${INK}" transform="translate(0 -1) scale(.86)">${crest[h]}</g>`;
  const fire = `<path d="M0 15C-12 15-14 3-7-4-6 1-3 1-3-2-4-9 1-13 3-17 4-9 13-4 12 5 11 11 6 15 0 15z" fill="#ff5a1f"/><path d="M0 14C-6 14-7 8-3 4-2 7 1 5 1 0 7 4 8 14 0 14z" fill="#ffd34d"/>`;

  /* ---- eight suit emblems, in a 100-unit box ---- */
  const L = (d, w = 5, c = SHELL) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const emblem = [
    /* Treasury: a pot that will not close */
    `<g fill="${GOLD}"><circle cx="-14" cy="-24" r="11"/><circle cx="12" cy="-26" r="11"/><circle cx="0" cy="-36" r="11"/></g><g fill="none" stroke="${INK}" stroke-width="2.5"><circle cx="-14" cy="-24" r="6"/><circle cx="12" cy="-26" r="6"/><circle cx="0" cy="-36" r="6"/></g><path d="M-26-16H26L21-7C38 4 36 38 14 42H-14C-36 38-38 4-21-7z" fill="${SHELL}"/><path d="M8-7C28 6 26 36 6 42H14C36 38 38 4 21-7z" fill="#d8b98a"/><path d="M-29 12H29" stroke="${RED}" stroke-width="6"/>`,
    /* Street: a raised fist */
    `<path d="M-14 6H18V44H-14z" fill="${SKIN2}"/><path d="M-16 30H20V46H-16z" fill="${SHELL}"/><g fill="${SKIN}" stroke="${INK}" stroke-width="2.5"><rect x="-24" y="-30" width="13" height="34" rx="6"/><rect x="-12" y="-36" width="13" height="38" rx="6"/><rect x="0" y="-35" width="13" height="37" rx="6"/><rect x="12" y="-29" width="12" height="32" rx="6"/><path d="M-24-2H24V8C24 18 16 22 0 22S-24 18-24 8z"/><path d="M-26-10C-10-14 6-12 12-4 10 4-2 6-12 4-24 4-30-4-26-10z"/></g>`,
    /* Court: scales, not quite level */
    `<path d="M0-40V36" stroke="${SHELL}" stroke-width="6"/><path d="M-20 42H20L12 32H-12z" fill="${SHELL}"/>${L("M-34-16 34-30", 5, GOLD)}${L("M-34-16-46 12M-34-16-22 12M34-30 22-2M34-30 46-2", 2.5)}<path d="M-50 12H-18C-20 28-48 28-50 12z" fill="${GOLD}"/><path d="M18-2H50C48 14 20 14 18-2z" fill="${GOLD}"/><circle cy="-40" r="6" fill="${RED}"/>`,
    /* Granary: a sheaf */
    [-26, -13, 0, 13, 26].map(a => `<g transform="rotate(${a} 0 40)">${L("M0 40V-24", 3.5, GOLD)}${[-30, -20, -10, 0].map(y => `<ellipse cx="-5" cy="${y}" rx="4" ry="7.5" transform="rotate(-28 -5 ${y})" fill="${SHELL}"/><ellipse cx="5" cy="${y}" rx="4" ry="7.5" transform="rotate(28 5 ${y})" fill="${GOLD}"/>`).join("")}</g>`).join("") + `<path d="M-15 17H15V27H-15z" fill="${RED}"/>`,
    /* Barracks: a cannon */
    `<path d="M-40 4 34-32 42-14-30 26C-42 28-48 12-40 4z" fill="${SHELL}"/><path d="M-32 25 42-14 38-23-37 18z" fill="#cdb084"/><path d="M28-34 38-37 48-14 39-9z" fill="${GOLD}"/><circle cx="-6" cy="22" r="21" fill="${INK}"/><circle cx="-6" cy="22" r="19" fill="none" stroke="${GOLD}" stroke-width="5"/><g transform="translate(-6 22)" stroke="${GOLD}" stroke-width="3">${ring(8, 0, () => `<path d="M0 0V-17"/>`)}</g><circle cx="-6" cy="22" r="5" fill="${RED}"/>`,
    /* Shrine: a lamp */
    `<path d="M0-44C-16-24-15-8 0-4 15-8 16-24 0-44z" fill="#ffd34d"/><path d="M0-30C-8-18-7-8 0-6 7-8 8-18 0-30z" fill="#fff"/><path d="M-42-2C-20 6 20 6 42-2 42 20 22 30 0 30S-42 20-42-2z" fill="${GOLD}"/><path d="M8 4C22 4 32 2 42-2 42 20 22 30 0 30-4 30 14 24 8 4z" fill="#b57e1c"/><path d="M-18 40H18L10 29H-10z" fill="${SHELL}"/><path d="M-28 12H28" stroke="${RED}" stroke-width="4" stroke-dasharray="1 8" stroke-linecap="round"/>`,
    /* Village: a ladder with a missing rung */
    `<path d="M-24 44-15-44M24 44 15-44" stroke="${SHELL}" stroke-width="8" stroke-linecap="round"/>${L("M-21 28H21M-18 10H18M-14-26H14", 6, GOLD)}${L("M-17-8-7-4M17-8 9-12", 6, RED)}`,
    /* Secretariat: the royal umbrella */
    `<path d="M0-30V44" stroke="${GOLD}" stroke-width="5"/><path d="M-42-6C-38-36-16-42 0-42S38-36 42-6C34-12 26-12 21-6 14-12 7-12 0-6-7-12-14-12-21-6-26-12-34-12-42-6z" fill="${SHELL}"/><path d="M0-42C-10-36-20-20-21-6-14-12-7-12 0-6 7-12 14-12 21-6 20-20 10-36 0-42z" fill="${RED}"/><circle cy="-46" r="5" fill="${GOLD}"/><g fill="${GOLD}"><circle cx="-42" cy="0" r="3.5"/><circle cx="-21" cy="0" r="3.5"/><circle cx="21" cy="0" r="3.5"/><circle cx="42" cy="0" r="3.5"/></g>`
  ];

  /* ---- ten conspiracies ---- */
  const plotArt = {
    fake: `<rect x="-38" y="-26" width="76" height="56" rx="8" fill="${SHELL}"/><rect x="-30" y="-18" width="60" height="40" rx="4" fill="${RED}"/><path d="M-22 12 6-6V-14L24 2 6 16V8L-14 20z" fill="#ffd34d"/>${L("M-14-40 0-26 16-42", 4, GOLD)}<path d="M-20 30-26 42M20 30 26 42" stroke="${GOLD}" stroke-width="5"/>`,
    horse: `<path d="M-30 44C-28 10-22-14 2-32L6-46 14-32C28-24 36-6 44 4 44 14 34 16 28 10 20 8 12 8 8 10 14 22 18 34 16 44z" fill="${SHELL}"/><path d="M-30 44C-28 10-22-14 2-32L4-38C-22-32-40-4-40 44z" fill="${GOLD}"/><circle cx="18" cy="-14" r="4" fill="${INK}"/>${L("M12-2 28-22M28 10 12-2-10 16", 4, RED)}`,
    bulldozer: `<path d="M-14-36H14L20-4H-14z" fill="#ffd34d"/><path d="M-6-28H8L12-10H-6z" fill="${INK}"/><path d="M-34-4H26V18H-34z" fill="${GOLD}"/><rect x="-42" y="16" width="70" height="24" rx="12" fill="${INK}"/><rect x="-38" y="20" width="62" height="16" rx="8" fill="none" stroke="${SHELL}" stroke-width="3" stroke-dasharray="7 4"/><path d="M26 6 36 0V-14C48-2 48 26 38 40L34 22z" fill="${SHELL}"/>`,
    freebie: `<path d="M-20-40H22L16 4H-14z" fill="${SHELL}" fill-opacity=".9"/><path d="M-17-16H19L16 4H-14z" fill="#ff7a1a"/><path d="M-24-46H26V-38H-24z" fill="${RED}"/><path d="M22-32C40-32 38-8 18-8" fill="none" stroke="${SHELL}" stroke-width="6"/><path d="M-20 6H22L32 42H-30z" fill="${GOLD}"/><circle cx="1" cy="25" r="9" fill="${INK}"/>${L("M1 25 6 19", 3)}`,
    donor: `<path d="M-40-8 0-34 40-8V38H-40z" fill="#d8b98a"/><rect x="-26" y="-40" width="52" height="46" fill="#8fc06a"/><circle cy="-18" r="10" fill="${SHELL}"/><path d="M-40-8 0 18 40-8V38H-40z" fill="${SHELL}"/><path d="M-22 16C-12 8-4 10 0 16 4 10 12 8 22 16 18 28 6 28 0 20-6 28-18 28-22 16z" fill="${INK}"/><circle cx="-11" cy="18" r="3.5" fill="${SHELL}"/><circle cx="11" cy="18" r="3.5" fill="${SHELL}"/>`,
    sting: `<g transform="rotate(38)"><rect x="-9" y="-46" width="18" height="66" rx="4" fill="${SHELL}"/><path d="M-9 20H9L0 46z" fill="${GOLD}"/><rect x="-9" y="8" width="18" height="8" fill="${RED}"/><path d="M9-40H15V-6H9" fill="${GOLD}"/></g><path d="M-44-4C-30-24-6-24 8-4-6 16-30 16-44-4z" fill="${SHELL}" stroke="${INK}" stroke-width="3"/><circle cx="-18" cy="-4" r="10" fill="${RED}"/><circle cx="-18" cy="-4" r="4" fill="${INK}"/>`,
    stay: `<g transform="rotate(-32)"><rect x="-26" y="-34" width="52" height="28" rx="5" fill="${GOLD}"/><rect x="-32" y="-38" width="10" height="36" rx="4" fill="${SHELL}"/><rect x="22" y="-38" width="10" height="36" rx="4" fill="${SHELL}"/><rect x="-5" y="-8" width="10" height="54" rx="5" fill="${SHELL}"/></g><path d="M-44 34H4V44H-44z" fill="${RED}"/>`,
    booth: `<path d="M-34-4H34V42H-34z" fill="${SHELL}"/><path d="M10-4H34V42H10z" fill="#d8b98a"/><path d="M-22 2H22V8H-22z" fill="${INK}"/>${[-18, 0, 18].map((x, i) => `<g transform="translate(${x} ${[-6, -14, -6][i]}) rotate(${[-14, 0, 14][i]})"><rect x="-6" y="-34" width="12" height="30" rx="5" fill="${[SKIN, SKIN2, SKIN][i]}"/><rect x="-7" y="-10" width="14" height="16" fill="${[RED, GOLD, "#0f6b66"][i]}"/></g>`).join("")}<circle cy="24" r="8" fill="${RED}"/>`,
    ordinance: `<path d="M-28-34H22V40H-28z" fill="${SHELL}"/>${L("M-18-20H10M-18-8H12M-18 4H6", 4, "#a58a5c")}<path d="M34-42A22 22 0 1 0 42-6 18 18 0 0 1 34-42z" fill="#ffd34d"/><circle cx="6" cy="24" r="11" fill="${RED}"/><path d="M0 32-4 46 6 40 16 46 12 32z" fill="${RED}"/>`,
    toolkit: `<rect x="-30" y="-42" width="46" height="62" rx="4" fill="${SHELL}"/>${L("M-20-30H4M-20-20H6M-20-10H0", 4, "#a58a5c")}<path d="M-14 34 14 4C8-10 20-24 34-20L24-8 32 0 44-10C48 4 36 16 22 12L-6 42C-14 48-20 40-14 34z" fill="${GOLD}"/>`
  };

  /* ---- eight characters. Profile portraits, court-miniature style, 200-unit box. face right = R, mirrored = S ---- */
  const head = "M66 66C74 40 122 36 130 72L133 86 149 107C150 113 142 115 137 116 143 120 143 125 137 127 141 132 138 137 131 138 131 152 118 158 100 154L99 176H62L64 142C50 120 52 86 66 66z";
  const shade = "M66 66C52 86 50 120 64 142L62 176H84C80 150 70 130 74 104 76 86 72 74 80 54 74 57 69 61 66 66z";
  const eye = (iris = INK) => `<path d="M99 92C108 79 126 80 134 91 124 100 108 101 99 92z" fill="${SHELL}"/><circle cx="118" cy="90.5" r="6.4" fill="${iris}"/><path d="M95 92C107 76 127 77 136 90" fill="none" stroke="${INK}" stroke-width="3.6" stroke-linecap="round"/>`;
  const brow = (d = "M97 76C108 66 124 66 133 75") => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`;
  const mouth = (d = "M136 127C130 129 124 128 120 125") => `<path d="${d}" fill="none" stroke="#6b1f1a" stroke-width="3.5" stroke-linecap="round"/>`;
  const ear = `<path d="M82 92C72 88 68 104 78 112 86 112 88 98 82 92z" fill="${SKIN2}"/>`;
  const body = (c, c2, x = "") => `<path d="M16 200C18 168 48 158 66 156 80 168 92 168 102 154 140 158 166 172 172 200z" fill="${c}"/><path d="M16 200C18 168 48 158 66 156 62 172 58 186 60 200z" fill="${c2}"/>${x}`;
  const face = (skin, sk2) => `<path d="${head}" fill="${skin}"/><path d="${shade}" fill="${sk2}"/>`;
  const F = {
    bhakt: body(SAF, "#b9540a") + face(SKIN, SKIN2) + ear +
      `<path d="M56 70C70 26 128 28 132 70z" fill="${INK}"/><path d="M52 76C80 66 112 66 136 78L138 100C112 90 78 92 54 102z" fill="${SAF}"/><path d="M54 88C82 78 112 78 137 89" stroke="${SHELL}" stroke-width="3" fill="none"/><path d="M56 82 22 96 34 104 16 122 58 104z" fill="#d9660a"/>` +
      `<path d="M114 64V48M120 64V46M126 66V50" stroke="${RED}" stroke-width="3.5" stroke-linecap="round"/><path d="M137 122C128 116 124 134 134 138 140 136 143 124 137 122z" fill="#5b1410"/><path d="M130 121H138V125H130z" fill="${SHELL}"/>`,
    uncle: body("#e9dcc0", "#c9b48b", `<path d="M96 162 110 200M118 166 122 200" stroke="#8c7850" stroke-width="3"/>`) + face(SKIN, SKIN2) + ear +
      `<path d="M58 108C48 78 62 54 84 52 74 64 78 84 72 104z" fill="#d9d6cf"/><path d="M84 52C100 40 122 46 128 60 112 54 98 56 84 60z" fill="#efece6"/>` + eye() + brow("M100 74C110 68 122 68 131 74") +
      `<circle cx="118" cy="91" r="17" fill="#fff" fill-opacity=".28" stroke="${INK}" stroke-width="4"/><path d="M101 90 78 96" stroke="${INK}" stroke-width="4"/><path d="M144 116C132 108 114 114 108 124 122 124 134 124 146 121z" fill="#efece6"/>${mouth("M135 129C130 131 125 130 121 128")}` +
      `<g transform="rotate(-12 160 150)"><rect x="142" y="122" width="34" height="58" rx="6" fill="${INK}"/><rect x="146" y="128" width="26" height="44" fill="#3fbf6a"/><path d="M149 134H164M149 142H168M149 150H160" stroke="#fff" stroke-width="4"/></g><path d="M136 160C146 152 154 156 150 166L158 172C150 186 134 184 128 176z" fill="${SKIN}"/>`,
    bahubali: body("#f3ead8", "#cbb58a", `<path d="M72 160C82 184 104 184 114 160" fill="none" stroke="${GOLD}" stroke-width="7"/><path d="M66 160C80 198 110 196 122 164" fill="none" stroke="${GOLD}" stroke-width="5"/><circle cx="96" cy="190" r="8" fill="${GOLD}"/>`) + face("#a8673a", "#824a26") + ear +
      `<path d="M52 82C44 40 76 22 100 26 132 26 144 50 138 76 112 62 80 64 52 82z" fill="${RED}"/><path d="M56 74C76 54 112 50 138 66M58 58C80 40 112 38 134 50" stroke="#ff7a4a" stroke-width="5" fill="none"/><path d="M98 28C94 8 106 0 116 4 110 12 112 20 110 28z" fill="${GOLD}"/>` +
      `<path d="M94 84H138C140 100 128 106 120 104 108 104 98 98 94 84z" fill="${INK}"/><path d="M94 86 74 92" stroke="${INK}" stroke-width="5"/><path d="M104 88 114 88 108 98z" fill="#fff" fill-opacity=".4"/>` +
      `<path d="M145 115C132 106 116 116 104 118 94 118 90 108 98 102 84 104 84 126 102 128 122 130 134 124 146 122 154 128 164 122 160 112 158 118 150 118 145 115z" fill="${INK}"/>${mouth("M134 132C130 134 126 133 122 131")}`,
    baba: `<g>${ring(16, 78, () => `<path d="M-7 12 0-10 7 12z" fill="${GOLD}"/>`)}</g>`.replace("<g>", `<g transform="translate(96 92)">`) + `<circle cx="96" cy="92" r="70" fill="#ffd34d"/>` + body(SAF, "#c1560a", `<g fill="#6d2c12">${[[60, 164], [66, 174], [75, 183], [86, 189], [98, 190], [110, 186], [120, 178], [126, 168]].map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="5.5"/>`).join("")}</g>`) +
      `<path d="M74 40C38 48 34 120 38 172 52 180 66 176 70 166L78 80z" fill="${INK}"/>` + face(SKIN, SKIN2) + ear + `<path d="M56 92C50 48 92 26 130 62 108 60 84 66 74 96z" fill="${INK}"/><path d="M78 30C78 12 104 10 104 30 104 40 78 42 78 30z" fill="${INK}"/>` +
      `<path d="M101 91C110 85 124 86 133 92" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>${brow("M98 78C108 70 122 70 131 77")}<path d="M108 66H132M108 60H131M109 54H128" stroke="${SHELL}" stroke-width="3.5"/><circle cx="125" cy="61" r="4" fill="${RED}"/>` +
      `<path d="M146 117C130 110 112 114 100 122 90 112 84 118 84 126 84 166 112 188 124 196 138 176 146 148 141 128z" fill="#5a4636"/><path d="M146 117C130 110 112 114 104 122 118 126 134 124 147 121z" fill="#7a624e"/>${mouth("M138 128C132 130 126 129 122 127")}`,
    idealist: body("#fbf1dd", "#d3bf97", `<path d="M100 160 112 200" stroke="#a58a5c" stroke-width="3"/>`) + face("#d79a63", "#b2733f") + ear +
      `<path d="M54 92C50 72 58 60 70 58L78 90z" fill="${INK}"/><path d="M48 66C58 34 104 22 142 46L134 66C108 54 78 56 50 74z" fill="${SHELL}"/><path d="M50 74C78 56 108 54 134 66L133 72C108 62 78 64 52 82z" fill="#d3bf97"/>` + eye("#4a2c12") + brow("M99 77C109 65 124 66 133 78") + mouth("M137 126C131 132 124 131 119 126") +
      `<path d="M158 200V150" stroke="${SHELL}" stroke-width="13"/><path d="M158 146V138" stroke="${INK}" stroke-width="3"/><path d="M158 106C146 122 148 138 158 140 168 138 170 122 158 106z" fill="#ffd34d"/><path d="M158 120C152 128 153 136 158 138 163 136 164 128 158 120z" fill="#fff"/><path d="M140 186C140 174 154 170 168 174L172 188C160 198 144 198 140 186z" fill="#d79a63"/>`,
    naxal: body("#3d5a2a", "#29401b") + `<path d="M58 152C80 172 104 170 124 150L130 166C104 188 74 186 52 168z" fill="${RED}"/><path d="M62 160 66 176M78 166 80 182M96 168 98 182M114 162 118 174" stroke="${SHELL}" stroke-width="4"/>` + face(SKIN, SKIN2) + ear +
      `<path d="M60 110C36 112 34 92 44 84 30 72 42 54 54 56 50 34 74 26 84 36 92 18 118 24 118 38 134 34 142 54 134 66 116 60 96 62 84 70 80 84 74 92 72 106z" fill="${INK}"/>` + eye() + brow("M99 78C108 70 122 68 134 80") +
      `<circle cx="118" cy="91" r="16" fill="none" stroke="${GOLD}" stroke-width="4"/><path d="M102 90 80 94" stroke="${GOLD}" stroke-width="4"/>${mouth("M137 128C130 125 125 127 121 130")}<path d="M96 144C108 156 126 154 132 140 126 142 104 138 96 144z" fill="${INK}"/>` +
      `<g transform="rotate(-10 156 168)"><path d="M130 142H184V194H130z" fill="${RED}"/><path d="M130 142H138V194H130z" fill="#7d100d"/><path d="M160 150 148 170H158L152 188 172 164H161L168 150z" fill="#ffd34d"/></g>`,
    comrade: body("#7d1512", "#560c0a", `<path d="M70 160 92 178 104 158 112 176 124 162" fill="none" stroke="#a5302a" stroke-width="6"/>`) + face("#bd7c48", "#95592f") + ear +
      `<path d="M52 92C46 66 60 52 74 54L76 92z" fill="#55504c"/><path d="M44 66C44 32 98 16 136 48 142 56 140 64 132 66 104 58 74 62 44 66z" fill="${RED}"/><path d="M44 66C74 62 104 58 132 66L148 74C122 76 74 70 46 78z" fill="#8f1310"/><path d="M112 34 115 43H124L117 48 120 57 112 51 104 57 107 48 100 43H109z" fill="#ffd34d"/>` +
      eye() + `<path d="M98 82C108 76 122 80 134 88" stroke="${INK}" stroke-width="7" stroke-linecap="round" fill="none"/>` +
      `<path d="M140 117C124 110 108 116 98 124 88 116 78 122 78 130 80 152 104 166 120 164 134 160 140 144 138 128z" fill="#55504c"/>${mouth("M137 128C131 128 126 126 122 128")}<path d="M134 128 162 120" stroke="${SHELL}" stroke-width="6"/><path d="M158 121 165 119" stroke="#ff5a1f" stroke-width="7"/><path d="M168 112C160 100 176 96 168 82 164 74 172 66 170 58" stroke="${SHELL}" stroke-opacity=".8" stroke-width="4" fill="none" stroke-linecap="round"/>`,
    liberal: body("#1f7f79", "#135a56", `<path d="M60 158C74 182 104 184 120 158L128 162C110 200 66 196 52 162z" fill="${SHELL}"/>`) + `<path d="M58 60C34 78 38 126 48 146 62 152 74 148 78 138L82 70z" fill="${INK}"/>` + face("#dba36d", "#b97c48") +
      `<path d="M50 104C44 46 96 20 134 62 118 56 96 60 88 78 84 104 86 124 76 138 60 138 52 124 50 104z" fill="${INK}"/><path d="M92 38C112 36 126 48 134 62 118 56 104 56 96 64z" fill="#efece6"/>` + eye() + brow("M100 72C110 60 124 62 134 74") +
      `<path d="M139 121C132 117 126 121 121 126 128 134 136 134 140 128z" fill="${RED}"/><circle cx="120" cy="64" r="5" fill="${RED}"/><circle cx="82" cy="130" r="9" fill="none" stroke="${GOLD}" stroke-width="5"/><circle cx="82" cy="146" r="5" fill="${GOLD}"/>` +
      `<path d="M146 118H184C184 146 174 152 168 152V182H180V188H150V182H162V152C156 152 146 146 146 118z" fill="#fff" fill-opacity=".45"/><path d="M147 130H183C182 146 174 150 165 150S148 146 147 130z" fill="#8d1230"/><path d="M144 172C150 160 166 162 170 168L168 182C156 188 146 184 144 172z" fill="#dba36d"/>`
  };
  const mask = id => `<g transform="translate(-100 -100)">${F[id]}</g>`;

  /* ---- the round card. art is drawn inside r=70; the title runs round the rim ---- */
  function card({ ground, rim = INK, art, title = "", scale = 1, ink = GOLD, clip = true }) {
    const id = "k" + ++uid, long = title.length;
    return `<svg class="card" viewBox="-110 -110 220 220" aria-hidden="true"><defs><path id="${id}" d="M-85.5 0A85.5 85.5 0 0 0 85.5 0"/><clipPath id="${id}c"><circle r="75"/></clipPath></defs>` +
      `<circle r="108" fill="${INK}"/><circle r="105" fill="${GOLD}"/><circle r="102" fill="${rim}"/>` +
      `<g fill="${ink}">${ring(26, 91, i => { const a = (i * 360) / 26; return title && a > 90 - 4 && a < 270 + 4 ? "" : `<path d="M0-6C5-2 5 3 0 6-5 3-5-2 0-6z"/>`; })}</g>` +
      `<circle r="79" fill="${GOLD}"/><circle r="76" fill="${ground}"/><g opacity=".22" fill="${SHELL}">${ring(16, 66, () => `<path d="M0-9C8-2 8 4 0 9-8 4-8-2 0-9z"/>`)}</g>` +
      `<g ${clip ? `clip-path="url(#${id}c)"` : ""}><g transform="scale(${scale})">${art}</g></g>` +
      `<path d="M-70-62A93 93 0 0 1 12-93" stroke="#fff" stroke-opacity=".28" stroke-width="7" fill="none" stroke-linecap="round"/>` +
      (title ? `<text font-family="'Rozha One',Georgia,serif" font-size="${long > 20 ? 13.5 : long > 15 ? 15.5 : 18}" fill="${SHELL}" text-anchor="middle" dominant-baseline="central"><textPath href="#${id}" startOffset="50%">${title.replace(/&/g, "&amp;")}</textPath></text>` : "") + `</svg>`;
  }
  const maskCard = (m, plain) => card({ ground: m.camp === "S" ? "#f6c95a" : "#e9695a", rim: m.camp === "S" ? "#b9470a" : "#7a0f14", art: mask(m.id), scale: 0.78, title: plain ? "" : m.name.replace(/^The /, "") });
  const backCard = () => card({ ground: INK, rim: RED, scale: 1.05, art: ring(8, 34, () => `<path d="M0-26C16-10 14 8 0 24-14 8-16-10 0-26z" fill="${RED}" stroke="${GOLD}" stroke-width="2.5"/>`) + `<circle r="13" fill="${GOLD}"/><circle r="6" fill="${INK}"/>` });
  const policyCard = (p, plain) => card({ ground: GROUND[p.z], art: emblem[p.z], scale: 1.18, title: plain ? "" : p.t });
  const plotCard = (c, plain) => card({ ground: "#2b1440", rim: "#160a22", art: plotArt[c.id], scale: 1.12, title: plain ? "" : c.name });

  /* ---- cowries ---- */
  const cowrie = up => `<svg viewBox="-22 -28 44 56" aria-hidden="true"><ellipse cy="2" rx="18" ry="24" fill="${INK}"/><ellipse rx="17" ry="23" fill="${up ? SHELL : "#e2b56c"}"/>` +
    (up ? `<path d="M0-17V17" stroke="${INK}" stroke-width="7" stroke-linecap="round"/><path d="M-5-13H5M-5-6H5M-5 1H5M-5 8H5M-5 14H5" stroke="${SHELL}" stroke-width="2.2"/>` : `<ellipse cx="-3" cy="-3" rx="9" ry="13" fill="#f4d79f"/><g fill="#a5673a"><circle cx="6" cy="9" r="2.5"/><circle cx="-7" cy="13" r="2"/><circle cx="9" cy="-6" r="2"/></g>`) + `</svg>`;

  /* ---- resource tokens ---- */
  const resArt = {
    c: `<circle r="17" fill="${GOLD}"/><circle r="11" fill="none" stroke="${INK}" stroke-width="2.5"/><path d="M-5-6H6M-5-1H6M-4-6C6-6 6 3-3 3L4 9" stroke="${INK}" stroke-width="2.6" fill="none"/>`,
    m: `<circle r="17" fill="#c9824c"/><path d="M-9-7H9V3C9 8 5 10 0 10S-9 8-9 3zM-4-7V0M1-7V0M5-7V0" stroke="${INK}" stroke-width="2.6" fill="${SHELL}"/>`,
    n: `<circle r="17" fill="#ff6a55"/><path d="M-10-3H-4L7-10V10L-4 3H-10zM-6 4-4 11" stroke="${INK}" stroke-width="2.6" fill="${SHELL}" stroke-linejoin="round"/>`,
    f: `<circle r="17" fill="#7fc9ff"/><path d="M0-12C-6-4-6 1 0 3 6 1 6-4 0-12z" fill="${SHELL}" stroke="${INK}" stroke-width="2"/><path d="M-10 3H10C9 11-9 11-10 3z" fill="${INK}"/>`
  };
  const res = k => `<svg class="res" viewBox="-19 -19 38 38" aria-hidden="true"><circle r="18.5" fill="${INK}"/>${resArt[k]}</svg>`;
  const token = (h, color, lock) => `<svg class="tok" viewBox="-36 -36 72 72" aria-hidden="true">${piece(h, lock, color)}</svg>`;
  const flameIcon = `<svg class="tok" viewBox="-22 -22 44 44" aria-hidden="true">${fire}</svg>`;

  /* ---- the lotus board, 1000 units across ---- */
  const seatAt = (z, i) => {
    if (z === 8) { if (i === 0) return [0, 6]; const a = ((i - 1) * 60 - 90) * Math.PI / 180; return [Math.cos(a) * 84, Math.sin(a) * 84 + 6]; }
    const [r, t] = [[212, -34], [212, 34], [280, -66], [280, 0], [280, 66], [350, -36], [350, 36]][i], a = ((z * 45 - 90) * Math.PI) / 180;
    return [Math.cos(a) * r - Math.sin(a) * t, Math.sin(a) * r + Math.cos(a) * t];
  };
  const PETAL = "M-56-172C-128-236-146-372 0-446 146-372 128-236 56-172Q0-150-56-172z";
  function board(G, C, ui) {
    const zones = G.zones.map((Z, z) => {
      const own = Z.owner !== null ? G.players[Z.owner] : null, col = own ? C.houses[own.house].color : null, rot = z * 45;
      const hot = ui.hot && ui.hot.has(z), shut = Z.sealed === G.round, name = C.zones[z].name;
      let s = `<g class="zone${hot ? " hot" : ""}${ui.hot && !hot ? " dim" : ""}" data-z="${z}" ${hot ? `tabindex="0" role="button"` : `role="img"`} aria-label="${name}${own ? ", held by " + ui.esc(own.name) : ""}${shut ? ", sealed" : ""}: ${G.players.map(p => { const n = Z.slots.filter(x => x.p === p.id).length; return n ? ui.esc(p.name) + " " + n : ""; }).filter(Boolean).join(", ") || "empty"}">`;
      if (z < 8) {
        s += `<g transform="rotate(${rot})"><path d="${PETAL}" fill="${GROUND[z]}" stroke="${own ? col : GOLD}" stroke-width="${own ? 10 : 4}"/><path d="M0-160V-446C146-372 128-236 56-172Q28-161 0-160z" fill="#000" fill-opacity=".16"/><path class="edge" d="${PETAL}" fill="none"/>` +
          `<path d="M-38-186C-96-248-114-356 0-424" fill="none" stroke="${SHELL}" stroke-opacity=".28" stroke-width="3"/></g>`;
        const a = ((rot - 90) * Math.PI) / 180;
        s += `<g transform="translate(${Math.cos(a) * 397} ${Math.sin(a) * 397}) scale(.44)">${emblem[z]}</g>`;
      } else s += `<circle r="142" fill="${GOLD}"/><circle r="136" fill="#7a0f14"/>${`<g fill="${GOLD}">${ring(24, 126, () => `<path d="M-6 7 0-8 6 7z"/>`)}</g>`}<circle r="116" fill="${own ? col : "#1c1012"}"/><circle r="109" fill="#1c1012"/><circle class="edge" r="139" fill="none"/>`;
      Z.slots.forEach((t, i) => {
        const [x, y] = seatAt(z, i), fresh = ui.fresh && ui.fresh.has(z + "-" + i);
        s += `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})" data-s="${i}" data-f="${t.flame ? 1 : 0}"><circle r="25" fill="#0c0607" stroke="${t.flame ? "#ff7a2a" : GOLD}" stroke-width="${t.flame ? 4 : 2}" stroke-opacity="${t.flame ? 1 : 0.55}"/>` +
          (t.p === null ? (t.flame ? `<g class="fl">${fire}</g>` : "") : `<g class="pc${fresh ? " fresh" : ""}">${piece(G.players[t.p].house, t.lock, C.houses[G.players[t.p].house].color)}</g>`) + `</g>`;
      });
      if (shut) { const a = ((rot - 90) * Math.PI) / 180, r = z === 8 ? 0 : 280; s += `<g transform="translate(${Math.cos(a) * r} ${Math.sin(a) * r}) rotate(-14)"><rect x="-70" y="-20" width="140" height="40" fill="${SHELL}" stroke="${INK}" stroke-width="4"/><text text-anchor="middle" y="10" font-size="28" fill="${RED}" font-family="'Rozha One',serif">Sealed</text></g>`; }
      return s + `</g>`;
    }).join("");
    const names = C.zones.slice(0, 8).map((z, i) => {
      const low = i >= 3 && i <= 5, r = low ? 482 : 466, c = i * 45 - 90, a0 = ((c - 22) * Math.PI) / 180, a1 = ((c + 22) * Math.PI) / 180, p = a => `${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`;
      return `<path id="nm${i}" d="${low ? `M${p(a1)}A${r} ${r} 0 0 0 ${p(a0)}` : `M${p(a0)}A${r} ${r} 0 0 1 ${p(a1)}`}" fill="none"/><text class="nm" text-anchor="middle"><textPath href="#nm${i}" startOffset="50%">${z.name}</textPath></text>`;
    }).join("");
    return `<circle r="500" fill="${INK}"/><circle r="496" fill="${GOLD}"/><circle r="491" fill="${INK}"/><circle r="452" fill="none" stroke="${GOLD}" stroke-width="2"/>` +
      `<g fill="${RED}">${ring(8, 474, () => `<path d="M0-13C9-4 9 5 0 13-9 5-9-4 0-13z"/>`, 0.5)}</g>` +
      `<g fill="#3a1a1c">${ring(8, 400, () => `<path d="M0-40C26-10 22 30 0 60-22 30-26-10 0-40z"/>`, 0.5)}</g>` + names + zones;
  }

  /* ---- the poster on the title screen ---- */
  const poster = () => {
    const lotus = ring(12, 0, i => `<path d="M0-90C70-150 80-300 0-392-80-300-70-150 0-90z" fill="${i % 2 ? "#2a1214" : "#3a1a1c"}" stroke="${GOLD}" stroke-width="3"/>`);
    return `<svg viewBox="-600 -400 1200 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><circle r="396" fill="${INK}"/><circle r="390" fill="none" stroke="${GOLD}" stroke-width="5"/>${lotus}` +
      `<circle cy="-20" r="205" fill="${GOLD}"/><circle cy="-20" r="197" fill="#ffd34d"/><g transform="translate(0 -20)" fill="${SAF}">${ring(28, 184, () => `<path d="M-9 10 0-12 9 10z"/>`)}</g>` +
      `<g transform="translate(-520 -140) scale(2.75)">${F.bahubali}</g><g transform="translate(520 -140) scale(-2.75 2.75)">${F.idealist}</g>` +
      `<g transform="translate(0 -262)"><path d="M-78 44-92-30-46 2 0-62 46 2 92-30 78 44z" fill="${GOLD}" stroke="${INK}" stroke-width="5"/><path d="M0-62 46 2 92-30 78 44H20z" fill="#b57e1c"/><path d="M-80 44H80V62H-80z" fill="${RED}" stroke="${INK}" stroke-width="5"/><g fill="${SHELL}" stroke="${INK}" stroke-width="3"><circle cy="-66" r="10"/><circle cx="-94" cy="-34" r="8"/><circle cx="94" cy="-34" r="8"/></g></g></svg>`;
  };

  return { plotArt, board, card, maskCard, backCard, policyCard, plotCard, cowrie, res, token, flameIcon, poster, seatAt, emblem, GROUND, F, mask };
})();
if (typeof module !== "undefined") module.exports = ART;
