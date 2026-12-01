const PRESETS = [
    {
        name: "Пример 1: Классическая задача (3×4)",
        m: 3, n: 4,
        method: "northwest",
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

let currentSteps = [];

document.addEventListener('DOMContentLoaded', () => {
    initPresetDropdown();
    renderInputMatrix(3, 4);
    loadPreset(0);
    solveAndRender();

    document.getElementById('btn-generate-grid').addEventListener('click', () => {
        const m = parseInt(document.getElementById('input-m').value) || 3;
        const n = parseInt(document.getElementById('input-n').value) || 4;
        renderInputMatrix(m, n);
    });

    document.getElementById('preset-selector').addEventListener('change', (e) => {
        const idx = parseInt(e.target.value);
        if (!isNaN(idx)) loadPreset(idx);
    });

    document.getElementById('btn-fill-example').addEventListener('click', () => {
        const idx = parseInt(document.getElementById('preset-selector').value) || 0;
        loadPreset(idx);
    });

    document.getElementById('btn-solve').addEventListener('click', () => {
        solveAndRender();
    });
});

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

function renderInputMatrix(m, n) {
    m = Math.max(1, Math.min(8, m));
    n = Math.max(1, Math.min(8, n));
    document.getElementById('input-m').value = m;
    document.getElementById('input-n').value = n;

    const table = document.getElementById('input-matrix-table');
    table.innerHTML = '';

    const headerRow = document.createElement('tr');
    const cornerTh = document.createElement('th');
    cornerTh.innerHTML = 'A \\ B';
    headerRow.appendChild(cornerTh);

    for (let j = 0; j < n; j++) {
        const th = document.createElement('th');
        th.innerHTML = `B<sub>${j+1}</sub><br><input type="number" step="any" min="0" id="demand-${j}" placeholder="B${j+1}">`;
        headerRow.appendChild(th);
    }
    table.appendChild(headerRow);

    for (let i = 0; i < m; i++) {
        const tr = document.createElement('tr');
        const th = document.createElement('th');
        th.innerHTML = `A<sub>${i+1}</sub> <input type="number" step="any" min="0" id="supply-${i}" placeholder="A${i+1}">`;
        tr.appendChild(th);

        for (let j = 0; j < n; j++) {
            const td = document.createElement('td');
            td.innerHTML = `<input type="number" step="any" min="0" id="cost-${i}-${j}" placeholder="c${i+1}${j+1}">`;
            tr.appendChild(td);
        }
        table.appendChild(tr);
    }
}

function loadPreset(idx) {
    const p = PRESETS[idx];
    if (!p) return;

    renderInputMatrix(p.m, p.n);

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
}

function readInputData() {
    const m = parseInt(document.getElementById('input-m').value);
    const n = parseInt(document.getElementById('input-n').value);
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

function solveAndRender() {
    try {
        const data = readInputData();
        const solver = new TransportationSolver(data.costs, data.supplies, data.demands, data.method);
        currentSteps = solver.solve();

        const container = document.getElementById('steps-display-container');
        container.innerHTML = '';
        document.getElementById('solution-section').style.display = 'block';

        currentSteps.forEach((step, idx) => {
            const card = document.createElement('div');
            card.className = 'math-step-card';

            if (step.type === 'balance') {
                card.innerHTML = renderBalanceCard(step);
            } else if (step.type === 'iteration') {
                card.innerHTML = renderIterationCard(step);
            } else if (step.type === 'final_answer') {
                card.innerHTML = renderFinalAnswerCard(step);
            }

            container.appendChild(card);
        });

        document.getElementById('solution-section').scrollIntoView({ behavior: 'smooth' });
    } catch (err) {
        alert("Ошибка: " + err.message);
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

    return `
        <div class="step-header-text">Исходная задача</div>
        <ul class="task-bullet-list">
            <li>Запасы поставщиков: ${renderLatex(suppliesText, false)}.</li>
            <li>Потребности потребителей: ${renderLatex(demandsText, false)}.</li>
            <li>Матрица тарифов:</li>
        </ul>
        <div class="katex-display-wrapper">
            ${renderLatex(matrixLatex, true)}
        </div>
        <div style="font-size: 15px; color: var(--text-secondary); margin-top: -6px;">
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

    return `
        <div class="step-header-text">${step.title}</div>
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
        <div class="answer-title">Ответ:</div>
        <div class="answer-latex-row">
            ${renderLatex(finalAnswerLatex, true)}
        </div>
        <div class="answer-latex-row" style="font-weight: 700; color: #4ade80;">
            ${renderLatex(fMinLatex, true)}
        </div>
    `;
}
