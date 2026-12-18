const crypto = require("node:crypto");
const { baseUrl, setCookie } = require("./_auth");

module.exports = async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).json({ error: "Метод не поддерживается." });

  const clientId = process.env.GITHUB_OAUTH_CLIENT_ID;
  if (!clientId || !process.env.GITHUB_OAUTH_CLIENT_SECRET ||
      !process.env.BOYBAND_ADMIN_LOGIN || !process.env.BOYBAND_SESSION_SECRET) {
    return res.status(503).json({
      error: "Вход ещё не настроен. Нужны настройки GitHub OAuth и секрет сессии в Vercel."
    });
  }

  try {
    const state = crypto.randomBytes(32).toString("base64url");
    setCookie(res, "bbai_oauth_state", state, 600);
    const callback = baseUrl() + "/api/admin/callback";
    const url = new URL("https://github.com/login/oauth/authorize");
    url.searchParams.set("client_id", clientId);
    url.searchParams.set("redirect_uri", callback);
    url.searchParams.set("scope", "read:user");
    url.searchParams.set("state", state);
    url.searchParams.set("allow_signup", "false");
    return res.redirect(302, url.toString());
  } catch (error) {
    return res.status(503).json({ error: error.message || "Не удалось начать вход." });
  }
};
