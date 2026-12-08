export default async function handler(req, res) {
  const { q = '' } = req.query;
  if (!q.trim()) return res.status(200).json({ results: [] });

  try {
    const response = await fetch(
      `https://tienda.mercadona.es/api/products/search/?query=${encodeURIComponent(
        q.trim()
      )}&lang=es&wh=30120`,
      {
        headers: {
          'User-Agent': 'Mozilla/5.0',
          Accept: 'application/json',
        },
      }
    );
    const data = await response.json();
    res.setHeader('Cache-Control', 's-maxage=3600');
    return res.status(200).json(data);
  } catch (error) {
    return res.status(500).json({ results: [], error: 'Error consultando Mercadona' });
  }
}