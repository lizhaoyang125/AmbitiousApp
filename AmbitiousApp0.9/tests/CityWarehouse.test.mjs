import test from 'node:test';
import assert from 'node:assert/strict';
import { ShopState, warehouseTypes, chainTotals, products, volume, selectCatalog, skus, shops } from '../assets/ShopState.ts';
import { suppliers, districtAt, warehousePoint, listings, rivals, lot, CityView } from '../assets/CityView.ts';

const copy=s=>structuredClone(s.snapshot());
const reload=s=>ShopState.restore(copy(s));
function prepare(day) {
    const shop=new ShopState(10000);
    while(shop.day<day) {
        shop.closeDay();
        assert.ok(shop.nextDay());
    }
    return shop;
}
function sunday() {
    const shop=prepare(7);
    assert.ok(shop.acquireWarehouse(0,'rent'));
    shop.closeDay();
    return shop;
}
const cart={cola:30,chips:25,water:25,bread:25};

test('warehouse is a separate reachable building, including at full buildout',()=>{
    const view=new CityView();
    const points=[warehousePoint,...suppliers.map(s=>s.point),...listings.flatMap(l=>[l.point,l.branch]),
        ...rivals.map(r=>r.point),...shops.flatMap((_,i)=>[lot(i,true),lot(i,false)])];
    const p=view.screen(warehousePoint);
    assert.equal(districtAt(warehousePoint).name,'商业中心');
    assert.ok(p.x>20 && p.y<700);
    for(const dy of [0,-56*view.zoom-11]) assert.deepEqual(points.filter(pt=>view.hits({x:p.x,y:p.y+dy},pt)),[warehousePoint]);
});

test('each tier bills once per day, purchase is capital expenditure, release requires an empty rental',()=>{
    assert.deepEqual(warehouseTypes.map(t=>[t.racks,t.capacity,t.parking]),[[6,300,1],[16,800,3],[40,2000,6]]);
    for (const [i,t] of warehouseTypes.entries()) for(const mode of ['rent','buy']) {
        const fee=mode==='rent'?t.rent:t.upkeep;
        const price=mode==='rent'?0:t.price;
        assert.equal(new ShopState(79+fee+price).acquireWarehouse(i,mode),false);
        let s=new ShopState(5000);
        assert.ok(s.acquireWarehouse(i,mode));
        assert.equal(s.acquireWarehouse(i,mode),false);
        assert.equal(s.cash,5000-price);
        assert.equal(s.investment,price);
        assert.equal(s.warehouseFree,t.capacity);
        assert.ok(s.transfer('chips',4,true));
        assert.equal(s.warehouseFree,t.capacity-8);
        assert.equal(s.releaseWarehouse(),false);
        const report=s.closeDay();
        assert.equal(report.warehouseFee,fee);
        assert.equal(report.profit,-80-fee);
        assert.equal(report.closingCash,5000-price-80-fee);
        s=reload(s);
        assert.deepEqual(s.closeDay(),report);
        assert.ok(s.nextDay());
        assert.equal(s.investment,0);
        assert.ok(s.transfer('chips',4,false));
        assert.equal(s.releaseWarehouse(),mode==='rent');
        assert.equal(reload(s).warehouseFee,mode==='rent'?0:fee);
    }
});

test('105-piece shipment reserves volume, survives reload and cancellation, and posts once',()=>{
    let s=sunday();
    const cash=s.cash;
    assert.equal(s.placeWholesale(cart,'trade'),false);
    assert.equal(s.placeWholesale({chips:155},'trade',true),false);
    assert.ok(s.placeWholesale(cart,'trade',true));
    assert.equal(s.warehouseReserved,155);
    assert.equal(s.warehouseFree,145);
    assert.equal(s.warehouseUsed,0);
    assert.equal(s.cash,cash);
    s=reload(s);
    assert.ok(s.cancelWholesale());
    assert.equal(s.warehouseFree,300);
    assert.ok(s.placeWholesale(cart,'trade',true));
    s=reload(s);
    assert.ok(s.nextDay());
    assert.equal(s.occupied,48);
    assert.equal(s.warehouseUsed,155);
    assert.equal(s.warehouseReserved,0);
    assert.equal(s.spending,174);
    assert.equal(s.cash,cash-174);
    s=reload(s);
    assert.equal(s.nextDay(),false);
    assert.equal(s.cash,cash-174);
    assert.ok(s.transfer('cola',30,false));
    assert.equal(s.transfer('chips',23,false),false);
    assert.ok(s.transfer('chips',22,false));
    assert.equal(s.occupied,100);
    assert.equal(s.spending,174);
    assert.equal(s.warehouseUsed,81);
    assert.equal(reload(s).warehouseUsed,81);
});

