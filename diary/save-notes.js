/* node diary/save-notes.js : saves every public note to diary/notes.json, the copy the diary falls back on */
const fs = require("fs"), path = require("path"), { handle, name } = require("./substack.json"), { load } = require("../api/notes.js");
load(handle, 200).then(notes => {
  if (!notes.length) throw new Error("no notes came back, so the old copy was kept");
  fs.writeFileSync(path.join(__dirname, "notes.json"), JSON.stringify({ name, notes }, null, 0).replace(/\},\{/g, "},\n{") + "\n"); console.log("saved", notes.length, "notes");
}).catch(e => { console.error(e.message); process.exit(1); });
