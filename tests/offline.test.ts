import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { findExternalResources } from '../scripts/offline-check.mjs';

describe('offline check', () => {
  it('passes inline-only HTML', () => {
    const html = `<html><head><style>body{background:url(data:image/png;base64,AAA)}</style>
      <link rel="icon" href="data:image/svg+xml,<svg/>"></head>
      <body><script type="module">const a = "https://react.dev/errors/1";</script></body></html>`;
    expect(findExternalResources(html)).toEqual([]);
  });

  it.each([
    ['<script src="https://cdn.example.com/react.js"></script>'],
    ['<script type="module" crossorigin src="./assets/index.js"></script>'],
    ['<link rel="stylesheet" href="https://fonts.example.com/css">'],
    ['<link rel="modulepreload" href="/assets/x.js">'],
    ['<style>@import url("https://fonts.example.com/a.css");</style>'],
    ['<style>@font-face{src:url(https://fonts.example.com/a.woff2)}</style>'],
    ['<style>@font-face{src:url(//fonts.example.com/a.woff2)}</style>'],
    ['<script>import("https://cdn.example.com/m.js")</script>'],
    ['<img src="https://example.com/logo.png">'],
  ])('flags %s', (html) => {
    expect(findExternalResources(html).length).toBeGreaterThan(0);
  });

  const built = new URL('../dist/pack-builder.html', import.meta.url);
  it.skipIf(!existsSync(built))('built pack-builder.html has no external URLs for scripts, styles or fonts', () => {
    const html = readFileSync(built, 'utf8');
    expect(findExternalResources(html)).toEqual([]);
    expect(html).toContain('<script');
    expect(html).toContain('<style');
  });

  it('committed download/pack-builder.html is self-contained and matches the app version', () => {
    const file = new URL('../download/pack-builder.html', import.meta.url);
    expect(existsSync(file)).toBe(true);
    const html = readFileSync(file, 'utf8');
    expect(findExternalResources(html)).toEqual([]);
    expect(html).toContain('<script');
    expect(html).toContain('<style');
    const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
    // The bundler inlines the version as a string literal ("0.1.0", '0.1.0' or `0.1.0`).
    const escaped = version.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    expect(html).toMatch(new RegExp(`["'\`]${escaped}["'\`]`));
  });
});
