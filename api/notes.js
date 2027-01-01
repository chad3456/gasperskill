/* Reads one person's public Substack notes, so new ones turn up in the diary on their own.
   The handle comes from diary/substack.json and never from the request. */
const { handle, hide = [] } = require("../diary/substack.json");
const UA = { headers: { accept: "application/json", "user-agent": "freshman-diary/1.0" } };

/* Substack feed items -> [{ id, date, text, url, image?, w?, h?, about? }]: that person's own words and pictures.
   Bare shares of other people's posts are left out, and so is any id listed under "hide" in substack.json. */
function tidy(items, user, name) {
  return items.filter(i => i && i.type === "comment" && i.comment && i.comment.user_id === user).map(({ comment: c }) => {
    const has = t => (c.attachments || []).find(a => a.type === t) || {}, pic = has("image"), about = (has("post").post || {}).title || (has("link").linkMetadata || {}).title;
    return { id: c.id, date: c.date, text: (c.body || "").trim(), url: `https://substack.com/@${name}/note/c-${c.id}`, ...(pic.imageUrl ? { image: pic.imageUrl, w: pic.imageWidth, h: pic.imageHeight } : {}), ...(about ? { about } : {}) };
  }).filter(n => (n.text || n.image) && !hide.includes(n.id));
}
/* about a dozen notes a page; the live site reads the newest 8 pages, save-notes.js reads them all */
async function load(name, pages = 8) {
  const get = async u => { const r = await fetch("https://substack.com/api/v1/" + u, { ...UA, signal: AbortSignal.timeout(5000) }); if (!r.ok) throw new Error("Substack said " + r.status); return r.json(); };
  const user = await get(`user/${encodeURIComponent(name)}/public_profile`), notes = new Map(); let cursor = "";
  for (let p = 0; p < pages; p++) {
    const f = await get(`reader/feed/profile/${user.id}?types=note${cursor ? "&cursor=" + encodeURIComponent(cursor) : ""}`);
    tidy(f.items || [], user.id, name).forEach(n => notes.set(n.id, n)); cursor = f.nextCursor; if (!cursor) break;
  }
  const seen = new Set(); return [...notes.values()].sort((a, b) => new Date(b.date) - new Date(a.date)).filter(n => { const k = n.text || n.image; return !seen.has(k) && seen.add(k); });
}
module.exports = async (req, res) => {
  res.setHeader("content-type", "application/json; charset=utf-8");
  if (!handle) return res.status(200).send('{"notes":[]}');
  try { const notes = await load(handle); res.setHeader("cache-control", "public, s-maxage=900, stale-while-revalidate=86400"); res.status(200).send(JSON.stringify({ notes })); }
  catch (e) { res.setHeader("cache-control", "no-store"); res.status(502).send(JSON.stringify({ error: "Couldn't reach Substack", notes: [] })); }
};
module.exports.load = load; module.exports.tidy = tidy;
