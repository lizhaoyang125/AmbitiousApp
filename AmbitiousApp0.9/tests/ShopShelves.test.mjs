import assert from 'node:assert/strict';
import test from 'node:test';
import { ShopState, sportsDay, sportsDemand } from '../assets/ShopState.ts';

function prepare() {
    const shop = new ShopState();
    shop.closeDay();
    shop.nextDay();
    return shop;
}

test('switching requires room for all removed goods and never charges for a transfer', () => {
    const shop = prepare();
    assert.ok(shop.purchase({ bread: 47 }));
    const before = JSON.stringify(shop.snapshot());
    assert.equal(shop.shelfChange().shortage, 1);
    assert.equal(shop.changeShelf(), false);
    assert.equal(JSON.stringify(shop.snapshot()), before);
    const exact = prepare();
    exact.purchase({ bread: 46 });
    const cash = exact.cash;
    assert.ok(exact.changeShelf());
    assert.equal(exact.occupied, 100);
    assert.equal(exact.cash, cash);
    assert.equal(exact.gross, 0);
    assert.deepEqual(exact.stock.cola, { shelf: 0, backroom: 18 });
    assert.deepEqual(exact.stock.water, { shelf: 6, backroom: 12 });
    assert.equal(exact.restockLimit('cola'), 0);
    assert.equal(exact.restock('cola', 1), false);
    assert.equal(exact.restock('water', 7), false);
    assert.ok(exact.restock('water', 6));
    assert.equal(exact.onShelf('cola'), 6);
    assert.equal(exact.onShelf('water'), 6);
    assert.ok(exact.changeShelf());
    assert.deepEqual(exact.stock.water, { shelf: 6, backroom: 12 });
    assert.equal(exact.stock.cola.shelf, 0);
    assert.equal(exact.cash, cash);
});

test('layout persists across saves and days, reverse only removes the extra bottles', () => {
    const first = new ShopState();
    assert.equal(first.changeShelf(), false);
    const shop = prepare();
    assert.ok(shop.changeShelf());
    assert.ok(shop.restock('water', 4));
    const restored = ShopState.restore(structuredClone(shop.snapshot()));
    assert.equal(restored.onShelf('cola'), 4);
    const id = restored.arrive('water');
    assert.equal(restored.changeShelf(), false);
    assert.ok(restored.pick(id, 'water'));
    assert.ok(restored.pay(id));
    assert.equal(restored.onShelf('cola'), 3);
    assert.equal(restored.changeShelf(), false);
    restored.closeDay();
    assert.equal(restored.changeShelf(), false);
    restored.nextDay();
    assert.equal(restored.shelfChange().returning, 3);
    assert.ok(restored.changeShelf());
    assert.deepEqual(restored.stock.water, { shelf: 6, backroom: 11 });
    assert.ok(restored.restock('cola', 6));
    const old = structuredClone(restored.snapshot());
    delete old.doubleWater;
    assert.equal(ShopState.restore(old).shelfCapacity('cola'), 6);
    assert.throws(() => ShopState.restore({ ...old, doubleWater: true }));
    assert.throws(() => ShopState.restore({ ...old, doubleWater: 'false' }));
});

test('sports day demand stays the same without cola and includes lost sales', () => {
    assert.equal(sportsDay(1), false);
    assert.equal(sportsDay(2), true);
    assert.equal(sportsDay(3), false);
    for (const swap of [false, true]) {
        const shop = prepare();
        if (swap) {
            shop.changeShelf();
            shop.restock('water', 6);
        }
        for (let i = 0; i < 50; i++) {
            const sku = sportsDemand(i);
            const id = shop.arrive(sku);
            if (shop.pick(id, sku)) assert.ok(shop.pay(id));
            else assert.ok(shop.miss(id, sku));
        }
        assert.deepEqual(shop.demand, { cola: 2, chips: 10, water: 28, bread: 10 });
        assert.equal(shop.misses.cola, swap ? 2 : 0);
        assert.equal(shop.misses.water, swap ? 16 : 22);
        assert.equal(shop.gross, swap ? 42 : 40);
    }
});
