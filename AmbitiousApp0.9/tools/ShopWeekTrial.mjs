// Compare the second week from the same Sunday save. Run with Node 25.
import assert from 'node:assert/strict';
import { ShopState, amount, skus } from '../assets/ShopState.ts';
import { traffic } from './ShopTrial.mjs';

const clone = shop => ShopState.restore(structuredClone(shop.snapshot()));
function trade(shop, visits) {
    for (const {sku} of visits) {
        const id = shop.arrive(sku);
        if (shop.pick(id, sku)) assert.ok(shop.pay(id));
        else assert.ok(shop.miss(id, sku));
    }
    return shop.closeDay();
}

export function compareWeek(seed) {
    const queue = traffic(seed, 14);
    const base = new ShopState();
    for (let i = 0; i < 7; i++) {
        if (i) base.nextDay();
        if (i === 2) assert.ok(base.invest('clerk'));
        trade(base, queue[i]);
    }
    // Sell through the initial stock to isolate how much of the new week's
    // cash is left on the shelves. Same clerk, layout and top-ups in both runs.
    const start = base.week(7);
    assert.equal(start.left, 0);
    const cart = count => Object.fromEntries(skus.map(sku => [sku, count]));
    function run(count) {
        let shop = clone(base);
        assert.ok(shop.placeWholesale(cart(count)));
        const wholesale = shop.delivery.total;
        const days = [];
        for (let i = 7; i < 14; i++) {
            shop = clone(shop);
            assert.ok(shop.nextDay());
            if (i > 7) assert.ok(shop.purchase(cart(12)));
            const day = trade(shop, queue[i]);
            days.push(day);
            assert.equal(day.sold + day.missed, i < 12 ? 50 : 60);
        }
        const week = clone(shop).week(14);
        assert.equal(week.sold + week.missed, 370);
        assert.equal(amount(week.cash + week.capital - start.cash), week.profit);
        assert.equal(week.left + week.sold, count * 4 + 288);
        return { ...week, wholesale, days };
    }
    return { queue, start, small: run(10), large: run(25) };
}

export function weekStudy(samples = 200) {
    const pairs = Array.from({length: samples}, (_, i) => compareWeek(i + 1));
    return ['small', 'large'].map(plan => {
        const mean = fn => pairs.reduce((n, pair) => n + fn(pair[plan]), 0) / samples;
        return {
            plan, order: mean(w => w.wholesale), sales: mean(w => w.sold),
            misses: mean(w => w.missed), weekendMisses: mean(w => w.days[5].missed + w.days[6].missed),
            lostMargin: mean(w => w.missedGross), left: mean(w => w.left), capital: mean(w => w.capital),
            cash: mean(w => w.cash), profit: mean(w => w.profit),
        };
    });
}
if (import.meta.main) {
    console.table(weekStudy());
    const {small, large} = compareWeek(42);
    for (const {days, ...summary} of [small, large]) {
        console.log(summary);
        console.table(days.map(({day, sold, missed, profit, closingCash}) => ({day, sold, missed, profit, closingCash})));
    }
}
