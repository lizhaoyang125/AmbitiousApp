import test from 'node:test';
import assert from 'node:assert/strict';
import {ShopState, rivalTerms, branchCash, branchFunding, chainTotals, assetStatement} from '../assets/ShopState.ts';
import {rivals, districtShares, districtAt, storePoint, marketAt} from '../assets/CityView.ts';
import {dailyVisitors} from '../assets/ShopHours.ts';

const copy=s=>JSON.parse(JSON.stringify(s.snapshot()));
const reload=s=>ShopState.restore(copy(s));
const bridge=rivals.find(r=>r.name==='桥西小卖部');
const other=rivals.find(r=>r.name==='阿福杂货');
const city=rivals.map(r=>({...r,rival:r}));
const visits=shares=>shares.map(share=>dailyVisitors(false,0,share));
function setup(day=8){
    const s=new ShopState(20000);
    while(s.day<day){s.closeDay();s.nextDay();}
    assert.ok(s.setManager(true));
    return s;
}
function purchase(s,r){
    const {minimum}=rivalTerms(r);
    assert.ok(s.offerRival(r,minimum));
    assert.ok(s.buyRival(r,minimum));
    return minimum;
}

test('consent binds the seller, amount and day, and cancellation costs nothing',()=>{
    const s=setup();
    const {valuation,minimum}=rivalTerms(bridge);
    const cash=s.cash;
    assert.equal(s.buyRival(bridge,minimum),false);
    assert.equal(s.offerRival(bridge,valuation),false);
    assert.equal(s.buyRival(bridge,valuation),false);
    assert.ok(s.offerRival(bridge,minimum));
    assert.equal(s.buyRival(other,minimum),false);
    assert.equal(s.buyRival(bridge,minimum+1),false);
    s.cancelBid();
    assert.equal(s.buyRival(bridge,minimum),false);
    assert.equal(s.offerRival(bridge,1.5),false);
    assert.equal(s.offerRival(bridge,cash+1),false);
    assert.equal(s.offerRival(rivals.find(r=>r.slot!==bridge.slot),cash),false);
    assert.equal(s.cash,cash);
    assert.ok(s.offerRival(bridge,minimum));
    assert.equal(reload(s).buyRival(bridge,minimum),false);
    s.closeDay();s.nextDay();
    assert.equal(s.buyRival(bridge,minimum),false);
});

test('purchase survives reload, closes permanently and only charges once',()=>{
    let s=setup();
    const before=s.cash, paid=purchase(s,bridge);
    assert.equal(s.cash,before-paid);
    assert.equal(s.offerRival(bridge,paid),false);
    s=reload(s);
    assert.equal(s.acquisitions[0].status,'pending');
    assert.ok(s.decideRival(bridge.name,false));
    assert.equal(s.decideRival(bridge.name,true),false);
    assert.equal(s.storeCount,1);
    const report=s.closeDay();
    assert.equal(report.acquisitionPayment,paid);
    assert.equal(report.investment,paid);
    s=reload(s);
    assert.ok(s.nextDay());
    assert.equal(s.acquisitionPayment,0);
    assert.equal(s.cash,report.closingCash-s.payroll);
    assert.equal(s.acquisitions[0].status,'closed');
    assert.equal(s.offerRival(bridge,paid),false);
});

test('retaining the original rental includes stock, working cash, location and a company slot',()=>{
    const s=setup();
    const cash=s.cash, paid=purchase(s,bridge);
    assert.ok(s.decideRival(bridge.name,true));
    const branch=s.stores[1];
    assert.equal(branch.siteRent,bridge.rate);
    assert.equal(branch.site.size,bridge.size);
    assert.equal(branch.cash,branchCash);
    assert.equal(s.branchPayment,0);
    assert.equal(s.cash,cash-paid);
    assert.equal(s.enterprises.remaining,0);
    assert.equal(s.openBranch(),null);
    assert.equal(s.openFactory(0),false);
    assert.equal(chainTotals(s,branch).investment,paid);
    assert.equal(assetStatement(branch).locations[1].name,bridge.name);
    assert.equal(s.decideRival(bridge.name,false),false);
    branch.serve('cola');
    const loaded=ShopState.restorePair(copy(branch),copy(s));
    assert.equal(loaded.state.acquiredName,bridge.name);
    assert.deepEqual(storePoint(0,undefined,1,loaded.state.acquiredName),bridge.point);
    s.closeDay();branch.closeDay();
    assert.equal(ShopState.restorePair(copy(s),copy(branch)).other.cash,branch.cash);
});

test('temporary handover allows a later decision and respects the manager and quota',()=>{
    let s=new ShopState(10000);
    purchase(s,other);
    assert.equal(s.decideRival(other.name,true),false);
    while(s.day<8){s.closeDay();s.nextDay();}
    s=reload(s);
    assert.equal(s.decideRival(other.name,true),false);
    assert.ok(s.setManager(true));
    assert.ok(s.openFactory(0));
    assert.equal(s.decideRival(other.name,true),false);
    assert.ok(s.decideRival(other.name,false));
});

test('closing frees demand only in the same district and category',()=>{
    const points=[storePoint(0,undefined,0),storePoint(0,undefined,1),other.point];
    const external=city.filter(s=>s.rival!==other);
    const after=external.filter(s=>s.rival!==bridge);
    assert.deepEqual(visits(districtShares(external,0,0,points)),[33,33,50]);
    assert.deepEqual(visits(districtShares(after,0,0,points)),[50,50,50]);
    assert.equal(marketAt(external,bridge.point,1).count,marketAt(after,bridge.point,1).count);
    assert.notEqual(districtAt(bridge.point),districtAt(other.point));
});

test('a regular branch and a cross-district acquisition keep separate contracts and cash flows',()=>{
    const s=setup(22);
    const branch=s.openBranch();
    const paid=purchase(s,other);
    assert.ok(s.decideRival(other.name,true));
    const third=s.stores[2];
    assert.equal(s.branchPayment,branchFunding);
    assert.equal(chainTotals(...s.stores).investment,paid+branchFunding-branchCash);
    const loaded=ShopState.restorePair(copy(third),copy(branch),copy(s));
    assert.equal(loaded.state.acquiredName,other.name);
    assert.equal(loaded.state.storeIndex,2);
    assert.equal(loaded.state.enterprises.count,3);
});

test('corrupt ownership, price and day are rejected',()=>{
    const s=setup();
    purchase(s,bridge);
    for(const patch of [{day:9},{price:0},{status:'third'},{status:'sold'}]){
        const data=copy(s);
        Object.assign(data.acquisitions[0],patch);
        assert.throws(()=>ShopState.restore(data));
    }
});
