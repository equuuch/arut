const PRESETS = [
    {
        name: "Пример 1: Классическая задача (3×4)",
        m: 3, n: 4,
        method: "min_cost",
        supplies: [60, 80, 100],
        demands: [40, 60, 80, 60],
        costs: [
            [1, 2, 3, 4],
            [4, 3, 2, 0],
            [0, 2, 2, 1]
        ]
    },
    {
        name: "Пример 2: Метод минимального элемента (3×4)",
        m: 3, n: 4,
        method: "min_cost",
        supplies: [50, 70, 80],
        demands: [40, 60, 40, 60],
        costs: [
            [2, 3, 4, 3],
            [3, 2, 5, 2],
            [4, 1, 2, 1]
        ]
    }
];

const STORAGE_KEY = 'arut_transport_state_v1';

let currentSteps = [];
let viewMode = 'all';
let currentStepIndex = 0;

document.addEventListener('DOMContentLoaded', () => {
    initPresetDropdown();

    if (!restoreStateFromStorage()) {
        renderInputMatrix(3, 4);
        loadPreset(0);
    }

    tryAutoSolve();

    document.querySelectorAll('.stepper-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const target = document.getElementById(btn.dataset.target);
            const delta = parseInt(btn.dataset.delta, 10);
            const next = Math.max(1, Math.min(8, (parseInt(target.value, 10) || 1) + delta));
            target.value = next;
            const m = parseInt(document.getElementById('input-m').value, 10) || 3;
            const n = parseInt(document.getElementById('input-n').value, 10) || 4;
            renderInputMatrix(m, n);
            saveStateToStorage();
        });
    });

    document.getElementById('btn-generate-grid').addEventListener('click', () => {
        const m = parseInt(document.getElementById('input-m').value, 10) || 3;
        const n = parseInt(document.getElementById('input-n').value, 10) || 4;
        renderInputMatrix(m, n);
        saveStateToStorage();
    });

    document.getElementById('method-selector').addEventListener('change', () => {
        saveStateToStorage();
    });

    document.getElementById('preset-selector').addEventListener('change', (e) => {
        const idx = parseInt(e.target.value, 10);
        if (!isNaN(idx)) loadPreset(idx);
    });

    document.getElementById('btn-fill-example').addEventListener('click', () => {
        const idx = parseInt(document.getElementById('preset-selector').value, 10) || 0;
        loadPreset(idx);
    });

    document.getElementById('btn-clear').addEventListener('click', () => {
        clearMatrix();
    });

    document.getElementById('btn-random').addEventListener('click', () => {
        generateRandomProblem();
    });

    document.getElementById('btn-solve').addEventListener('click', () => {
        solveAndRender(true);
    });

    document.getElementById('mode-all').addEventListener('click', () => {
        setViewMode('all');
    });

    document.getElementById('mode-step').addEventListener('click', () => {
        setViewMode('step');
    });

    document.getElementById('btn-prev-step').addEventListener('click', () => {
        goPrevStep();
    });

    document.getElementById('btn-next-step').addEventListener('click', () => {
        goNextStep();
    });

    initStepSwipeAndKeys();
});

function goPrevStep() {
    if (currentStepIndex > 0) {
        currentStepIndex--;
        renderSolutionSteps();
    }
}

function goNextStep() {
    if (currentStepIndex < currentSteps.length - 1) {
        currentStepIndex++;
        renderSolutionSteps();
    }
}

