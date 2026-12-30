import assert from 'node:assert/strict';
import test from 'node:test';
import { ShopState, compareShelves, sportsDemand } from '../assets/ShopState.ts';

function open(double = false) {
    const shop = new ShopState();
    shop.closeDay();
    shop.nextDay();
    if (double) {
        shop.changeShelf();
        shop.restock('water', 6);
    }
    return shop;
}

function visit(shop, sku) {
    const id = shop.arrive(sku);
    if (shop.pick(id, sku)) assert.ok(shop.pay(id));
    else assert.ok(shop.miss(id, sku));
}

test('both actual layouts reproduce the other sports day outcome without changing the save', () => {
    for (const double of [false, true]) {
        const shop = open(double);
        for (let i = 0; i < 50; i++) visit(shop, sportsDemand(i));
        const report = shop.closeDay();
        const before = JSON.stringify(shop.snapshot());
        for (const mode of ['replay', 'full']) {
            const { standard, extra } = compareShelves(report, mode);
            assert.deepEqual([standard.sold, standard.missed, standard.gross], [20, 30, 40]);
            assert.deepEqual([extra.sold, extra.missed, extra.gross], [24, 26, 42]);
            assert.deepEqual([extra.water, extra.cola, standard.water, standard.cola], [12, 0, 6, 2]);
            assert.equal(report.gross, (double ? extra : standard).gross);
        }
        assert.equal(JSON.stringify(shop.snapshot()), before);
        shop.nextDay();
        assert.deepEqual(ShopState.restore(structuredClone(shop.snapshot())).history[1], report);
    }
});

test('manual transfers, mid-sale saves, purchases and limited stock affect only the replay', () => {
    let shop = open();
    shop.stock.water.backroom = 2;
    for (let i = 0; i < 6; i++) visit(shop, 'water');
    const id = shop.arrive('water');
    shop.purchase({ water: 8 });
    shop.restock('water', 6);
    shop.pick(id, 'water');
    shop = ShopState.restore(structuredClone(shop.snapshot()));
    assert.ok(shop.pay(id));
    for (let i = 0; i < 12; i++) visit(shop, 'water');
    visit(shop, 'cola');
    visit(shop, 'cola');
    const report = shop.closeDay();
    const { standard, extra } = compareShelves(report, 'replay');
    assert.deepEqual([standard.water, extra.water, standard.gross, extra.gross], [12, 14, 16, 14]);
    assert.equal(compareShelves(report, 'full').extra.water, 12);
    assert.equal(shop.spending, 8);
    assert.equal(shop.closeDay(), report);
});

test('no invented stock, impossible moves or replay data on a legacy receipt', () => {
    const shop = open();
    shop.stock.water.backroom = 0;
    for (let i = 0; i < 9; i++) visit(shop, 'water');
    const report = shop.closeDay();
    assert.equal(compareShelves(report, 'replay').extra.water, 6);
    const legacy = structuredClone(shop.snapshot());
    delete legacy.reports[1].comparison;
    delete legacy.replay;
    const old = ShopState.restore(legacy).history[1];
    assert.equal(compareShelves(old, 'replay'), null);
    assert.equal(compareShelves(old, 'full').extra.water, 9);
    const blocked = open();
    blocked.purchase({ chips: 50 });
    visit(blocked, 'cola');
    const receipt = blocked.closeDay();
    assert.equal(receipt.comparison.shortage, 4);
    assert.equal(compareShelves(receipt, 'replay'), null);
    assert.equal(compareShelves(receipt, 'full').standard.cola, 1);
});

test('a purchase that would overflow only the other layout cannot falsify a comparison', () => {
    const shop = open();
    shop.stock.water.backroom = 0;
    visit(shop, 'water');
    assert.equal(shop.purchase({ bread: 64 }), true);
    assert.equal(shop.occupied, 100);
    const report = shop.closeDay();
    assert.equal(report.comparison.shortage, 6);
    assert.equal(compareShelves(report, 'replay'), null);
});

test('equal drink sales, missed customers and an empty upper shelf produce a tie', () => {
    const shop = open();
    shop.stock.cola.shelf = 0;
    for (let i = 0; i < 7; i++) visit(shop, 'water');
    visit(shop, 'cola');
    const report = shop.closeDay();
    const { standard, extra } = compareShelves(report, 'replay');
    assert.deepEqual(standard, extra);
    assert.equal(standard.gross, 6);
    assert.equal(standard.missed, 2);
    const bad = structuredClone(shop.snapshot());
    bad.reports[1].comparison.water = 8;
    assert.throws(() => ShopState.restore(bad));
});

test('legacy saves already open for business do not extrapolate a partial day', () => {
    const shop = open(true);
    visit(shop, 'water');
    const old = structuredClone(shop.snapshot());
    delete old.replay;
    const restored = ShopState.restore(old);
    visit(restored, 'cola');
    assert.equal(compareShelves(restored.closeDay(), 'replay'), null);
    restored.nextDay();
    visit(restored, 'cola');
    const { standard, extra } = compareShelves(restored.closeDay(), 'replay');
    assert.equal(standard.gross, 2);
    assert.equal(extra.gross, 0);
});
