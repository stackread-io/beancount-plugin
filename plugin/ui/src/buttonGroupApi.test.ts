// The check "each EuiButtonGroup uses the children API" (ticket #125, CR-15): EUI 124.0.0 marks the
// props `options`, `color` and `name` of EuiButtonGroup as deprecated. Each group of src/ selects
// one value, so it has `variant="selection"`, a `legend` (the accessible name) and one button child
// for each value.
import { describe, expect, it } from 'vitest';

// The text of each source file of src/, by its path: "./report/ForecastTab.tsx". Vite reads the files.
const SOURCES = import.meta.glob<string>(['./**/*.tsx', '!./**/*.test.tsx'], {
  query: '?raw',
  import: 'default',
  eager: true,
});

const DEPRECATED = ['options', 'color', 'name'];

/**
 * The opening tag of each EuiButtonGroup in the text of a file, from "<EuiButtonGroup" to its
 * first ">" outside of braces and strings. A ">" inside `{…}`, for example of an arrow function,
 * does not end the tag.
 */
export function openingTags(text: string): string[] {
  const tags: string[] = [];
  const start = /<EuiButtonGroup\b/g;
  for (let match = start.exec(text); match !== null; match = start.exec(text)) {
    let depth = 0;
    let quote: string | null = null;
    let end = -1;
    for (let i = match.index + match[0].length; i < text.length && end < 0; i += 1) {
      const char = text[i];
      if (quote !== null) {
        if (char === '\\') i += 1;
        else if (char === quote) quote = null;
      } else if (char === '"' || char === "'" || char === '`') quote = char;
      else if (char === '{') depth += 1;
      else if (char === '}') depth -= 1;
      else if (char === '>' && depth === 0) end = i;
    }
    if (end < 0) break;
    tags.push(text.slice(match.index, end + 1));
    start.lastIndex = end + 1;
  }
  return tags;
}

/** The findings for one file: a deprecated prop, no children, no `variant="selection"` or no `legend`. */
export function buttonGroupFindings(file: string, text: string): string[] {
  return openingTags(text).flatMap((tag) => {
    const findings = DEPRECATED.filter((prop) => new RegExp(`\\s${prop}=`).test(tag)).map(
      (prop) => `${file}: EuiButtonGroup uses the deprecated prop "${prop}". Use the children API.`,
    );
    if (tag.endsWith('/>')) findings.push(`${file}: EuiButtonGroup has no button children. Use the children API.`);
    if (!/\svariant=(?:"selection"|\{'selection'\}|\{"selection"\})/.test(tag)) {
      findings.push(`${file}: EuiButtonGroup has no variant="selection".`);
    }
    if (!/\slegend=/.test(tag)) findings.push(`${file}: EuiButtonGroup has no legend.`);
    return findings;
  });
}

describe('EuiButtonGroup with the children API of EUI 124.0.0', () => {
  it('finds each group of src/ and no deprecated prop, no group without variant="selection" and no group without a legend', () => {
    const files = Object.entries(SOURCES);
    const groups = files.flatMap(([, text]) => openingTags(text));
    expect(groups.length).toBeGreaterThanOrEqual(6);
    const findings = files.flatMap(([path, text]) => buttonGroupFindings(path.replace(/^\.\//, ''), text));
    expect(findings).toEqual([]);
  });

  it('reports a group with the options API', () => {
    const text = ['<EuiButtonGroup', '  legend="Jahr"', '  options={[]}', '  color="primary"', '  onChange={(id) => f(id)}', '/>'].join('\n');
    expect(buttonGroupFindings('x.tsx', text)).toEqual([
      'x.tsx: EuiButtonGroup uses the deprecated prop "options". Use the children API.',
      'x.tsx: EuiButtonGroup uses the deprecated prop "color". Use the children API.',
      'x.tsx: EuiButtonGroup has no button children. Use the children API.',
      'x.tsx: EuiButtonGroup has no variant="selection".',
    ]);
  });

  it('reads only the opening tag: a one-line group with an arrow function and a child with "color" and "/>"', () => {
    const text = [
      '<EuiButtonGroup legend="Jahr" variant="selection" onChange={(id) => f(id > "a")}>',
      '  <EuiButton id="a" color="text" />',
      '</EuiButtonGroup>',
      '<EuiButtonGroup legend="Ansicht" variant={\'selection\'} idSelected="b">',
      '  <EuiButton id="b">B</EuiButton>',
      '</EuiButtonGroup>',
    ].join('\n');
    expect(openingTags(text)).toHaveLength(2);
    expect(buttonGroupFindings('x.tsx', text)).toEqual([]);
  });
});
