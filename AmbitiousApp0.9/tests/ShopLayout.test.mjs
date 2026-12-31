import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ShopState } from '../assets/ShopState.ts';
import { ShopFloor, pose } from '../assets/ShopFloor.ts';
import { checkVisit } from '../assets/ShopSave.ts';
import { blockedRacks, defaultLayout, copyLayout, plan, commitLayout, fixture, grid, footprint, quote, resetLayout } from '../assets/ShopLayout.ts';

const reload = shop => ShopState.restore(JSON.parse(JSON.stringify(shop.snapshot())));

test('moving is free, individual upgrades charge once and survive overnight', () => {
    const s = new ShopState();
    const draft = defaultLayout();
    draft.fixtures[4].x = 0;
    assert.equal(quote(s, draft).cost, 0);
    draft.fixtures[0].level = 3;
    draft.fixtures[2].y = 4;
    draft.fixtures[4].y = 8;
    draft.fixtures[1].level = 2;
    assert.equal(quote(s, draft).cost, 120);
    assert.equal(s.cash, 1000);
    commitLayout(s, draft);
    assert.deepEqual(s.slots, { cola: 12, chips: 8, water: 6, bread: 6 });
    assert.equal(quote(s, draft).cost, 0);
    draft.fixtures[0].level = 1;
    assert.equal(s.shelfCapacity('cola'), 12);
    assert.ok(s.restock('cola', 6));
    let shop = reload(s);
    assert.equal(shop.cash, 880);
    shop.serve('cola');
    assert.throws(() => commitLayout(shop, shop.layout));
    const report = shop.closeDay();
    assert.equal(report.closingCash, 805);
    shop = reload(shop);
    shop.nextDay();
    assert.equal(shop.cash, 805);
    assert.ok(shop.changeShelf());
    assert.equal(shop.shelfCapacity('water'), 18);
    assert.equal(shop.shelfCapacity('cola'), 0);
    assert.equal(shop.stock.cola.backroom, 17);
    assert.equal(reload(shop).investment, 0);
});

test('bounds, overlap, obstructed entry, disconnected room and missing till are rejected', () => {
    const shop = new ShopState();
    const original = structuredClone(shop.snapshot());
    for (const change of [
        l => l.fixtures[0].x = -1,
        l => l.fixtures[1].x = 2,
        l => l.fixtures[0].x = 1,
        l => l.fixtures[4].stored = true,
        l => l.fixtures.push(fixture('plant', 3, 4), fixture('plant', 4, 4)),
        l => l.fixtures.push(fixture('plant', 3, 9)),
        l => l.fixtures[4].level = 3,
    ]) {
        const layout = defaultLayout();
        change(layout);
        assert.throws(() => commitLayout(shop, layout));
        assert.deepEqual(shop.snapshot(), original);
    }
    const layout = defaultLayout();
    layout.fixtures[0].rotated = true;
    assert.throws(() => commitLayout(shop, layout), /货架下方/);
    layout.fixtures[2].y = 4;
    assert.deepEqual(footprint(layout.fixtures[0]), {w:2, h:3});
    commitLayout(shop, layout);
    assert.ok(reload(shop).layout.fixtures[0].rotated);
});

test('storing a stocked rack returns goods only if storage has sufficient space', () => {
    const shop = new ShopState();
    const draft = defaultLayout();
    draft.fixtures[1].stored = true;
    shop.stock.bread.backroom += 52;
    assert.throws(() => commitLayout(shop, draft), /后仓/);
    assert.equal(shop.stock.chips.shelf, 6);
    shop.stock.bread.backroom -= 6;
    commitLayout(shop, draft);
    assert.equal(shop.occupied, 100);
    assert.deepEqual(shop.stock.chips, { shelf: 0, backroom: 18 });
    assert.equal(shop.shelfCapacity('chips'), 0);
    const restore = copyLayout(shop.layout);
    restore.fixtures[1].stored = false;
    commitLayout(shop, restore);
    assert.ok(shop.restock('chips', 6));
    assert.equal(shop.cash, 1000);
});

