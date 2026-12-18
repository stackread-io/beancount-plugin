// The check "each EuiButtonGroup uses the children API" (ticket #125, CR-15): EUI 124.0.0 marks the
// props `options`, `color` and `name` of EuiButtonGroup as deprecated. Each group of src/ selects
// one value, so it has `variant="selection"`, a `legend` (IM-1) and one button child for each value.
import { describe, expect, it } from 'vitest';

// The text of each source file of src/, by its path: "./report/ForecastTab.tsx". Vite reads the files.
const SOURCES = import.meta.glob<string>(['./**/*.tsx', '!./**/*.test.tsx'], {
  query: '?raw',
  import: 'default',
  eager: true,
});

const DEPRECATED = ['options', 'color', 'name'];

/**
 * The opening tag of each EuiButtonGroup in the text of a file. The tag ends at a line with only
 * ">" (the code format puts it there), or at "/>" for a group without children.
 */
export function openingTags(text: string): string[] {
  return [...text.matchAll(/<EuiButtonGroup\b[\s\S]*?(?:\n\s*>\s*\n|\/>)/g)].map((match) => match[0]);
}

/** The findings for one file: a deprecated prop, no `variant="selection"` or no `legend`. */
export function buttonGroupFindings(file: string, text: string): string[] {
  return openingTags(text).flatMap((tag) => {
    const findings = DEPRECATED.filter((prop) => new RegExp(`\\s${prop}=`).test(tag)).map(
      (prop) => `${file}: EuiButtonGroup uses the deprecated prop "${prop}". Use the children API.`,
    );
    if (tag.endsWith('/>')) findings.push(`${file}: EuiButtonGroup has no button children. Use the children API.`);
    if (!/\svariant="selection"/.test(tag)) findings.push(`${file}: EuiButtonGroup has no variant="selection".`);
    if (!/\slegend=/.test(tag)) findings.push(`${file}: EuiButtonGroup has no legend (IM-1).`);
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
    const text = ['<EuiButtonGroup', '  legend="Jahr"', '  options={[]}', '  color="primary"', '  idSelected="a"', '/>'].join('\n');
    expect(buttonGroupFindings('x.tsx', text)).toEqual([
      'x.tsx: EuiButtonGroup uses the deprecated prop "options". Use the children API.',
      'x.tsx: EuiButtonGroup uses the deprecated prop "color". Use the children API.',
      'x.tsx: EuiButtonGroup has no button children. Use the children API.',
      'x.tsx: EuiButtonGroup has no variant="selection".',
    ]);
  });
});
