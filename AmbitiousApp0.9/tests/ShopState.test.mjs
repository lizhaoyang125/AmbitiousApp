import test from 'node:test';
import assert from 'node:assert/strict';
import { ShopState, skus, products } from '../assets/ShopState.ts';

test('stock changes at pickup, income and cost at payment only', () => {
    const shop = new ShopState();
    assert.equal(shop.pay(1), false);
    assert.equal(shop.pick(1, 'cola'), true);
    assert.equal(shop.pick(1, 'cola'), false);
    assert.equal(shop.pick(2, 'bread'), false);
    assert.deepEqual(shop.stock.cola, { shelf: 5, backroom: 12 });
    assert.equal(shop.pay(2), false);
    assert.deepEqual([shop.cash, shop.cost, shop.gross], [1000, 0, 0]);
    assert.equal(shop.pay(1), true);
    assert.equal(shop.pay(1), false);
    assert.equal(shop.pick(1, 'cola'), false);
    assert.deepEqual(shop.ledger, [{id: 1, sku: 'cola', price: 5, cost: 3}]);
    assert.deepEqual([shop.cash, shop.cost, shop.gross], [1005, 3, 2]);
});

test('each product uses its own stock and unit prices', () => {
    const shop = new ShopState();
    for (const [i, sku] of skus.entries()) {
        assert.equal(shop.stock[sku].shelf, products[sku].capacity);
        assert.ok(shop.pick(i + 1, sku));
        assert.ok(shop.pay(i + 1));
        assert.equal(shop.ledger[i].price, products[sku].price);
        assert.equal(shop.ledger[i].cost, products[sku].cost);
    }
    assert.deepEqual([shop.revenue, shop.cost, shop.gross], [19, 11, 8]);
});

test('empty shelves do not automatically consume backroom stock or take payment', () => {
    const shop = new ShopState();
    for (let i = 1; i <= 6; i++) {
        assert.ok(shop.pick(i, 'cola'));
        assert.ok(shop.pay(i));
    }
    assert.equal(shop.pick(7, 'cola'), false);
    assert.equal(shop.pay(7), false);
    assert.deepEqual(shop.stock.cola, { shelf: 0, backroom: 12 });
    assert.deepEqual([shop.ledger.length, shop.cash, shop.gross], [6, 1030, 12]);
});
