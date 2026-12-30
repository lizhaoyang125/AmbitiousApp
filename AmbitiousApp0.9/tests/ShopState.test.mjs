import test from 'node:test';
import assert from 'node:assert/strict';
import { ShopState, skus, products } from '../assets/ShopState.ts';

test('stock changes at pickup, income and cost at payment only', () => {
    const shop = new ShopState();
    assert.equal(shop.arrive('cola'), 1);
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
        assert.equal(shop.arrive(sku), i + 1);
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
        shop.arrive('cola');
        assert.ok(shop.pick(i, 'cola'));
        assert.ok(shop.pay(i));
    }
    shop.arrive('cola');
    assert.equal(shop.pick(7, 'cola'), false);
    assert.equal(shop.pay(7), false);
    assert.deepEqual(shop.stock.cola, { shelf: 0, backroom: 12 });
    assert.deepEqual([shop.ledger.length, shop.cash, shop.gross], [6, 1030, 12]);
});

test('restocking moves whole units within available space and never changes cash', () => {
    const shop = new ShopState();
    assert.equal(shop.restock('bread', 1), false);
    shop.stock.bread.shelf = 2;
    for (const count of [-1, 0, 1.5, NaN, Infinity, 5]) {
        assert.equal(shop.restock('bread', count), false);
    }
    assert.equal(shop.restockLimit('bread'), 4);
    assert.ok(shop.restock('bread', 2));
    assert.deepEqual(shop.stock.bread, { shelf: 4, backroom: 10 });
    shop.stock.bread.backroom = 1;
    assert.equal(shop.restockLimit('bread'), 1);
    assert.equal(shop.restock('bread', 2), false);
    assert.ok(shop.restock('bread', 1));
    assert.equal(shop.restock('bread', 1), false);
    assert.deepEqual(shop.stock.bread, { shelf: 5, backroom: 0 });
    assert.deepEqual([shop.cash, shop.gross], [1000, 0]);
});

test('a waiting customer can buy after refill without double counting demand', () => {
    const shop = new ShopState();
    shop.stock.water.shelf = 0;
    const id = shop.arrive('water');
    assert.equal(shop.pick(id, 'water'), false);
    assert.equal(shop.pick(id, 'bread'), false);
    assert.ok(shop.restock('water', 1));
    assert.equal(shop.miss(id, 'water'), false);
    assert.ok(shop.pick(id, 'water'));
    assert.equal(shop.miss(id, 'water'), false);
    assert.ok(shop.pay(id));
    assert.deepEqual([shop.demand.water, shop.missed, shop.cash, shop.gross], [1, 0, 1002, 1]);
});

test('timeouts and empty warehouses create one miss each and do not block the next sale', () => {
    const shop = new ShopState();
    shop.stock.chips.shelf = 0;
    shop.stock.water = { shelf: 0, backroom: 0 };
    for (const sku of ['chips', 'water']) {
        const id = shop.arrive(sku);
        assert.ok(shop.miss(id, sku));
        assert.equal(shop.miss(id, sku), false);
        assert.equal(shop.pay(id), false);
        assert.equal(shop.misses[sku], 1);
    }
    assert.deepEqual([shop.missed, shop.missedGross, shop.cash, shop.gross], [2, 4, 1000, 0]);
    assert.equal(shop.arrive('cola'), 3);
    assert.ok(shop.pick(3, 'cola'));
    assert.ok(shop.pay(3));
    assert.deepEqual([shop.ledger.length, shop.cash, shop.gross], [1, 1005, 2]);
});

test('mixed order previews shared space and records a separate immutable snapshot of the draft', () => {
    const shop = new ShopState();
    const draft = { cola: 6, chips: 2 };
    const { order, error } = shop.quote(draft);
    assert.equal(error, '');
    assert.deepEqual(order, {
        lines: [{ sku: 'cola', count: 6, cost: 3 }, { sku: 'chips', count: 2, cost: 4 }],
        units: 8, total: 26, cashAfter: 974, spaceAfter: 44,
    });
    assert.deepEqual([shop.occupied, shop.cash, shop.purchases.length], [48, 1000, 0]);
    assert.ok(shop.purchase(draft));
    draft.cola = 0;
    assert.deepEqual(shop.purchases, [order]);
    assert.deepEqual([shop.cash, shop.spending, shop.gross, shop.cost, shop.occupied], [974, 26, 0, 0, 56]);
    assert.deepEqual(shop.stock.cola, { shelf: 6, backroom: 18 });
    assert.deepEqual(shop.stock.chips, { shelf: 6, backroom: 14 });
});

