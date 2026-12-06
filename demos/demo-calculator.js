(() => {
  "use strict";

  const { downloadBlobFile, formatRub } = window.PortfolioDemoUtils;

  const SERVICE_CONFIG = {
    landing: { label: "Веб-калькулятор / лендинг с API", base: 6000 },
    telegram_bot: { label: "Telegram-бот с админкой и БД", base: 7500 },
    parser: { label: "Парсер каталога с выгрузкой", base: 5500 },
    fullstack_api: { label: "Личный кабинет / сервис Next.js + API", base: 12000 },
  };

  const COMPLEXITY_MULTIPLIER = {
    mvp: { label: "Базовый MVP (×1.0)", factor: 1.0 },
    standard: { label: "Стандарт под ключ (×1.4)", factor: 1.4 },
    enterprise: { label: "Расширенная система с ролями доступа (×2.0)", factor: 2.0 },
  };

  const MODULE_PRICE_RUB = 1200;
  const DEPLOY_FEE_RUB = 2500;
  const EXTRA_TESTS_FEE_RUB = 2000;

  const typeEl = document.getElementById("calc-type");
  const compEl = document.getElementById("calc-complexity");
  const modulesEl = document.getElementById("calc-modules");
  const modulesValEl = document.getElementById("calc-modules-val");
  const urgentEl = document.getElementById("calc-urgent");
  const deployEl = document.getElementById("calc-deploy");
  const testsEl = document.getElementById("calc-tests");

  const resLabelEl = document.getElementById("res-label");
  const resBaseEl = document.getElementById("res-base");
  const resModulesEl = document.getElementById("res-modules");
  const resOptionsEl = document.getElementById("res-options");
  const resUrgencyEl = document.getElementById("res-urgency");
  const resDaysEl = document.getElementById("res-days");
  const resDaysPillEl = document.getElementById("res-days-pill");
  const resTotalEl = document.getElementById("res-total");
  const downloadTxtBtn = document.getElementById("calc-download-txt");
  const printBtn = document.getElementById("calc-print-btn");

  let currentSummary = null;

  function validateCalculatorInput() {
    const rawService = typeEl instanceof HTMLSelectElement ? typeEl.value : "telegram_bot";
    const serviceKey = Object.prototype.hasOwnProperty.call(SERVICE_CONFIG, rawService)
      ? rawService
      : "telegram_bot";

    const rawComp = compEl instanceof HTMLSelectElement ? compEl.value : "standard";
    const compKey = Object.prototype.hasOwnProperty.call(COMPLEXITY_MULTIPLIER, rawComp)
      ? rawComp
      : "standard";

    const parsedModules =
      modulesEl instanceof HTMLInputElement ? Number.parseInt(modulesEl.value, 10) : 4;
    const modules = Number.isInteger(parsedModules)
      ? Math.max(1, Math.min(12, parsedModules))
      : 4;

    return {
      serviceKey,
      compKey,
      modules,
      isUrgent: Boolean(urgentEl instanceof HTMLInputElement && urgentEl.checked),
      needDeploy: Boolean(deployEl instanceof HTMLInputElement && deployEl.checked),
      extraTests: Boolean(testsEl instanceof HTMLInputElement && testsEl.checked),
    };
  }

  function recalculate() {
    const input = validateCalculatorInput();
    const svc = SERVICE_CONFIG[input.serviceKey];
    const comp = COMPLEXITY_MULTIPLIER[input.compKey];
    const modules = input.modules;
    const isUrgent = input.isUrgent;
    const needDeploy = input.needDeploy;
    const extraTests = input.extraTests;

    const baseRub = Math.round(svc.base * comp.factor);
    const modulesRub = Math.round(modules * MODULE_PRICE_RUB * comp.factor);
    const optionsRub = (needDeploy ? DEPLOY_FEE_RUB : 0) + (extraTests ? EXTRA_TESTS_FEE_RUB : 0);
    const subtotal = baseRub + modulesRub + optionsRub;
    const urgencyRub = isUrgent ? Math.round((baseRub + modulesRub) * 0.25) : 0;
    const totalRub = subtotal + urgencyRub;

    const rawDays = Math.max(3, Math.ceil((modules + 2) * comp.factor * 0.7) + 1);
    const estimatedDays = isUrgent ? Math.max(2, Math.ceil(rawDays * 0.65)) : rawDays;

    if (modulesValEl) {
      modulesValEl.textContent = String(modules);
    }
    if (resLabelEl) {
      resLabelEl.textContent = `${svc.label} • ${comp.label}`;
    }
    if (resBaseEl) {
      resBaseEl.textContent = formatRub(baseRub);
    }
    if (resModulesEl) {
      resModulesEl.textContent = formatRub(modulesRub);
    }
    if (resOptionsEl) {
      resOptionsEl.textContent = formatRub(optionsRub);
    }
    if (resUrgencyEl) {
      resUrgencyEl.textContent = formatRub(urgencyRub);
    }
    if (resDaysEl) {
      resDaysEl.textContent = `${estimatedDays} дн.`;
    }
    if (resDaysPillEl) {
      resDaysPillEl.textContent = `Срок: ${estimatedDays} дн.`;
    }
    if (resTotalEl) {
      resTotalEl.textContent = formatRub(totalRub);
    }

    currentSummary = {
      serviceLabel: svc.label,
      complexityLabel: comp.label,
      modules,
      baseRub,
      modulesRub,
      optionsRub,
      urgencyRub,
      totalRub,
      estimatedDays,
      isUrgent,
      needDeploy,
      extraTests,
    };
  }

  [typeEl, compEl, modulesEl, urgentEl, deployEl, testsEl].forEach((el) => {
    el?.addEventListener("input", recalculate);
    el?.addEventListener("change", recalculate);
  });

  downloadTxtBtn?.addEventListener("click", () => {
    if (!currentSummary) {
      recalculate();
    }
    const s = currentSummary;
    const lines = [
      "ПРЕДВАРИТЕЛЬНАЯ СМЕТА РАЗРАБОТКИ",
      "================================",
      `Направление: ${s.serviceLabel}`,
      `Сложность: ${s.complexityLabel}`,
      `Количество экранов и интеграций: ${s.modules}`,
      `Базовая основа: ${formatRub(s.baseRub)}`,
      `Экраны и интеграции: ${formatRub(s.modulesRub)}`,
      `Доп. опции (настройка сервера: ${s.needDeploy ? "да" : "нет"}, доп. автотесты: ${s.extraTests ? "да" : "нет"}): ${formatRub(s.optionsRub)}`,
      `Срочность (${s.isUrgent ? "да" : "нет"}): ${formatRub(s.urgencyRub)}`,
      "--------------------------------",
      `Ориентировочный срок: ${s.estimatedDays} дн. (с запасом на проверку)`,
      `ИТОГО: ${formatRub(s.totalRub)}`,
    ];
    downloadBlobFile("estimate_kwork_demo.txt", lines.join("\r\n"), "text/plain;charset=utf-8");
  });

  printBtn?.addEventListener("click", () => window.print());

  recalculate();
})();
