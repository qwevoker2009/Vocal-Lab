const {
  baseUrl, parseCookies, setCookie, clearCookie, createSession,
  OAUTH_COOKIE, SESSION_COOKIE, safeEqual
} = require("../../lib/admin-auth");

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") return res.status(405).send("Метод не поддерживается.");

  const cookies = parseCookies(req);
  const stateCookie = cookies[OAUTH_COOKIE];
  clearCookie(res, OAUTH_COOKIE);

  if (!req.query.code || !req.query.state || !stateCookie ||
      !safeEqual(String(req.query.state), stateCookie)) {
    return res.status(400).send("Не удалось подтвердить вход. Закройте окно и попробуйте ещё раз.");
  }

  const clientId = process.env.GITHUB_OAUTH_CLIENT_ID;
  const clientSecret = process.env.GITHUB_OAUTH_CLIENT_SECRET;
  const allowedLogin = String(process.env.BOYBAND_ADMIN_LOGIN || "").toLowerCase();
  if (!clientId || !clientSecret || !allowedLogin || !process.env.BOYBAND_SESSION_SECRET) {
    return res.status(503).send("Вход в BOYBAND AI ещё не настроен.");
  }

  try {
    const tokenResponse = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify({ client_id: clientId, client_secret: clientSecret, code: String(req.query.code) })
    });
    if (!tokenResponse.ok) throw new Error("GitHub не подтвердил вход.");
    const tokenData = await tokenResponse.json();
    if (!tokenData.access_token) throw new Error("GitHub не выдал токен входа.");

    const userResponse = await fetch("https://api.github.com/user", {
      headers: {
        Authorization: "Bearer " + tokenData.access_token,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "BOYBAND-AI-Private-Workspace"
      }
    });
    if (!userResponse.ok) throw new Error("Не удалось проверить GitHub-аккаунт.");
    const user = await userResponse.json();

    if (!user.login || user.login.toLowerCase() !== allowedLogin) {
      return res.status(403).send("У этого GitHub-аккаунта нет доступа к BOYBAND AI.");
    }

    setCookie(res, SESSION_COOKIE, createSession(user.login), 60 * 60 * 8);
    return res.redirect(302, baseUrl() + "/boyband-ai.html");
  } catch (error) {
    return res.status(502).send(error.message || "Ошибка входа через GitHub.");
  }
};