function initStepSwipeAndKeys() {
    const container = document.getElementById('steps-display-container');
    let touchStartX = 0;
    let touchStartY = 0;
    let ignoreSwipe = false;

    container.addEventListener('touchstart', (e) => {
        if (viewMode !== 'step' || e.touches.length !== 1) return;
        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;

        const scrollable = e.target.closest('.latex-table-container, .katex-display-wrapper, .potentials-latex-row, .evaluations-latex-block, .answer-latex-row, .task-balance-notice');
        ignoreSwipe = Boolean(scrollable && scrollable.scrollWidth > scrollable.clientWidth + 4);
    }, { passive: true });

    container.addEventListener('touchend', (e) => {
        if (viewMode !== 'step' || ignoreSwipe || !e.changedTouches.length) return;
        const dx = e.changedTouches[0].clientX - touchStartX;
        const dy = e.changedTouches[0].clientY - touchStartY;

        if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.4) {
            if (dx < 0) {
                goNextStep();
            } else {
                goPrevStep();
            }
        }
    }, { passive: true });

    document.addEventListener('keydown', (e) => {
        if (viewMode !== 'step' || !currentSteps.length) return;
        const tag = document.activeElement?.tagName;
        if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

        if (e.key === 'ArrowLeft') {
            goPrevStep();
        } else if (e.key === 'ArrowRight') {
            goNextStep();
        }
    });
}

function initPresetDropdown() {
    const sel = document.getElementById('preset-selector');
    sel.innerHTML = '';
    PRESETS.forEach((p, idx) => {
        const opt = document.createElement('option');
        opt.value = idx;
        opt.textContent = p.name;
        sel.appendChild(opt);
    });
}

function saveStateToStorage() {
    try {
        const m = parseInt(document.getElementById('input-m').value, 10) || 3;
        const n = parseInt(document.getElementById('input-n').value, 10) || 4;
        const method = document.getElementById('method-selector').value;

        const supplies = [];
        for (let i = 0; i < m; i++) {
            supplies.push(document.getElementById(`supply-${i}`)?.value ?? '');
        }
        const demands = [];
        for (let j = 0; j < n; j++) {
            demands.push(document.getElementById(`demand-${j}`)?.value ?? '');
        }
        const costs = [];
        for (let i = 0; i < m; i++) {
            const row = [];
            for (let j = 0; j < n; j++) {
                row.push(document.getElementById(`cost-${i}-${j}`)?.value ?? '');
            }
            costs.push(row);
        }

        localStorage.setItem(STORAGE_KEY, JSON.stringify({ m, n, method, supplies, demands, costs }));
    } catch (e) {}
}

function restoreStateFromStorage() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return false;
        const state = JSON.parse(raw);
        if (!state || !state.m || !state.n) return false;

        document.getElementById('input-m').value = state.m;
        document.getElementById('input-n').value = state.n;
        if (state.method) {
            document.getElementById('method-selector').value = state.method;
        }
        renderInputMatrix(state.m, state.n, true);

        for (let i = 0; i < state.m; i++) {
            const el = document.getElementById(`supply-${i}`);
            if (el && state.supplies && state.supplies[i] !== undefined) el.value = state.supplies[i];
        }
        for (let j = 0; j < state.n; j++) {
            const el = document.getElementById(`demand-${j}`);
            if (el && state.demands && state.demands[j] !== undefined) el.value = state.demands[j];
        }
        for (let i = 0; i < state.m; i++) {
            for (let j = 0; j < state.n; j++) {
                const el = document.getElementById(`cost-${i}-${j}`);
                if (el && state.costs && state.costs[i] && state.costs[i][j] !== undefined) {
                    el.value = state.costs[i][j];
                }
            }
        }
        updateBalanceIndicator();
        return true;
    } catch (e) {
        return false;
    }
}

function tryAutoSolve() {
    try {
        readInputData();
        solveAndRender(false);
    } catch (e) {
        document.getElementById('solution-section').style.display = 'none';
    }
}