test('two stores reserve against one pool, can cancel in either order and split stock without a second charge',()=>{
    let first=prepare(14);
    assert.ok(first.setManager(true));
    let branch=first.openBranch();
    assert.ok(first.acquireWarehouse(0,'rent'));
    first.closeDay();branch.closeDay();
    assert.equal(branch.warehouseFee,0);
    assert.ok(branch.placeWholesale({water:100},'trade',true));
    assert.equal(first.placeWholesale({chips:105},'trade',true),false);
    assert.ok(first.placeWholesale({chips:100},'trade',true));
    assert.equal(first.warehouseFree,0);
    ({state:branch,other:first}=ShopState.restorePair(copy(branch),copy(first)));
    assert.equal(branch.warehouseReserved,300);
    assert.ok(first.cancelWholesale());
    assert.equal(branch.delivery.spaceAfter,200);
    assert.ok(first.placeWholesale({chips:100},'trade',true));
    ({state:first,other:branch}=ShopState.restorePair(copy(first),copy(branch)));
    assert.ok(branch.nextDay());
    assert.ok(first.nextDay());
    const before=chainTotals(first,branch);
    assert.equal(before.spending,300);
    assert.equal(first.warehouseUsed,300);
    assert.ok(first.transfer('chips',40,false));
    assert.ok(branch.transfer('chips',50,false));
    assert.equal(branch.warehouse.stock.chips.length,10);
    assert.equal(first.warehouseUsed,120);
    assert.deepEqual(chainTotals(first,branch),before);
    ({state:branch,other:first}=ShopState.restorePair(copy(branch),copy(first)));
    assert.equal(first.warehouse,branch.warehouse);
    assert.deepEqual(chainTotals(first,branch),before);
    assert.equal(first.warehouse.stock.water.length,100);
});

test('transfers retain batch costs, preserve the shelf queue and work with a same-day return',()=>{
    let s=sunday();
    assert.ok(s.placeWholesale({cola:10},'wholesale',true));
    s.nextDay();
    assert.ok(s.transfer('cola',10,false));
    assert.ok(s.transfer('cola',15,true));
    assert.deepEqual(s.warehouse.stock.cola,[...Array(12).fill(3),2.4,2.4,2.4]);
    assert.ok(s.transfer('cola',15,false));
    assert.ok(s.releaseWarehouse());
    s=reload(s);
    assert.equal(s.warehouse,undefined);
    for(let i=0;i<6;i++) s.serve('cola');
    assert.equal(s.nextCost('cola'),2.4);
    assert.equal(s.spending,24);
    assert.equal(s.transfer('cola',1,true),false);
});

test('volume, full destinations and malformed inventory are checked in every catalog',()=>{
    try {
        for (const slot of shops.keys()) {
            selectCatalog(slot);
            const s=prepare(1);
            assert.ok(s.acquireWarehouse(1,'rent'));
            for(const k of skus) {
                assert.ok(s.transfer(k,12,true));
                assert.equal(s.warehouseValue(k),12*products[k].cost);
                assert.equal(s.transfer(k,1,true),false);
                assert.equal(s.transfer(k,0,false),false);
                assert.equal(s.transfer(k,.5,false),false);
            }
            assert.equal(s.warehouseUsed,skus.reduce((n,k)=>n+volume(k)*12,0));
            if(slot===3)assert.equal(volume('water'),5);
            const bad=copy(s);
            bad.warehouse.stock.water.push(-1);
            assert.throws(()=>ShopState.restore(bad));
            bad.warehouse.stock.water=Array(801).fill(products.water.cost);
            assert.throws(()=>ShopState.restore(bad));
            assert.equal(s.warehouseUsed,reload(s).warehouseUsed);
        }
    } finally {selectCatalog(0);}
});
