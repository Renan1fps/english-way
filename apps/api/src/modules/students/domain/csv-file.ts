import { parse } from 'csv-parse/sync';

const SEMICOLON = ';';
const COMMA = ',';
const QUOTED = /"[^"]*"/g;

export type CsvLine = { row: number; cells: string[] };

export type CsvFile = { headers: string[]; lines: CsvLine[] };

/** UTF-8, with or without BOM; otherwise Latin-1, which Excel on Windows still writes. */
function decode(content: Buffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(content);
  } catch {
    // Not UTF-8. Every byte sequence is valid Latin-1, so this cannot fail.
    return new TextDecoder('windows-1252').decode(content);
  }
}

// Brazilian Excel separates with ";", because "," is the decimal mark.
function delimiterOf(text: string): string {
  const header = (text.split('\n', 1)[0] ?? '').replace(QUOTED, '');
  const count = (delimiter: string) => header.split(delimiter).length - 1;
  return count(SEMICOLON) > count(COMMA) ? SEMICOLON : COMMA;
}

/**
 * The header and the filled lines, numbered as a spreadsheet shows them (the header is row 1).
 * Null when the content is not readable CSV.
 */
export function readCsv(content: Buffer): CsvFile | null {
  const text = decode(content);
  const options = { delimiter: delimiterOf(text), relax_column_count: true, relax_quotes: true };
  try {
    const [headers = [], ...records] = parse(text, options) as string[][];
    const lines = records
      .map((cells, index) => ({ row: index + 2, cells }))
      .filter(({ cells }) => cells.some((cell) => cell.trim()));
    return { headers, lines };
  } catch {
    // The parser's message quotes the file, which holds personal data: report only that it failed.
    return null;
  }
}
