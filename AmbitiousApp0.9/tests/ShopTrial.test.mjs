import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { expansionCost, dailyWage, skus } from '../assets/ShopState.ts';
import { traffic, runTrial, scenarios, study, render } from '../tools/ShopTrial.mjs';

const queue = traffic(42);

test('same visitors across every strategy, including sold-out and removed products', () => {
    assert.deepEqual(traffic(42), queue);
    assert.notDeepEqual(traffic(43)[0], queue[0]);
    assert.deepEqual(traffic(43)[1], queue[1]);
    assert.equal(queue[0][0].sku, 'cola');
    assert.deepEqual(new Set(queue[0].slice(0, 4).map(v => v.sku)), new Set(skus));
    for (const key of Object.keys(scenarios)) {
        const days = runTrial(queue, key, true);
        assert.equal(days.length, 3);
        days.forEach(({ report }, i) => {
            assert.equal(report.openingCash, i ? days[i - 1].cash : 1000);
            assert.equal(report.sold + report.missed, 50);
            for (const line of report.items) {
                assert.equal(line.sold + line.missed, queue[i].filter(v => v.sku === line.sku).length);
            }
        });
    }
});

test('separate cash, operating profit and stock, including the sports day tradeoff', () => {
    const idle = runTrial(queue, 'idle');
    assert.deepEqual(idle.map(d => [d.cash, d.profit]), [[1034, -32], [954, -80], [874, -80]]);
    assert.ok(idle.every(d => !d.orders && !d.manual && !d.auto));
    const lean = runTrial(queue, 'lean');
    assert.ok(lean.every(d => d.missed === 0));
    const active = runTrial(queue, 'active');
    const keep = runTrial(queue, 'keep');
    assert.deepEqual([active[1].missed, active[1].profit, keep[1].profit], [2, -2, 2]);
    assert.equal(lean[2].cash + lean[2].stockValue - active[2].cash - active[2].stockValue, 4);
});

test('investment outcomes distinguish player attention from fast-forward', () => {
    const d3 = key => runTrial(queue, key)[2];
    const manual = d3('active'), expanded = d3('shelves'), clerk = d3('clerk');
    assert.equal(expanded.cash, manual.cash - expansionCost);
    assert.equal(expanded.profit, manual.profit);
    assert.ok(expanded.manual < manual.manual);
    assert.equal(clerk.manual, 0);
    assert.equal(clerk.profit, manual.profit - dailyWage);
    assert.ok(d3('skipShelves').missed < d3('skip').missed);
    assert.ok(d3('skipClerk').profit > d3('skipShelves').profit);
});

test('published B04 figures match 200 paired runs and both upgrades leave a cash reserve', () => {
    const data = study();
    assert.equal(data.samples, 200);
    assert.ok(data.minCash.shelves > data.costs.dailyRent);
    assert.ok(data.minCash.clerk > data.costs.dailyRent);
    const saved = readFileSync(new URL('../spec/shop-trial-data.js', import.meta.url), 'utf8');
    assert.ok(saved.replaceAll('\r\n', '\n') === render(data), 'Refresh via node tools/ShopTrial.mjs --write');
});
