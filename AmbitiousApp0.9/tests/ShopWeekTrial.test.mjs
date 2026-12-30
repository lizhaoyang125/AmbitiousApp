import assert from 'node:assert/strict';
import test from 'node:test';
import { compareWeek, weekStudy } from '../tools/ShopWeekTrial.mjs';
import { ShopState, amount } from '../assets/ShopState.ts';

test('the paired order sizes see identical demand and identical emergency purchases', () => {
    const {queue, small, large} = compareWeek(42);
    for (const plan of [small, large]) {
        assert.equal(plan.spending - plan.wholesale, 792);
        assert.equal(plan.sold + plan.missed, 370);
        assert.equal(plan.left, plan.items.reduce((n, item) => n + item.left, 0));
        assert.equal(plan.capital, plan.items.reduce((n, item) => n + item.capital, 0));
        for (const item of plan.items) {
            const demand = queue.slice(7).flat().filter(v => v.sku === item.sku).length;
            assert.equal(item.sold + item.missed, demand);
        }
    }
    assert.deepEqual([large.left, large.capital, large.missedGross], [25, 75, 17]);
});

test('the extra stock trades fewer lost sales for more tied-up cash over 200 paired weeks', () => {
    const [small, large] = weekStudy();
    assert.ok(large.misses < small.misses);
    assert.ok(large.weekendMisses < small.weekendMisses);
    assert.ok(large.capital > small.capital);
    assert.ok(large.lostMargin < small.lostMargin);
    assert.ok(Math.abs((large.cash - small.cash) + (large.capital - small.capital) - (large.profit - small.profit)) < 1e-8);
});

test('unused discounted stock retains its exact cost, even after the next week starts', () => {
    const s = new ShopState(2000);
    for (let i=1; i<=14; i++) {
        if (i === 8) {
            const id = s.arrive('bread');
            assert.ok(s.pick(id, 'bread'));
            assert.ok(s.pay(id));
        }
        s.closeDay();
        if (i === 7) assert.ok(s.placeWholesale({ bread: 5 }));
        s.nextDay();
    }
    const history = ShopState.restore(structuredClone(s.snapshot()));
    assert.equal(history.week(7).capital, 198);
    assert.equal(history.week(14).capital, amount(198 + 12 - 3));
    assert.equal(history.week(14).left, 76);
    history.purchase({ water: 10 });
    assert.equal(history.week(14).capital, 207);
});
