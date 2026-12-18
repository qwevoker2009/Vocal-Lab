module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const raw = String(req.query.url || '');
  let target;

  try {
    target = new URL(raw);
  } catch (_) {
    return res.status(400).json({ error: 'Некорректная ссылка на аудио' });
  }

  const allowedHosts = new Set([
    'audio-ssl.itunes.apple.com',
    'audio.itunes.apple.com'
  ]);

  if (target.protocol !== 'https:' || !allowedHosts.has(target.hostname)) {
    return res.status(400).json({ error: 'Источник аудио не разрешён' });
  }

  try {
    const response = await fetch(target.toString(), {
      headers: { 'User-Agent': 'Vocal-Lab/1.0' }
    });

    if (!response.ok) {
      return res.status(502).json({ error: 'Не удалось получить аудиофрагмент' });
    }

    const audio = Buffer.from(await response.arrayBuffer());

    if (!audio.length || audio.length > 20 * 1024 * 1024) {
      return res.status(413).json({ error: 'Размер аудиофрагмента недопустим' });
    }

    res.setHeader('Content-Type', response.headers.get('content-type') || 'audio/mp4');
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.setHeader('Access-Control-Allow-Origin', '*');
    return res.status(200).send(audio);
  } catch (_) {
    return res.status(502).json({ error: 'Ошибка загрузки аудиофрагмента' });
  }
};
