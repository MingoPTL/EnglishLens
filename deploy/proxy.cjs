const allowed = new Set(['status', 'infer', 'sample', 'dictionary', 'vocabulary', 'pronunciation']);
module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const incoming = new URL(req.url, 'https://englishlens.invalid');
  const route = incoming.searchParams.get('route');
  if (!allowed.has(route) || !['GET', 'POST'].includes(req.method) || (req.method === 'POST') !== (route === 'infer')) {
    return res.status(404).json({error: 'Not found'});
  }
  const origin = process.env.BACKEND_URL;
  const token = process.env.ENGLISHLENS_API_TOKEN;
  if (!origin || !token) return res.status(503).json({error: 'Máy chủ khảo sát chưa được cấu hình.'});
  try {
    const target = new URL('/api/' + route, origin);
    if (target.protocol !== 'https:') throw new Error('HTTPS required');
    for (const key of ['word', 'mode', 'labels', 'threshold']) {
      if (incoming.searchParams.has(key)) target.searchParams.set(key, incoming.searchParams.get(key));
    }
    let body;
    if (req.method === 'POST') {
      const parts = []; let size = 0;
      for await (const part of req) {
        size += part.length;
        if (size > 4 * 1024 * 1024) return res.status(413).json({error: 'Ảnh tối đa 4 MB.'});
        parts.push(part);
      }
      body = Buffer.concat(parts);
    }
    const response = await fetch(target, {method: req.method, body, redirect: 'error',
      headers: {'X-EnglishLens-Token': token, 'Content-Type': 'image/jpeg'},
      signal: AbortSignal.timeout(55000)});
    if (!response.ok && !(response.headers.get('Content-Type') || '').includes('application/json')) {
      return res.status(503).json({error: 'Máy chủ AI đang ngoại tuyến. Vui lòng thử lại sau.'});
    }
    res.setHeader('Content-Type', response.headers.get('Content-Type') || 'application/json');
    return res.status(response.status).send(Buffer.from(await response.arrayBuffer()));
  } catch {
    return res.status(503).json({error: 'Máy chủ AI đang ngoại tuyến hoặc xử lý quá lâu. Vui lòng thử lại sau.'});
  }
};
module.exports.config = {api: {bodyParser: false}};
