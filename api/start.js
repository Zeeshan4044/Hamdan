const MODELS = {
  kling: "fal-ai/kling-video/v2.1/standard/image-to-video",
  wan: "fal-ai/wan/v2.2-a14b/image-to-video"
};

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  if (!process.env.FAL_KEY) return res.status(500).json({ error: "FAL_KEY is not set in Vercel" });
  try {
    const b = req.body || {};
    const model = MODELS[b.model] || MODELS.kling;
    const input = { prompt: b.prompt || "cinematic camera movement", image_url: b.image };
    if (b.model !== "wan") input.duration = b.duration === "10" ? "10" : "5";
    const r = await fetch("https://queue.fal.run/" + model, {
      method: "POST",
      headers: { Authorization: "Key " + process.env.FAL_KEY, "Content-Type": "application/json" },
      body: JSON.stringify(input)
    });
    const d = await r.json();
    if (!r.ok) return res.status(r.status).json({ error: JSON.stringify(d).slice(0, 300) });
    res.json({ status_url: d.status_url, response_url: d.response_url });
  } catch (e) {
    res.status(500).json({ error: String(e) });
  }
};
