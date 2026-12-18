
module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const query = String(req.query.q || '').trim();

  if (!query) {
    return res.status(400).json({ error: 'Введите название песни' });
  }

  const url = new URL('https://itunes.apple.com/search');
  url.searchParams.set('media', 'music');
  url.searchParams.set('entity', 'song');
  url.searchParams.set('limit', '20');
  url.searchParams.set('term', query);

  try {
    const response = await fetch(url.toString());

    if (!response.ok) {
      return res.status(502).json({
        error: 'Apple Search временно недоступен'
      });
    }

    const data = await response.json();

    res.setHeader(
      'Cache-Control',
      's-maxage=300, stale-while-revalidate=600'
    );

    return res.status(200).json(data);

  } catch (error) {
    return res.status(502).json({
      error: 'Не удалось получить каталог Apple'
    });
  }
};
