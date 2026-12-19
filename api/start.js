const crypto = require("crypto");
const API = "https://api.magichour.ai";
const MODELS = { wan: "wan-2.2", ltx: "ltx-2.5" };

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "POST only" });
  }
  const key = process.env.MAGIC_HOUR_API_KEY;
  if (!key) {
    return res.status(500).json({ error: "MAGIC_HOUR_API_KEY is not set in Vercel" });
  }
  const H = {
    Authorization: "Bearer " + key,
    "Content-Type": "application/json",
    accept: "application/json"
  };
  try {
    const b = req.body || {};
    const m = (b.image || "").match(/^data:image\/(\w+);base64,(.+)$/);
    if (!m) return res.status(400).json({ error: "Bad image" });
    const ext = m[1] === "jpeg" ? "jpg" : m[1];
    const buf = Buffer.from(m[2], "base64");

    const u = await fetch(API + "/v1/files/upload-urls", {
      method: "POST",
      headers: H,
      body: JSON.stringify({ items: [{ type: "image", extension: ext }] })
    });
    const ud = await u.json();
    if (!u.ok) {
      return res.status(u.status).json({
        error: ud.message || JSON.stringify(ud).slice(0, 300)
      });
    }
    const item = ud.items[0];

    const put = await fetch(item.upload_url, { method: "PUT", body: buf });
    if (!put.ok) {
      return res.status(502).json({ error: "Image upload failed (" + put.status + ")" });
    }

    const r = await fetch(API + "/v1/image-to-video", {
      method: "POST",
      headers: Object.assign({ "Idempotency-Key": crypto.randomUUID() }, H),
      body: JSON.stringify({
        name: "Hamdan",
        end_seconds: [3, 5, 10].includes(Number(b.duration)) ? Number(b.duration) : 3,
        model: MODELS[b.model] || MODELS.wan,
        resolution: "480p",
        style: { prompt: b.prompt || "cinematic camera movement" },
        assets: { image_file_path: item.file_path }
      })
    });
    const d = await r.json();
    if (!r.ok) {
      return res.status(r.status).json({
        error: d.message || JSON.stringify(d).slice(0, 300)
      });
    }
    res.json({ id: d.id });
  } catch (e) {
    res.status(500).json({ error: String(e) });
  }
};
