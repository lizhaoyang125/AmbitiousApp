import test from 'node:test';
import assert from 'node:assert/strict';
import { ShopSave } from '../assets/ShopSave.ts';
import { shops, skus, selectCatalog, products, ShopState, sportsDay, initialStockCost } from '../assets/ShopState.ts';
import { plan, starterLayout, area } from '../assets/ShopLayout.ts';

test('all four formats start with accessible displays, independent registers and valid stock', () => {
    try {
        for (const [slot, expected] of [[0,[20,4,1]],[1,[30,6,1]],[2,[56,9,2]],[3,[100,16,2]]]) {
            selectCatalog(slot);
            const shop = new ShopState(1000, 1, { mode:'rent', size:slot });
            const layout = starterLayout(slot);
            const routes = plan(layout);
            assert.deepEqual([area(slot),routes.stops.size,routes.desks.length],expected);
            assert.equal(sportsDay(2),slot===0);
            assert.equal(initialStockCost, skus.reduce((s,k)=>s+18*products[k].cost,0));
            assert.ok(shop.applyLayout(layout,0));
            for(const sku of skus) {
                shop.stock[sku].shelf = shop.shelfCapacity(sku);
                shop.serve(sku);
                assert.equal(shop.ledger.at(-1).price,shops[slot].catalog[sku].price);
            }
            const closed = shop.closeDay();
            const saved = ShopState.restore(structuredClone(shop.snapshot()));
            assert.equal(saved.cash, closed.closingCash);
            assert.ok(saved.nextDay());
        }
    } finally { selectCatalog(0); }
});

test('a write or restart in one shop leaves the other three and the legacy save intact', () => {
    const data = new Map();
    const store = { getItem:key=>data.get(key)??null, setItem:(key,value)=>data.set(key,value) };
    const slots = [-1,0,1,2,3];
    const read = slot => new ShopSave(slot).load(store,p=>p.minutes);
    for(const slot of slots) {
        const saves = new ShopSave(slot);
        assert.equal(saves.load(store,p=>p),null);
        saves.write(store,{minutes:500+slot});
    }
    const saves = new ShopSave(2);
    saves.load(store,p=>p);
    saves.write(store,{minutes:480});
    assert.deepEqual(slots.map(read),[499,500,501,480,503]);
});
