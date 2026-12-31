import test from 'node:test';
import assert from 'node:assert/strict';
import { CityView, suppliers, districtAt, listings, rivals, lot } from '../assets/CityView.ts';
import { ShopState, shops, skus, selectCatalog, products } from '../assets/ShopState.ts';
import { contracted, signSupplier, orderFromSupplier } from '../assets/ShopSave.ts';

function memory() {
    const data = new Map();
    return { getItem:key=>data.get(key) ?? null, setItem:(key,value)=>data.set(key,value) };
}
function sunday(empty=true,cash=10000) {
    const shop=new ShopState(cash+560);
    if (empty) for (const sku of skus) shop.stock[sku].backroom=0;
    for (let day=1;day<=7;day++) {
        shop.closeDay();
        if (day!==7) shop.nextDay();
    }
    return shop;
}
const mixed={cola:25,chips:25,water:25,bread:25};
const reload=shop=>ShopState.restore(JSON.parse(JSON.stringify(shop.snapshot())));

test('supplier lots and pins are reachable and distinct from both shop and branch lots',()=>{
    const view=new CityView();
    const sites=[...rivals.map(s=>s.point),...listings.flatMap(s=>[s.point,s.branch]),
        ...shops.flatMap((s,i)=>[lot(i,false),lot(i,true)]),...suppliers.map(s=>s.point)];
    assert.deepEqual(suppliers.map(s=>districtAt(s.point).name),['老城区','工业区','港口区']);
    for (const {point} of suppliers) {
        view.zoom=.82;
        view.move(-point.x*view.zoom,-point.y*view.zoom-210);
        const pos=view.screen(point);
        assert.ok(Math.abs(pos.x-180)<1 && Math.abs(pos.y-180)<1);
        for (const p of [pos,{x:pos.x,y:pos.y-56*view.zoom-11}])
            assert.deepEqual(sites.filter(s=>view.hits(p,s)),[point]);
    }
});

test('local buying needs no agreement, weekly channels are independently signed across stores',()=>{
    const store=memory(), shop=sunday();
    assert.ok(new ShopState().purchase({water:1}));
    assert.equal(orderFromSupplier(store,shop,'wholesale',{water:5}),false);
    assert.equal(orderFromSupplier(store,shop,'trade',mixed),false);
    assert.ok(signSupplier(store,'wholesale'));
    assert.ok(signSupplier(store,'wholesale'));
    assert.equal(contracted(store,'trade'),false);
    assert.ok(orderFromSupplier(store,shop,'wholesale',{water:5}));
    assert.equal(shop.delivery.total,4);
    assert.ok(signSupplier(store,'trade'));
    assert.equal(orderFromSupplier(store,shop,'trade',mixed),false);
    assert.ok(shop.cancelWholesale());
    assert.ok(orderFromSupplier(store,shop,'trade',mixed));
    assert.ok(orderFromSupplier(store,sunday(),'wholesale',{water:5}));
    assert.equal(signSupplier({getItem:()=>null,setItem(){ throw Error(); }},'trade'),false);
    assert.equal(contracted({getItem(){ throw Error(); }},'wholesale'),false);
});

test('trade orders require 100 units, full boxes, free storage and sufficient money',()=>{
    for (const [s,cart] of [[sunday(),{water:95}],[sunday(),{water:99,cola:1}],
        [sunday(false),mixed],[sunday(),{water:105}],[sunday(true,59),{water:100}],[new ShopState(),mixed]]) {
        const before=structuredClone(s.snapshot());
        assert.equal(s.placeWholesale(cart,'trade'),false);
        assert.deepEqual(before,s.snapshot());
    }
    const shop=sunday(true,60);
    assert.ok(shop.placeWholesale({water:100},'trade'));
    assert.equal(shop.delivery.cashAfter,0);
    assert.equal(shop.delivery.spaceAfter,0);
});

test('mixed trade orders debit once, preserve actual FIFO costs and survive reload in every catalog',()=>{
    try {
        for(const i of shops.keys()) {
            selectCatalog(i);
            let shop=sunday(true,100000);
            const total=skus.reduce((n,sku)=>n+products[sku].cost*15,0);
            assert.ok(shop.placeWholesale(mixed,'trade'));
            assert.equal(shop.delivery.total,total);
            assert.equal(shop.occupied,0);
            assert.equal(shop.spending,0);
            const bad=structuredClone(shop.snapshot());
            bad.delivery.channel='wholesale';
            assert.throws(()=>ShopState.restore(bad));
            shop=reload(shop);
            assert.ok(shop.nextDay());
            shop=reload(shop);
            assert.equal(shop.cash,100000-total);
            assert.equal(shop.occupied,100);
            assert.equal(shop.delivery,null);
            assert.equal(shop.purchases[0].channel,'trade');
            for (let n=0;n<6;n++) shop.serve('cola');
            assert.ok(shop.restock('cola',6));
            shop.serve('cola');
            assert.equal(shop.ledger[6].cost,products.cola.cost*6/10);
            assert.ok(shop.closeDay());
            const next=reload(shop);
            assert.ok(next.nextDay());
            assert.equal(next.spending,0);
            assert.equal(next.cash,shop.cash);
        }
    } finally { selectCatalog(0); }
});

test('legacy pending wholesale orders still load without a channel tag',()=>{
    const shop=sunday();
    shop.placeWholesale({water:5});
    const data=structuredClone(shop.snapshot());
    delete data.delivery.channel;
    const restored=ShopState.restore(data);
    assert.ok(restored.nextDay());
    assert.equal(restored.spending,4);
});
