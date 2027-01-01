import test from 'node:test';
import assert from 'node:assert/strict';
import {ShopState,selectCatalog,skus,starterSite,stockAt,levelCapacity} from '../assets/ShopState.ts';
import {starterLayout} from '../assets/ShopLayout.ts';
import {ShopHours,closing} from '../assets/ShopHours.ts';
import {runStore} from '../tools/ShopBalance.mjs';

const reload=s=>ShopState.restore(JSON.parse(JSON.stringify(s.snapshot())));
test.afterEach(()=>selectCatalog(0));

test('four starts retain their own inventory and traffic through the second Monday',()=>{
    for(let slot=0;slot<4;slot++){
        const {gift,reports}=runStore(slot,2,{checkpoints:true});
        assert.equal(gift,[198,952,3870,936][slot]);
        assert.equal(reports.length,14);
        assert.equal(reports[0].sold+reports[0].missed,[50,14,8,50][slot]);
        assert.ok(reports.every(r=>r.cash>=0));
    }
});

test('new default rent excludes existing stores and local leases',()=>{
    assert.equal(reload(ShopState.open(starterSite(0))).siteRent,60);
    assert.equal(reload(new ShopState()).siteRent,80);
    selectCatalog(2);
    const site={size:0,mode:'rent',dailyRate:97,attraction:10};
    const old=reload(new ShopState(1000,1,site));
    const fresh=reload(ShopState.open(site));
    assert.equal(fresh.siteRent,97);
    assert.equal(old.stock.cola.backroom,12);
    assert.equal(fresh.stock.cola.backroom,0);
    assert.equal(new ShopHours(1,null,old.attraction).arrivals.length,55);
    assert.equal(new ShopHours(1,null,fresh.attraction).arrivals.length,9);
    const hours=new ShopHours(1,null,fresh.attraction,0.25);
    assert.equal(hours.arrivals.length,5);
    assert.equal(ShopHours.restore(closing,5,1,hours.arrivals,false,fresh.attraction,0.25).ended,true);
});

test('shared displays fill by layer, skip stored fixtures and respect different levels',()=>{
    const fixtures=[1,2,3,1].map((level,i)=>({level,kind:'cola',stored:i===3}));
    const counts=n=>fixtures.map((_,i)=>stockAt({fixtures},i,n,true));
    assert.deepEqual(counts(3),[1,1,1,0]);
    assert.deepEqual(counts(21),[6,8,7,0]);
    for(let n=0;n<=26;n++){
        const values=counts(n);
        assert.equal(values.reduce((a,b)=>a+b),n);
        assert.ok(values.every((v,i)=>v<=levelCapacity[fixtures[i].level]));
    }
    selectCatalog(2);
    const shop=ShopState.open(starterSite(2),starterLayout(2));
    const q=shop.rackChange(shop.layout,0,'chips');
    assert.equal(q.before,1);
    assert.ok(shop.changeRack(shop.layout,0,'chips'));
    assert.equal(stockAt(shop.layout,0,shop.stock.chips.shelf,shop.spreadStock),q.after);
});

test('bulk refill moves existing inventory once and never spends cash',()=>{
    const shop=ShopState.open(starterSite(0));
    for(const k of skus)shop.serve(k);
    const balance=shop.cash;
    assert.equal(shop.refillable,4);
    assert.equal(shop.restockAll(),4);
    assert.equal(shop.restockAll(),0);
    const saved=reload(shop);
    assert.equal(saved.cash,balance);
    for(const k of skus)assert.deepEqual(saved.stock[k],{shelf:6,backroom:11});
    saved.serve('cola');
    saved.closeDay();
    assert.equal(saved.restockAll(),0);
});
