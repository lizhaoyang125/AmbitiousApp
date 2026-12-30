import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initialCash, ShopState, siteTerms, branchCash, branchFunding, chainTotals, dailyRent } from '../assets/ShopState.ts';
import { area, sizes, panLimit, grid, defaultLayout, plan, resetLayout, commitLayout, fixture, canAdd, migrateVisits } from '../assets/ShopLayout.ts';
import { ShopFloor, pose } from '../assets/ShopFloor.ts';

const save = shop => structuredClone(shop.snapshot());
const reload = shop => ShopState.restore(save(shop));

test('four cells per square metre, constant fixture scale and edge-to-edge pan', () => {
    assert.deepEqual(sizes.map((s, i) => [s.name, area(i), s.racks, s.counters]), [
        ['小型', 20, 4, 1], ['中型', 30, 6, 1], ['大型', 56, 10, 2], ['超大型', 100, 18, 3],
    ]);
    for (const [size, s] of sizes.entries()) {
        const layout = defaultLayout(false, size);
        const g = grid(layout), limit = panLimit(size);
        assert.equal(g.left + limit.x, 16);
        assert.equal(g.top + limit.y, 240);
        assert.equal(g.left + g.width*g.cell - limit.x, 344);
        assert.equal(g.top + g.height*g.cell - limit.y, 650);
        assert.equal(g.cell, 41);
        const routes = plan(layout);
        assert.equal(routes.stops.size, 4);
        assert.deepEqual(g.point(routes.entrance), { x: s.width/2-1, y: s.height-1 });
        assert.deepEqual(g.point(routes.backroom), { x: s.width/2-1, y: 0 });
        const old = structuredClone(layout);
        resetLayout(layout);
        assert.deepEqual(old, layout);
        for (let i = 4; i < s.racks; i++) {
            assert.ok(canAdd(layout, 'water'));
            layout.fixtures.push(fixture('water'));
        }
        assert.equal(canAdd(layout, 'cola'), false);
    }
});

test('a site is locked at selection even before any saved furniture, in both directions', () => {
    const shop = new ShopState(initialCash, 1, { size: 1, mode: 'rent' });
    for (const size of [0, 2, 3]) {
        const other = defaultLayout(false, size);
        assert.throws(() => commitLayout(shop, other), /面积固定/);
        assert.equal(shop.applyLayout(other, 0), false);
    }
    commitLayout(shop, defaultLayout(false, 1));
    const snapshot = save(shop);
    snapshot.layout.size = 2;
    assert.throws(() => ShopState.restore(snapshot), /面积/);
    assert.equal(shop.cash, initialCash);
    assert.throws(() => siteTerms({ size: 4, mode: 'rent' }));
    assert.throws(() => siteTerms({ size: 0, mode: 'other' }));
});

test('all twelve first-store contracts charge once, daily rents survive closing and reload', () => {
    for (const size of sizes.keys()) for (const mode of ['rent', 'buy', 'build']) {
        const site = { size, mode };
        const { upfront, rent } = siteTerms(site);
        assert.equal(rent, mode === 'buy' ? 0 : (80 + size*10) / (mode === 'build' ? 2 : 1));
        assert.equal(upfront === 0, mode === 'rent');
        let shop = new ShopState(initialCash, 1, site);
        assert.equal(shop.cash, initialCash-upfront);
        assert.ok(shop.cash >= 0);
        commitLayout(shop, defaultLayout(false, size));
        assert.equal(shop.closeDay().investment, upfront);
        shop = reload(shop);
        assert.deepEqual(shop.site, site);
        assert.equal(shop.cash, initialCash-upfront-rent);
        assert.ok(shop.nextDay());
        assert.equal(shop.closeDay().investment, 0);
        assert.equal(reload(shop).cash, initialCash-upfront-2*rent);
    }
});

test('the first shop funds the branch site once and each store keeps its own rent', () => {
    let first = new ShopState(3000, 1, { mode: 'build', size: 1 });
    while (first.day < 8) { first.closeDay(); first.nextDay(); }
    assert.ok(first.setManager(true));
    const before = first.cash;
    const site = { mode: 'buy', size: 3 };
    const branch = first.openBranch(site);
    const cost = branchFunding + siteTerms(site).upfront;
    assert.equal(first.cash, before-cost);
    assert.equal(branch.cash, branchCash);
    assert.equal(chainTotals(first, branch).investment, cost-branchCash);
    assert.equal(chainTotals(first, branch).rent, 45);
    first.closeDay();
    branch.closeDay();
    const pair = ShopState.restorePair(save(branch), save(first));
    assert.deepEqual(pair.state.site, site);
    assert.equal(pair.other.cash, before-cost-45);
    assert.equal(pair.state.cash, branchCash);
    pair.state.nextDay(); pair.other.nextDay();
    assert.equal(pair.other.branchPayment, 0);
    assert.equal(pair.state.investment, 0);
    const mismatch = save(branch);
    mismatch.site.size = 2;
    assert.throws(() => ShopState.restorePair(save(first), mismatch), /分店合同/);
});

test('branch funding requires enough for the chosen size and the first shop rent', () => {
    const site = { mode: 'rent', size: 3 };
    const first = new ShopState(branchFunding + 110*8 + 16, 1, site);
    while (first.day < 8) { first.closeDay(); first.nextDay(); }
    assert.ok(first.setManager(true));
    assert.equal(first.openBranch({ mode: 'build', size: 0 }), null);
    assert.equal(first.branchPayment, 0);
    assert.ok(first.openBranch(site));
    assert.equal(first.cash, 110);
});

test('legacy expanded shops retain the paid layout and old daily rent, including moving customers', () => {
    const snapshot = save(new ShopState());
    delete snapshot.site;
    snapshot.layout = defaultLayout(false, 3);
    snapshot.renovation = 880;
    const shop = ShopState.restore(snapshot);
    assert.equal(shop.cash, initialCash-880);
    assert.equal(shop.site.size, 3);
    assert.equal(shop.rent, dailyRent);
    const routes = plan(shop.layout);
    const floor = new ShopFloor(shop, () => routes.stops.get(0), [], routes);
    floor.enter('cola');
    floor.tick(0.05);
    const old = structuredClone(floor.visits);
    const v = old[0];
    const x = a => 180 + (a-180)/2.5, y = a => 445 + (a-445)/2.5;
    v.x = x(v.x); v.fromY = y(v.fromY); v.toY = y(v.toY);
    v.path = v.path.map(p => ({ x: x(p.x), y: y(p.y) }));
    v.seconds /= 2.5; v.elapsed /= 2.5;
    migrateVisits(3, old);
    assert.deepEqual(pose(v), pose(floor.visits[0]));
    const restored = new ShopFloor(shop, () => routes.stops.get(0), old, routes);
    for (let i = 0; i < 500 && restored.visits.length; i++) restored.tick(0.05);
    assert.equal(shop.ledger.length, 1);
    shop.closeDay();
    assert.equal(reload(shop).rent, dailyRent);
});