function renderInputMatrix(m, n, skipPreserve = false) {
    m = Math.max(1, Math.min(8, m));
    n = Math.max(1, Math.min(8, n));
    document.getElementById('input-m').value = m;
    document.getElementById('input-n').value = n;

    const prevSupplies = [];
    const prevDemands = [];
    const prevCosts = [];
    if (!skipPreserve) {
        for (let i = 0; i < 8; i++) {
            const sEl = document.getElementById(`supply-${i}`);
            prevSupplies[i] = sEl ? sEl.value : '';
            prevCosts[i] = [];
            for (let j = 0; j < 8; j++) {
                const cEl = document.getElementById(`cost-${i}-${j}`);
                prevCosts[i][j] = cEl ? cEl.value : '';
            }
        }
        for (let j = 0; j < 8; j++) {
            const dEl = document.getElementById(`demand-${j}`);
            prevDemands[j] = dEl ? dEl.value : '';
        }
    }

    const suppliesBox = document.getElementById('supplies-chips');
    const demandsBox = document.getElementById('demands-chips');
    const table = document.getElementById('input-matrix-table');
    suppliesBox.innerHTML = '';
    demandsBox.innerHTML = '';
    table.innerHTML = '';

    for (let i = 0; i < m; i++) {
        const sVal = (!skipPreserve && prevSupplies[i] !== '') ? prevSupplies[i] : '';
        const chip = document.createElement('div');
        chip.className = 'vector-chip supply-chip';
        chip.innerHTML = `<span class="vector-chip-label">A<sub>${i+1}</sub></span><input type="number" step="any" min="0" inputmode="decimal" id="supply-${i}" placeholder="0" value="${sVal}">`;
        suppliesBox.appendChild(chip);
    }

    for (let j = 0; j < n; j++) {
        const dVal = (!skipPreserve && prevDemands[j] !== '') ? prevDemands[j] : '';
        const chip = document.createElement('div');
        chip.className = 'vector-chip demand-chip';
        chip.innerHTML = `<span class="vector-chip-label">B<sub>${j+1}</sub></span><input type="number" step="any" min="0" inputmode="decimal" id="demand-${j}" placeholder="0" value="${dVal}">`;
        demandsBox.appendChild(chip);
    }

    for (let i = 0; i < m; i++) {
        const tr = document.createElement('tr');
        for (let j = 0; j < n; j++) {
            const td = document.createElement('td');
            const cVal = (!skipPreserve && prevCosts[i] && prevCosts[i][j] !== '') ? prevCosts[i][j] : '';
            td.innerHTML = `<input type="number" step="any" min="0" inputmode="decimal" id="cost-${i}-${j}" placeholder="0" value="${cVal}" aria-label="Тариф c(${i+1},${j+1})">`;
            tr.appendChild(td);
        }
        table.appendChild(tr);
    }

    document.querySelectorAll('.matrix-section input').forEach(inp => {
        inp.addEventListener('focus', () => inp.select());
        inp.addEventListener('input', () => {
            updateBalanceIndicator();
            saveStateToStorage();
        });
    });
    updateBalanceIndicator();
}

function clearMatrix() {
    const m = parseInt(document.getElementById('input-m').value, 10) || 3;
    const n = parseInt(document.getElementById('input-n').value, 10) || 4;
    for (let i = 0; i < m; i++) {
        const sEl = document.getElementById(`supply-${i}`);
        if (sEl) sEl.value = '';
        for (let j = 0; j < n; j++) {
            const cEl = document.getElementById(`cost-${i}-${j}`);
            if (cEl) cEl.value = '';
        }
    }
    for (let j = 0; j < n; j++) {
        const dEl = document.getElementById(`demand-${j}`);
        if (dEl) dEl.value = '';
    }
    updateBalanceIndicator();
    saveStateToStorage();
    document.getElementById('solution-section').style.display = 'none';
}

function generateRandomProblem() {
    const m = parseInt(document.getElementById('input-m').value, 10) || 3;
    const n = parseInt(document.getElementById('input-n').value, 10) || 4;

    const supplies = [];
    let total = 0;
    for (let i = 0; i < m; i++) {
        const val = (Math.floor(Math.random() * 8) + 2) * 10;
        supplies.push(val);
        total += val;
    }

    const demands = new Array(n).fill(10);
    let remaining = total - n * 10;
    while (remaining > 0) {
        const idx = Math.floor(Math.random() * n);
        const chunk = Math.min(remaining, (Math.floor(Math.random() * 4) + 1) * 10);
        demands[idx] += chunk;
        remaining -= chunk;
    }
    if (remaining < 0) {
        supplies[0] += Math.abs(remaining);
    }

    for (let i = 0; i < m; i++) {
        const sEl = document.getElementById(`supply-${i}`);
        if (sEl) sEl.value = supplies[i];
        for (let j = 0; j < n; j++) {
            const cEl = document.getElementById(`cost-${i}-${j}`);
            if (cEl) cEl.value = Math.floor(Math.random() * 9) + 1;
        }
    }
    for (let j = 0; j < n; j++) {
        const dEl = document.getElementById(`demand-${j}`);
        if (dEl) dEl.value = demands[j];
    }

    updateBalanceIndicator();
    saveStateToStorage();
}

