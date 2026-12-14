// Vercel sets this geolocation header at its edge. No IP is stored or forwarded.
export function countryLanguage(country) {
  if (typeof country !== 'string' || !/^[A-Z]{2}$/.test(country) || ['XX', 'ZZ'].includes(country)) return null;
  return country === 'TR' ? 'tr' : 'en';
}
export default function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Vary', 'X-Vercel-IP-Country');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (req.method !== 'GET') { res.statusCode = 405; res.setHeader('Allow', 'GET'); return res.end(JSON.stringify({ error: 'Method not allowed' })); }
  res.statusCode = 200;
  return res.end(JSON.stringify({ language: countryLanguage(req.headers['x-vercel-ip-country']) }));
}
