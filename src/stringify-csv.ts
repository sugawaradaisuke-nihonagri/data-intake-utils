/**
 * Writes string cells as comma-separated records, each ending in CRLF.
 * An empty table yields an empty string. Each row needs at least one cell.
 * Values are preserved literally, including spreadsheet formula text.
 *
 * @example stringifyCsv([['色', 'ひとこと'], ['緑', '淡い,明るい']])
 */
export function stringifyCsv(rows: readonly (readonly string[])[]): string {
  return rows.map(row => {
    if (row.length === 0) throw new RangeError('A CSV row must have at least one cell');
    const fields = row.map(cell => {
      // Quoting a leading BOM keeps it distinguishable from a file signature.
      if (cell === '' || cell.startsWith('\uFEFF') || /[",\r\n]/.test(cell)) {
        return '"' + cell.replaceAll('"', '""') + '"';
      }
      return cell;
    });
    return fields.join(',') + '\r\n';
  }).join('');
}
