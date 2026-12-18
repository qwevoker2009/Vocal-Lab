const { requireAdmin, sameOrigin } = require("../lib/admin-auth");

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  if (!sameOrigin(req)) return res.status(403).json({ error: "Запрос отклонён." });
  if (!requireAdmin(req, res)) return;

  const key = process.env.STEMCONSOLE_API_KEY;
  if (!key) return res.status(503).json({ error: "AI-разделение ещё не подключено: добавь STEMCONSOLE_API_KEY в Vercel." });

  const body = req.body && typeof req.body === "object" ? req.body : {};
  const filename = String(body.filename || "").split(/[\\/]/).pop().slice(0, 180);
  const size = Number(body.size);
  const model = body.model === "vocals" ? "vocals" : "fast";
  if (!filename || !Number.isSafeInteger(size) || size < 1 || size > 200 * 1024 * 1024) {
    return res.status(400).json({ error: "Файл должен быть не больше 200 МБ." });
  }

  try {
    const response = await fetch("https://stemconsole.ai/api/v1/uploads", {
      method: "POST",
      headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
      body: JSON.stringify({ filename, size, model })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) return res.status(response.status).json({
      error: data.message || data.detail || data.error || "Не удалось подготовить загрузку."
    });
    return res.status(200).json(data);
  } catch (_) {
    return res.status(502).json({ error: "Сервис разделения сейчас недоступен." });
  }
};
