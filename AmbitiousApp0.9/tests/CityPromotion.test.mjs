import test from 'node:test';
import assert from 'node:assert/strict';
import { ShopState, products, selectCatalog, discounts, skus } from '../assets/ShopState.ts';
import { ShopHours } from '../assets/ShopHours.ts';

const copy=s=>JSON.parse(JSON.stringify(s.snapshot()));
const reload=s=>ShopState.restore(copy(s));
function next(s){ assert.ok(s.closeDay()); assert.ok(s.nextDay()); }

test('discount receipts, fractional cash after restocking and historic sales survive expiry',()=>{
    let s=new ShopState(1000);
    assert.ok(s.promote('chips',9,2));
    assert.equal(s.unitPrice('chips'),6.3);
    assert.equal(s.unitPrice('cola'),5);
    assert.equal(products.chips.price,7);
    const id=s.arrive('chips');
    assert.ok(s.pick(id,'chips'));
    s=reload(s);
    s.pay(id);
    s.serve('chips');
    assert.equal(s.revenue,12.6);
    assert.equal(s.cash,1012.6);
    s.buy({chips:1});
    assert.equal(s.cash,1008.6);
    s=reload(s);
    const r=s.closeDay();
    assert.equal(r.gross,4.6);
    assert.equal(r.closingCash,1008.6-r.rent);
    assert.equal(r.items[1].unitPrice,6.3);
    s=reload(s);
    next(s);
    assert.equal(s.unitPrice('chips'),6.3);
    s.serve('chips');
    next(s);
    assert.equal(s.unitPrice('chips'),7);
    assert.equal(s.attraction,0);
    assert.ok(!s.plannedPromotion);
    s.serve('chips');
    assert.equal(s.revenue,7);
    while(s.day<7)next(s);
    s.closeDay();
    assert.equal(reload(s).week(7).revenue,25.9);
});

test('midday booking never reprices pending sales and starts on the following day',()=>{
    let s=new ShopState();
    const id=s.arrive('bread');
    s.pick(id,'bread');
    assert.ok(s.promote('bread',7,1));
    assert.equal(s.attraction,0);
    s=reload(s);
    s.pay(id);
    assert.equal(s.revenue,5);
    next(s);
    assert.equal(s.unitPrice('bread'),3.5);
    assert.equal(s.request(0,[],()=>0),'bread');
    next(s);
    assert.equal(s.unitPrice('bread'),5);
    assert.ok(s.promote('water',8,1,true));
    assert.equal(s.plannedPromotion.start,4);
});

test('promotion increases arrivals and product preference while preserving tutorial and advertising',()=>{
    const s=new ShopState();
    s.advertise(1,10,3);
    const base=s.attraction;
    assert.ok(s.promote('water',6,3));
    assert.equal(s.request(0,[],()=>0),'cola');
    assert.equal(s.request(1,['chips'],()=>0),'chips');
    assert.equal(s.request(4,[],()=>0),'water');
    assert.equal(s.request(5,[],()=>0.99),'bread');
    assert.equal(s.attraction,base+20);
    assert.ok(new ShopHours(1,null,s.attraction).arrivals.length>new ShopHours(1,null,base).arrivals.length);
    assert.equal(reload(s).attraction,s.attraction);
});

test('only the chosen branch changes prices and traffic',()=>{
    const s=new ShopState(10000);
    while(s.day<8)next(s);
    s.setManager(true);
    const branch=s.openBranch();
    assert.ok(branch.promote('cola',5,30));
    const pair=ShopState.restorePair(copy(branch),copy(s));
    assert.equal(pair.state.unitPrice('cola'),2.5);
    assert.equal(pair.other.unitPrice('cola'),5);
    assert.equal(pair.state.attraction,25);
    assert.equal(pair.other.attraction,0);
});

test('all catalogs and discounts use the actual selling price even at a loss',()=>{
    try{
        for(let i=0;i<4;i++){
            selectCatalog(i);
            for(const sku of skus)for(const d of discounts){
                const s=new ShopState(1000);
                assert.ok(s.promote(sku,d,1));
                s.serve(sku);
                const r=s.closeDay();
                assert.equal(r.revenue,products[sku].price*d/10);
                assert.equal(reload(s).cash,r.closingCash);
            }
        }
    }finally{selectCatalog(0);}
});

test('invalid, overlapping and tampered promotions and sales are rejected',()=>{
    const s=new ShopState();
    for(const args of [['bad',7,3],['water',10,1],['chips',8,0],['bread',9,31],['water',7,1.5]])
        assert.equal(s.promote(...args),false);
    assert.ok(s.promote('chips',8,1));
    assert.equal(s.promote('water',5,1),false);
    s.serve('chips');
    const saved=copy(s);
    saved.sales[0].price=7;
    assert.throws(()=>ShopState.restore(saved));
    const bad=copy(s);
    bad.promotions.push({...bad.promotions[0]});
    assert.throws(()=>ShopState.restore(bad));
    next(s);
    assert.ok(s.promote('water',5,1));
    const history=copy(s);
    history.reports[0].items[1].unitPrice=7;
    assert.throws(()=>ShopState.restore(history));
});
