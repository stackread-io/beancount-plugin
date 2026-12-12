/// <reference types="vite/client" />
// The two pages of the package: the app "Haushaltsbuch" (index.html) and the catalog (katalog.html).
import { describe, expect, it } from 'vitest';

const pages = import.meta.glob<string>('../*.html', { query: '?raw', import: 'default', eager: true });

describe('pages of plugin/ui', () => {
  // vite.config.ts names the same two files as the inputs of the build.
  it('has the pages index.html and katalog.html', () => {
    expect(Object.keys(pages).sort()).toEqual(['../index.html', '../katalog.html']);
  });

  it('starts the app on index.html and the catalog on katalog.html, in German (Austria)', () => {
    const app = pages['../index.html'];
    expect(app).toContain('<title>Haushaltsbuch</title>');
    expect(app).toContain('src="/src/main.tsx"');
    const catalog = pages['../katalog.html'];
    expect(catalog).toContain('<title>Katalog der Komponenten</title>');
    expect(catalog).toContain('src="/src/katalog.tsx"');
    for (const page of [app, catalog]) expect(page).toContain('<html lang="de-AT">');
  });
});
