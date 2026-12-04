(() => {
  "use strict";

  const { buildSafeCsv, clearElement, createEl, downloadBlobFile, formatRub } =
    window.PortfolioDemoUtils;

  const RAW_FIXTURE_ROWS = [
    { sku: "SKU-1001", title: "Беспроводная мышь Pro M1", category: "Периферия", priceRaw: "3 490 ₽", inStock: true },
    { sku: "SKU-1002", title: "Механическая клавиатура TKL", category: "Периферия", priceRaw: "7 990 ₽", inStock: true },
    { sku: "SKU-1001", title: "Дубликат мыши Pro M1", category: "Периферия", priceRaw: "3 490 ₽", inStock: true },
    { sku: "SKU-1003", title: "=SUM(A1:A2) Кабель USB-C 2м", category: "Аксессуары", priceRaw: "890 ₽", inStock: false },
    { sku: "SKU-1004", title: "SSD NVMe 1 ТБ Gen4", category: "Комплектующие", priceRaw: "8 650 Р", inStock: true },
    { sku: "SKU-BAD", title: "Повреждённая карточка поставщика", category: "Комплектующие", priceRaw: "цена по запросу", inStock: false },
    { sku: "SKU-1005", title: "Веб-камера FullHD 60fps", category: "Периферия", priceRaw: "4 290 руб.", inStock: true },
    { sku: "SKU-1004", title: "SSD NVMe 1 ТБ (повтор из другого раздела)", category: "Комплектующие", priceRaw: "8 650 ₽", inStock: true },
    { sku: "SKU-1006", title: "USB-концентратор 7 портов", category: "Аксессуары", priceRaw: "2 190 P", inStock: true },
  ];

  const runBtn = document.getElementById("parser-run-btn");
  const resetBtn = document.getElementById("parser-reset-btn");
  const csvBtn = document.getElementById("parser-csv-btn");
  const jsonBtn = document.getElementById("parser-json-btn");
  const logEl = document.getElementById("parser-log");
  const tbodyEl = document.getElementById("parser-tbody");
  const searchEl = document.getElementById("parser-search");
  const categoryEl = document.getElementById("parser-category");
  const stockOnlyEl = document.getElementById("parser-stock-only");

  const kpiRaw = document.getElementById("p-kpi-raw");
  const kpiOk = document.getElementById("p-kpi-ok");
  const kpiDup = document.getElementById("p-kpi-dup");
  const kpiErr = document.getElementById("p-kpi-err");

  let parsedItems = [];
  let rejectedErrors = [];
  let dedupCount = 0;
  let timerIds = [];

  function clearTimers() {
    timerIds.forEach((id) => window.clearTimeout(id));
    timerIds = [];
  }

  function appendLog(line) {
    if (!logEl) {
      return;
    }
    logEl.textContent += `\n${line}`;
    logEl.scrollTop = logEl.scrollHeight;
  }

  function parseRubInt(rawPrice) {
    const digits = String(rawPrice || "").replace(/[^\d]/g, "");
    return digits ? Number.parseInt(digits, 10) : null;
  }

  function getFilteredItems() {
    const query = (searchEl instanceof HTMLInputElement ? searchEl.value : "").trim().toLowerCase();
    const cat = categoryEl instanceof HTMLSelectElement ? categoryEl.value : "all";
    const stockOnly = stockOnlyEl instanceof HTMLInputElement ? stockOnlyEl.checked : false;

    return parsedItems.filter((item) => {
      if (cat !== "all" && item.category !== cat) {
        return false;
      }
      if (stockOnly && !item.inStock) {
        return false;
      }
      if (query) {
        const hay = `${item.sku} ${item.title}`.toLowerCase();
        if (!hay.includes(query)) {
          return false;
        }
      }
      return true;
    });
  }

  function renderTable() {
    if (!tbodyEl) {
      return;
    }
    clearElement(tbodyEl);
    const visible = getFilteredItems();

    if (!visible.length) {
      const tr = createEl("tr");
      const td = createEl(
        "td",
        "",
        parsedItems.length ? "По текущим фильтрам ничего не найдено." : "Нажмите «Запустить тестовый сбор»."
      );
      td.colSpan = 5;
      tr.appendChild(td);
      tbodyEl.appendChild(tr);
      return;
    }

    visible.forEach((item) => {
      const tr = createEl("tr");
      tr.appendChild(createEl("td", "", item.sku));
      tr.appendChild(createEl("td", "", item.title));
      tr.appendChild(createEl("td", "", item.category));
      tr.appendChild(createEl("td", "", formatRub(item.priceRub)));

      const tdStock = createEl("td");
      const badge = createEl(
        "span",
        `demo-pill ${item.inStock ? "" : "warn"}`,
        item.inStock ? "В наличии" : "Нет в наличии"
      );
      tdStock.appendChild(badge);
      tr.appendChild(tdStock);
      tbodyEl.appendChild(tr);
    });
  }

  function updateKpis(rawSeen) {
    if (kpiRaw) {
      kpiRaw.textContent = String(rawSeen);
    }
    if (kpiOk) {
      kpiOk.textContent = String(parsedItems.length);
    }
    if (kpiDup) {
      kpiDup.textContent = String(dedupCount);
    }
    if (kpiErr) {
      kpiErr.textContent = String(rejectedErrors.length);
    }
  }

  function resetParser() {
    clearTimers();
    parsedItems = [];
    rejectedErrors = [];
    dedupCount = 0;
    if (logEl) {
      logEl.textContent = "$ python -m src.main --fixture sample_catalog.html\nГотов к запуску.";
    }
    updateKpis(0);
    renderTable();
  }

  function runStepByStepParser() {
    resetParser();
    const seenSkus = new Set();
    let seenCount = 0;

    appendLog("[client] Проверка источника и лимита ответа: OK (локальная фикстура)");

    RAW_FIXTURE_ROWS.forEach((row, idx) => {
      const tid = window.setTimeout(() => {
        seenCount += 1;
        const priceNum = parseRubInt(row.priceRaw);
        if (priceNum === null) {
          rejectedErrors.push({ sku: row.sku, rawPrice: row.priceRaw, reason: "Invalid price" });
          appendLog(`[pydantic] Изолирована битая карточка ${row.sku}: "${row.priceRaw}" -> summary.json`);
        } else if (seenSkus.has(row.sku)) {
          dedupCount += 1;
          appendLog(`[dedup] Пропущен дубль артикула ${row.sku} (${row.title})`);
        } else {
          seenSkus.add(row.sku);
          parsedItems.push({
            sku: row.sku,
            title: row.title,
            category: row.category,
            priceRub: priceNum,
            inStock: row.inStock,
          });
          const formulaNote = row.title.startsWith("=") ? " [Formula Guard при CSV]" : "";
          appendLog(`[ok] Добавлен ${row.sku}: ${row.title} (${formatRub(priceNum)})${formulaNote}`);
        }
        updateKpis(seenCount);
        renderTable();

        if (idx === RAW_FIXTURE_ROWS.length - 1) {
          appendLog(`[done] Завершено: уникальных ${parsedItems.length}, дублей ${dedupCount}, ошибок ${rejectedErrors.length}.`);
        }
      }, (idx + 1) * 180);
      timerIds.push(tid);
    });
  }

  runBtn?.addEventListener("click", runStepByStepParser);
  resetBtn?.addEventListener("click", resetParser);
  searchEl?.addEventListener("input", renderTable);
  categoryEl?.addEventListener("change", renderTable);
  stockOnlyEl?.addEventListener("change", renderTable);

  csvBtn?.addEventListener("click", () => {
    const data = getFilteredItems();
    const csv = buildSafeCsv(
      ["Артикул", "Название", "Категория", "Цена_RUB", "Наличие"],
      data.map((i) => [i.sku, i.title, i.category, i.priceRub, i.inStock ? "В наличии" : "Нет"])
    );
    downloadBlobFile("parsed_catalog_clean.csv", csv, "text/csv;charset=utf-8");
  });

  jsonBtn?.addEventListener("click", () => {
    const payload = {
      items: getFilteredItems(),
      summary: {
        total_items: parsedItems.length,
        duplicates_skipped: dedupCount,
        rejected_errors: rejectedErrors,
      },
    };
    downloadBlobFile("parsed_catalog.json", JSON.stringify(payload, null, 2), "application/json");
  });

  renderTable();
})();
