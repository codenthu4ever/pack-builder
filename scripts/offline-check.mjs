// Checks that a built HTML file loads nothing from the network:
// no external scripts, stylesheets, fonts, imports or other linked resources.

/**
 * @param {string} html
 * @returns {string[]} problems found (empty when the file is self-contained)
 */
export function findExternalResources(html) {
  const problems = [];
  // In a single-file build any linked file is a problem, local or remote.
  // Only inline data: URIs are fine.
  const isExternal = (u) => !/^\s*data:/i.test(u);

  // <script src="..."> of any kind: everything must be inlined.
  for (const m of html.matchAll(/<script\b[^>]*\bsrc\s*=\s*["']?([^"'\s>]+)/gi)) {
    problems.push(`script with src: ${m[1]}`);
  }
  // <link href="..."> (stylesheets, preloads, fonts, icons, modulepreload).
  for (const m of html.matchAll(/<link\b[^>]*\bhref\s*=\s*["']?([^"'\s>]+)/gi)) {
    if (isExternal(m[1])) problems.push(`link to: ${m[1]}`);
  }
  // CSS @import of any kind.
  for (const m of html.matchAll(/@import\s+(?:url\()?\s*["']?([^"')\s;]+)/gi)) {
    problems.push(`CSS @import: ${m[1]}`);
  }
  // CSS url(...) pointing to the network (fonts, images in styles).
  for (const m of html.matchAll(/url\(\s*["']?((?:https?:)?\/\/[^"')\s]+)/gi)) {
    problems.push(`CSS url(): ${m[1]}`);
  }
  // Dynamic import of a remote module.
  for (const m of html.matchAll(/import\(\s*["'`]((?:https?:)?\/\/[^"'`]+)/gi)) {
    problems.push(`dynamic import: ${m[1]}`);
  }
  // Element attributes that load remote content.
  for (const m of html.matchAll(/<(?:img|iframe|source|video|audio|embed|object)\b[^>]*\b(?:src|data)\s*=\s*["']?((?:https?:)?\/\/[^"'\s>]+)/gi)) {
    problems.push(`remote media: ${m[1]}`);
  }
  return problems;
}