function updateBalanceIndicator() {
    const pill = document.getElementById('live-balance-pill');
    if (!pill) return;

    const m = parseInt(document.getElementById('input-m').value, 10) || 0;
    const n = parseInt(document.getElementById('input-n').value, 10) || 0;

    let sumA = 0;
    let sumB = 0;
    for (let i = 0; i < m; i++) {
        const v = parseFloat(document.getElementById(`supply-${i}`)?.value);
        if (!isNaN(v)) sumA += v;
    }
    for (let j = 0; j < n; j++) {
        const v = parseFloat(document.getElementById(`demand-${j}`)?.value);
        if (!isNaN(v)) sumB += v;
    }

    const rA = Math.round(sumA * 10000) / 10000;
    const rB = Math.round(sumB * 10000) / 10000;
    const balanced = Math.abs(rA - rB) < 1e-6;

    pill.className = `balance-pill ${balanced ? 'balanced' : 'unbalanced'}`;
    if (balanced) {
        pill.textContent = `Закрытая · ∑A = ${rA} = ∑B`;
    } else if (rA < rB) {
        pill.textContent = `Открытая (дефицит) · ∑A = ${rA} < ∑B = ${rB}`;
    } else {
        pill.textContent = `Открытая (избыток) · ∑A = ${rA} > ∑B = ${rB}`;
    }
}

function loadPreset(idx) {
    const p = PRESETS[idx];
    if (!p) return;

    document.getElementById('input-m').value = p.m;
    document.getElementById('input-n').value = p.n;
    renderInputMatrix(p.m, p.n, true);

    if (p.method) {
        document.getElementById('method-selector').value = p.method;
    }

    for (let i = 0; i < p.m; i++) {
        const el = document.getElementById(`supply-${i}`);
        if (el) el.value = p.supplies[i];
    }

    for (let j = 0; j < p.n; j++) {
        const el = document.getElementById(`demand-${j}`);
        if (el) el.value = p.demands[j];
    }

    for (let i = 0; i < p.m; i++) {
        for (let j = 0; j < p.n; j++) {
            const el = document.getElementById(`cost-${i}-${j}`);
            if (el) el.value = p.costs[i][j];
        }
    }

    updateBalanceIndicator();
    saveStateToStorage();
}

function readInputData() {
    const m = parseInt(document.getElementById('input-m').value, 10);
    const n = parseInt(document.getElementById('input-n').value, 10);
    const method = document.getElementById('method-selector').value;

    const supplies = [];
    for (let i = 0; i < m; i++) {
        const val = parseFloat(document.getElementById(`supply-${i}`).value);
        if (isNaN(val) || val <= 0) throw new Error(`Укажите положительный запас A${i+1}`);
        supplies.push(val);
    }

    const demands = [];
    for (let j = 0; j < n; j++) {
        const val = parseFloat(document.getElementById(`demand-${j}`).value);
        if (isNaN(val) || val <= 0) throw new Error(`Укажите положительную потребность B${j+1}`);
        demands.push(val);
    }

    const costs = [];
    for (let i = 0; i < m; i++) {
        const row = [];
        for (let j = 0; j < n; j++) {
            const val = parseFloat(document.getElementById(`cost-${i}-${j}`).value);
            if (isNaN(val) || val < 0) throw new Error(`Укажите тариф c(${i+1},${j+1}) ≥ 0`);
            row.push(val);
        }
        costs.push(row);
    }

    return { m, n, supplies, demands, costs, method };
}

