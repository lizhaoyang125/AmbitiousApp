import test from 'node:test';
import assert from 'node:assert/strict';
import { ShopState } from '../assets/ShopState.ts';
import { ShopFloor, positionY } from '../assets/ShopFloor.ts';
import { ShopHours } from '../assets/ShopHours.ts';
import { checkVisit } from '../assets/ShopSave.ts';

const shelf = sku => ({
    y: ['cola', 'chips'].includes(sku) ? 328 : 481,
    facing: ['cola', 'water'].includes(sku) ? 'left' : 'right',
});

function until(floor, condition) {
    for (let i = 0; i < 600; i++) {
        if (condition()) return;
        floor.tick(0.05);
    }
    assert.fail('Shopper failed to advance: ' + JSON.stringify(floor.visits));
}

function snapshot(shop, floor) {
    return structuredClone({ shop: shop.snapshot(), visits: floor.visits, arrivals: new ShopHours().arrivals,
        paused: true, preparing: false });
}

test('instant settlement clears paid, queued, carrying and new shoppers exactly once', () => {
    const shop = new ShopState();
    const floor = new ShopFloor(shop, shelf);
    floor.enter('cola');
    floor.enter('cola');
    until(floor, () => floor.visits.some(v => v.stage === 'pay'));
    floor.enter('bread');
    floor.settleAll();
    floor.settleAll();
    assert.equal(floor.visits.length, 0);
    assert.equal(shop.stock.cola.shelf, 4);
    assert.equal(shop.stock.bread.shelf, 5);
    assert.equal(shop.cash, 1015);
    assert.equal(shop.closeDay().sold, 3);
});

test('instant settlement preserves picked goods and records only genuine shortages', () => {
    const shop = new ShopState();
    for (let i = 0; i < 5; i++) shop.serve('cola');
    const floor = new ShopFloor(shop, shelf);
    floor.enter('cola');
    until(floor, () => floor.visits[0].stage === 'carry');
    floor.enter('cola');
    floor.settleAll();
    assert.equal(floor.visits.length, 0);
    assert.equal(shop.stock.cola.shelf, 0);
    assert.equal(shop.missed, 1);
    assert.equal(shop.closeDay().sold, 6);
});

test('a later shopper reaches the line first, the others advance only after payment', () => {
    let shop = new ShopState();
    let floor = new ShopFloor(shop, shelf);
    floor.enter('cola');
    for (let i = 0; i < 20; i++) floor.tick(0.05);
    floor.enter('bread');
    for (let i = 0; i < 30; i++) floor.tick(0.05);
    floor.enter('water');
    until(floor, () => floor.line.length === 3);
    assert.deepEqual(floor.line.map(v => v.id), [2, 1, 3]);
    assert.deepEqual(floor.line.map(v => v.stage), ['checkout', 'queue', 'queue']);
    assert.deepEqual(floor.line.map(positionY), [611, 568, 525]);
    assert.equal(shop.ledger.length, 0);
    assert.equal(shop.closeDay(), null);
    assert.equal(shop.stock.cola.shelf, 5);
    const saved = snapshot(shop, floor);
    shop = ShopState.restore(saved.shop);
    floor = new ShopFloor(shop, shelf, checkVisit(saved));
    until(floor, () => shop.ledger.length === 1);
    assert.equal(shop.cash, 1005);
    assert.equal(shop.pay(2), false);
    assert.equal(shop.pick(1, 'cola'), false);
    const paid = snapshot(shop, floor);
    shop = ShopState.restore(paid.shop);
    floor = new ShopFloor(shop, shelf, checkVisit(paid));
    until(floor, () => floor.line[0].id === 1 && floor.line[0].stage === 'checkout');
    assert.deepEqual(floor.line.map(positionY), [611, 568]);
    until(floor, () => floor.visits.length === 0);
    shop = ShopState.restore(structuredClone(shop.snapshot()));
    assert.deepEqual(shop.ledger.map(s => s.id), [2, 1, 3]);
    assert.equal(shop.admitted, 3);
    assert.equal(shop.cash, 1012);
    assert.equal(shop.closeDay().sold, 3);
});

test('waiting for restock never holds the till or double-sells the last item', () => {
    const shop = new ShopState();
    shop.stock.cola.shelf = 0;
    const floor = new ShopFloor(shop, shelf);
    floor.enter('cola');
    floor.enter('water');
    floor.enter('cola');
    until(floor, () => shop.ledger.length === 1);
    assert.equal(shop.ledger[0].id, 2);
    const saved = snapshot(shop, floor);
    checkVisit(saved);
    assert.equal(ShopState.restore(saved.shop).admitted, 3);
    assert.ok(shop.restock('cola', 1));
    floor.restocked();
    until(floor, () => !floor.visits.length);
    assert.deepEqual(shop.ledger.map(s => s.id), [2, 1]);
    assert.equal(shop.missed, 1);
    assert.equal(shop.stock.cola.shelf, 0);
    assert.equal(shop.admitted, 3);
});

test('reject missing shoppers, duplicate IDs, and a second simultaneous checkout', () => {
    const shop = new ShopState();
    const floor = new ShopFloor(shop, shelf);
    floor.enter('bread');
    floor.enter('water');
    until(floor, () => floor.line[0]?.stage === 'checkout');
    const saved = snapshot(shop, floor);
    assert.throws(() => checkVisit({ ...saved, visits: saved.visits.slice(1) }));
    saved.visits[1].stage = 'checkout';
    assert.throws(() => checkVisit(saved));
    saved.shop.visitors[1].id = saved.shop.visitors[0].id;
    assert.throws(() => ShopState.restore(saved.shop));
});

test('continuous arrivals vary within the same business hours and reload without reshuffling', () => {
    for (const day of [1, 6]) {
        const a = new ShopHours(day, () => 0.1);
        const b = new ShopHours(day, () => 0.9);
        assert.notDeepEqual(a.arrivals, b.arrivals);
        assert.ok(a.nextTime(1) - a.nextTime(0) >= 10);
        assert.equal(a.arrivals.length, day === 6 ? 60 : 50);
        for (let i = 0; i < a.arrivals.length; i++) {
            assert.ok(a.ready(i));
            const loaded = ShopHours.restore(a.exactTime, i + 1, day, a.arrivals);
            assert.deepEqual(loaded.arrivals, a.arrivals);
            a.tick(60, i + 1);
        }
        assert.ok(a.ended);
        const bad = [...a.arrivals];
        bad[5] = bad[4];
        assert.throws(() => ShopHours.restore(a.exactTime, bad.length, day, bad));
    }
});
