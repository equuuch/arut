class TransportationSolver {
    constructor(costs, supplies, demands, initialMethod = 'min_cost') {
        this.originalCosts = costs.map(row => [...row]);
        this.originalSupplies = [...supplies];
        this.originalDemands = [...demands];
        this.initialMethod = initialMethod;
        
        this.m = supplies.length;
        this.n = demands.length;
        this.steps = [];
        this.eps = 1e-7;
    }

    round(val, decimals = 4) {
        if (Math.abs(val) < this.eps) return 0;
        const factor = Math.pow(10, decimals);
        return Math.round((val + Number.EPSILON) * factor) / factor;
    }

    solve() {
        this.steps = [];

        const sumA = this.originalSupplies.reduce((a, b) => a + b, 0);
        const sumB = this.originalDemands.reduce((a, b) => a + b, 0);
        const diff = this.round(sumA - sumB);

        let m = this.m;
        let n = this.n;
        let A = [...this.originalSupplies];
        let B = [...this.originalDemands];
        let C = this.originalCosts.map(row => [...row]);

        let dummyRow = null;
        let dummyCol = null;
        let balanceStatus = "закрытая";

        if (diff < -this.eps) {
            const needed = this.round(sumB - sumA);
            balanceStatus = `открытая (дефицит запасов: \\sum A_i < \\sum B_j). Добавлен фиктивный поставщик A_{${m+1}} = ${needed} с нулевыми тарифами.`;
            dummyRow = m;
            A.push(needed);
            const zeroRow = new Array(n).fill(0);
            C.push(zeroRow);
            m++;
        } else if (diff > this.eps) {
            const excess = diff;
            balanceStatus = `открытая (избыток запасов: \\sum A_i > \\sum B_j). Добавлен фиктивный потребитель B_{${n+1}} = ${excess} с нулевыми тарифами.`;
            dummyCol = n;
            B.push(excess);
            for (let i = 0; i < m; i++) {
                C[i].push(0);
            }
            n++;
        } else {
            balanceStatus = `закрытая (\\sum A_i = \\sum B_j = ${sumA}). Балансировка не требуется.`;
        }

        this.steps.push({
            type: "balance",
            title: "Исходная задача",
            sumA,
            sumB,
            diff,
            balanceStatus,
            m,
            n,
            supplies: [...A],
            demands: [...B],
            costs: C.map(r => [...r]),
            dummyRow,
            dummyCol,
            initialMethod: this.initialMethod
        });

        const remA = [...A];
        const remB = [...B];
        const isBasic = Array.from({ length: m }, () => Array(n).fill(false));
        const X = Array.from({ length: m }, () => Array(n).fill(0));
        const allocationHistory = [];

        if (this.initialMethod === 'northwest') {
            let i = 0;
            let j = 0;
            while (i < m && j < n) {
                const alloc = Math.min(remA[i], remB[j]);
                X[i][j] = this.round(alloc);
                isBasic[i][j] = true;
                remA[i] = this.round(remA[i] - alloc);
                remB[j] = this.round(remB[j] - alloc);

                allocationHistory.push({
                    i, j, cost: C[i][j], alloc,
                    remAi: remA[i], remBj: remB[j]
                });

                if (remA[i] <= this.eps && remB[j] <= this.eps) {
                    if (i + 1 < m) {
                        i++;
                    } else {
                        j++;
                    }
                } else if (remA[i] <= this.eps) {
                    i++;
                } else {
                    j++;
                }
            }
        } else {
            const rowClosed = Array(m).fill(false);
            const colClosed = Array(n).fill(false);

            while (true) {
                let minC = Infinity;
                let bestI = -1;
                let bestJ = -1;
                let maxAlloc = -1;

                for (let i = 0; i < m; i++) {
                    if (rowClosed[i]) continue;
                    for (let j = 0; j < n; j++) {
                        if (colClosed[j]) continue;
                        const c = C[i][j];
                        const alloc = Math.min(remA[i], remB[j]);
                        if (c < minC - this.eps) {
                            minC = c;
                            bestI = i;
                            bestJ = j;
                            maxAlloc = alloc;
                        } else if (Math.abs(c - minC) < this.eps) {
                            if (alloc > maxAlloc + this.eps) {
                                bestI = i;
                                bestJ = j;
                                maxAlloc = alloc;
                            }
                        }
                    }
                }

                if (bestI === -1 || bestJ === -1) break;

                const i = bestI;
                const j = bestJ;
                const alloc = Math.min(remA[i], remB[j]);
                X[i][j] = this.round(alloc);
                isBasic[i][j] = true;
                remA[i] = this.round(remA[i] - alloc);
                remB[j] = this.round(remB[j] - alloc);

                allocationHistory.push({
                    i, j, cost: C[i][j], alloc,
                    remAi: remA[i], remBj: remB[j]
                });

                const aZero = (remA[i] <= this.eps);
                const bZero = (remB[j] <= this.eps);

                if (aZero && bZero) {
                    const openRows = rowClosed.filter(c => !c).length;
                    if (openRows > 1) {
                        rowClosed[i] = true;
                    } else {
                        colClosed[j] = true;
                    }
                } else if (aZero) {
                    rowClosed[i] = true;
                } else if (bZero) {
                    colClosed[j] = true;
                }
            }
        }

        const targetBasisCount = m + n - 1;
        let currentBasisCount = 0;
        for (let i = 0; i < m; i++) {
            for (let j = 0; j < n; j++) {
                if (isBasic[i][j]) currentBasisCount++;
            }
        }

        const addedZeros = [];
        let degeneracyMessage = "";

        if (currentBasisCount < targetBasisCount) {
            degeneracyMessage = `Число базисных клеток (${currentBasisCount}) меньше необходимого m + n - 1 = ${targetBasisCount}. Добавлены базисные нули в ацикличные ячейки.`;
            const candidates = [];
            for (let i = 0; i < m; i++) {
                for (let j = 0; j < n; j++) {
                    if (!isBasic[i][j]) {
                        candidates.push({ i, j, cost: C[i][j] });
                    }
                }
            }
            candidates.sort((a, b) => a.cost - b.cost);

            for (const cand of candidates) {
                if (currentBasisCount >= targetBasisCount) break;
                isBasic[cand.i][cand.j] = true;
                const cycle = this.findCycle(isBasic, cand.i, cand.j, m, n);
                if (cycle !== null) {
                    isBasic[cand.i][cand.j] = false;
                } else {
                    X[cand.i][cand.j] = 0;
                    currentBasisCount++;
                    addedZeros.push({ i: cand.i, j: cand.j, cost: cand.cost });
                }
            }
        } else {
            degeneracyMessage = `Число базисных клеток (${currentBasisCount}) строго равно m + n - 1 = ${targetBasisCount}. План невырожденный.`;
        }

        let iteration = 1;
        const maxIterations = 50;

        while (iteration <= maxIterations) {
            let F = 0;
            const fTerms = [];
            for (let i = 0; i < m; i++) {
                for (let j = 0; j < n; j++) {
                    if (isBasic[i][j]) {
                        const term = X[i][j] * C[i][j];
                        F += term;
                        fTerms.push({
                            i, j,
                            x: X[i][j],
                            c: C[i][j],
                            val: this.round(term)
                        });
                    }
                }
            }
            F = this.round(F);

            const { u, v, equations, eqLatexList } = this.calculatePotentials(isBasic, C, m, n);

            const deltas = Array.from({ length: m }, () => Array(n).fill(null));
            const deltaList = [];
            let minDelta = 0;
            let enteringCell = null;
            let hasZeroFreeDelta = false;

            for (let i = 0; i < m; i++) {
                for (let j = 0; j < n; j++) {
                    if (!isBasic[i][j]) {
                        const ui = u[i];
                        const vj = v[j];
                        const delta = this.round(C[i][j] - (ui + vj));
                        deltas[i][j] = delta;
                        deltaList.push({
                            i, j,
                            c: C[i][j],
                            u: ui,
                            v: vj,
                            delta
                        });

                        if (Math.abs(delta) < this.eps) {
                            hasZeroFreeDelta = true;
                        }

                        if (delta < minDelta - this.eps) {
                            minDelta = delta;
                            enteringCell = { i, j, delta };
                        }
                    }
                }
            }

            if (minDelta >= -this.eps) {
                this.steps.push({
                    type: "iteration",
                    iterationIndex: iteration,
                    isOptimal: true,
                    hasAlternativeOptima: hasZeroFreeDelta,
                    title: `Таблица ${iteration}`,
                    m, n,
                    supplies: [...A],
                    demands: [...B],
                    costs: C.map(r => [...r]),
                    X: X.map(r => [...r]),
                    isBasic: isBasic.map(r => [...r]),
                    u: [...u],
                    v: [...v],
                    equations,
                    eqLatexList,
                    deltas,
                    deltaList,
                    F,
                    fTerms,
                    dummyRow,
                    dummyCol
                });
                break;
            }

            const cycle = this.findCycle(isBasic, enteringCell.i, enteringCell.j, m, n);
            if (!cycle || cycle.length < 4) {
                throw new Error(`Не удалось построить ортогональный цикл для клетки (${enteringCell.i + 1}, ${enteringCell.j + 1}).`);
            }

            const cycleWithSigns = cycle.map((pt, idx) => ({
                ...pt,
                sign: (idx % 2 === 0) ? '+' : '-',
                x: X[pt.i][pt.j],
                c: C[pt.i][pt.j]
            }));

            let theta = Infinity;
            let leavingCellCandidate = null;

            for (const pt of cycleWithSigns) {
                if (pt.sign === '-') {
                    if (pt.x < theta - this.eps) {
                        theta = pt.x;
                        leavingCellCandidate = { i: pt.i, j: pt.j };
                    }
                }
            }
            theta = this.round(theta);

            this.steps.push({
                type: "iteration",
                iterationIndex: iteration,
                isOptimal: false,
                hasAlternativeOptima: false,
                title: `Таблица ${iteration}`,
                m, n,
                supplies: [...A],
                demands: [...B],
                costs: C.map(r => [...r]),
                X: X.map(r => [...r]),
                isBasic: isBasic.map(r => [...r]),
                u: [...u],
                v: [...v],
                equations,
                eqLatexList,
                deltas,
                deltaList,
                F,
                fTerms,
                enteringCell,
                cycle: cycleWithSigns,
                theta,
                leavingCellCandidate,
                dummyRow,
                dummyCol
            });

            isBasic[enteringCell.i][enteringCell.j] = true;

            for (const pt of cycleWithSigns) {
                if (pt.sign === '+') {
                    X[pt.i][pt.j] = this.round(X[pt.i][pt.j] + theta);
                } else {
                    X[pt.i][pt.j] = this.round(X[pt.i][pt.j] - theta);
                }
            }

            let removedOne = false;
            for (const pt of cycleWithSigns) {
                if (pt.sign === '-') {
                    if (Math.abs(X[pt.i][pt.j]) < this.eps && !removedOne) {
                        isBasic[pt.i][pt.j] = false;
                        removedOne = true;
                    }
                }
            }

            iteration++;
        }

        const finalShipments = [];
        let finalF = 0;
        for (let i = 0; i < m; i++) {
            for (let j = 0; j < n; j++) {
                if (isBasic[i][j] && X[i][j] > this.eps) {
                    const isDummy = (i === dummyRow || j === dummyCol);
                    finalShipments.push({
                        i, j,
                        from: `A_{${i+1}}`,
                        to: `B_{${j+1}}`,
                        latexVar: `x_{${i+1},${j+1}} = ${X[i][j]}`,
                        amount: X[i][j],
                        cost: C[i][j],
                        subtotal: this.round(X[i][j] * C[i][j]),
                        isDummy
                    });
                    finalF += X[i][j] * C[i][j];
                }
            }
        }
        finalF = this.round(finalF);

        this.steps.push({
            type: "final_answer",
            title: "Ответ",
            finalShipments,
            finalF,
            iterationsCount: iteration,
            dummyRow,
            dummyCol
        });

        return this.steps;
    }

    calculatePotentials(isBasic, C, m, n) {
        const u = Array(m).fill(null);
        const v = Array(n).fill(null);
        const equations = [];
        const eqLatexList = [];

        u[0] = 0;

        const queue = [{ type: 'row', index: 0 }];
        const visitedRows = Array(m).fill(false);
        const visitedCols = Array(n).fill(false);
        visitedRows[0] = true;

        while (queue.length > 0) {
            const curr = queue.shift();

            if (curr.type === 'row') {
                const i = curr.index;
                const ui = u[i];
                for (let j = 0; j < n; j++) {
                    if (isBasic[i][j] && v[j] === null) {
                        v[j] = this.round(C[i][j] - ui);
                        visitedCols[j] = true;
                        queue.push({ type: 'col', index: j });
                    }
                }
            } else {
                const j = curr.index;
                const vj = v[j];
                for (let i = 0; i < m; i++) {
                    if (isBasic[i][j] && u[i] === null) {
                        u[i] = this.round(C[i][j] - vj);
                        visitedRows[i] = true;
                        queue.push({ type: 'row', index: i });
                    }
                }
            }
        }

        for (let i = 0; i < m; i++) {
            if (u[i] === null) {
                u[i] = 0;
                const q = [{ type: 'row', index: i }];
                while (q.length > 0) {
                    const cNode = q.shift();
                    if (cNode.type === 'row') {
                        const r = cNode.index;
                        for (let col = 0; col < n; col++) {
                            if (isBasic[r][col] && v[col] === null) {
                                v[col] = this.round(C[r][col] - u[r]);
                                q.push({ type: 'col', index: col });
                            }
                        }
                    } else {
                        const cl = cNode.index;
                        for (let row = 0; row < m; row++) {
                            if (isBasic[row][cl] && u[row] === null) {
                                u[row] = this.round(C[row][cl] - v[cl]);
                                q.push({ type: 'row', index: row });
                            }
                        }
                    }
                }
            }
        }

        for (let i = 0; i < m; i++) {
            for (let j = 0; j < n; j++) {
                if (isBasic[i][j]) {
                    eqLatexList.push(`u_{${i+1}} + v_{${j+1}} = ${C[i][j]}`);
                }
            }
        }

        return { u, v, equations, eqLatexList };
    }

    findCycle(isBasic, startI, startJ, m, n) {
        const path = [{ i: startI, j: startJ }];

        const dfs = (currI, currJ, lastDir) => {
            if (path.length >= 4) {
                if (lastDir === 'V' && currI === startI && currJ !== startJ) {
                    return true;
                }
                if (lastDir === 'H' && currJ === startJ && currI !== startI) {
                    return true;
                }
            }

            const nextDir = (lastDir === 'H') ? 'V' : (lastDir === 'V') ? 'H' : 'ANY';

            if (nextDir === 'H' || nextDir === 'ANY') {
                for (let nextJ = 0; nextJ < n; nextJ++) {
                    if (nextJ === currJ) continue;
                    if (isBasic[currI][nextJ] && !path.some(p => p.i === currI && p.j === nextJ)) {
                        path.push({ i: currI, j: nextJ });
                        if (dfs(currI, nextJ, 'H')) return true;
                        path.pop();
                    }
                }
            }

            if (nextDir === 'V' || nextDir === 'ANY') {
                for (let nextI = 0; nextI < m; nextI++) {
                    if (nextI === currI) continue;
                    if (isBasic[nextI][currJ] && !path.some(p => p.i === nextI && p.j === currJ)) {
                        path.push({ i: nextI, j: currJ });
                        if (dfs(nextI, currJ, 'V')) return true;
                        path.pop();
                    }
                }
            }

            return false;
        };

        if (dfs(startI, startJ, 'ANY')) {
            return [...path];
        }

        return null;
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { TransportationSolver };
}
