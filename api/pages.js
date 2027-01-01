/* The owner's public pages. Reading is open and cached; writing needs the owner's sign-in, which the database checks.
   The key below is Supabase's publishable one: it is meant to be public and can only call the diary_* functions. */
const URL_ = "https://hhhaeznrrdtvajrtxkbf.supabase.co/rest/v1/rpc/", KEY = "sb_publishable_DzLN6RlogOI2Ei7AMlC7aA_JXkGAubP";
const rpc = async (name, args = {}) => { const r = await fetch(URL_ + name, { method: "POST", headers: { apikey: KEY, "content-type": "application/json" }, body: JSON.stringify(args), signal: AbortSignal.timeout(25000) }); if (!r.ok) throw new Error(name + " " + r.status); return r.json(); };
const DO = {
  list: () => rpc("diary_list"), setup: b => rpc("diary_setup", { p_key: b.key, p_pass: b.pass }), login: b => rpc("diary_login", { p_pass: b.pass }), logout: b => rpc("diary_logout", { p_token: b.token }),
  save: b => rpc("diary_save", { p_token: b.token, p_id: b.id, p_at: b.at, p_body: b.body, p_pics: b.pics }), remove: b => rpc("diary_remove", { p_token: b.token, p_id: b.id }),
};
module.exports = async (req, res) => {
  const send = (code, body, cache = "no-store") => { res.setHeader("content-type", "application/json; charset=utf-8"); res.setHeader("cache-control", cache); res.status(code).send(JSON.stringify(body)); };
  try {
    if (req.method === "GET") {
      const id = req.query.pics; if (id !== undefined) return /^[a-z0-9]{1,24}$/.test(id) ? send(200, await rpc("diary_pics", { p_id: id }), "public, s-maxage=3600") : send(400, { error: "bad" });
      return send(200, { entries: await rpc("diary_list") }, "public, s-maxage=10, stale-while-revalidate=604800");
    }
    const b = req.body || {}; if (req.method !== "POST" || typeof b !== "object" || !Object.hasOwn(DO, b.do)) return send(400, { error: "bad" });
    send(200, await DO[b.do](b));
  } catch { send(502, { error: "asleep" }); }
};