test('expanded floor supports simultaneous checkouts and saves during each leg of a route', () => {
    let shop = new ShopState(1000, 1, { size: 2, mode: 'rent' });
    const layout = defaultLayout(false, 2);
    layout.fixtures.push(fixture('counter', 0, 12), fixture('water', 0, 7), fixture('plant', 4, 9));
    const routes = plan(layout);
    commitLayout(shop, layout);
    assert.equal(shop.cash, 853);
    assert.equal(shop.shelfCapacity('water'), 12);
    assert.equal(routes.desks.length, 2);
    const positions = routes.desks.flatMap(d => d.spots.map(p => JSON.stringify(p)));
    assert.ok(routes.desks.every(d => d.spots.length > 3));
    assert.equal(new Set(positions).size, positions.length);
    const shelf = sku => routes.stops.get(sku === 'water' ? 2 : 0);
    let floor = new ShopFloor(shop, shelf, [], routes);
    floor.enter('cola');
    floor.enter('water');
    floor.enter('cola');
    let simultaneous = false;
    for (let step = 0; step < 400 && floor.visits.length; step++) {
        floor.tick(0.05);
        const charging = floor.visits.filter(v => ['checkout', 'pay'].includes(v.stage));
        assert.equal(new Set(charging.map(v => v.desk)).size, charging.length);
        if (charging.length > 1) simultaneous = true;
        for (const v of floor.visits) {
            const tile = grid(layout).point(pose(v));
            assert.ok(!layout.fixtures.some(f => {
                const { w,h } = footprint(f);
                return tile.x >= f.x && tile.x < f.x+w && tile.y >= f.y && tile.y < f.y+h;
            }));
        }
        const progress = structuredClone({shop:shop.snapshot(), visits:floor.visits, arrivals:[], paused:false, preparing:false});
        shop = ShopState.restore(progress.shop);
        floor = new ShopFloor(shop, shelf, checkVisit(progress), routes);
    }
    assert.ok(simultaneous);
    assert.equal(floor.visits.length, 0);
    assert.equal(shop.ledger.length, 3);
    assert.equal(shop.cash, 865);
});

test('unaffordable construction and invalid downgrades leave the original fixtures alone', () => {
    const shop = new ShopState(40);
    const draft = defaultLayout();
    draft.fixtures[0].level = 2;
    commitLayout(shop,draft);
    draft.fixtures[0].level = 3;
    draft.fixtures[2].y = 4;
    assert.throws(() => commitLayout(shop, draft), /现金/);
    assert.throws(() => commitLayout(shop, defaultLayout()));
    assert.equal(shop.cash, 10);
    assert.equal(shop.shelfCapacity('cola'), 8);
});

test('every active rack has a full-width clear row below and shoppers face the goods', () => {
    const layout = defaultLayout();
    const tile = grid(layout).point;
    for (const [i, stop] of plan(layout).stops) {
        const f = layout.fixtures[i], { w, h } = footprint(f);
        assert.equal(stop.facing, 'up');
        assert.equal(tile(stop).y, f.y + h);
        assert.ok(tile(stop).x >= f.x && tile(stop).x < f.x + w);
    }
    const plant = fixture('plant', 0, 2);
    layout.fixtures.push(plant);
    for (const col of [0, 1, 2]) {
        plant.x = col;
        assert.deepEqual([...blockedRacks(layout)], [0]);
        assert.throws(() => plan(layout), /货架下方/);
        assert.equal(plan(layout, true).needsEdit, true);
    }
    plant.stored = true;
    assert.equal(blockedRacks(layout).size, 0);
    layout.fixtures[2].y = 8;
    assert.deepEqual([...blockedRacks(layout)], [2]);
    assert.throws(() => plan(layout), /货架下方/);
    for (const f of layout.fixtures.slice(0, 4)) f.level = 3;
    resetLayout(layout);
    assert.equal(blockedRacks(layout).size, 0);
    assert.doesNotThrow(() => plan(layout));
});

test('the line runs vertically in the aisle and bends above the register on either side', () => {
    for (const side of [0, 5]) {
        const layout = defaultLayout();
        const till = layout.fixtures[4];
        till.x = side;
        const desk = plan(layout).desks[0];
        const cells = desk.spots.map(grid(layout).point);
        // The left aisle ends one cell earlier at the stockroom door.
        assert.equal(cells.length, side === 0 ? 8 : 9);
        assert.equal(desk.facing, 'down');
        assert.equal(cells[0].y, till.y - 1);
        assert.equal(cells[0].x, till.x + 1);
        for (let i = 1; i < cells.length; i++) {
            const a = cells[i - 1], b = cells[i];
            assert.equal(Math.abs(a.x - b.x) + Math.abs(a.y - b.y), 1);
            if (i <= desk.turn) assert.equal(a.y, b.y);
            else assert.equal(a.x, b.x);
        }
        till.y = 0;
        layout.fixtures[side === 0 ? 0 : 1].stored = true;
        assert.throws(() => plan(layout), /收银台上方/);
    }
});

