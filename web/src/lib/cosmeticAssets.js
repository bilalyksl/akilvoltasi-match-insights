export const isImageAsset = value => typeof value === 'string' && /\.(png|gif|webp|jpe?g)(?:[?#].*)?$/i.test(value);
export function assetPath(path) {
  if (!path) return '';
  if (/^https?:\/\//i.test(path)) return path;
  return path.startsWith('/') ? path : '/' + path;
}
