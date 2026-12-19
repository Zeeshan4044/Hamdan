const { createClient } = require("@supabase/supabase-js");
const API = "https://api.magichour.ai";

module.exports = async (req, res) => {
  const { id, p, m } = req.query;
  if (!id || !/^[\w-]+$/.test(id)) {
    return res.status(400).json({ error: "bad id" });
  }
  const key = process.env.MAGIC_HOUR_API_KEY;
  if (!key) {
    return res.status(500).json({ error: "MAGIC_HOUR_API_KEY is not set in Vercel" });
  }
  try {
    const r = await fetch(API + "/v1/video-projects/" + id, {
      headers: { Authorization: "Bearer " + key, accept: "application/json" }
    });
    const d = await r.json();
    if (!r.ok) {
      return res.status(r.status).json({
        error: d.message || JSON.stringify(d).slice(0, 300)
      });
    }

    if (d.status === "draft" || d.status === "queued") {
      return res.json({ status: "IN_QUEUE" });
    }
    if (d.status === "rendering") {
      return res.json({ status: "IN_PROGRESS" });
    }
    if (d.status === "error" || d.status === "canceled") {
      return res.json({
        status: "FAILED",
        error: (d.error && d.error.message) || d.status
      });
    }

    const srcUrl = d.downloads && d.downloads[0] && d.downloads[0].url;
    if (!srcUrl) {
      return res.json({ status: "FAILED", error: "No video returned" });
    }

    let finalUrl = srcUrl;
    if (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
      try {
        const sb = createClient(
          process.env.SUPABASE_URL,
          process.env.SUPABASE_SERVICE_ROLE_KEY
        );
        const buf = Buffer.from(await (await fetch(srcUrl)).arrayBuffer());
        const path = Date.now() + "-" + Math.random().toString(36).slice(2, 8) + ".mp4";
        const up = await sb.storage.from("videos").upload(path, buf, {
          contentType: "video/mp4"
        });
        if (!up.error) {
          finalUrl = sb.storage.from("videos").getPublicUrl(path).data.publicUrl;
        }
        await sb.from("videos").insert({
          prompt: p || "",
          model: m || "",
          video_url: finalUrl
        });
      } catch (e) {
        // fall back to the Magic Hour link
      }
    }
    res.json({ status: "COMPLETED", video: finalUrl });
  } catch (e) {
    res.status(500).json({ error: String(e) });
  }
};
