
module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({
      error: 'Method not allowed'
    });
  }

  try {
    const url = new URL(
      'https://api.audius.co/v1/tracks/trending'
    );

    url.searchParams.set('limit', '100');
    url.searchParams.set('time', 'week');

    const response = await fetch(url.toString());

    if (!response.ok) {
      return res.status(502).json({
        error: 'Audius временно недоступен',
        status: response.status
      });
    }

    const result = await response.json();

    res.setHeader(
      'Cache-Control',
      's-maxage=60, stale-while-revalidate=120'
    );

    return res.status(200).json(result);

  } catch (error) {
    return res.status(502).json({
      error: 'Не удалось подключиться к Audius'
    });
  }
};
