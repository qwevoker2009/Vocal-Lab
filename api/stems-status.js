const { requireAdmin } = require("../lib/admin-auth");

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });
  if (!requireAdmin(req, res)) return;

  const key = process.env.STEMCONSOLE_API_KEY;
  if (!key) return res.status(503).json({ error: "AI-разделение ещё не подключено." });
  const id = String(req.query.id || "");
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(id)) return res.status(400).json({ error: "Некорректный ID анализа." });

  try {
    const response = await fetch("https://stemconsole.ai/api/v1/splits/" + encodeURIComponent(id), {
      headers: { Authorization: "Bearer " + key }
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) return res.status(response.status).json({
      error: data.message || data.detail || data.error || "Не удалось получить статус анализа."
    });
    return res.status(200).json(data);
  } catch (_) {
    return res.status(502).json({ error: "Не удалось связаться с сервисом разделения." });
  }
};
