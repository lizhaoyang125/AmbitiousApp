import assert from 'node:assert/strict';
import test from 'node:test';
import { ShopState } from '../assets/ShopState.ts';
import { ShopHours } from '../assets/ShopHours.ts';
import { ShopSave, checkVisit } from '../assets/ShopSave.ts';

const clone = value => JSON.parse(JSON.stringify(value));
const load = shop => ShopState.restore(clone(shop.snapshot()));
function memory() {
    const data = new Map();
    return {
        data,
        getItem: key => data.get(key) ?? null,
        setItem: (key, value) => data.set(key, value),
    };
}

test('resume unpaid goods and purchases, no repeat pickup, payment or rent', () => {
    let shop = new ShopState();
    const id = shop.arrive('cola');
    shop.pick(id, 'cola');
    shop.purchase({ cola: 6, chips: 2 });
    shop.restock('cola', 1);
    shop = load(shop);
    assert.deepEqual(shop.stock.cola, { shelf: 6, backroom: 17 });
    assert.equal(shop.cash, 974);
    assert.equal(shop.pick(id, 'cola'), false);
    assert.equal(shop.pay(id), true);
    shop = load(shop);
    assert.equal(shop.pay(id), false);
    assert.equal(shop.cash, 979);
    assert.equal(shop.gross, 2);
    const report = shop.closeDay();
    shop = load(shop);
    assert.equal(shop.closed, true);
    assert.deepEqual(shop.closeDay(), report);
    assert.equal(shop.cash, 899);
    assert.equal(shop.nextDay(), true);
    shop = load(shop);
    assert.deepEqual([shop.day, shop.cash, shop.purchases.length, shop.sales.length, shop.missed], [2, 899, 0, 0, 0]);
    assert.deepEqual(shop.history, [report]);
    assert.deepEqual(shop.stock.cola, { shelf: 6, backroom: 17 });
});

test('restore a waiting customer and the next sale after a miss', () => {
    let shop = new ShopState();
    shop.stock.chips.shelf = 0;
    shop.arrive('chips');
    shop = load(shop);
    assert.equal(shop.admitted, 1);
    assert.equal(shop.miss(1, 'chips'), true);
    shop = load(shop);
    assert.equal(shop.miss(1, 'chips'), false);
    assert.equal(shop.arrive('bread'), 2);
    assert.deepEqual(shop.demand, { cola: 0, chips: 1, water: 0, bread: 1 });
    assert.equal(shop.missedGross, 3);
});

test('restore precise time, reject inconsistent inventory, unpaid basket and clock', () => {
    const shop = new ShopState();
    shop.arrive('cola');
    shop.pick(1, 'cola');
    const hours = ShopHours.restore(486.75, 1);
    assert.equal(hours.exactTime, 486.75);
    assert.throws(() => ShopHours.restore(720, 1));
    const visit = { stage: 'carry', facing: 'down', sku: 'cola', paused: false, preparing: false,
        elapsed: 0.75, seconds: 2, fromY: 328, toY: 611, shop: clone(shop.snapshot()) };
    checkVisit(visit);
    assert.throws(() => checkVisit({ ...visit, stage: 'pay' }));
    visit.shop.pending.id = 2;
    assert.throws(() => ShopState.restore(visit.shop));
    visit.shop.pending.id = 1;
    visit.shop.stock.cola.shelf = -1;
    assert.throws(() => ShopState.restore(visit.shop));
});

test('fallback from corrupt primary and never overwrite unreadable records', () => {
    const store = memory();
    const saves = new ShopSave();
    assert.equal(saves.load(store, ShopState.restore), null);
    const shop = new ShopState();
    saves.write(store, shop.snapshot());
    shop.purchase({ cola: 2 });
    saves.write(store, shop.snapshot());
    const [a, b] = store.data.keys();
    assert.equal(new ShopSave().load(store, ShopState.restore).cash, 994);
    store.setItem(b, '{');
    const backup = new ShopSave();
    assert.equal(backup.load(store, ShopState.restore).cash, 1000);
    assert.match(backup.warning, /备份/);
    store.setItem(a, 'null');
    const failed = new ShopSave();
    assert.equal(failed.load(store, ShopState.restore), null);
    failed.write(store, shop.snapshot());
    assert.equal(store.getItem(a), 'null');
    assert.equal(store.getItem(b), '{');
});

test('full storage and stale windows cannot destroy the most recent save', () => {
    const store = memory();
    const first = new ShopSave(), second = new ShopSave();
    const shop = new ShopState();
    first.load(store, ShopState.restore);
    first.write(store, shop.snapshot());
    second.load(store, ShopState.restore);
    shop.purchase({ chips: 5 });
    second.write(store, shop.snapshot());
    first.write(store, new ShopState().snapshot());
    assert.match(first.warning, /其他窗口/);
    store.setItem = () => { throw Error('quota'); };
    second.write(store, new ShopState().snapshot());
    assert.match(second.warning, /保存失败/);
    assert.equal(new ShopSave().load(store, ShopState.restore).cash, 980);
});
