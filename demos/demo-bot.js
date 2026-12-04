(() => {
  "use strict";

  const { buildSafeCsv, clearElement, createEl, downloadBlobFile } = window.PortfolioDemoUtils;

  const PHONE_INPUT_RE = /^(?:\+7|8)[\s(-]*\d{3}[\s)-]*\d{3}[\s-]*\d{2}[\s-]*\d{2}$/;
  const CLIENT_CODE_RE = /^ID-[A-Za-z0-9]{2,8}$/i;
  const STATUSES = ["Новая", "В работе", "Закрыта"];

  const chatEl = document.getElementById("bot-chat");
  const quickEl = document.getElementById("bot-quick-replies");
  const inputEl = document.getElementById("bot-input");
  const errorEl = document.getElementById("bot-error");
  const startBtn = document.getElementById("bot-start-btn");
  const sendBtn = document.getElementById("bot-send-btn");
  const exportBtn = document.getElementById("bot-export-csv");
  const tbodyEl = document.getElementById("admin-leads-body");
  const kpiTotal = document.getElementById("kpi-total");
  const kpiNew = document.getElementById("kpi-new");
  const kpiWork = document.getElementById("kpi-work");

  const leads = [
    {
      id: 101,
      name: "Алексей",
      contact: "Код: ID-401",
      budget: "до 15 000 ₽",
      task: "Сбор заявок на замер окон + отчёт CSV",
      status: "В работе",
    },
    {
      id: 102,
      name: "Мария",
      contact: "Код: ID-402",
      budget: "от 15 000 ₽",
      task: "Калькулятор записи клиентов с админкой",
      status: "Новая",
    },
  ];

  let nextLeadId = 103;
  let step = "idle";
  let draft = { name: "", contact: "", budget: "", task: "" };

  function showError(message) {
    if (!errorEl) {
      return;
    }
    if (!message) {
      errorEl.hidden = true;
      errorEl.textContent = "";
      return;
    }
    errorEl.textContent = message;
    errorEl.hidden = false;
  }

  function addMessage(role, text) {
    if (!chatEl) {
      return;
    }
    const msg = createEl("div", `chat-msg ${role}`, text);
    chatEl.appendChild(msg);
    chatEl.scrollTop = chatEl.scrollHeight;
  }

  function setQuickReplies(options) {
    if (!quickEl) {
      return;
    }
    clearElement(quickEl);
    options.forEach((label) => {
      const btn = createEl("button", "demo-btn", label);
      btn.type = "button";
      btn.addEventListener("click", () => handleUserText(label));
      quickEl.appendChild(btn);
    });
  }

  function startFlow() {
    showError("");
    draft = { name: "", contact: "", budget: "", task: "" };
    step = "name";
    addMessage(
      "bot",
      "Здравствуйте! Я приму вашу заявку в 4 коротких шага.\nШаг 1/4: Как к вам обращаться? (минимум 2 буквы)"
    );
    setQuickReplies(["Иван", "Елена"]);
    if (inputEl instanceof HTMLInputElement) {
      inputEl.placeholder = "Введите ваше имя...";
      inputEl.focus();
    }
  }

  const STEP_HANDLERS = {
    idle() {
      addMessage("bot", "Нажмите /start или отправьте команду /start, чтобы начать заявку.");
      setQuickReplies(["/start"]);
    },
    name(text) {
      if (text.length < 2 || /^\d+$/.test(text)) {
        showError("Имя должно содержать минимум 2 символа и не состоять из одних цифр.");
        addMessage("bot", "Пожалуйста, укажите корректное имя (например, Иван).");
        return;
      }
      draft.name = text;
      step = "contact";
      addMessage(
        "bot",
        `Приятно познакомиться, ${text}!\nШаг 2/4: Введите 11-значный телефон (формат +7 XXX XXX-XX-XX) или тестовый код (например, ID-705).`
      );
      setQuickReplies(["ID-705", "ID-812"]);
      if (inputEl instanceof HTMLInputElement) {
        inputEl.placeholder = "+7 ... или код вида ID-705";
      }
    },
    contact(text) {
      if (!PHONE_INPUT_RE.test(text) && !CLIENT_CODE_RE.test(text)) {
        showError("Неверный формат контакта: нужен телефон (+7/8 и 10 цифр) или код ID-XXX.");
        addMessage(
          "bot",
          "Проверьте формат: введите российский номер (11 цифр) или тестовый код вида ID-705."
        );
        return;
      }
      draft.contact = PHONE_INPUT_RE.test(text)
        ? `Тел: ***-${text.replace(/\D/g, "").slice(-4)}`
        : `Код: ${text.toUpperCase()}`;
      step = "budget";
      addMessage("bot", "Шаг 3/4: Какой ориентировочный бюджет? Выберите кнопку или напишите сумму.");
      setQuickReplies(["до 5 000 ₽", "5 000 – 15 000 ₽", "от 15 000 ₽"]);
      if (inputEl instanceof HTMLInputElement) {
        inputEl.placeholder = "Например: 10 000 ₽";
      }
    },
    budget(text) {
      const digits = text.replace(/\D/g, "");
      if (digits && Number(digits) < 500 && !text.includes("000")) {
        showError("Укажите сумму не ниже 500 ₽ или выберите вариант кнопкой.");
        return;
      }
      draft.budget = text;
      step = "task";
      addMessage("bot", "Шаг 4/4: Опишите задачу в 1–2 предложениях.");
      setQuickReplies([
        "Бот приёма заявок для сайта услуг",
        "Автоматическая выгрузка заказов в Excel",
      ]);
      if (inputEl instanceof HTMLInputElement) {
        inputEl.placeholder = "Коротко опишите задачу...";
      }
    },
    task(text) {
      if (text.length < 5) {
        showError("Опишите задачу чуть подробнее (минимум 5 символов).");
        return;
      }
      draft.task = text;
      const newLead = {
        id: nextLeadId++,
        name: draft.name,
        contact: draft.contact,
        budget: draft.budget,
        task: draft.task,
        status: "Новая",
      };
      leads.unshift(newLead);
      renderAdminTable();
      step = "idle";
      addMessage(
        "bot",
        `Готово! Заявка #${newLead.id} сохранена и появилась в админ-панели справа.\nВы можете сменить её статус или скачать CSV.`
      );
      setQuickReplies(["/start"]);
      if (inputEl instanceof HTMLInputElement) {
        inputEl.placeholder = "Отправьте /start для новой заявки...";
      }
    },
  };

  function handleUserText(rawText) {
    const text = String(rawText || "").trim();
    if (!text) {
      showError("Пустой ввод отклонён (защита FSM от пустых сообщений).");
      return;
    }
    showError("");
    addMessage("user", text);
    if (inputEl instanceof HTMLInputElement) {
      inputEl.value = "";
    }
    if (text.toLowerCase() === "/start") {
      startFlow();
      return;
    }
    const handler = STEP_HANDLERS[step] || STEP_HANDLERS.idle;
    handler(text);
  }

  function renderAdminTable() {
    if (!tbodyEl) {
      return;
    }
    clearElement(tbodyEl);
    leads.forEach((lead) => {
      const tr = createEl("tr");
      tr.appendChild(createEl("td", "", String(lead.id)));
      tr.appendChild(createEl("td", "", lead.name));
      tr.appendChild(createEl("td", "", lead.contact));
      tr.appendChild(createEl("td", "", lead.budget));
      tr.appendChild(createEl("td", "", lead.task));

      const tdStatus = createEl("td");
      const select = createEl("select", "demo-select");
      select.setAttribute("aria-label", `Статус заявки ${lead.id}`);
      STATUSES.forEach((st) => {
        const opt = createEl("option", "", st);
        opt.value = st;
        opt.selected = lead.status === st;
        select.appendChild(opt);
      });
      select.addEventListener("change", () => {
        lead.status = select.value;
        updateKpis();
      });
      tdStatus.appendChild(select);
      tr.appendChild(tdStatus);
      tbodyEl.appendChild(tr);
    });
    updateKpis();
  }

  function updateKpis() {
    if (kpiTotal) {
      kpiTotal.textContent = String(leads.length);
    }
    if (kpiNew) {
      kpiNew.textContent = String(leads.filter((item) => item.status === "Новая").length);
    }
    if (kpiWork) {
      kpiWork.textContent = String(leads.filter((item) => item.status === "В работе").length);
    }
  }

  startBtn?.addEventListener("click", () => {
    addMessage("user", "/start");
    startFlow();
  });

  sendBtn?.addEventListener("click", () => {
    if (inputEl instanceof HTMLInputElement) {
      handleUserText(inputEl.value);
    }
  });

  inputEl?.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && inputEl instanceof HTMLInputElement) {
      event.preventDefault();
      handleUserText(inputEl.value);
    }
  });

  exportBtn?.addEventListener("click", () => {
    const csv = buildSafeCsv(
      ["ID", "Имя", "Контакт", "Бюджет", "Задача", "Статус"],
      leads.map((item) => [item.id, item.name, item.contact, item.budget, item.task, item.status])
    );
    downloadBlobFile("bot_leads_demo.csv", csv, "text/csv;charset=utf-8");
  });

  renderAdminTable();
  addMessage(
    "bot",
    "Демо-режим активен. Нажмите кнопку «/start — Начать диалог», чтобы протестировать сбор и валидацию заявки."
  );
  setQuickReplies(["/start"]);
})();
