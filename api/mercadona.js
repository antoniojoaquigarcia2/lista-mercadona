export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 's-maxage=86400, stale-while-revalidate');

  const query = (req.query.q || '').trim().toLowerCase();
  if (!query || query.length < 2) {
    return res.status(200).json({ results: [] });
  }

  try {
    // Obtener árbol de categorías públicas de Mercadona
    const catRes = await fetch('https://tienda.mercadona.es/api/categories/?lang=es&wh=alc1', {
      headers: { 'User-Agent': 'Mozilla/5.0' }
    });
    if (!catRes.ok) throw new Error('Error leyendo categorías');
    const catData = await catRes.json();

    // Extraer IDs de subcategorías
    const subcatIds = [];
    for (const parent of catData.results || []) {
      for (const child of parent.categories || []) {
        subcatIds.push(child.id);
      }
    }

    // Buscar subcategorías relevantes o recorrer lotes para encontrar coincidencias
    const matches = [];
    const batchSize = 25;

    for (let i = 0; i < subcatIds.length; i += batchSize) {
      const batch = subcatIds.slice(i, i + batchSize);
      const responses = await Promise.all(
        batch.map((id) =>
          fetch(`https://tienda.mercadona.es/api/categories/${id}/?lang=es&wh=alc1`, {
            headers: { 'User-Agent': 'Mozilla/5.0' }
          })
            .then((r) => (r.ok ? r.json() : null))
            .catch(() => null)
        )
      );

      for (const sub of responses) {
        if (!sub || !sub.categories) continue;
        for (const group of sub.categories) {
          for (const prod of group.products || []) {
            const name = (prod.display_name || '').toLowerCase();
            if (name.includes(query)) {
              matches.push({
                id: prod.id,
                name: prod.display_name,
                price: prod.price_instructions?.unit_price || '',
                format: prod.packaging || '',
                image: prod.thumbnail || ''
              });
            }
          }
        }
      }

      if (matches.length >= 25) break;
    }

    return res.status(200).json({ results: matches.slice(0, 25) });
  } catch (error) {
    return res.status(500).json({ error: error.message, results: [] });
  }
}