function renderLatex(tex, isDisplay = true) {
    if (typeof katex !== 'undefined') {
        try {
            return katex.renderToString(tex, { displayMode: isDisplay, throwOnError: false });
        } catch (e) {
            console.error(e);
            return tex;
        }
    }
    return tex;
}

function setViewMode(mode) {
    viewMode = mode;
    document.getElementById('mode-all').classList.toggle('active', mode === 'all');
    document.getElementById('mode-step').classList.toggle('active', mode === 'step');
    renderSolutionSteps();
}

function solveAndRender(shouldScroll = true) {
    try {
        const data = readInputData();
        saveStateToStorage();
        const solver = new TransportationSolver(data.costs, data.supplies, data.demands, data.method);
        currentSteps = solver.solve();
        currentStepIndex = 0;

        document.getElementById('solution-section').style.display = 'flex';
        renderSolutionSteps();

        if (shouldScroll) {
            document.getElementById('solution-section').scrollIntoView({ behavior: 'smooth' });
        }
    } catch (err) {
        alert("Ошибка: " + err.message);
    }
}

function renderSolutionSteps() {
    if (!currentSteps.length) return;

    const container = document.getElementById('steps-display-container');
    const navPills = document.getElementById('step-nav-pills');
    const stepperBar = document.getElementById('stepper-bar');
    container.innerHTML = '';
    navPills.innerHTML = '';

    if (viewMode === 'step') {
        navPills.style.display = 'none';
        stepperBar.style.display = 'flex';
        document.getElementById('step-counter').textContent = `${currentStepIndex + 1} / ${currentSteps.length}`;
        document.getElementById('btn-prev-step').disabled = currentStepIndex === 0;
        document.getElementById('btn-next-step').disabled = currentStepIndex === currentSteps.length - 1;

        container.appendChild(buildStepCard(currentSteps[currentStepIndex], currentStepIndex));
    } else {
        stepperBar.style.display = 'none';
        navPills.style.display = 'flex';

        currentSteps.forEach((step, idx) => {
            const cardId = `step-card-${idx}`;
            const card = buildStepCard(step, idx);
            card.id = cardId;

            const pill = document.createElement('a');
            pill.className = 'nav-pill';
            pill.href = `#${cardId}`;

            if (step.type === 'balance') {
                pill.textContent = 'Условие';
            } else if (step.type === 'iteration') {
                pill.textContent = step.title;
            } else if (step.type === 'final_answer') {
                pill.textContent = 'Ответ';
                pill.classList.add('is-answer');
            }

            navPills.appendChild(pill);
            container.appendChild(card);
        });
    }
}

function buildStepCard(step, idx) {
    const card = document.createElement('div');
    card.className = 'math-step-card';

    if (step.type === 'balance') {
        card.innerHTML = renderBalanceCard(step);
    } else if (step.type === 'iteration') {
        card.innerHTML = renderIterationCard(step);
    } else if (step.type === 'final_answer') {
        card.classList.add('is-answer-card');
        card.innerHTML = renderFinalAnswerCard(step);
        bindCopyButtons(card, step);
    }

    return card;
}

function copyTextToClipboard(text, btn) {
    const markCopied = () => {
        const orig = btn.textContent;
        btn.textContent = 'Скопировано!';
        btn.classList.add('btn-copied');
        setTimeout(() => {
            btn.textContent = orig;
            btn.classList.remove('btn-copied');
        }, 1600);
    };

    if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(markCopied).catch(() => {
            fallbackCopy(text, markCopied);
        });
    } else {
        fallbackCopy(text, markCopied);
    }
}

function fallbackCopy(text, onDone) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    try {
        document.execCommand('copy');
        onDone();
    } catch (e) {}
    document.body.removeChild(ta);
}

