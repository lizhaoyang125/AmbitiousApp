// Read-only viewer for the output of tools/ShopTrial.mjs. No game or browser storage access.
(() => {
    const data = window.shopTrial;
    const root = document.getElementById('trial');
    if (!root || !data) return;
    const el = id => document.getElementById(id);
    let sample = 'averages', pace = 'normal';
    const round = (v, digits) => (Math.round((v + 1e-9) * (10 ** digits)) / (10 ** digits)).toFixed(digits);
    const count = v => round(v, sample === 'reference' ? 0 : 1);
    const cash = v => (v < 0 ? '−' : '') + '¥' + round(Math.abs(v), sample === 'reference' ? 0 : 2);
    const profit = v => '<b class="' + (v < 0 ? 'trial-loss' : 'trial-gain') + '">' + cash(v) + '</b>';
    const receipt = (label, key) => sample === 'reference'
        ? '<a href="shop-trial-' + key + '.png" target="_blank" rel="noopener">' + label + ' ↗</a>' : label;
    const main = { idle: '完全不补', lean: '缺货才补', active: '提前备货' };
    function render() {
        const rows = data[sample];
        const total = (key, metric) => rows[key].reduce((n, day) => n + day[metric], 0);
        el('trial-summary').innerHTML = Object.entries(main).map(([key, label]) =>
            '<article><h3>' + label + '</h3><div>' + profit(total(key, 'profit')) + '</div>'
            + '<p>漏单 ' + count(total(key, 'missed')) + '　手动补货 ' + count(total(key, 'manual')) + ' 次</p>'
            + '<p>进货 ' + count(total(key, 'orders')) + ' 笔　期末库存 ' + cash(rows[key][2].stockValue) + '</p></article>'
        ).join('');
        el('trial-daily').innerHTML = Object.entries(main).map(([key, label]) =>
            rows[key].map((r, i) => '<tr>' + (i ? '' : '<th rowspan="3" scope="rowgroup">' + receipt(label, key) + '</th>')
                + '<th scope="row">' + r.day + '</th><td>' + cash(r.cash) + '</td><td>' + profit(r.profit)
                + '</td><td>' + count(r.sold) + '</td><td>' + count(r.missed) + '</td><td>' + count(r.manual)
                + '</td><td>' + cash(r.spending) + '</td></tr>').join('')
        ).join('');
        const skip = pace === 'skip';
        const keys = skip ? ['skip', 'skipShelves', 'skipClerk'] : ['active', 'shelves', 'clerk'];
        const labels = ['不投资', '扩容', '理货员'];
        el('trial-investment').innerHTML = keys.map((key, i) => {
            const r = rows[key][2];
            return '<tr><th scope="row">' + receipt(labels[i], key) + '</th><td>' + cash(r.readyCash)
                + '</td><td>' + cash(r.cash) + '</td><td>' + profit(r.profit) + '</td><td>' + count(r.missed)
                + '</td><td>' + count(r.manual) + '</td><td>' + count(r.auto) + '</td></tr>';
        }).join('');
        const [base, shelves, clerk] = keys.map(k => rows[k][2]);
        el('trial-explain').textContent = skip
            ? '备好货后直接快进，扩容比不投资多赚 ' + cash(shelves.profit - base.profit)
                + '。理货员在快进期间继续工作，扣除工资后比不投资多赚 ' + cash(clerk.profit - base.profit) + '。'
            : '及时补货时，扩容节省 ' + count(base.manual - shelves.manual) + ' 次手动补货，经营利润不变。'
                + '理货员省下全部手动补货，仍需玩家进货，工资使利润减少 ' + cash(base.profit - clerk.profit) + '。';
        el('trial-note').textContent = sample === 'reference'
            ? '固定第 42 组客流。点表内方案名称可看第 3 天的 Cocos 预览小票。'
            : '200 组客流的算术平均值，合计按未取整数据计算。库存按进价计。';
    }
    for (const btn of root.querySelectorAll('[data-trial]')) {
        btn.onclick = () => {
            const group = btn.parentElement;
            for (const option of group.querySelectorAll('button')) option.setAttribute('aria-pressed', String(option === btn));
            if (group.id === 'trial-samples') sample = btn.dataset.trial;
            else pace = btn.dataset.trial;
            render();
        };
    }
    render();
})();
