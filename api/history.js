const { createClient } = require("@supabase/supabase-js");

module.exports = async (req, res) => {
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) return res.json([]);
  try {
    const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
    const { data } = await sb.from("videos").select("prompt,model,video_url,created_at")
      .order("created_at", { ascending: false }).limit(24);
    res.json(data || []);
  } catch (e) { res.json([]); }
};