function bindCopyButtons(card, step) {
    const btnText = card.querySelector('.btn-copy-text');
    const btnLatex = card.querySelector('.btn-copy-latex');

    if (btnText) {
        btnText.addEventListener('click', () => {
            const plain = step.finalShipments
                .map(s => `x(${s.i + 1},${s.j + 1}) = ${s.amount}`)
                .join('; ') + `\nF_min = ${step.finalF}`;
            copyTextToClipboard(plain, btnText);
        });
    }

    if (btnLatex) {
        btnLatex.addEventListener('click', () => {
            const shipmentsLatex = step.finalShipments.map(s => s.latexVar).join('; \\quad ');
            const latex = `$$${shipmentsLatex}$$\n$$F_{\\min} = ${step.finalF}$$`;
            copyTextToClipboard(latex, btnLatex);
        });
    }
}

function renderBalanceCard(step) {
    const suppliesText = step.supplies.map((s, i) => `A_{${i+1}} = ${s}`).join(', ') + ` \\text{ (сумма = ${step.sumA})}`;
    const demandsText = step.demands.map((d, j) => `B_{${j+1}} = ${d}`).join(', ') + ` \\text{ (сумма = ${step.sumB})}`;

    const matrixRows = step.costs.map(row => row.join(' & ')).join(' \\\\ ');
    const matrixLatex = `C = \\begin{pmatrix} ${matrixRows} \\end{pmatrix}`;

    const methodName = (step.initialMethod === 'northwest')
        ? 'методом северо-западного угла'
        : 'методом минимального элемента';

    let dummyNotice = '';
    if (step.dummyRow !== null) {
        const dummyTex = `\\text{Задача открытая (дефицит запасов: } \\sum A_i < \\sum B_j \\text{). Добавлен фиктивный поставщик } A_{${step.dummyRow + 1}} = ${step.supplies[step.dummyRow]} \\text{ с нулевыми тарифами } c_{${step.dummyRow + 1}, j} = 0.`;
        dummyNotice = `<div class="task-balance-notice">${renderLatex(dummyTex, false)}</div>`;
    } else if (step.dummyCol !== null) {
        const dummyTex = `\\text{Задача открытая (избыток запасов: } \\sum A_i > \\sum B_j \\text{). Добавлен фиктивный потребитель } B_{${step.dummyCol + 1}} = ${step.demands[step.dummyCol]} \\text{ с нулевыми тарифами } c_{i, ${step.dummyCol + 1}} = 0.`;
        dummyNotice = `<div class="task-balance-notice">${renderLatex(dummyTex, false)}</div>`;
    }

    const isClosed = step.dummyRow === null && step.dummyCol === null;
    const taskBadge = isClosed
        ? `<span class="step-status-tag optimal">Закрытая задача</span>`
        : `<span class="step-status-tag open-task">Открытая задача</span>`;

    return `
        <div class="step-header-row">
            <div class="step-header-text">Исходная задача</div>
            ${taskBadge}
        </div>
        <ul class="task-bullet-list">
            <li>Запасы поставщиков: ${renderLatex(suppliesText, false)}.</li>
            <li>Потребности потребителей: ${renderLatex(demandsText, false)}.</li>
            <li>Матрица тарифов:</li>
        </ul>
        <div class="katex-display-wrapper">
            ${renderLatex(matrixLatex, true)}
        </div>
        <div style="font-size: 14.5px; color: var(--text-secondary);">
            (Начальный опорный план построен ${methodName}).
        </div>
        ${dummyNotice}
    `;
}

