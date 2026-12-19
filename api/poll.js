const { createClient } = require("@supabase/supabase-js");

const okUrl = (x) => {
  try { const t = new URL(x); return t.protocol === "https:" && t.hostname === "queue.fal.run"; }
  catch (e) { return false; }
};

module.exports = async (req, res) => {
  const { s, r, p, m } = req.query;
  if (!okUrl(s) || !okUrl(r)) return res.status(400).json({ error: "bad url" });
  const H = { Authorization: "Key " + process.env.FAL_KEY };
  try {
    const sd = await (await fetch(s, { headers: H })).json();
    if (sd.status !== "COMPLETED")
      return res.json({ status: sd.status || "IN_QUEUE", position: sd.queue_position });

    const rd = await (await fetch(r, { headers: H })).json();
    const falUrl = rd.video && rd.video.url;
    if (!falUrl) return res.json({ status: "FAILED", error: JSON.stringify(rd).slice(0, 300) });

    let finalUrl = falUrl;
    if (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
      try {
        const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
        const buf = Buffer.from(await (await fetch(falUrl)).arrayBuffer());
        const path = Date.now() + "-" + Math.random().toString(36).slice(2, 8) + ".mp4";
        const up = await sb.storage.from("videos").upload(path, buf, { contentType: "video/mp4" });
        if (!up.error) finalUrl = sb.storage.from("videos").getPublicUrl(path).data.publicUrl;
        await sb.from("videos").insert({ prompt: p || "", model: m || "", video_url: finalUrl });
      } catch (e) { /* fall back to the fal.ai link */ }
    }
    res.json({ status: "COMPLETED", video: finalUrl });
  } catch (e) {
    res.status(500).json({ error: String(e) });
  }
};
