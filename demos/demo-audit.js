(() => {
  "use strict";

  const { clearElement, createEl } = window.PortfolioDemoUtils;

  const AUDIT_CASES = [
    {
      id: "sqli-idor",
      tab: "1. SQLi и IDOR (A01/A03)",
      title: "SQL-инъекция и доступ к чужим заказам по ID (IDOR)",
      beforeDesc:
        "Риск CRITICAL: f-строка позволяет злоумышленнику подставить SQL-условие в URL и прочитать или изменить заказы любого другого пользователя, так как не проверяется владелец записи.",
      afterDesc:
        "Защита PASSED: запрос полностью параметризован через плейсхолдеры ?, а фильтрация owner_id = ? проверяется прямо внутри SQL-запроса на уровне репозитория после валидации токена.",
      beforeCode: [
        "def get_order_unsafe(conn, order_id: str):",
        "    # УЯЗВИМОСТЬ 1 (SQLi): прямая подстановка строки",
        "    # УЯЗВИМОСТЬ 2 (IDOR): отсутствует фильтр владельца",
        "    query = f\"SELECT * FROM orders WHERE id = '{order_id}'\"",
        "    return conn.execute(query).fetchone()",
      ].join("\n"),
      afterCode: [
        "def get_by_id_for_owner(self, order_id: str, owner_id: str) -> OrderEntity | None:",
        "    # Инвариант: защита от SQLi (параметризация) и IDOR (фильтр owner_id)",
        "    with self._connect() as conn:",
        "        row = conn.execute(",
        "            \"\"\"",
        "            SELECT id, owner_id, customer_note_escaped, amount_rub, created_at",
        "            FROM orders",
        "            WHERE id = ? AND owner_id = ?",
        "            LIMIT 1",
        "            \"\"\",",
        "            (order_id, owner_id),",
        "        ).fetchone()",
        "    return self._row_to_entity(row) if row is not None else None",
      ].join("\n"),
    },
    {
      id: "xss-csp",
      tab: "2. XSS и CSP Headers (A03/A05)",
      title: "Хранимый XSS-скрипт в комментарии и отсутствие заголовков защиты",
      beforeDesc:
        "Риск HIGH: пользовательский текст возвращается клиенту без экранирования, а браузер не получает запретов Content-Security-Policy и X-Frame-Options.",
      afterDesc:
        "Защита PASSED: текст проходит html.escape(..., quote=True) в сервисном слое, а чистое ASGI middleware выставляет CSP, X-Frame-Options: DENY, nosniff и HSTS на каждый ответ.",
      beforeCode: [
        "def preview_order_unsafe(customer_note: str) -> str:",
        "    # УЯЗВИМОСТЬ: тег <script> выполнится прямо в браузере",
        "    return f'<div class=\"note\">{customer_note}</div>'",
      ].join("\n"),
      afterCode: [
        "# 1. Экранирование на уровне сервиса",
        "escaped_note = html.escape(payload.customer_note, quote=True)",
        "",
        "# 2. Обязательные OWASP-заголовки в ASGI middleware",
        "resp_headers['X-Content-Type-Options'] = 'nosniff'",
        "resp_headers['X-Frame-Options'] = 'DENY'",
        "resp_headers['Content-Security-Policy'] = \"default-src 'none'; frame-ancestors 'none'\"",
        "if self.is_production:",
        "    resp_headers['Strict-Transport-Security'] = 'max-age=604800; includeSubDomains'",
      ].join("\n"),
    },
    {
      id: "secrets-trace",
      tab: "3. Секреты и Stack Trace (A02/A09)",
      title: "Хардкод ключа в коде и утечка traceback клиенту в production",
      beforeDesc:
        "Риск HIGH: слабый ключ подписи задан прямо в коде по умолчанию, а при сбое клиент получает полный traceback с путями и деталями базы данных.",
      afterDesc:
        "Защита PASSED: в production слабые/шаблонные ключи блокируются при старте приложения (fail-fast), а глобальный обработчик отдаёт только код, безопасное сообщение и request_id.",
      // Educational vulnerability snippet (not executed)
      beforeCode: [
        "# УЯЗВИМОСТЬ A02: небезопасный fallback вместо fail-fast проверки .env",
        "signing_key = os.environ.get('SIGNING_KEY') or 'insecure-dev-default'",
        "",
        "try:",
        "    run_order_query()",
        "except Exception:",
        "    # УЯЗВИМОСТЬ A09: утечка внутренней структуры сервера",
        "    return {'error': traceback.format_exc()}",
      ].join("\n"),
      afterCode: [
        "def enforce_production_secret(settings: Settings) -> Settings:",
        "    if settings.app_env == 'production' and len(settings.secret_key) < 32:",
        "        raise ValueError('Unsafe SECRET_KEY in production environment')",
        "    return settings",
        "",
        "async def handle_unexpected_error(request: Request, exc: Exception) -> JSONResponse:",
        "    logger.exception('Unhandled server error', exc_info=exc)",
        "    return JSONResponse(status_code=500, content={'error': {'code': 'INTERNAL_ERROR'}})",
        "# app.add_exception_handler(Exception, handle_unexpected_error)",
      ].join("\n"),
    },
  ];

  const TOOL_LOGS = [
    {
      id: "pytest",
      label: "pytest -v (Автотесты)",
      output: [
        "$ pytest -v",
        "collected 3 items",
        "",
        "tests/test_security_fixes.py::test_signed_auth_sqli_idor_and_xss_protections PASSED [ 33%]",
        "tests/test_security_fixes.py::test_fail_fast_rejects_weak_production_secret PASSED [ 66%]",
        "tests/test_security_fixes.py::test_streaming_body_limit_sensitive_rate_limit_and_safe_error PASSED [100%]",
        "",
        "============================== 3 passed in 0.67s ==============================",
      ].join("\n"),
    },
    {
      id: "ruff",
      label: "ruff check .",
      output: [
        "$ ruff check .",
        "All checks passed!",
        "(Проверены стиль, импорты, неиспользуемые переменные и типовые небезопасные конструкции S-серии)",
      ].join("\n"),
    },
    {
      id: "bandit",
      label: "bandit -r app",
      output: [
        "$ bandit -r app -ll",
        "Run started: static security analysis",
        "Code scanned: Total lines of code: 482",
        "Total issues (by severity):",
        "    Undefined: 0 | Low: 0 | Medium: 0 | High: 0",
        "Результат: уязвимостей не найдено.",
      ].join("\n"),
    },
  ];

  const caseTabsEl = document.getElementById("audit-case-tabs");
  const modeBeforeBtn = document.getElementById("mode-before-btn");
  const modeAfterBtn = document.getElementById("mode-after-btn");
  const sevPillEl = document.getElementById("audit-severity-pill");
  const titleEl = document.getElementById("audit-vuln-title");
  const descEl = document.getElementById("audit-vuln-desc");
  const codeBoxEl = document.getElementById("audit-code-box");
  const logTabsEl = document.getElementById("audit-log-tabs");
  const logBoxEl = document.getElementById("audit-log-box");

  let activeCaseId = AUDIT_CASES[0].id;
  let activeMode = "after";
  let activeLogId = TOOL_LOGS[0].id;

  function renderCaseTabs() {
    if (!caseTabsEl) {
      return;
    }
    clearElement(caseTabsEl);
    AUDIT_CASES.forEach((item) => {
      const activeClass = item.id === activeCaseId ? "demo-btn is-active" : "demo-btn";
      const btn = createEl("button", activeClass, item.tab);
      btn.type = "button";
      btn.addEventListener("click", () => {
        activeCaseId = item.id;
        renderAll();
      });
      caseTabsEl.appendChild(btn);
    });
  }

  function renderActiveCase() {
    const current = AUDIT_CASES.find((c) => c.id === activeCaseId) || AUDIT_CASES[0];
    const isBefore = activeMode === "before";

    modeBeforeBtn?.classList.toggle("is-active", isBefore);
    modeAfterBtn?.classList.toggle("primary", !isBefore);
    modeAfterBtn?.classList.toggle("is-active", !isBefore);

    if (sevPillEl) {
      sevPillEl.className = isBefore ? "demo-pill danger" : "demo-pill";
      sevPillEl.textContent = isBefore ? "VULNERABLE" : "PROTECTED";
    }
    if (titleEl) {
      titleEl.textContent = current.title;
    }
    if (descEl) {
      descEl.textContent = isBefore ? current.beforeDesc : current.afterDesc;
    }
    if (codeBoxEl) {
      codeBoxEl.className = isBefore ? "code-block vuln" : "code-block safe";
      codeBoxEl.textContent = isBefore ? current.beforeCode : current.afterCode;
    }
  }

  function renderLogTabs() {
    if (!logTabsEl || !logBoxEl) {
      return;
    }
    clearElement(logTabsEl);
    TOOL_LOGS.forEach((logItem) => {
      const btn = createEl(
        "button",
        logItem.id === activeLogId ? "demo-btn is-active" : "demo-btn",
        logItem.label
      );
      btn.type = "button";
      btn.addEventListener("click", () => {
        activeLogId = logItem.id;
        renderLogTabs();
      });
      logTabsEl.appendChild(btn);
    });
    const currentLog = TOOL_LOGS.find((l) => l.id === activeLogId) || TOOL_LOGS[0];
    logBoxEl.textContent = currentLog.output;
  }

  function renderAll() {
    renderCaseTabs();
    renderActiveCase();
  }

  modeBeforeBtn?.addEventListener("click", () => {
    activeMode = "before";
    renderActiveCase();
  });

  modeAfterBtn?.addEventListener("click", () => {
    activeMode = "after";
    renderActiveCase();
  });

  renderAll();
  renderLogTabs();
})();
