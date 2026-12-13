// Securite : une notification ne doit mener qu'a une page interne du site.
// Refuse les adresses externes, "//site", "javascript:" et "data:".
export function safeInternalLink(link) {
  const l = String(link ?? '').trim();
  return /^\/(?![\/\\])/.test(l) ? l : '/';
}
