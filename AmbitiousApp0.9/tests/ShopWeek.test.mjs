import test from 'node:test';
import assert from 'node:assert/strict';
import { ShopState, compareShelves } from '../assets/ShopState.ts';

function sunday(cash = 1000, staffed = false) {
    const shop = new ShopState(cash + 560 + (staffed ? 12 : 0));
    for (let day = 1; day <= 7; day++) {
        if (staffed && day === 7) shop.invest('clerk');
        assert.equal(shop.placeWholesale({ water: 5 }), false);
        shop.closeDay();
        if (day < 7) {
            assert.equal(shop.placeWholesale({ water: 5 }), false);
            shop.nextDay();
        }
    }
    return shop;
}
const reload = shop => ShopState.restore(structuredClone(shop.snapshot()));
function sell(shop, sku) {
    const id = shop.arrive(sku);
    assert.ok(shop.pick(id, sku));
    assert.ok(shop.pay(id));
}

test('Sunday commits no expense or inventory, Monday delivers once after reload', () => {
    const s = sunday();
    const cart = { cola: 10, water: 5, bread: 5, chips: 5 };
    const { order, retail, error } = s.wholesaleQuote(cart);
    assert.equal(error, '');
    assert.deepEqual([order.units, order.total, retail, order.spaceAfter, order.cashAfter], [25, 56, 70, 27, 944]);
    assert.ok(s.placeWholesale(cart));
    assert.equal(s.placeWholesale(cart), false);
    assert.deepEqual([s.occupied, s.cash, s.spending], [48, 1000, 0]);
    const next = reload(s);
    assert.ok(next.nextDay());
    assert.equal(next.nextDay(), false);
    const arrived = reload(next);
    assert.deepEqual([arrived.day, arrived.cash, arrived.occupied, arrived.stock.cola.shelf], [8, 944, 73, 6]);
    assert.equal(arrived.delivery, null);
    assert.deepEqual(arrived.purchases, [order]);
    assert.equal(arrived.history[6].closingCash, 1000);
    const r = arrived.closeDay();
    assert.deepEqual([r.spending, r.profit, r.closingCash], [56, -80, 864]);
    assert.ok(reload(arrived).nextDay());
});

test('reject partial boxes, shortage and overspending without losing any goods', () => {
    const s = sunday(100, true);
    for (const cart of [{}, { bread: 1 }, { chips: -5 }, { water: 2.5 }, { soda: 5 }, { cola: 55 }, { chips: 30 }]) {
        assert.equal(s.placeWholesale(cart), false);
    }
    assert.ok(s.placeWholesale({ chips: 25 }));
    assert.ok(s.cancelWholesale());
    assert.equal(s.cancelWholesale(), false);
    assert.ok(s.placeWholesale({ bread: 35, water: 5 }));
    assert.equal(s.delivery.cashAfter, 0);
    const bad = structuredClone(s.snapshot());
    bad.delivery.total++;
    assert.throws(() => ShopState.restore(bad));
    const next = reload(s);
    assert.ok(next.nextDay());
    assert.deepEqual([next.cash, next.wages, next.occupied], [0, 12, 88]);
});

test('FIFO across regular, wholesale and emergency purchases, including unpaid reloads', () => {
    let s = sunday();
    assert.ok(s.placeWholesale({ water: 5 }));
    s.nextDay();
    s.purchase({ water: 1 });
    for (let i = 0; i < 18; i++) {
        if (!s.stock.water.shelf) s.restock('water', 6);
        sell(s, 'water');
    }
    assert.equal(s.cost, 18);
    s.restock('water', 6);
    const id = s.arrive('water');
    s.pick(id, 'water');
    s = reload(s);
    assert.ok(s.pay(id));
    assert.equal(s.gross, 19.2);
    for (let i = 0; i < 5; i++) sell(s, 'water');
    assert.deepEqual(s.ledger.slice(18).map(line => line.cost), [.8, .8, .8, .8, .8, 1]);
    const r = s.closeDay();
    assert.deepEqual([r.cost, r.gross, r.profit], [23, 25, -55]);
    assert.equal(compareShelves(r, 'replay').standard.gross, 25);
    assert.equal(reload(s).history[7].cost, 23);
});

test('weekly summaries use only their own seven days and preserve fractional margins', () => {
    const s = sunday();
    assert.equal(s.week(6), null);
    const first = s.week(7);
    assert.deepEqual([first.profit, first.sold, first.spending], [-560, 0, 0]);
    s.stock.cola.shelf = s.stock.cola.backroom = 0;
    s.placeWholesale({ cola: 5 });
    s.nextDay();
    s.restock('cola', 5);
    sell(s, 'cola');
    s.closeDay();
    let other = reload(s);
    for(let i=9;i<=14;i++){other.nextDay();other.closeDay();}
    assert.deepEqual(other.week(7), first);
    const week = other.week(14);
    assert.deepEqual([week.sold, week.spending, week.gross, week.profit], [1, 12, 2.6, -557.4]);
    assert.ok(other.placeWholesale({ water: 5 }));
    assert.ok(other.nextDay());
    assert.equal(other.day, 15);
});

test('skipping wholesale preserves the ordinary Monday, including pre-update saves', () => {
    const data = structuredClone(sunday().snapshot());
    delete data.delivery;
    delete data.costs;
    delete data.reports[6].inventory;
    const shop = ShopState.restore(data);
    assert.equal(shop.week(7).items[0].left, undefined);
    assert.ok(shop.nextDay());
    assert.deepEqual([shop.cash, shop.occupied, shop.purchases.length], [1000, 48, 0]);
    assert.equal(shop.placeWholesale({ water: 5 }), false);
    assert.ok(shop.purchase({ water: 5 }));
    assert.equal(shop.spending, 5);
});

test('mixed costs on the alternative drink shelf use the same FIFO prices as a real sale', () => {
    const s = sunday();
    s.stock.water = { shelf: 0, backroom: 0 };
    assert.ok(s.placeWholesale({water: 15}));
    s.nextDay();
    assert.ok(s.restock('water', 6));
    for (let i = 0; i < 6; i++) sell(s, 'water');
    for (let i = 0; i < 4; i++) assert.ok(s.miss(s.arrive('water'), 'water'));
    s.closeDay();
    const r = reload(s).history[7];
    const { standard, extra } = compareShelves(r, 'replay');
    assert.equal(standard.gross, 7.2);
    assert.equal(extra.gross, 12);
    assert.equal(compareShelves(r, 'full').extra.gross, 10);
});

test('all box sizes respect exact capacity and cash limits', () => {
    for (const sku of ['water', 'bread', 'cola', 'chips']) {
        const s = sunday();
        s.stock.water.backroom = 14;
        assert.equal(s.occupied, 50);
        assert.equal(s.placeWholesale({ [sku]: 55 }), false);
        assert.ok(s.placeWholesale({ [sku]: 50 }));
        const m = reload(s);
        m.nextDay();
        assert.equal(reload(m).occupied, 100);
        assert.equal(m.purchase({ cola: 1 }), false);
    }
});
