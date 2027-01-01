import test from 'node:test';
import assert from 'node:assert/strict';
import {ShopState,assetStatement,factorySites,shops} from '../assets/ShopState.ts';
import {districtAt,homePoints,warehousePoint,schoolPoint,talentPoint,dealerPoint,suppliers,listings,
    rivals,lot,thirdLot,CityView} from '../assets/CityView.ts';

const snapshot=s=>JSON.parse(JSON.stringify(s.snapshot()));
function prepare(day,cash=10000){
    const s=new ShopState(cash);
    while(s.day<day){assert.ok(s.closeDay());assert.ok(s.nextDay());}
    return s;
}

test('all factory lots are tappable in the industrial district without overlapping other buildings',()=>{
    const occupied=[...homePoints,warehousePoint,schoolPoint,talentPoint,dealerPoint,
        ...[...suppliers,...rivals].map(f=>f.point),
        ...listings.flatMap(l=>[l.point,l.branch,thirdLot(0,l)]),
        ...shops.flatMap((_,i)=>[lot(i,false),lot(i,true),thirdLot(i)])];
    for(const {point} of factorySites){
        assert.equal(districtAt(point).name,'工业区');
        assert.ok(occupied.every(p=>Math.abs(p.x-point.x)>=186 || Math.abs(p.y-point.y)>=148));
        occupied.push(point);
        const v=new CityView();
        v.focusFactory(point);
        const center=v.screen(point);
        assert.ok(center.y-56*v.zoom-25>77 && center.y+64*v.zoom<294 && v.hits(center,point));
    }
});

test('opening consumes one slot, capitalizes the fee once and survives closing and reload',()=>{
    let s=prepare(8);
    const before=assetStatement(s),site=factorySites[1];
    assert.ok(s.openFactory(1));
    assert.equal(s.enterprises.remaining,0);
    assert.equal(s.factoryPayment,site.cost);
    assert.equal(s.investment,site.cost);
    assert.equal(s.cash,before.cash-site.cost);
    assert.equal(assetStatement(s).net,before.net);
    assert.equal(assetStatement(s).plants,site.cost);
    assert.equal(s.openFactory(1),false);
    assert.equal(s.openFactory(2),false);
    assert.ok(s.setManager(true));
    assert.equal(s.openBranch(),null);
    s=ShopState.restore(snapshot(s));
    const bill=s.closeDay();
    assert.equal(bill.factoryPayment,site.cost);
    assert.equal(bill.investment,site.cost);
    s=ShopState.restore(snapshot(s));
    assert.ok(s.nextDay());
    assert.equal(s.factoryPayment,0);
    assert.equal(s.cash,bill.closingCash-s.payroll);
    assert.equal(s.factories[0].name,site.name);
    assert.equal(assetStatement(s).plants,site.cost);
});

test('two factories can fill both remaining slots without duplicate sites',()=>{
    const s=prepare(22);
    assert.ok(s.openFactory(0));
    assert.equal(s.openFactory(0),false);
    assert.ok(s.openFactory(2));
    assert.equal(s.enterprises.count,3);
    assert.equal(s.openFactory(1),false);
    assert.equal(s.factoryPayment,factorySites[0].cost+factorySites[2].cost);
    assert.deepEqual(ShopState.restore(snapshot(s)).factories,s.factories);
});

test('branches and factories draw from the same quota in either order',()=>{
    for(const factoryFirst of [true,false]){
        const s=prepare(22);
        assert.ok(s.setManager(true));
        if(factoryFirst)assert.ok(s.openFactory(1));
        const branch=s.openBranch();
        if(!factoryFirst)assert.ok(s.openFactory(1));
        assert.equal(s.openBranch(),null);
        assert.equal(branch.openFactory(0),false);
        assert.equal(s.openFactory(0),false);
        const {state}=ShopState.restorePair(snapshot(branch),snapshot(s));
        assert.equal(state.enterprises.remaining,0);
        assert.equal(state.enterprises.stores,2);
        assert.equal(state.enterprises.factories,1);
        assert.equal(assetStatement(state).plants,factorySites[1].cost);
        assert.equal(state.factoryPayment,0);
    }
});

test('insufficient funds, invalid sites, level and closing time block opening without a charge',()=>{
    const poor=prepare(8,8*80+factorySites[0].cost-1);
    const before=snapshot(poor);
    assert.match(poor.factoryIssue(0),/还差 ¥1/);
    assert.equal(poor.openFactory(0),false);
    assert.deepEqual(snapshot(poor),before);
    const s=prepare(7);
    assert.equal(s.openFactory(0),false);
    s.closeDay();s.nextDay();
    for(const i of [-1,1.5,99])assert.equal(s.openFactory(i),false);
    s.serve('water');
    assert.equal(s.openFactory(1),false);
    s.closeDay();
    assert.equal(s.openFactory(1),false);
    assert.equal(s.factories.length,0);
});

test('invalid sites, forged dates, duplicate factories and missing payments fail restoration',()=>{
    const s=prepare(22);
    assert.ok(s.openFactory(0));
    s.closeDay();
    for(const factories of [[{site:0,day:1}],[{site:0,day:21}],[{site:3,day:22}],
        [{site:1,day:22}],[{site:0,day:22},{site:0,day:22}],[]]){
        assert.throws(()=>ShopState.restore({...snapshot(s),factories}));
    }
});
