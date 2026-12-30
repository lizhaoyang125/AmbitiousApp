// Run from the project root with Node 25. Pass --write to refresh the local plan's figures.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { ShopHours } from '../assets/ShopHours.ts';
import { ShopState, requestFor, skus, products, lowStock, dailyRent, dailyWage, expansionCost } from '../assets/ShopState.ts';

export function traffic(seed, length = 3) {
    // One random stream per three-day queue, independent of purchases and lost sales.
    let state = seed;
    function random() {
        state = (Math.imul(1664525, state) + 1013904223) >>> 0;
        return state / 4294967296;
    }
    return Array.from({length}, (_, i) => i + 1).map(day => {
        const introductions = day === 1 ? skus.filter(s => s !== 'cola') : [];
        const hours = new ShopHours(day);
        const visits = [];
        while (!hours.ended) {
            const end = hours.waveEndCount;
            while (visits.length < end) {
                const roll = day === 2 ? null : random();
                const sku = requestFor(day, visits.length, introductions, () => roll);
                visits.push({ sku, roll });
            }
            hours.skip();
        }
        return visits;
    });
}

export const scenarios = {
    idle: {}, lean: {}, active: { proactive: true, swap: true },
    keep: { proactive: true },
    shelves: { proactive: true, swap: true, upgrade: 'shelves' },
    clerk: { proactive: true, swap: true, upgrade: 'clerk' },
    skip: { proactive: true, swap: true, skip: true },
    skipShelves: { proactive: true, swap: true, upgrade: 'shelves', skip: true },
    skipClerk: { proactive: true, swap: true, upgrade: 'clerk', skip: true },
};

const units = (shop, sku) => shop.stock[sku].shelf + shop.stock[sku].backroom;
const inventoryValue = shop => skus.reduce((n, sku) => n + units(shop, sku) * products[sku].cost, 0);

export function runTrial(queue, strategy, trace = false) {
    const plan = scenarios[strategy];
    let shop = new ShopState();
    const initial = shop.cash + inventoryValue(shop);
    let profit = 0, capital = 0;
    return queue.map((visits, i) => {
        if (i) assert.ok(shop.nextDay());
        const day = shop.day;
        const before = Object.fromEntries(skus.map(s => [s, units(shop, s)]));
        const actions = [];
        const act = (method, ...args) => {
            assert.ok(shop[method](...args), strategy + ' day ' + day + ': ' + method);
            if (trace) actions.push([shop.admitted, method, ...args]);
        };
        const fill = sku => {
            const count = shop.restockLimit(sku);
            if (count) act('restock', sku, count);
        };
        const skip = plan.skip && day === 3;
        if (plan.proactive && day > 1) {
            if (plan.swap) act('changeShelf');
            if (day === 3 && plan.upgrade) act('invest', plan.upgrade);
            // Day 2 uses the advertised drinks forecast. Normal days hold a modest
            // buffer above 50 / 4. Never inspect the future random queue for an order.
            const cart = {};
            for (const sku of skus) {
                if (!shop.shelfCapacity(sku)) continue;
                const target = day === 2 ? { water: 28, cola: 2, chips: 10, bread: 10 }[sku] : 15;
                const needed = target - units(shop, sku);
                if (needed > 0) cart[sku] = needed;
            }
            if (Object.keys(cart).length) act('purchase', cart);
            if (!shop.wages) skus.forEach(fill);
        }
        const readyCash = shop.cash;
        for (const { sku } of visits) {
            const id = shop.arrive(sku);
            if (strategy === 'lean' && !shop.stock[sku].shelf) {
                // Assume the player always opens the panel within the wait window.
                if (!shop.stock[sku].backroom) act('purchase', { [sku]: 6 });
                fill(sku);
            }
            if (shop.pick(id, sku)) assert.ok(shop.pay(id));
            else assert.ok(shop.miss(id, sku));
            if (plan.proactive && !skip && id < visits.length && shop.shelfCapacity(sku)) {
                if (day !== 2 && units(shop, sku) <= lowStock) act('purchase', { [sku]: 6 });
                if (!shop.wages && shop.stock[sku].shelf <= lowStock) fill(sku);
            }
        }
        const r = shop.closeDay();
        assert.equal(r.sold + r.missed, visits.length);
        assert.equal(r.closingCash, r.openingCash + r.revenue - r.spending - r.rent - r.wages - r.investment);
        for (const item of r.items) {
            const bought = shop.purchases.reduce((n, o) => n + (o.lines.find(l => l.sku === item.sku)?.count ?? 0), 0);
            assert.equal(before[item.sku] + bought - item.sold, units(shop, item.sku));
        }
        profit += r.profit;
        capital += r.investment;
        const stockValue = inventoryValue(shop);
        assert.equal(shop.cash + stockValue + capital, initial + profit);
        const result = { day, readyCash, cash: shop.cash, profit: r.profit, sold: r.sold, missed: r.missed,
            manual: r.manualFills, auto: r.autoFills, spending: r.spending, orders: shop.purchases.length,
            stockValue, wages: r.wages, investment: r.investment };
        if (trace) Object.assign(result, { actions, report: r });
        shop = ShopState.restore(structuredClone(shop.snapshot()));
        assert.equal(shop.closeDay().closingCash, r.closingCash);
        return result;
    });
}

export function study(samples = 200) {
    const keys = Object.keys(scenarios);
    const group = seed => {
        const queue = traffic(seed);
        return Object.fromEntries(keys.map(k => [k, runTrial(queue, k)]));
    };
    const runs = Array.from({ length: samples }, (_, i) => group(i + 1));
    const mean = values => values.reduce((n, v) => n + v, 0) / samples;
    const averages = Object.fromEntries(keys.map(k => [k, runs[0][k].map((row, day) =>
        Object.fromEntries(Object.keys(row).map(field => [field, mean(runs.map(run => run[k][day][field]))])))]));
    const min = (scenario, field) => Math.min(...runs.map(r => r[scenario][2][field]));
    const cover = (k, price) => runs.filter(run => run[k][0].profit + run[k][1].profit >= price).length;
    return {
        samples, seed: 42, reference: runs[41] ?? group(42), averages,
        costs: { dailyRent, dailyWage, expansionCost },
        minCash: { shelves: min('shelves', 'readyCash'), clerk: min('clerk', 'readyCash') },
        coveredByProfit: { lean: cover('lean', expansionCost), active: cover('active', expansionCost) },
    };
}

export const render = results => '// Generated by node tools/ShopTrial.mjs --write\nwindow.shopTrial = '
    + JSON.stringify(results).replaceAll('},{"day":', '},\n{"day":') + ';\n';

if (import.meta.main) {
    const data = study();
    for (const kind of ['reference', 'averages']) {
        console.log(kind);
        console.table(Object.entries(data[kind]).flatMap(([k, rows]) => rows
            .filter(row => ['lean', 'idle', 'active'].includes(k) || row.day === 3)
            .map(row => ({ strategy: k, ...row }))));
    }
    console.log(data.minCash, data.coveredByProfit);
    if (process.argv.includes('--write')) writeFileSync(new URL('../spec/shop-trial-data.js', import.meta.url), render(data));
}