function renderIterationCard(step) {
    const cycleMap = {};
    if (step.cycle) {
        step.cycle.forEach(pt => {
            cycleMap[`${pt.i},${pt.j}`] = pt.sign;
        });
    }

    let tableHtml = `<div class="latex-table-container"><table class="latex-transport-table"><thead><tr><th></th>`;
    for (let j = 0; j < step.n; j++) {
        tableHtml += `<th class="col-demand">${step.demands[j]}</th>`;
    }
    tableHtml += `</tr></thead><tbody>`;

    for (let i = 0; i < step.m; i++) {
        tableHtml += `<tr><th class="row-supply">${step.supplies[i]}</th>`;
        for (let j = 0; j < step.n; j++) {
            const isB = step.isBasic[i][j];
            const xVal = step.X[i][j];
            const cost = step.costs[i][j];
            const cycleSign = cycleMap[`${i},${j}`];

            let cellInner = '';

            if (isB) {
                let signStr = '';
                if (cycleSign) {
                    const signClass = (cycleSign === '+') ? 'sign-mark-plus' : 'sign-mark-minus';
                    signStr = ` <span class="${signClass}">(${cycleSign})</span>`;
                }
                cellInner = `<span class="math-cell-basic">${xVal}<sup>${cost}</sup></span>${signStr}`;
            } else {
                if (cycleSign === '+') {
                    cellInner = `<span class="math-cell-entering"><sup>${cost}</sup> <span class="sign-mark-plus">(+)</span></span>`;
                } else {
                    cellInner = `<span class="math-cell-free">${cost}</span>`;
                }
            }

            tableHtml += `<td><div class="math-cell-content">${cellInner}</div></td>`;
        }
        tableHtml += `</tr>`;
    }
    tableHtml += `</tbody></table></div>`;

    const fTermsLatex = step.fTerms.map(t => `${t.x}^{${t.c}}`).join(' + ');
    const fLatex = `F = ${fTermsLatex} = ${step.F}`;

    const eqCases = step.eqLatexList.join(' \\\\ ');
    const uAligned = step.u.map((val, idx) => `u_{${idx+1}} &= ${val}`).join(' \\\\ ');
    const vAligned = step.v.map((val, idx) => `v_{${idx+1}} &= ${val}`).join(' \\\\ ');

    const potentialsLatex = `
        \\begin{cases}
        ${eqCases}
        \\end{cases}
        \\qquad
        \\begin{aligned}
        ${uAligned}
        \\end{aligned}
        \\qquad
        \\begin{aligned}
        ${vAligned}
        \\end{aligned}
    `;

    const deltasLatexRows = step.deltaList.map(d => {
        const uPart = (d.u < 0) ? `(${d.u})` : `${d.u}`;
        const vPart = (d.v < 0) ? `(${d.v})` : `${d.v}`;
        return `\\Delta_{${d.i+1}${d.j+1}} = ${d.c} - (${uPart} + ${vPart}) = ${d.delta}`;
    }).join(' \\\\ ');

    const deltasLatex = `\\begin{aligned} ${deltasLatexRows} \\end{aligned}`;

    const statusBadge = step.isOptimal
        ? `<span class="step-status-tag optimal">Оптимальный план</span>`
        : `<span class="step-status-tag">Пересчёт цикла</span>`;

    return `
        <div class="step-header-row">
            <div class="step-header-text">${step.title}</div>
            ${statusBadge}
        </div>
        ${tableHtml}
        
        <div class="katex-display-wrapper">
            ${renderLatex(fLatex, true)}
        </div>

        <div class="potentials-latex-row">
            ${renderLatex(potentialsLatex, true)}
        </div>

        <div class="evaluations-latex-block">
            ${renderLatex(deltasLatex, true)}
        </div>
    `;
}

function renderFinalAnswerCard(step) {
    const shipmentsLatex = step.finalShipments.map(s => s.latexVar).join('; \\quad ');
    const finalAnswerLatex = `${shipmentsLatex}`;
    const fMinLatex = `F_{\\min} = ${step.finalF}`;

    return `
        <div class="step-header-row">
            <div class="answer-title">Ответ:</div>
            <div class="copy-actions">
                <button type="button" class="btn btn-secondary btn-xs btn-copy-text">Копировать ответ</button>
                <button type="button" class="btn btn-ghost btn-xs btn-copy-latex">Копировать LaTeX</button>
            </div>
        </div>
        <div class="answer-latex-row">
            ${renderLatex(finalAnswerLatex, true)}
        </div>
        <div class="answer-latex-row answer-fmin">
            ${renderLatex(fMinLatex, true)}
        </div>
    `;
}
