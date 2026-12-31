import test from 'node:test';
import assert from 'node:assert/strict';
import { CityView, districtAt, districts, listings, lot, rivals } from '../assets/CityView.ts';
import { ShopState, shops, selectCatalog, siteTerms, initialCash } from '../assets/ShopState.ts';
import { starterLayout, area } from '../assets/ShopLayout.ts';
import { ShopHours, dailyVisitors } from '../assets/ShopHours.ts';
import { ShopSave } from '../assets/ShopSave.ts';

test('every district offers a lease and a rival, without overlapping existing stores or branch sites', () => {
    for (const zone of districts) {
        assert.equal(listings.filter(l => districtAt(l.point) === zone).length, 1);
        assert.ok(rivals.some(r => districtAt(r.point) === zone));
    }
    assert.equal(new Set(listings.map(l => l.id)).size, listings.length);
    assert.ok(listings.every(l => l.id >= shops.length && districtAt(l.point) === districtAt(l.branch)));
    assert.ok(rivals.every(r => shops[r.slot]));
    assert.ok([...listings,...rivals].every(l => area(l.size) > 0 && l.rate > 0 && l.pedestrians > 0));
    const view = new CityView();
    const points = [...shops.flatMap((_,i) => [lot(i,true),lot(i,false)]),
        ...listings.flatMap(l => [l.point,l.branch]), ...rivals.map(r => r.point)];
    for (const point of points) {
        view.move(-point.x*view.zoom,-point.y*view.zoom);
        assert.deepEqual(points.filter(site => view.hits(view.screen(point),site)),[point]);
    }
});

function rent(l) {
    return new ShopState(initialCash,1,{size:l.size,mode:'rent',dailyRate:l.rate,attraction:l.attraction});
}

test('all four catalogs retain the signed site, scheduled traffic and exact rent on reload', () => {
    try {
        for (const slot of shops.keys()) {
            selectCatalog(slot);
            for (const lease of listings) {
                const shop = rent(lease);
                if (lease.size) assert.ok(shop.applyLayout(starterLayout(lease.size),0));
                const day = new ShopHours(1,null,shop.attraction);
                assert.equal(day.arrivals.length,dailyVisitors(false,lease.attraction));
                assert.equal(shop.closeDay().rent,lease.rate);
                const restored = ShopState.restore(structuredClone(shop.snapshot()));
                assert.equal(restored.cash,initialCash-lease.rate);
                assert.equal(restored.site.size,lease.size);
                assert.equal(restored.attraction,lease.attraction);
                assert.equal(restored.rent,lease.rate);
                assert.ok(restored.nextDay());
                assert.equal(restored.cash,initialCash-lease.rate);
            }
        }
    } finally { selectCatalog(0); }
});

test('same-catalog leases and original starter shop have separate save slots', () => {
    const data = new Map();
    const store = {getItem:key=>data.get(key) ?? null,setItem:(key,value)=>data.set(key,value)};
    const slots = [[0,new ShopState()], ...listings.map(l => [l.id,rent(l)])];
    for (const [id,shop] of slots) {
        const save = new ShopSave(id);
        assert.equal(save.load(store,p=>p),null);
        save.write(store,{catalog:0,shop:shop.snapshot()});
    }
    for (const [id,shop] of slots) {
        const progress = new ShopSave(id).load(store,p=>p);
        assert.equal(progress.catalog,0);
        assert.deepEqual(ShopState.restore(progress.shop).site,shop.site);
    }
});

test('invalid rent and traffic overrides cannot be loaded', () => {
    const site = {size:0,mode:'rent'};
    for (const dailyRate of [-1,0,NaN,12.5]) assert.throws(()=>siteTerms({...site,dailyRate}));
    for (const attraction of [-51,51,NaN,0.1]) assert.throws(()=>siteTerms({...site,attraction}));
    assert.throws(()=>siteTerms({...site,mode:'buy',dailyRate:32}));
});

