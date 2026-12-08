export class SpreadsheetFormulaCellError extends Error {
  readonly row: number;
  readonly column: number;

  constructor(row: number, column: number) {
    super(`Spreadsheet export blocked at row ${row}, column ${column}`);
    this.name = 'SpreadsheetFormulaCellError';
    this.row = row;
    this.column = column;
  }
}

export type StringifyCsvOptions = {
  /** Reject formula-like cells before returning a CSV for spreadsheet viewing. */
  readonly rejectFormulaCells?: boolean;
};

function startsLikeFormula(value: string): boolean {
  const trimmed = value.trimStart();
  const leadingWhitespace = value.slice(0, value.length - trimmed.length);
  return /[\t\r\n]/.test(leadingWhitespace) || /^[=+@＝＋－＠-]/u.test(trimmed);
}

/**
 * Writes string cells as comma-separated records, each ending in CRLF.
 * An empty table yields an empty string. Each row needs at least one cell.
 * Cells are preserved literally. For spreadsheet exports, rejectFormulaCells
 * blocks formula-like text (including signed numbers) and quotes every cell.
 *
 * @example stringifyCsv([['色', 'ひとこと'], ['緑', '淡い,明るい']])
 */
export function stringifyCsv(
  rows: readonly (readonly string[])[],
  { rejectFormulaCells = false }: StringifyCsvOptions = {},
): string {
  return rows.map((row, rowIndex) => {
    if (row.length === 0) throw new RangeError('A CSV row must have at least one cell');
    const fields = row.map((cell, columnIndex) => {
      if (rejectFormulaCells && startsLikeFormula(cell)) {
        throw new SpreadsheetFormulaCellError(rowIndex + 1, columnIndex + 1);
      }
      // Quoting a leading BOM keeps it distinguishable from a file signature.
      if (rejectFormulaCells || cell === '' || cell.startsWith('\uFEFF') || /[",\r\n]/.test(cell)) {
        return '"' + cell.replaceAll('"', '""') + '"';
      }
      return cell;
    });
    return fields.join(',') + '\r\n';
  }).join('');
}
