import test from 'node:test';
import assert from 'node:assert/strict';
import {ShopState,chainTotals,branchFunding,branchCash,siteTerms,enterpriseCapacity,volume,vehicleTypes,shops} from '../assets/ShopState.ts';
import {thirdLot,lot,homePoints,districtAt,schoolPoint,talentPoint,warehousePoint,dealerPoint,listings,suppliers,rivals,marketAt,CityView} from '../assets/CityView.ts';
import {advanceFleet} from '../assets/ShopFleet.ts';
import {agenda} from '../assets/CityAgenda.ts';

const copy=s=>JSON.parse(JSON.stringify(s.snapshot()));
function prepare(day=22,cash=40000){
    const s=new ShopState(cash);
    while(s.day<day){s.closeDay();assert.ok(s.nextDay());}
    return s;
}
function chain(day=22){
    const first=prepare(day);
    assert.ok(first.setManager(true));
    const branch=first.openBranch(),third=first.openBranch();
    assert.ok(branch && third);
    return [first,branch,third];
}
test('business slots cover stores and factories, while employment is independent',()=>{
    assert.equal(enterpriseCapacity(3,2,1).remaining,0);
    assert.equal(enterpriseCapacity(3,1,1).remaining,1);
    assert.throws(()=>enterpriseCapacity(3,-1,1));
    const s=prepare(7);
    assert.equal(s.enterprises.limit,1);
    assert.equal(s.openBranch(),null);
    s.closeDay();s.nextDay();
    assert.equal(s.enterprises.remaining,1);
    assert.equal(s.openBranch(),null);
    assert.ok(s.setManager(true));
    assert.ok(s.openBranch());
    assert.match(s.branchIssue(),/3 级/);
    assert.equal(s.openBranch(),null);
    assert.equal(s.workforce.remaining,2);
});
test('a management lesson unlocks the third shop early, but low cash and closing block expansion',()=>{
    const first=prepare(20);
    first.moveHome(1,'rent');
    assert.ok(first.setManager(true));
    const branch=first.openBranch();
    first.startRoute(1);
    assert.ok(first.ride('school',360));
    assert.equal(first.enterprises.remaining,0);
    assert.ok(first.study('management'));
    assert.equal(branch.enterprises.remaining,1);
    assert.ok(first.openBranch());
    assert.equal(first.study('management'),false);
    assert.equal(first.enterprises.remaining,0);
    const small=prepare(22,22*80+16+branchFunding*2-1);
    assert.ok(small.setManager(true));
    assert.ok(small.openBranch());
    assert.match(small.branchIssue(),/还差/);
    assert.equal(small.openBranch(),null);
    assert.equal(small.enterprises.remaining,1);
    small.closeDay();
    assert.equal(small.openBranch(),null);
});
test('same-day openings balance both transfers exactly once, including after visiting each store and saving',()=>{
    const f=prepare();f.setManager(true);
    const initial=f.cash;
    const b=f.openBranch();
    const site={size:1,mode:'buy'}, t=f.openBranch(site);
    assert.equal(f.branchPayment,2*branchFunding+siteTerms(site).upfront);
    assert.equal(initial-chainTotals(f,b,t).cash,chainTotals(f,b,t).investment);
    assert.equal(chainTotals(f,b,t).investment,f.branchPayment-2*branchCash);
    assert.equal(f.openBranch(),null);
    assert.equal(t.openBranch(),null);
    assert.equal(f.setManager(false),false);
    f.startRoute('first');
    assert.ok(f.ride('third',480));
    assert.ok(f.ride('branch',510));
    assert.ok(f.ride('first',540));
    assert.equal(f.fares,30);
    for(const current of [f,b,t]){
        const records=[current,...f.stores.filter(s=>s!==current)].map(copy);
        const {state}=ShopState.restorePair(...records);
        assert.equal(state.storeIndex,current.storeIndex);
        assert.deepEqual(state.stores.map(s=>s.cash),[f.cash,b.cash,t.cash]);
        assert.equal(state.stores[2].site.mode,'buy');
    }
    const paid=f.branchPayment;
    for(const s of f.stores)s.closeDay();
    const pair=ShopState.restorePair(copy(t),copy(f),copy(b));
    assert.equal(pair.other.report(22).branchPayment,paid);
    for(const s of pair.state.stores)s.nextDay();
    assert.equal(pair.other.branchPayment,0);
    assert.equal(pair.state.enterprises.count,3);
});
test('all stores and drivers share the same staffing limit and one daily XP award',()=>{
    const [f,b,t]=chain();
    assert.ok(f.acquireWarehouse(0,'rent'));
    assert.ok(f.assignVehicle(0,0));
    assert.ok(t.invest('clerk'));
    assert.ok(b.invest('clerk'));
    const van={model:0,start:480,route:[2,1,0]};
    assert.equal(f.configureVehicle(0,van,true),false);
    assert.ok(b.cancelClerk());
    assert.ok(f.configureVehicle(0,van,true));
    assert.equal(b.invest('clerk'),false);
    assert.equal(t.workforce.remaining,0);
    for(const s of f.stores)s.closeDay();
    const {state}=ShopState.restorePair(copy(t),copy(f),copy(b));
    assert.equal(state.workforce.experience,70);
    assert.equal(agenda(f,b,f.day).wages,40);
    assert.equal(agenda(f,b,f.day).profit,chainTotals(f,b,t).profit);
});
test('three-stop truck keeps targets and cargo reservations after a mid-route reload',()=>{
    const [first,b,t]=chain();
    assert.ok(first.acquireWarehouse(1,'rent'));
    assert.ok(first.assignVehicle(0,0));
    const plan={model:0,start:480,route:[2,0,1]};
    for(const route of [[2,2],[0,3],[-1],[1,2,0,1]])assert.equal(first.configureVehicle(0,{...plan,route},true),false);
    assert.ok(first.configureVehicle(0,plan,true));
    for(const s of first.stores){
        assert.ok(s.transfer('cola',5,true));
        assert.ok(s.setTargets([14+s.storeIndex,0,0,0]));
    }
    const run=(s,at)=>advanceFleet({shops:s.stores,depot:warehousePoint,sites:[lot(0,false),lot(0,true),thirdLot(0)],volume,models:vehicleTypes},at);
    run(first,480);
    assert.deepEqual(first.vehicles[0].run.stops.map(s=>s.store),[2,0,1]);
    assert.deepEqual(first.stores.map(s=>s.incoming),[1,2,3]);
    const {state,other}=ShopState.restorePair(copy(t),copy(first),copy(b));
    assert.deepEqual(state.stores.map(s=>s.targets[0]),[14,15,16]);
    run(other,1200);
    assert.deepEqual(other.stores.map(s=>s.incoming),[0,0,0]);
    assert.deepEqual(other.stores.map(s=>s.stock.cola.backroom),[8,9,10]);
    assert.equal(other.warehouseUsed,9);
});
test('each shop can place its own Sunday order and reserve space until Monday',()=>{
    const [first,b,t]=chain(28);
    assert.ok(first.acquireWarehouse(1,'rent'));
    for(const s of first.stores){
        s.closeDay();
        assert.ok(s.placeWholesale({water:5},'wholesale',true));
    }
    const {state,other}=ShopState.restorePair(copy(b),copy(first),copy(t));
    assert.equal(agenda(other,state,29).units,15);
    const reserved=other.warehouseReserved;
    assert.equal(reserved,15*volume('water'));
    for(const s of state.stores)assert.ok(s.nextDay());
    assert.equal(other.warehouseReserved,0);
    assert.equal(other.warehouseUsed,reserved);
});
test('missing stores, altered contracts and early openings invalidate a three-store save',()=>{
    const [f,b,t]=chain();
    assert.throws(()=>ShopState.restorePair(copy(f),copy(b)));
    assert.throws(()=>ShopState.restorePair(copy(t),copy(f),copy(t)));
    for(const change of [d=>d.thirdContract.day--,d=>d.thirdContract.site.mode='buy',d=>delete d.thirdContract]){
        const d=copy(f);change(d);
        assert.throws(()=>ShopState.restorePair(d,copy(b),copy(t)));
    }
});
test('third lots for all catalogs and rental sites are distinct, reachable and share district competition',()=>{
    const existing=[...homePoints,schoolPoint,talentPoint,dealerPoint,warehousePoint,...suppliers.map(x=>x.point),
        ...rivals.map(r=>r.point),...listings.flatMap(l=>[l.point,l.branch]),...shops.flatMap((_,i)=>[lot(i,false),lot(i,true)])];
    for(const [slot,lease] of [...shops.map((_,i)=>[i]),...listings.map(l=>[0,l])]){
        const p=thirdLot(slot,lease),origin=lease?.point??lot(slot,false);
        assert.equal(districtAt(p),districtAt(origin));
        const v=new CityView();v.northMargin=108;v.zoom=.68;v.move(-p.x*v.zoom,-p.y*v.zoom);
        const pos=v.screen(p);
        assert.ok(pos.y>82 && pos.y<712);
        assert.ok(!existing.some(o=>v.hits(pos,o)));
        assert.equal(marketAt([{point:p,slot,save:{}}],origin,slot).own.length,1);
        existing.push(p);
    }
});
