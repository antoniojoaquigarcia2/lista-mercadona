export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 's-maxage=86400, stale-while-revalidate');

  const rawQuery = (req.query.q || '').trim();
  if (rawQuery.length < 2) {
    return res.status(200).json({ results: [] });
  }

  const normalize = (str) =>
    str
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

  const query = normalize(rawQuery);

  try {
    const catRes = await fetch('https://tienda.mercadona.es/api/categories/?lang=es&wh=alc1', {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
        'Accept': 'application/json'
      }
    });

    if (!catRes.ok) {
      return res.status(200).json({ results: [] });
    }

    const catData = await catRes.json();
    const parents = catData.results || [];

    // Priorizar subcategorías cuyo nombre o categoría padre coincida con la búsqueda
    const prioritySubcats = [];
    const otherSubcats = [];

    for (const parent of parents) {
      const parentMatch = normalize(parent.name || '').includes(query);
      for (const child of parent.categories || []) {
        const childMatch = normalize(child.name || '').includes(query);
        if (parentMatch || childMatch) {
          prioritySubcats.push(child.id);
        } else {
          otherSubcats.push(child.id);
        }
      }
    }

    const targetIds = prioritySubcats.length > 0
      ? [...prioritySubcats, ...otherSubcats].slice(0, 30)
      : otherSubcats.slice(0, 40);

    const exactStarts = [];
    const partialMatches = [];

    const responses = await Promise.all(
      targetIds.map((id) =>
        fetch(`https://tienda.mercadona.es/api/categories/${id}/?lang=es&wh=alc1`, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
            'Accept': 'application/json'
          }
        })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null)
      )
    );

    for (const sub of responses) {
      if (!sub || !sub.categories) continue;
      for (const group of sub.categories) {
        for (const prod of group.products || []) {
          const name = normalize(prod.display_name || '');
          if (name.includes(query)) {
            const item = {
              id: prod.id,
              name: prod.display_name,
              price: prod.price_instructions?.unit_price || '',
              format: prod.packaging || '',
              image: prod.thumbnail || ''
            };
            if (name.startsWith(query)) {
              exactStarts.push(item);
            } else {
              partialMatches.push(item);
            }
          }
        }
      }
    }

    const combined = [...exactStarts, ...partialMatches].slice(0, 25);
    return res.status(200).json({ results: combined });
  } catch (error) {
    return res.status(200).json({ results: [], error: error.message });
  }
}