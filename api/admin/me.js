const { readSession } = require("../../lib/admin-auth");

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Vary", "Cookie");
  if (req.method !== "GET") return res.status(405).json({ error: "Метод не поддерживается." });
  const session = readSession(req);
  if (!session) return res.status(401).json({ authenticated: false });
  return res.status(200).json({ authenticated: true, login: session.login, expiresAt: session.expiresAt });
};
