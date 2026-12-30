import test from 'node:test';
import assert from 'node:assert/strict';
import { ShopState, amount, branchCash, branchFunding, chainTotals, dailyRent, initialStockCost,
    managerWage, setupFee, skus } from '../assets/ShopState.ts';

function prepare(day = 8, cash = 900) {
    const shop = new ShopState(cash + dailyRent * (day - 1));
    while (shop.day < day) {
        shop.closeDay();
        assert.ok(shop.nextDay());
    }
    return shop;
}

function open(day, cash) {
    const first = prepare(day, cash);
    assert.ok(first.setManager(true));
    const branch = first.openBranch();
    assert.ok(branch);
    return [first, branch];
}

const save = shop => structuredClone(shop.snapshot());

test('manager replaces the clerk only before opening from day eight', () => {
    const shop = prepare(7);
    assert.equal(shop.setManager(true), false);
    assert.ok(shop.invest('clerk'));
    shop.closeDay();
    shop.nextDay();
    const before = shop.cash + shop.wages;
    assert.equal(shop.openBranch(), null);
    assert.ok(shop.setManager(true));
    assert.equal(shop.cash, before - managerWage);
    assert.ok(shop.setManager(false));
    assert.equal(shop.cash, before);
    assert.ok(shop.setManager(true));
    shop.serve('cola');
    assert.equal(shop.setManager(false), false);
    assert.equal(shop.openBranch(), null);
    assert.equal(prepare(8, managerWage - 1).setManager(true), false);
});

test('a single transfer funds inventory and working capital, leaving rent in the first shop', () => {
    const threshold = branchFunding + managerWage + dailyRent;
    const short = prepare(8, threshold - 1);
    short.setManager(true);
    assert.equal(short.openBranch(), null);
    assert.equal(short.branchPayment, 0);
    const [first, branch] = open(8, threshold);
    assert.equal(first.cash, dailyRent);
    assert.equal(branch.cash, branchCash);
    assert.equal(chainTotals(branch).inventory, initialStockCost);
    assert.equal(chainTotals(first, branch).cash + initialStockCost + setupFee + managerWage, threshold);
    assert.equal(chainTotals(first, branch).investment, initialStockCost + setupFee);
    assert.equal(chainTotals(first).investment, branchFunding);
    assert.equal(first.openBranch(), null);
    assert.equal(first.setManager(false), false);
    assert.equal(branch.setManager(true), false);
    assert.equal(branch.openBranch(), null);
    assert.ok(branch.invest('clerk'));
    assert.equal(first.wages, managerWage);
    assert.ok(branch.purchase({ water: 10 }));
    assert.equal(first.stock.water.backroom, 12);
    assert.equal(first.cash, dailyRent);
});

test('manager buys at the low stock threshold and respects rent, warehouse and display limits', () => {
    const [shop, branch] = open();
    for (let i = 0; i < 16; i++) shop.serve('cola');
    assert.equal(shop.spending, 0);
    shop.serve('cola');
    assert.equal(shop.spending, 18);
    assert.equal(shop.purchases[0].byManager, true);
    assert.equal(shop.autoFills > 0, true);
    assert.equal(branch.spending, 0);
    assert.equal(shop.gross, 34);
    const poor = prepare(8, managerWage + dailyRent + 5);
    poor.setManager(true);
    poor.stock.cola = { shelf: 0, backroom: 0 };
    poor.arrive('cola');
    assert.equal(poor.cash, dailyRent + 2);
    assert.equal(poor.stock.cola.shelf, 1);
    const full = prepare();
    full.setManager(true);
    full.stock.cola = { shelf: 0, backroom: 0 };
    assert.ok(full.purchase({ chips: 64 }));
    full.serve('cola');
    assert.equal(full.missed, 1);
    const removed = prepare();
    removed.setManager(true);
    removed.stock.cola = { shelf: 0, backroom: 0 };
    removed.changeShelf();
    removed.serve('cola');
    assert.equal(removed.spending, 0);
    assert.equal(removed.missed, 1);
});

test('both receipts reconcile to the overview after reloading with an unpaid basket', () => {
    const [first, branch] = open();
    for (let i = 0; i < 49; i++) {
        first.serve(skus[i % 4]);
        branch.serve('bread');
    }
    first.serve('water');
    const id = branch.arrive('cola');
    branch.pick(id, 'cola');
    const { state, other } = ShopState.restorePair(save(branch), save(first));
    assert.ok(state.pay(id));
    assert.equal(state.pay(id), false);
    const receipts = [state.closeDay(), other.closeDay()];
    const totals = chainTotals(state, other);
    for (const key of ['profit', 'gross', 'sold', 'missed', 'wages', 'rent', 'revenue', 'spending']) {
        assert.equal(totals[key], amount(receipts[0][key] + receipts[1][key]));
    }
    assert.equal(totals.sold + totals.missed, 100);
    assert.equal(totals.cash, receipts[0].closingCash + receipts[1].closingCash);
    assert.equal(totals.cash, 900 + totals.revenue - totals.spending - totals.wages - totals.rent - totals.investment);
    assert.equal(other.closeDay(), receipts[1]);
    const loaded = ShopState.restorePair(save(other), save(state));
    assert.deepEqual(chainTotals(loaded.state, loaded.other), totals);
    loaded.state.nextDay();
    loaded.other.nextDay();
    assert.equal(loaded.state.branchPayment, 0);
    assert.equal(loaded.state.cash, receipts[1].closingCash - managerWage);
    assert.equal(loaded.other.cash, receipts[0].closingCash);
});

test('partial first week and separate Sunday orders survive reload and post once on Monday', () => {
    const [first, branch] = open(14);
    first.serve('chips');
    branch.serve('water');
    first.closeDay();
    branch.closeDay();
    assert.equal(branch.report(13), undefined);
    assert.equal(branch.history.length, 1);
    assert.equal(branch.week(7), null);
    assert.equal(branch.week(14).start, 14);
    assert.equal(branch.week(14).rent, dailyRent);
    assert.equal(first.week(14).rent, dailyRent * 7);
    assert.ok(first.placeWholesale({ chips: 10 }));
    assert.ok(branch.placeWholesale({ bread: 5 }));
    const { state, other } = ShopState.restorePair(save(first), save(branch));
    for (const shop of [state, other]) {
        const order = shop.delivery;
        assert.ok(shop.nextDay());
        assert.equal(shop.nextDay(), false);
        assert.equal(shop.cash, order.cashAfter);
        assert.equal(shop.purchases.length, 1);
        assert.equal(shop.delivery, null);
    }
    assert.deepEqual([state.stock.chips.backroom, other.stock.chips.backroom], [22, 12]);
    assert.deepEqual([state.stock.bread.backroom, other.stock.bread.backroom], [12, 17]);
    assert.ok(ShopState.restorePair(save(other), save(state)));
});

test('legacy single shops load and incomplete or inconsistent pairs are rejected', () => {
    const old = save(prepare());
    for (const key of ['branchDay', 'firstDay', 'managed']) delete old[key];
    assert.equal(ShopState.restorePair(old).state.firstDay, 1);
    const [first, branch] = open();
    assert.throws(() => ShopState.restorePair(save(first)));
    assert.throws(() => ShopState.restorePair(save(branch)));
    assert.throws(() => ShopState.restorePair(save(first), save(first)));
    first.serve('cola');
    assert.throws(() => ShopState.restorePair(save(first), save(branch)));
    branch.arrive('water');
    assert.throws(() => ShopState.restorePair(save(first), save(branch)));
    assert.ok(ShopState.restorePair(save(branch), save(first)));
});
