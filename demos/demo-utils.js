(() => {
  "use strict";

  const CSV_FORMULA_PREFIXES = new Set(["=", "+", "-", "@", "\t", "\r"]);

  /**
   * Neutralizes spreadsheet formula injection (CSV Injection) when exporting to Excel/CSV.
   */
  function neutralizeCsvCell(value) {
    const raw = String(value ?? "");
    const safe =
      raw.length > 0 && CSV_FORMULA_PREFIXES.has(raw[0]) ? "'" + raw : raw;
    if (safe.includes(",") || safe.includes('"') || safe.includes("\n") || safe.includes(";")) {
      return '"' + safe.replace(/"/g, '""') + '"';
    }
    return safe;
  }

  function buildSafeCsv(headers, rows) {
    const lines = [headers.map(neutralizeCsvCell).join(",")];
    rows.forEach((row) => {
      lines.push(row.map(neutralizeCsvCell).join(","));
    });
    return "\uFEFF" + lines.join("\r\n");
  }

  function downloadBlobFile(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.setAttribute("href", url);
    anchor.setAttribute("download", filename);
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function clearElement(node) {
    while (node.firstChild) {
      node.removeChild(node.firstChild);
    }
  }

  function createEl(tag, className, text) {
    const el = document.createElement(tag);
    if (className) {
      el.className = className;
    }
    if (text !== undefined) {
      el.textContent = text;
    }
    return el;
  }

  function formatRub(amount) {
    return `${Number(amount || 0).toLocaleString("ru-RU")} ₽`;
  }

  window.PortfolioDemoUtils = {
    neutralizeCsvCell,
    buildSafeCsv,
    downloadBlobFile,
    clearElement,
    createEl,
    formatRub,
  };
})();
