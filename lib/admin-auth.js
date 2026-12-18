const crypto = require("node:crypto");

const SESSION_COOKIE = "bbai_session";
const OAUTH_COOKIE = "bbai_oauth_state";
const SESSION_SECONDS = 60 * 60 * 8;

function baseUrl() {
  const value = process.env.BOYBAND_BASE_URL;
  if (!value) throw new Error("Не задан BOYBAND_BASE_URL");
  const url = new URL(value);
  if (url.protocol !== "https:" && url.hostname !== "localhost") {
    throw new Error("BOYBAND_BASE_URL должен использовать HTTPS");
  }
  return url.origin;
}

function secret() {
  const value = process.env.BOYBAND_SESSION_SECRET;
  if (!value || value.length < 32) throw new Error("Секрет сессии должен содержать минимум 32 символа.");
  return value;
}

function parseCookies(req) {
  const header = req.headers.cookie || "";
  return Object.fromEntries(header.split(";").map(part => {
    const index = part.indexOf("=");
    if (index < 0) return ["", ""];
    return [part.slice(0, index).trim(), decodeURIComponent(part.slice(index + 1).trim())];
  }).filter(([key]) => key));
}

function sign(value) {
  return crypto.createHmac("sha256", secret()).update(value).digest("base64url");
}

function safeEqual(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

function appendCookie(res, cookie) {
  const current = res.getHeader("Set-Cookie");
  const list = current ? (Array.isArray(current) ? current : [current]) : [];
  res.setHeader("Set-Cookie", [...list, cookie]);
}

function setCookie(res, name, value, maxAge) {
  appendCookie(res, name + "=" + encodeURIComponent(value) +
    "; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=" + maxAge);
}

function clearCookie(res, name) {
  appendCookie(res, name + "=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0");
}

function createSession(username) {
  const payload = Buffer.from(JSON.stringify({
    sub: username,
    exp: Math.floor(Date.now() / 1000) + SESSION_SECONDS
  })).toString("base64url");
  return payload + "." + sign(payload);
}

function readSession(req) {
  try {
    const token = parseCookies(req)[SESSION_COOKIE];
    if (!token) return null;
    const [payload, signature, extra] = token.split(".");
    if (!payload || !signature || extra || !safeEqual(signature, sign(payload))) return null;
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    const allowed = String(process.env.BOYBAND_ADMIN_LOGIN || "").toLowerCase();
    if (!allowed || !data.sub || data.sub.toLowerCase() !== allowed) return null;
    if (!Number.isFinite(data.exp) || data.exp < Math.floor(Date.now() / 1000)) return null;
    return { login: data.sub, expiresAt: data.exp };
  } catch (_) {
    return null;
  }
}

function requireAdmin(req, res) {
  const session = readSession(req);
  if (!session) {
    res.status(401).json({ error: "Сначала войдите в закрытый кабинет." });
    return null;
  }
  return session;
}

function sameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return false;
  try { return new URL(origin).origin === baseUrl(); } catch (_) { return false; }
}

module.exports = {
  SESSION_COOKIE, OAUTH_COOKIE, SESSION_SECONDS, baseUrl,
  parseCookies, setCookie, clearCookie, createSession,
  readSession, requireAdmin, sameOrigin, safeEqual
};