test('reject empty, malformed, over-budget and over-capacity baskets without partial mutation', () => {
    const shop = new ShopState(60);
    const before = JSON.stringify(shop);
    for (const cart of [{}, { cola: 0 }, { bread: 1, chips: -1 }, { cola: 2.5 },
        { water: NaN }, { water: Infinity }, { cola: 1, other: 3 },
        { water: 1, chips: 15 }, { water: 50, bread: 3 }, { chips: 53 }]) {
        assert.ok(shop.quote(cart).error);
        assert.equal(shop.purchase(cart), false);
        assert.equal(JSON.stringify(shop), before);
    }
});

test('exact capacity, revalidation and freeing space by moving units onto shelves', () => {
    const shop = new ShopState();
    const draft = { water: 50, bread: 2 };
    assert.equal(shop.quote(draft).order.spaceAfter, 0);
    assert.ok(shop.purchase({ cola: 1 }));
    assert.equal(shop.purchase(draft), false);
    assert.ok(shop.pick(shop.arrive('cola'), 'cola'));
    assert.ok(shop.restock('cola', 1));
    assert.equal(shop.occupied, 48);
    assert.ok(shop.purchase(draft));
    assert.equal(shop.occupied, 100);
    assert.equal(shop.purchase({ cola: 1 }), false);
    assert.ok(shop.pay(1));
    assert.deepEqual([shop.cash, shop.spending, shop.gross, shop.purchases.length], [946, 59, 2, 2]);
});

test('exact balance can pay for an empty shelf but the player must still restock it', () => {
    const shop = new ShopState(3);
    shop.stock.cola = { shelf: 0, backroom: 0 };
    const id = shop.arrive('cola');
    assert.ok(shop.purchase({ cola: 1 }));
    assert.equal(shop.cash, 0);
    assert.equal(shop.pick(id, 'cola'), false);
    assert.equal(shop.purchase({ water: 1 }), false);
    assert.ok(shop.restock('cola', 1));
    assert.ok(shop.pick(id, 'cola'));
    assert.ok(shop.pay(id));
    assert.deepEqual([shop.cash, shop.cost, shop.gross, shop.missed], [5, 3, 2, 0]);
});

test('closing waits for the active visit and rent is only applied once', () => {
    const shop = new ShopState();
    assert.equal(shop.nextDay(), false);
    const id = shop.arrive('cola');
    assert.equal(shop.closeDay(), null);
    assert.ok(shop.pick(id, 'cola'));
    assert.equal(shop.closeDay(), null);
    assert.ok(shop.pay(id));
    const receipt = shop.closeDay();
    assert.equal(shop.closeDay(), receipt);
    assert.equal(shop.history.length, 1);
    assert.deepEqual([receipt.revenue, receipt.cost, receipt.gross, receipt.rent, receipt.profit], [5, 3, 2, 80, -78]);
    assert.equal(shop.cash, 925);
    assert.equal(shop.purchase({ chips: 1 }), false);
    assert.equal(shop.restock('cola', 1), false);
    assert.throws(() => shop.arrive('water'));
});

test('day transition keeps stock and cash, clears daily counters and preserves previous report', () => {
    const shop = new ShopState();
    shop.stock.water.shelf = 0;
    assert.ok(shop.miss(shop.arrive('water'), 'water'));
    assert.ok(shop.purchase({ chips: 3, water: 2 }));
    assert.ok(shop.pick(shop.arrive('chips'), 'chips'));
    assert.ok(shop.pay(2));
    const inventory = JSON.stringify(shop.stock);
    const first = shop.closeDay();
    assert.deepEqual([first.spending, first.profit, first.closingCash], [14, -77, 913]);
    assert.deepEqual(first.items.find(row => row.sku === 'chips'),
        { sku: 'chips', sold: 1, missed: 0, revenue: 7, cost: 4 });
    assert.equal(first.items.find(row => row.sku === 'water').missed, 1);
    assert.ok(shop.nextDay());
    assert.equal(shop.nextDay(), false);
    assert.equal(shop.day, 2);
    assert.equal(JSON.stringify(shop.stock), inventory);
    assert.deepEqual([shop.cash, shop.spending, shop.ledger.length, shop.missed, shop.gross], [913, 0, 0, 0, 0]);
    assert.ok(skus.every(sku => shop.demand[sku] === 0));
    const second = shop.closeDay();
    assert.equal(second.openingCash, 913);
    assert.equal(second.closingCash, 833);
    assert.equal(shop.history[0].closingCash, 913);
    assert.equal(shop.history[0].missed, 1);
    assert.equal(shop.history.length, 2);
});
