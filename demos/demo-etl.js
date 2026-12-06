(() => {
  "use strict";

  const { buildSafeCsv, clearElement, createEl, downloadBlobFile } = window.PortfolioDemoUtils;

  const MAX_CSV_BYTES = 2 * 1024 * 1024;
  const DIRTY_SAMPLE_CSV = [
    "article_code;product_name;price_rub;quantity;group_name",
    "SKU-101;Роутер   Gigabit Pro;\"4\u00a0990 Р\";12;Сетевое оборудование",
    "   ;  ;  ;  ; ",
    "SKU-102;Коммутатор 8-Port;до 3\u202f250 руб.;0;Сетевое оборудование",
    "SKU-101;Роутер Gigabit Pro (дубль из прайса);4 990 P;12;Сетевое оборудование",
    "SKU-103;Точка доступа Wi-Fi 6;\"8 400 ₽\";5;Беспроводные сети",
    "",
    "SKU-104;=SUM(A1:A5) Патч-корд Cat6 3м;450 р.;30;Кабели",
    "SKU-102;Коммутатор 8-Port (повтор);3250;0;Сетевое оборудование",
    "SKU-105;Коннектор RJ-45 (100 шт);1\u00a0290 RUB;18;Расходники",
  ].join("\n");

  const inputEl = document.getElementById("etl-input");
  const fileInputEl = document.getElementById("etl-file-input");
  const sampleBtn = document.getElementById("etl-sample-btn");
  const runBtn = document.getElementById("etl-run-btn");
  const downloadBtn = document.getElementById("etl-download-btn");
  const errorEl = document.getElementById("etl-error");
  const statusPill = document.getElementById("etl-status-pill");
  const theadEl = document.getElementById("etl-thead");
  const tbodyEl = document.getElementById("etl-tbody");

  const kpiBefore = document.getElementById("etl-kpi-before");
  const kpiAfter = document.getElementById("etl-kpi-after");
  const kpiDups = document.getElementById("etl-kpi-dups");
  const kpiEmpty = document.getElementById("etl-kpi-empty");

  let cleanedHeaders = [];
  let cleanedRows = [];

  function showError(msg) {
    if (!errorEl) {
      return;
    }
    if (!msg) {
      errorEl.hidden = true;
      errorEl.textContent = "";
      return;
    }
    errorEl.textContent = msg;
    errorEl.hidden = false;
  }

  function detectDelimiter(headerLine) {
    const commas = (headerLine.match(/,/g) || []).length;
    const semis = (headerLine.match(/;/g) || []).length;
    return semis > commas ? ";" : ",";
  }

  function parseCsvLine(line, delimiter) {
    const cells = [];
    let current = "";
    let inQuotes = false;

    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === delimiter && !inQuotes) {
        cells.push(current);
        current = "";
      } else {
        current += ch;
      }
    }
    cells.push(current);
    return cells;
  }

  function normalizeText(value) {
    return String(value || "")
      .replace(/[\u00a0\u2007\u2009\u202f]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function normalizePriceIfPriceCol(headerName, cellValue) {
    const lowerHeader = headerName.toLowerCase();
    const looksLikePriceHeader =
      lowerHeader.includes("price") || lowerHeader.includes("цен") || lowerHeader.includes("стоим");
    const looksLikePriceVal = /(?:₽|руб|rub|р\.?$|\bp\.?$)/i.test(cellValue);
    if (!looksLikePriceHeader && !looksLikePriceVal) {
      return cellValue;
    }
    const digits = cellValue.replace(/[^\d]/g, "");
    return digits ? String(Number.parseInt(digits, 10)) : cellValue;
  }

  function runCleanup() {
    showError("");
    const rawText = inputEl instanceof HTMLTextAreaElement ? inputEl.value : "";
    const rawLines = rawText.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
    const nonBlankHeaderIdx = rawLines.findIndex((ln) => ln.trim().length > 0);
    if (nonBlankHeaderIdx === -1) {
      showError("Поле пустое. Вставьте текст таблицы или нажмите «Сбросить пример».");
      return;
    }

    const dataLines = rawLines.slice(nonBlankHeaderIdx);
    const delimiter = detectDelimiter(dataLines[0]);
    const headers = parseCsvLine(dataLines[0], delimiter).map(normalizeText);
    const totalInputRows = Math.max(0, dataLines.length - 1);

    const seenKeys = new Set();
    const outRows = [];
    let emptyDropped = 0;
    let duplicatesRemoved = 0;

    for (let i = 1; i < dataLines.length; i += 1) {
      const parsedCells = parseCsvLine(dataLines[i], delimiter).map(normalizeText);
      const isRowEmpty = parsedCells.every((cell) => cell.length === 0);
      if (isRowEmpty) {
        emptyDropped += 1;
        continue;
      }

      const padded = headers.map((headerName, colIdx) => {
        const val = parsedCells[colIdx] ?? "";
        return normalizePriceIfPriceCol(headerName, val);
      });

      const key = (padded[0] || padded.join("|")).toLowerCase();
      if (seenKeys.has(key)) {
        duplicatesRemoved += 1;
        continue;
      }
      seenKeys.add(key);
      outRows.push(padded);
    }

    cleanedHeaders = headers;
    cleanedRows = outRows;

    if (kpiBefore) {
      kpiBefore.textContent = String(totalInputRows);
    }
    if (kpiAfter) {
      kpiAfter.textContent = String(outRows.length);
    }
    if (kpiDups) {
      kpiDups.textContent = String(duplicatesRemoved);
    }
    if (kpiEmpty) {
      kpiEmpty.textContent = String(emptyDropped);
    }
    if (statusPill) {
      statusPill.textContent = `Готово: ${outRows.length} строк`;
    }

    renderResultTable();
  }

  function renderResultTable() {
    if (!theadEl || !tbodyEl) {
      return;
    }
    clearElement(theadEl);
    clearElement(tbodyEl);

    const headRow = createEl("tr");
    cleanedHeaders.forEach((h) => headRow.appendChild(createEl("th", "", h)));
    theadEl.appendChild(headRow);

    cleanedRows.forEach((row) => {
      const tr = createEl("tr");
      row.forEach((cell) => tr.appendChild(createEl("td", "", cell)));
      tbodyEl.appendChild(tr);
    });
  }

  function loadSample() {
    if (inputEl instanceof HTMLTextAreaElement) {
      inputEl.value = DIRTY_SAMPLE_CSV;
    }
    runCleanup();
  }

  fileInputEl?.addEventListener("change", () => {
    if (!(fileInputEl instanceof HTMLInputElement) || !fileInputEl.files?.length) {
      return;
    }
    const file = fileInputEl.files[0];
    const allowedMime = new Set(["text/csv", "application/vnd.ms-excel", "text/plain", ""]);
    const lowerName = file.name.toLowerCase();
    if (!allowedMime.has(file.type) && !lowerName.endsWith(".csv")) {
      showError("Допускаются только текстовые файлы .csv.");
      return;
    }
    if (file.size > MAX_CSV_BYTES) {
      showError("Файл слишком большой для просмотра в браузере (лимит 2 МБ).");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || "");
      if (content.includes("\0")) {
        showError("Обнаружены бинарные данные: загрузите корректный текстовый CSV.");
        return;
      }
      if (inputEl instanceof HTMLTextAreaElement) {
        inputEl.value = content;
        runCleanup();
      }
    };
    reader.readAsText(file, "utf-8");
  });

  sampleBtn?.addEventListener("click", loadSample);
  runBtn?.addEventListener("click", runCleanup);
  downloadBtn?.addEventListener("click", () => {
    if (!cleanedHeaders.length) {
      runCleanup();
    }
    const csvOut = buildSafeCsv(cleanedHeaders, cleanedRows);
    downloadBlobFile("cleaned_pricelist.csv", csvOut, "text/csv;charset=utf-8");
  });

  loadSample();
})();
