const { requireAdmin, sameOrigin } = require("../lib/admin-auth");

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  if (!sameOrigin(req)) return res.status(403).json({ error: "Запрос отклонён." });
  if (!requireAdmin(req, res)) return;

  const key = process.env.STEMCONSOLE_API_KEY;
  if (!key) return res.status(503).json({ error: "AI-разделение ещё не подключено." });

  const body = req.body && typeof req.body === "object" ? req.body : {};
  const upload_token = String(body.upload_token || "");
  const filename = String(body.filename || "").split(/[\\/]/).pop().slice(0, 180);
  const parts = Array.isArray(body.parts) ? body.parts : [];
  if (!upload_token || upload_token.length > 500 || !filename || !parts.length || parts.length > 25) {
    return res.status(400).json({ error: "Некорректные данные завершения загрузки." });
  }
  const cleanParts = parts.map(part => ({ n: Number(part.n), etag: String(part.etag || "").slice(0, 300) }));
  if (cleanParts.some(part => !Number.isInteger(part.n) || part.n < 1 || !part.etag)) {
    return res.status(400).json({ error: "Не удалось проверить части загруженного файла." });
  }

  try {
    const response = await fetch("https://stemconsole.ai/api/v1/uploads/complete", {
      method: "POST",
      headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
      body: JSON.stringify({
        upload_token, parts: cleanParts, filename,
        model: body.model === "vocals" ? "vocals" : "fast",
        name: String(body.name || filename).slice(0, 180)
      })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) return res.status(response.status).json({
      error: data.message || data.detail || data.error || "Не удалось запустить разделение."
    });
    return res.status(200).json(data);
  } catch (_) {
    return res.status(502).json({ error: "Сервис разделения сейчас недоступен." });
  }
};