test('a full aisle advances through the corner in arrival order, including after a reload', () => {
    const routes = plan(defaultLayout());
    const desk = routes.desks[0];
    const shelf = sku => routes.stops.get(['cola', 'chips', 'water', 'bread'].indexOf(sku));
    let shop = new ShopState();
    let floor = new ShopFloor(shop, shelf, [], routes);
    for (const sku of ['water', 'cola', 'bread', 'chips', 'cola', 'water', 'bread', 'chips', 'water']) floor.enter(sku);
    assert.throws(() => floor.enter('cola'), /已满/);
    const seen = new Set();
    let longest = 0, restored = false;
    for (let step = 0; step < 1000 && floor.visits.length; step++) {
        floor.tick(0.05);
        const line = floor.line;
        longest = Math.max(longest, line.length);
        for (const [i,v] of line.entries()) {
            seen.add(v.id);
            if (v.stage === 'checkout') {
                assert.equal(i, 0);
                assert.deepEqual(pose(v), { ...desk.spots[0], facing: 'down' });
            } else if (v.stage === 'queue' && !v.path && i > 0) {
                const next = desk.spots[i-1], here = desk.spots[i];
                if (v.x === here.x && v.toY === here.y)
                    assert.equal(v.facing, next.x > here.x ? 'right' : 'down');
            }
        }
        if (line.length >= 5 && line.some(v => v.path) && !restored) {
            const save = structuredClone({ shop: shop.snapshot(), visits: floor.visits, arrivals: [], paused:true, preparing:false });
            shop = ShopState.restore(save.shop);
            const before = floor.visits.map(pose);
            floor = new ShopFloor(shop, shelf, checkVisit(save), routes);
            assert.deepEqual(floor.visits.map(pose), before);
            restored = true;
        }
    }
    assert.ok(restored && longest >= 5);
    assert.equal(floor.visits.length, 0);
    assert.equal(shop.ledger.length, 9);
    assert.deepEqual(shop.ledger.map(sale => sale.id), [...seen]);
});

test('changing one display exchanges stock, persists and preserves the standard expansion', () => {
    const shop = new ShopState();
    const layout = defaultLayout();
    const cash = shop.cash;
    assert.equal(shop.changeRack(layout, 4, 'bread'), false);
    assert.equal(shop.changeRack(layout, 1, 'chips'), false);
    assert.ok(shop.changeRack(layout, 1, 'bread'));
    assert.equal(shop.cash, cash);
    assert.deepEqual(shop.stock.chips, { shelf: 0, backroom: 18 });
    assert.deepEqual(shop.stock.bread, { shelf: 12, backroom: 6 });
    assert.equal(shop.changeRack(layout, 1, 'water'), false);
    const saved = reload(shop);
    plan(saved.layout);
    assert.deepEqual(saved.layout.fixtures.map(f => f.kind), ['cola', 'bread', 'water', 'bread', 'counter']);
    assert.ok(saved.changeRack(saved.layout, 3, 'water'));
    assert.equal(saved.shelfCapacity('bread'), 6);
    assert.equal(saved.shelfCapacity('water'), 12);
    saved.closeDay();
    saved.nextDay();
    saved.closeDay();
    saved.nextDay();
    assert.ok(saved.invest('shelves'));
    assert.equal(saved.shelfCapacity('water'), 16);
    assert.equal(saved.shelfCapacity('chips'), 0);
    saved.arrive('water');
    assert.equal(saved.changeRack(saved.layout, 0, 'bread'), false);
});

test('a full backroom permits an even exchange but rejects overflow atomically', () => {
    const shop = new ShopState();
    const layout = defaultLayout();
    assert.ok(shop.purchase({ bread: 52 }));
    assert.ok(shop.changeRack(layout, 2, 'chips'));
    assert.equal(shop.occupied, 100);
    assert.ok(shop.changeRack(shop.layout, 3, 'chips'));
    const before = JSON.stringify(shop.snapshot());
    assert.equal(shop.rackChange(shop.layout, 0, 'chips').shortage, 6);
    assert.equal(shop.changeRack(shop.layout, 0, 'chips'), false);
    assert.equal(JSON.stringify(shop.snapshot()), before);
});

test('legacy water displays become individually editable without losing upgrades', () => {
    const shop = new ShopState();
    shop.closeDay();
    shop.nextDay();
    assert.ok(shop.changeShelf());
    const layout = defaultLayout();
    layout.fixtures[1].level = 2;
    commitLayout(shop, layout);
    const saved = reload(shop);
    assert.ok(saved.changeRack(saved.layout, 2, 'cola'));
    assert.equal(saved.layout.fixtures[0].kind, 'water');
    assert.equal(saved.layout.fixtures[1].level, 2);
    assert.equal(saved.shelfCapacity('cola'), 6);
    assert.equal(saved.shelfCapacity('water'), 6);
    assert.equal(saved.customLayout, true);
    plan(reload(saved).layout);
});
