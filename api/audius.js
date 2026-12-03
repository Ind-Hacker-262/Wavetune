// Vercel Serverless Function (CommonJS): proxies Audius v1 JSON metadata on web to avoid browser/ISP/CORS blocks.
module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const rawPath = typeof req.query.path === 'string' ? req.query.path : '';
  if (!rawPath.startsWith('/') || rawPath.includes('..') || rawPath.includes('://')) {
    res.status(400).json({ error: 'Invalid Audius path' });
    return;
  }

  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(req.query)) {
    if (k === 'path' || v === undefined) continue;
    params.set(k, Array.isArray(v) ? String(v[0]) : String(v));
  }
  if (!params.has('app_name')) {
    params.set('app_name', process.env.EXPO_PUBLIC_AUDIUS_APP_NAME || 'WaveTune');
  }

  const targetUrl = `https://api.audius.co/v1${rawPath}?${params.toString()}`;
  const headers = { Accept: 'application/json' };
  if (process.env.EXPO_PUBLIC_AUDIUS_API_KEY) {
    headers['x-api-key'] = process.env.EXPO_PUBLIC_AUDIUS_API_KEY;
  }

  try {
    const upstream = await fetch(targetUrl, { headers });
    const body = await upstream.text();
    res.setHeader('Content-Type', upstream.headers.get('content-type') || 'application/json');
    res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=300');
    res.status(upstream.status).send(body);
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Upstream Audius request failed',
    });
  }
};
