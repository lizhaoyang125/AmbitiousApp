import test from 'node:test';
import assert from 'node:assert/strict';
import { districtAt, districts, listings, lot, marketAt, rivals } from '../assets/CityView.ts';
import { dailyVisitors, ShopHours, closing } from '../assets/ShopHours.ts';
import { ShopState, shops } from '../assets/ShopState.ts';

const neighbors = rivals.map(rival => ({...rival,rival}));
const first = {slot:0,point:lot(0,false),save:{}};
const lease = listings.find(l => l.name === '石桥街');
const rental = {slot:0,point:lease.point,lease,save:{}};

test('only active shops of the same district and format divide its demand', () => {
    const stores = [...neighbors, first, {...rental,slot:1}, {...rental,point:lot(1,false)},
        {...rental,save:undefined}, {...rental,suspended:true}];
    const market = marketAt(stores,lease.point,0);
    assert.equal(market.rivals,1);
    assert.deepEqual(market.own,[first]);
    assert.equal(market.demand,100);
    assert.equal(market.share(),1);
    assert.equal(dailyVisitors(false,0,market.share(1)),33);
    assert.equal(dailyVisitors(false,0,marketAt([...stores,rental],first.point,0).share()),33);
    assert.equal(marketAt(stores,lease.point,2).share(1),1);
});

test('opening, replacing and suspending a chain count the live stores exactly once', () => {
    const branch = {...first,point:lot(0,true)};
    const stores = [...neighbors,first,branch,rental];
    const live = marketAt(stores,first.point,0,0);
    assert.deepEqual(live.own,[rental]);
    assert.equal(live.share(2),marketAt(stores,first.point,0).share());
    assert.equal(dailyVisitors(false,0,live.share(2)),25);
    assert.equal(dailyVisitors(false,0,live.share(1)),33);
    const closed = [...neighbors,{...first,suspended:true},{...branch,suspended:true},rental];
    assert.equal(marketAt(closed,rental.point,0).share(),1);
    assert.equal(marketAt(closed,first.point,0,0).share(2),live.share(2));
});

test('a saved partial day keeps its arrival times when a nearby shop closes', () => {
    const share = marketAt([...neighbors,first,rental],lease.point,0).share();
    const day = new ShopHours(1,Math.random,0,share);
    const shop = new ShopState();
    while (shop.admitted<day.waveEndCount) shop.serve('cola');
    day.skip();
    const restored = ShopHours.restore(day.exactTime,shop.admitted,1,[...day.arrivals],false,0,share);
    assert.deepEqual(restored.arrivals,day.arrivals);
    while (!restored.ended) {
        while (shop.admitted<restored.waveEndCount) shop.serve('cola');
        restored.skip();
    }
    assert.equal(shop.admitted,33);
    assert.equal(restored.time,closing);
    assert.ok(shop.closeDay());
    const tomorrow = marketAt([...neighbors,first,{...rental,suspended:true}],first.point,0);
    assert.equal(new ShopHours(2,null,0,tomorrow.share()).arrivals.length,50);
    const old = new ShopHours(1,null);
    assert.equal(ShopHours.restore(480,0,1,old.arrivals).arrivals.length,50);
    assert.throws(()=>ShopHours.restore(480,0,1,old.arrivals,false,0,share));
});

test('all district/category forecasts match scheduled arrivals including flooring and weekends', () => {
    for (const zone of districts) {
        const site = listings.find(l => districtAt(l.point) === zone);
        for (const slot of shops.keys()) {
            const market = marketAt(neighbors,site.point,slot);
            assert.ok(market.demand>0);
            for (const day of [1,6]) for (const bonus of [0,10,20]) {
                const attraction = site.attraction+bonus;
                let last = Infinity;
                for (let n=1;n<=4;n++) {
                    const share = market.share(n);
                    const expected = dailyVisitors(day===6,attraction,share);
                    const hours = new ShopHours(day,null,attraction,share);
                    assert.equal(hours.arrivals.length,expected);
                    assert.ok(expected<=last);
                    last = expected;
                    while (!hours.ended) hours.skip();
                    assert.equal(ShopHours.restore(closing,expected,day,hours.arrivals,false,attraction,share).share,share);
                }
            }
        }
    }
    assert.equal(dailyVisitors(true,20,2/3),48);
    for (const bad of [0,-1,1.1,NaN,Infinity]) assert.throws(()=>new ShopHours(1,null,0,bad));
});

