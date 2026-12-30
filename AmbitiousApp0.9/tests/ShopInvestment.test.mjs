import test from 'node:test';
import assert from 'node:assert/strict';
import { ShopState, compareShelves } from '../assets/ShopState.ts';

function prepare(cash = 1000) {
    const shop = new ShopState(cash + 160);
    for (let i = 0; i < 2; i++) {
        assert.equal(shop.invest('shelves'), false);
        shop.closeDay();
        shop.nextDay();
    }
    return shop;
}
const resume = s => ShopState.restore(structuredClone(s.snapshot()));
function visit(s, sku) {
    const id = s.arrive(sku);
    if (s.pick(id, sku)) assert.ok(s.pay(id));
    else assert.ok(s.miss(id, sku));
}

test('only one affordable investment before opening, expansion paid once and saved', () => {
    assert.equal(prepare(119).invest('shelves'), false);
    assert.equal(prepare(11).invest('clerk'), false);
    const shop = prepare(120);
    assert.ok(shop.invest('shelves'));
    assert.equal(shop.invest('shelves'), false);
    assert.equal(shop.invest('clerk'), false);
    assert.deepEqual([shop.cash, shop.gross, shop.spending], [0, 0, 0]);
    assert.equal(shop.restockLimit('chips'), 2);
    shop.restock('chips', 2);
    assert.equal(shop.onShelf('chips'), 8);
    shop.changeShelf();
    shop.restock('water', 10);
    const s = resume(shop);
    assert.deepEqual([s.onShelf('cola'), s.onShelf('water'), s.shelfCapacity('water')], [8, 8, 16]);
    for (let i = 0; i < 17; i++) visit(s, 'water');
    const r = s.closeDay();
    assert.deepEqual([r.investment, r.wages, r.manualFills, r.profit, r.closingCash], [120, 0, 2, -64, -48]);
    assert.equal(compareShelves(r, 'full').extra.water, 16);
    const next = resume(s);
    next.nextDay();
    assert.deepEqual([next.cash, next.investment, next.slotCapacity, next.manualFills], [-48, 0, 8, 0]);
    assert.equal(next.invest('clerk'), false);
});

test('clerk only transfers existing stock, respects missing shelves, and is paid once per working day', () => {
    const s = prepare();
    s.changeShelf();
    s.stock.water.shelf = 0;
    s.stock.water.backroom = 3;
    assert.ok(s.invest('clerk'));
    assert.equal(s.invest('clerk'), false);
    assert.equal(s.invest('shelves'), false);
    assert.equal(s.cash, 988);
    assert.equal(s.stock.water.shelf, 0);
    visit(s, 'cola');
    assert.equal(s.misses.cola, 1);
    assert.deepEqual(s.stock.water, { shelf: 3, backroom: 0 });
    for (let i = 0; i < 4; i++) visit(s, 'water');
    assert.equal(s.misses.water, 1);
    assert.equal(s.cancelClerk(), false);
    const restored = resume(s);
    assert.equal(restored.cash, 994);
    restored.purchase({water: 10});
    assert.deepEqual(restored.stock.water, { shelf: 10, backroom: 0 });
    const r = restored.closeDay();
    assert.deepEqual([r.autoFills, r.manualFills, r.wages, r.profit, r.closingCash], [2, 0, 12, -89, 904]);
    const next = resume(restored);
    next.nextDay();
    assert.deepEqual([next.wages, next.autoFills, next.cash], [12, 0, 892]);
    assert.ok(next.cancelClerk());
    assert.equal(next.cancelClerk(), false);
    assert.equal(next.cash, 904);
});

test('restock trigger, an unpaid save and parallel shelf replay stay consistent', () => {
    let s = prepare();
    s.invest('clerk');
    for (let i = 0; i < 3; i++) visit(s, 'water');
    assert.equal(s.autoFills, 0);
    const id = s.arrive('water');
    s.pick(id, 'water');
    s = resume(s);
    assert.ok(s.pay(id));
    assert.equal(s.pay(id), false);
    assert.equal(s.stock.water.shelf, 6);
    assert.equal(s.autoFills, 1);
    for (let i = 0; i < 16; i++) visit(s, 'water');
    const results = compareShelves(s.closeDay(), 'replay');
    assert.deepEqual([results.standard.water, results.extra.water], [18, 18]);
});

test('no automatic overdraft for a new shift or purchases after opening', () => {
    const s = prepare(12);
    assert.ok(s.invest('clerk'));
    s.closeDay();
    s.nextDay();
    assert.deepEqual([s.cash, s.wages], [-80, 0]);
    const other = prepare();
    visit(other, 'chips');
    assert.equal(other.invest('shelves'), false);
    other.closeDay();
    assert.equal(other.invest('clerk'), false);
});
