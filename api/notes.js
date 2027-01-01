/* Reads one person's public Substack notes, so new ones turn up in the diary on their own.
   The handle comes from diary/substack.json and never from the request. */
const { handle } = require("../diary/substack.json");
const MAX = 60, UA = { headers: { accept: "application/json", "user-agent": "freshman-diary/1.0" } };

/* Substack feed items -> [{ id, date, text, url, image? }], that person's own notes only */
function tidy(items, user, name) {
  return items.filter(i => i && i.comment && i.comment.user_id === user && (i.type === "comment" || i.type === "note")).map(({ comment: c }) => {
    const pic = (c.attachments || []).find(a => a.type === "image" && a.imageUrl);
    return { id: c.id, date: c.date, text: (c.body || "").trim(), url: `https://substack.com/@${name}/note/c-${c.id}`, ...(pic ? { image: pic.imageUrl } : {}) };
  }).filter(n => n.text || n.image);
}
async function load(name) {
  const get = async u => { const r = await fetch("https://substack.com/api/v1/" + u, { ...UA, signal: AbortSignal.timeout(5000) }); if (!r.ok) throw new Error("Substack said " + r.status); return r.json(); };
  const user = await get(`user/${encodeURIComponent(name)}/public_profile`), notes = new Map(); let cursor = "";
  for (let page = 0; page < 6 && notes.size < MAX; page++) {
    const f = await get(`reader/feed/profile/${user.id}?types=note${cursor ? "&cursor=" + encodeURIComponent(cursor) : ""}`);
    tidy(f.items || [], user.id, name).forEach(n => notes.set(n.id, n)); cursor = f.nextCursor; if (!cursor) break;
  }
  return [...notes.values()].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, MAX);
}
module.exports = async (req, res) => {
  res.setHeader("content-type", "application/json; charset=utf-8");
  if (!handle) return res.status(200).send('{"notes":[]}');
  try { const notes = await load(handle); res.setHeader("cache-control", "public, s-maxage=900, stale-while-revalidate=86400"); res.status(200).send(JSON.stringify({ notes })); }
  catch (e) { res.setHeader("cache-control", "no-store"); res.status(502).send(JSON.stringify({ error: "Couldn't reach Substack", notes: [] })); }
};
module.exports.load = load; module.exports.tidy = tidy;
