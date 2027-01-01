/* The part of the diary that never stops. Two jobs, no page drawing:
   later(n)      -> what Arlo wrote on the nth page after the story. Same n, same page, for every reader.
   paginate(...) -> cuts one real Substack note into notebook pages.
   Also loads in Node, for tests. */
const ENDLESS = (() => {
  /* mood: [how the day started, how it ended] */
  const DAYS = {
    fine: [
      ["Fell down the library stairs and took a bow.", "Told a joke in the lift. Nobody was in it. Still landed.", "Walked into a glass door. Waved at it.", "Lecturer asked for a volunteer. I volunteered the man next to me.", "My toast set off the alarm, so I evacuated with everyone. Nice turnout.", "Someone asked if I was lost. I said only socially."],
      ["If I’m funny first, nobody asks.", "I do the voice so I don’t have to do the talking.", "Good crowd. Nobody noticed the hands shaking.", "It’s only a joke until you’re on your own with it.", "Laughed the whole way home. It was mostly breathing.", "Ten out of ten. Would hide again."]],
    guilty: [
      ["A man dropped his shopping when the lights went. I picked up the eggs. Four survived.", "Heard the siren and counted backwards to where I’d been standing.", "The bakery fridge died overnight. I had walked past it, sad, at six.", "I fixed the lamp on Mill Road. I also broke the lamp on Mill Road.", "Someone slipped on the dark stairs. I caught her. Then I worked out why it was dark.", "Found a smashed bulb and apologised to it, out loud."],
      ["I keep a list. It isn’t a short list.", "I could have gone the other way. I always could have.", "She said thank you. I nearly told her.", "If you can help, help. He never said what to do when you’re the cause.", "Left money under the shop door. It doesn’t work like that. Left it anyway.", "I’d give it all back for two quiet minutes."]],
    lonely: [
      ["Ate lunch beside a coat. Good listener.", "Said “sorry” to eleven people today. That was all my talking.", "Junie walked past humming the song I taught her.", "My own birthday reminder went off. Just me and the phone.", "Two seats free on the bus. Everyone chose to stand.", "Mum has repainted the spare room. It was my room."],
      ["Being missed would be something. This is just being missing.", "I sat where she could see me. She could see me. That was it.", "I set out two cups. Habit.", "The cat came up and stayed till four. Not that I was counting.", "I know everybody’s news. It’s like having a radio.", "I waved back at somebody. They weren’t waving at me. Lovely wave, though."]],
    panicking: [
      ["Fire drill. Four hundred people, one corridor, me.", "The bulb above my desk buzzed for an hour. So did I.", "Forgot how breathing goes. Looked it up. In, apparently, first.", "Group project. They want to meet in person.", "Counted the exits in the lecture hall. Then the bulbs. Then the exits.", "My hands started sparking in the exam. Sat on them."],
      ["It passed. It does pass. Write that down. I’m writing that down.", "Nothing blew. I checked every room twice to be sure.", "Went up on the roof where there’s nothing to break but me.", "Five things I can see: sky, sky, pigeon, sky, shoes.", "Held the cold railing until I was a person again.", "One bulb. Only one. That’s a good day, for a bad day."]],
    angry: [
      ["Caught a falling sign with my bare hands. Somebody told me to mind out.", "Held a door for nine people. The tenth let it go in my face.", "Everyone’s talking about the blackout like it was weather.", "I was up all night keeping this street safe. I’ve been marked absent.", "Someone has taken the credit for the cat rescue. It was the cat.", "I kicked a bin. Every light on the road went. Sorry, road."],
      ["I don’t want a medal. I want somebody to say “oh, it’s you”.", "I’m not angry at them. They’d have to know me for that.", "Went for a swing till my arms gave up arguing.", "Then an old lady needed the bus stopped. So I stopped the bus. Fine.", "I picked the bin up. Put the lid straight. Still cross.", "I’ll go out again tonight. Obviously I’ll go out again tonight."]],
    tired: [
      ["Slept through two lectures and one of my own alarms.", "Patrol till four. Lecture at nine. Brain at noon, if it comes.", "Did the washing. Everything is now moth grey.", "Wrote my name on the attendance sheet. Watched it fade. Wrote it again.", "Put the milk in the cupboard and the cereal in the fridge.", "Stitched the cape. Stitched the cape to my trousers."],
      ["Tomorrow I’ll be better. Tomorrow’s always been very supportive.", "Lay on the floor. The floor’s all right.", "Somebody has to. I just wish somebody would.", "Fell asleep on page nine. There’s some on my face.", "I’d take one night off, but they’d have it dark.", "Shoes still on. That’s future me’s problem."]],
    hopeful: [
      ["Someone held the door today. For me, I think.", "Mr Okafor put one extra bun in the bag. Didn’t say why. Looked puzzled.", "Mum hummed on the phone to a wrong number. I was the wrong number.", "Junie looked at me for a whole second longer than you look at a stranger.", "Stood in a busy café for ten minutes. Every bulb stayed on.", "A kid on the bus pointed up at me and said “moth”."],
      ["I’m not making anything of it. I’ve written it down twice, that’s all.", "Nothing broke. I stayed, and nothing broke.", "I left the curtain open tonight.", "I think I stood a bit nearer than yesterday.", "It was probably nothing. It was a very good nothing.", "I bought two tickets to the shark film. Just to see."]],
  };
  const ASIDE = ["Rain. The good kind, that gives you a reason to have your hood up.", "The vending machine gave me two. I looked around for who to tell.", "Found a glove. Put it on a railing. Gave it a little wave.", "Susan has moved her web to the window. Better view.", "The moon’s out. I had nothing to do with that.", "Physics says nothing is ever really touching. I feel seen by physics.", "Biscuit brought me a leaf. I have pinned it up.", "The corridor light’s still flickering. That one isn’t me.", "Soup again. Soup doesn’t ask questions.", "Saw a pigeon eat a whole chip in one go. I clapped.", "I’ve learned the whole bus timetable. Nobody has asked yet.", "New bulb in the hall. I walked past it very politely.", "The wind got under the cape and for a second I looked brilliant.", "Three new holes in my jumper. Occupational.", "Somebody has drawn a smile on the lift button.", "Swapped the word “always” for “lately”. Small job. Took all day.", "My web held for six hours. Then a leaf got it.", "The shop has my size of gloves now. They were next to the lightbulbs.", "Caught a mug before it hit the floor. Put it back. Nobody saw. Good mug.", "There’s a bench by the river with a working lamp. I give it space.", "It was warm enough to sit on the roof without the blanket.", "I practised saying my own name. Still fits.", "The library smells like rain and other people’s lunches.", "Susan caught a raindrop and seemed annoyed about it."];
  const ASK = ["Your turn. What did you nearly say today?", "Your turn. Who would you ring, if it was easy?", "Your turn. One small good thing?", "Your turn. What are you carrying about?", "Your turn. Who remembers you without trying?", "Your turn. What did you get wrong, and is it fine?", "Your turn. What would you say to you, last year?"];
  const DRAW = ["face", "bulb", "spider", "face", "moth", "web", "face", "cat", "thing", "face", "walker", "mask"];
  const MOODS = Object.keys(DAYS);
  const mix = n => { let x = (n + 1) * 0x9e3779b1 >>> 0; x = Math.imul(x ^ x >>> 15, 0x85ebca6b) >>> 0; return (x ^ x >>> 13) >>> 0; };
  const order = (len, seed) => { const a = [...Array(len).keys()]; for (let i = len - 1; i > 0; i--) { const j = mix(seed * 97 + i) % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  /* Moods shuffle every 7 pages and never repeat side by side. Start and end lines go round at different speeds, so a pair takes 252 pages to come back. */
  const moodAt = n => { const b = Math.floor(n / 7), a = order(7, b); if (b && a[0] === order(7, b - 1)[6]) [a[0], a[1]] = [a[1], a[0]]; return a[n % 7]; };
  function later(n) {
    const m = moodAt(n), b = Math.floor(n / 7), [start, end] = DAYS[MOODS[m]];
    /* he keeps a little less distance every day, and never quite gets to none */
    const far = Math.max(1, Math.round(300 / (1 + n / 11)) + (n < 60 ? mix(n) % 9 : 0));
    return { id: "day" + n, day: 79 + n, mood: MOODS[m], start: start[(b + m) % 6], aside: ASIDE[order(24, 7)[n % 24]], end: end[(b + Math.floor(b / 6) + m * 2) % 6], far, bulbs: far > 150 ? mix(n + 5) % 2 : mix(n + 5) % 3, ask: n % 3 === 1 ? ASK[Math.floor(n / 3) % ASK.length] : "", draw: DRAW[n % DRAW.length], flip: mix(n + 9) % 2 };
  }

  /* text -> lines that fit `width`, using the caller's ruler; blank lines kept, endless words broken */
  function wrap(text, width, measure) {
    const out = [];
    for (const para of String(text).replace(/\r/g, "").replace(/\n{3,}/g, "\n\n").trim().split("\n")) {
      let line = "";
      for (let word of para.split(/\s+/).filter(Boolean)) {
        if (measure(line ? line + " " + word : word) <= width) { line = line ? line + " " + word : word; continue; }
        if (line) out.push(line); line = "";
        while (measure(word) > width) { let k = [...word], c = k.length; while (c > 1 && measure(k.slice(0, c).join("")) > width) c--; out.push(k.slice(0, c).join("")); word = k.slice(c).join(""); }
        line = word;
      }
      out.push(line);
    }
    return out;
  }
  function paginate(note, width, rows, measure) {
    const lines = wrap(note.text || "", width, measure), pages = [], first = note.image ? Math.max(4, rows - 9) : rows; let i = 0;
    do { while (pages.length && lines[i] === "") i++; const n = pages.length ? rows : first; pages.push(lines.slice(i, i + n)); i += n; } while (i < lines.length);
    return pages.map((l, k) => ({ id: "note" + note.id + (k ? "-" + k : ""), note, lines: l, part: k, parts: pages.length }));
  }
  /* live notes win; older ones come from the saved copy; one deleted on Substack since the copy was made goes too */
  function merge(saved, live) {
    if (!live.length) return saved;
    const ids = new Set(live.map(n => n.id)), edge = Math.min(...live.map(n => +new Date(n.date)));
    return [...live, ...saved.filter(n => !ids.has(n.id) && +new Date(n.date) < edge)];
  }
  return { later, merge, wrap, paginate, MOODS, DAYS, ASIDE };
})();
if (typeof module !== "undefined") module.exports = ENDLESS;
