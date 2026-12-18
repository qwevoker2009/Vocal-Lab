const { clearCookie, sameOrigin, SESSION_COOKIE } = require("../../lib/admin-auth");

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "Метод не поддерживается." });
  if (!sameOrigin(req)) return res.status(403).json({ error: "Запрос не прошёл проверку источника." });
  clearCookie(res, SESSION_COOKIE);
  return res.status(200).json({ ok: true });
};
