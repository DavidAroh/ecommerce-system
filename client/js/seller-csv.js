const csvCell = (value) => {
  let text = String(value ?? "");
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`; // neutralise spreadsheet formula injection
  return `"${text.replace(/"/g, '""')}"`;
};

export function downloadCSV(filename, columns, rows) {
  const lines = [columns.map(([head]) => csvCell(head)).join(",")];
  rows.forEach((row) =>
    lines.push(columns.map(([, pick]) => csvCell(pick(row))).join(",")),
  );
  const blob = new Blob(["\uFEFF" + lines.join("\r\n")], {
    type: "text/csv;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const link = Object.assign(document.createElement("a"), {
    href: url,
    download: filename,
  });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
