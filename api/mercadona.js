let fullCatalogCache = null;
let lastCacheTime = 0;
const CACHE_TTL_MS = 1000 * 60 * 60 * 12; // 12 horas en memoria

const normalize = (str = '') =>
  str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

async function loadFullCatalog() {
  const now = Date.now();
  if (fullCatalogCache && now - lastCacheTime < CACHE_TTL_MS) {
    return fullCatalogCache;
  }

  const catRes = await fetch('https://tienda.mercadona.es/api/categories/?lang=es', {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
      'Accept': 'application/json',
    },
  });

  if (!catRes.ok) return [];

  const catData = await catRes.json();
  const subcatIds = [];

  for (const parent of catData.results || []) {
    for (const child of parent.categories || []) {
      subcatIds.push(child.id);
    }
  }

  const allProducts = [];
  const seenIds = new Set();
  const batchSize = 35;

  for (let i = 0; i < subcatIds.length; i += batchSize) {
    const batch = subcatIds.slice(i, i + batchSize);
    const responses = await Promise.all(
      batch.map((id) =>
        fetch(`https://tienda.mercadona.es/api/categories/${id}/?lang=es`, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
            'Accept': 'application/json',
          },
        })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null)
      )
    );

    for (const sub of responses) {
      if (!sub || !sub.categories) continue;
      for (const group of sub.categories) {
        for (const prod of group.products || []) {
          if (!prod.id || seenIds.has(prod.id)) continue;
          seenIds.add(prod.id);
          allProducts.push({
            id: prod.id,
            name: prod.display_name || '',
            searchName: normalize(prod.display_name || ''),
            price: prod.price_instructions?.unit_price || '',
            format: prod.packaging || '',
            image: prod.thumbnail || '',
          });
        }
      }
    }
  }

  if (allProducts.length > 0) {
    fullCatalogCache = allProducts;
    lastCacheTime = now;
  }

  return allProducts;
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 's-maxage=43200, stale-while-revalidate');

  const rawQuery = (req.query.q || '').trim();
  if (rawQuery.length < 2) {
    return res.status(200).json({ results: [] });
  }

  const query = normalize(rawQuery);
  const words = query.split(/\s+/).filter(Boolean);

  try {
    const catalog = await loadFullCatalog();

    const startsWithMatches = [];
    const wordMatches = [];
    const partialMatches = [];

    for (const prod of catalog) {
      const matchesAllWords = words.every((w) => prod.searchName.includes(w));
      if (!matchesAllWords) continue;

      const cleanItem = {
        id: prod.id,
        name: prod.name,
        price: prod.price,
        format: prod.format,
        image: prod.image,
      };

      if (prod.searchName.startsWith(query)) {
        startsWithMatches.push(cleanItem);
      } else if (prod.searchName.split(/\s+/).some((word) => word.startsWith(query))) {
        wordMatches.push(cleanItem);
      } else {
        partialMatches.push(cleanItem);
      }
    }

    const results = [...startsWithMatches, ...wordMatches, ...partialMatches].slice(0, 35);
    return res.status(200).json({ results });
  } catch (error) {
    return res.status(200).json({ results: [], error: error.message });
  }
}
