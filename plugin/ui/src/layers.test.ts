// The check "a page has no fetch" (ADR 0010, spec #71 Q28): only the client (src/api/) calls
// `fetch`, and only the client and the data layer (src/data/) call `callTool`.
import { describe, expect, it } from 'vitest';

// The text of each source file of src/, by its path: "./app/App.tsx". Vite reads the files.
const SOURCES = import.meta.glob<string>(['./**/*.ts', './**/*.tsx', '!./**/*.test.ts', '!./**/*.test.tsx'], {
  query: '?raw',
  import: 'default',
  eager: true,
});

/** The call of a function with this name: "fetch(", "window.fetch (", not "refetch(" or "x.fetchAll(". */
function calls(name: string): RegExp {
  return new RegExp(`(?<![\\w$])${name}\\s*\\(`);
}

const RULES = [
  { call: 'fetch', allowed: ['api'], advice: 'Call the tool in src/api/client.ts and read it through src/data/.' },
  { call: 'callTool', allowed: ['api', 'data'], advice: 'Add a method to DataSource in src/data/ and read it with useBookData.' },
];

const CLIENT_LAYERS = ['api', 'data'];
/** An import from the client: "from '../api/client'". */
const CLIENT_IMPORT = /from\s+['"][^'"]*api\/client['"]/;

/**
 * The findings for the text of one file of src/, for example "app/App.tsx": one for each line with
 * a call that the layer of the file does not allow.
 */
export function layerFindings(file: string, text: string): string[] {
  const folder = file.split('/')[0];
  // A comment can name a function. Only code counts.
  const code = text.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, ' ')).replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
  const lines = code.split('\n');
  const callFindings = RULES.filter((rule) => !rule.allowed.includes(folder)).flatMap((rule) =>
    lines
      .map((line, index) => (calls(rule.call).test(line) ? `${file}:${index + 1} calls ${rule.call}(. ${rule.advice}` : ''))
      .filter((finding) => finding !== ''),
  );
  // An import of the client under a different name is also a finding. A type import is not.
  const importFindings = CLIENT_LAYERS.includes(folder)
    ? []
    : lines
        .map((line, index) =>
          CLIENT_IMPORT.test(line) && !/^\s*(import|export)\s+type\b/.test(line)
            ? `${file}:${index + 1} imports src/api/client. Read the book through src/data/.`
            : '',
        )
        .filter((finding) => finding !== '');
  return [...callFindings, ...importFindings];
}

describe('layers of the app (ADR 0010)', () => {
  it('finds no fetch( outside src/api/ and no callTool( outside src/api/ and src/data/', () => {
    const files = Object.entries(SOURCES);
    expect(files.length).toBeGreaterThan(50);
    expect(files.map(([path]) => path)).toContain('./api/client.ts');
    const findings = files.flatMap(([path, text]) => layerFindings(path.replace(/^\.\//, ''), text));
    expect(findings).toEqual([]);
  });

  it('fails for a fetch( in a file of src/app/', () => {
    const page = "export function Page() {\n  void fetch('/mcp');\n  return null;\n}\n";
    expect(layerFindings('app/Page.tsx', page)).toEqual([expect.stringContaining('app/Page.tsx:2 calls fetch(')]);
    expect(layerFindings('app/Page.tsx', 'const x = window.fetch (url);')).toHaveLength(1);
    expect(layerFindings('data/httpSource.ts', page)).toHaveLength(1);
    expect(layerFindings('main.tsx', page)).toHaveLength(1);
  });

  it('fails for a callTool( in a file of src/app/, and not in src/data/', () => {
    const page = "const rules = await callTool('list_rules');";
    expect(layerFindings('app/RegelnPage.tsx', page)).toEqual([expect.stringContaining('calls callTool(')]);
    expect(layerFindings('data/httpSource.ts', page)).toEqual([]);
    expect(layerFindings('api/client.ts', "await fetch('/mcp'); callTool('book_version');")).toEqual([]);
  });

  it('fails for an import of the client outside src/api/ and src/data/, and not for a type import', () => {
    const page = "import { callTool as call } from '../api/client';";
    expect(layerFindings('app/Page.tsx', page)).toEqual([expect.stringContaining('app/Page.tsx:1 imports src/api/client')]);
    expect(layerFindings('data/httpSource.ts', page)).toEqual([]);
    expect(layerFindings('app/Page.tsx', "import type { ToolErrorKind } from '../api/client';")).toEqual([]);
  });

  it('finds a call after a URL in the same line', () => {
    expect(layerFindings('app/Page.tsx', "const url = 'http://127.0.0.1/mcp'; void fetch(url);")).toHaveLength(1);
  });

  it('does not count a comment or a different name', () => {
    const text = '// A page has no fetch( and no callTool(.\n/* fetch(url) */\nrefetch();\nsource.fetchAll();\nprefetch ();\n';
    expect(layerFindings('app/Page.tsx', text)).toEqual([]);
  });
});
