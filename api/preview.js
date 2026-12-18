module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const raw = String(req.query.url || '');
  if (!raw || raw.length > 2048) {
    return res.status(400).json({ error: 'Некорректная ссылка на аудио' });
  }

  const allowedHosts = new Set([
    'audio-ssl.itunes.apple.com',
    'audio.itunes.apple.com'
  ]);
  const isAllowedUrl = value => {
    try {
      const parsed = new URL(value);
      return parsed.protocol === 'https:' &&
        allowedHosts.has(parsed.hostname) &&
        !parsed.username && !parsed.password;
    } catch (_) {
      return false;
    }
  };

  if (!isAllowedUrl(raw)) {
    return res.status(400).json({ error: 'Источник аудио не разрешён' });
  }

  const maxBytes = 20 * 1024 * 1024;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    let currentUrl = raw;
    let response;

    // Redirects are checked individually: never follow a redirect to an untrusted host.
    for (let hop = 0; hop <= 3; hop++) {
      response = await fetch(currentUrl, {
        headers: { 'User-Agent': 'BOYBAND-LAB/1.0' },
        redirect: 'manual',
        signal: controller.signal
      });

      if (![301, 302, 303, 307, 308].includes(response.status)) break;

      const location = response.headers.get('location');
      if (!location || hop === 3) {
        return res.status(502).json({ error: 'Слишком много перенаправлений аудио' });
      }

      const nextUrl = new URL(location, currentUrl).toString();
      if (!isAllowedUrl(nextUrl)) {
        return res.status(502).json({ error: 'Источник перенаправил на запрещённый адрес' });
      }
      currentUrl = nextUrl;
    }

    if (!response || !response.ok) {
      return res.status(502).json({ error: 'Не удалось получить аудиофрагмент' });
    }

    const declaredLength = Number(response.headers.get('content-length') || 0);
    if (declaredLength > maxBytes) {
      return res.status(413).json({ error: 'Размер аудиофрагмента недопустим' });
    }

    if (!response.body) {
      return res.status(502).json({ error: 'Источник не вернул аудиоданные' });
    }

    const reader = response.body.getReader();
    const chunks = [];
    let total = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        return res.status(413).json({ error: 'Размер аудиофрагмента недопустим' });
      }
      chunks.push(Buffer.from(value));
    }

    if (!total) {
      return res.status(502).json({ error: 'Источник вернул пустой аудиофрагмент' });
    }

    const audio = Buffer.concat(chunks, total);
    const contentType = response.headers.get('content-type') || 'audio/mp4';
    if (!contentType.toLowerCase().startsWith('audio/') &&
        !contentType.toLowerCase().includes('octet-stream')) {
      return res.status(502).json({ error: 'Источник вернул файл неподдерживаемого типа' });
    }

    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Length', String(audio.length));
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.setHeader('Access-Control-Allow-Origin', '*');
    return res.status(200).send(audio);
  } catch (error) {
    const timedOut = error && error.name === 'AbortError';
    return res.status(502).json({
      error: timedOut ? 'Источник аудио отвечает слишком долго' : 'Ошибка загрузки аудиофрагмента'
    });
  } finally {
    clearTimeout(timeout);
  }
};
