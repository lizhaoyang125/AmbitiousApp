import test from 'node:test';
import assert from 'node:assert/strict';
import {ShopState,chainTotals} from '../assets/ShopState.ts';
import {talentPoint,warehousePoint,districtAt,CityView,suppliers,rivals,listings,lot} from '../assets/CityView.ts';

const copy=s=>JSON.parse(JSON.stringify(s.snapshot()));
const prepare=(day=8)=>{
    const s=new ShopState(30000);
    while(s.day<day){ s.closeDay(); assert.ok(s.nextDay()); }
    return s;
};
function fillBay(s,i,hire=true){
    assert.ok(s.assignVehicle(i,0));
    assert.equal(s.configureVehicle(i,s.vehicles[i],true),hire);
}

test('talent market building and pin can be tapped without hitting other destinations',()=>{
    const view=new CityView();
    const places=[talentPoint,warehousePoint,...suppliers.map(s=>s.point),...rivals.map(r=>r.point),
        ...listings.flatMap(l=>[l.point,l.branch]),...[0,1,2,3].flatMap(i=>[lot(i,true),lot(i,false)])];
    assert.equal(districtAt(talentPoint).name,'商业中心');
    for(const zoom of [.39,.42,.88,1.85]){
        view.zoom=zoom;
        const p=view.screen(talentPoint);
        if(zoom===.42)assert.ok(p.x<340 && p.y<690);
        for(const dy of [0,-56*zoom-11])assert.deepEqual(places.filter(point=>view.hits({x:p.x,y:p.y+dy},point)),[talentPoint]);
    }
});

test('market gates, wages and clerk-to-manager replacement respect the shared limit',()=>{
    const s=prepare(1);
    assert.match(s.hiringIssue('manager'),/8/);
    assert.match(s.hiringIssue('clerk'),/3/);
    assert.match(s.hiringIssue('driver',0),/购车/);
    const first=prepare();
    first.acquireWarehouse(1,'rent');
    assert.ok(first.invest('clerk'));
    fillBay(first,0);
    fillBay(first,1);
    fillBay(first,2,false);
    const cash=first.cash;
    assert.equal(first.workforce.remaining,0);
    assert.equal(first.hiringIssue('manager'),'');
    assert.ok(first.setManager(true));
    assert.equal(first.cash,cash-4);
    assert.equal(first.workforce.count,3);
    assert.equal(first.payroll,40);
    assert.ok(first.setManager(false));
    assert.equal(first.cash,cash+12);
    assert.equal(first.workforce.remaining,1);
    assert.ok(first.configureVehicle(2,first.vehicles[2],true));
    assert.equal(first.setManager(true),false);
    assert.equal(first.invest('clerk'),false);
});

test('both stores and drivers share a quota after a branch-first reload, separate saves stay independent',()=>{
    const first=prepare();
    first.setManager(true);
    const b=first.openBranch();
    first.acquireWarehouse(1,'rent');
    fillBay(first,0);
    fillBay(first,1);
    assert.equal(b.invest('clerk'),false);
    assert.match(b.hiringIssue('clerk'),/名额/);
    const {state:branch,other:s}=ShopState.restorePair(copy(b),copy(first));
    assert.equal(branch.workforce.count,3);
    assert.equal(s.setManager(false),false);
    assert.ok(s.configureVehicle(1,s.vehicles[1],false));
    const before=[s.cash,branch.cash];
    assert.ok(branch.invest('clerk'));
    assert.deepEqual([s.cash,branch.cash],[before[0],before[1]-12]);
    assert.equal(s.workforce.remaining,0);
    assert.equal(chainTotals(s,branch).wages,40);
    assert.equal(prepare().workforce.remaining,3);
    assert.equal(s.configureVehicle(1,s.vehicles[1],true),false);
    assert.ok(branch.cancelClerk());
    assert.equal(branch.cash,before[1]);
    assert.ok(s.configureVehicle(1,s.vehicles[1],true));
    s.serve('chips');
    assert.match(branch.hiringIssue('clerk'),/开门/);
    assert.equal(branch.invest('clerk'),false);
});

test('a full day of employment counts once across stores and fast-forward, breaks do not count',()=>{
    let first=prepare();
    first.setManager(true);
    assert.ok(first.moveHome(1,'buy')); // 100 experience per staffed day.
    let branch=first.openBranch({mode:'buy',size:0});
    first.acquireWarehouse(2,'rent');
    branch.invest('clerk');
    fillBay(first,0);
    for(let day=1;day<=21;day++){
        // Keep the branch solvent so its clerk renews every morning.
        for(const k of ['cola','chips']) {first.serve(k);branch.serve(k);}
        first.closeDay();branch.closeDay();
        first.closeDay();branch.closeDay();
        assert.equal(first.workforce.days,day);
        first.nextDay();branch.nextDay();
        ({state:first,other:branch}=ShopState.restorePair(copy(first),copy(branch)));
        assert.equal(branch.workforce.limit,day<7?3:day<21?5:8);
        if(day===7){fillBay(first,1);fillBay(first,2);}
    }
    for(const i of [3,4,5])fillBay(first,i);
    assert.equal(first.workforce.count,8);
    assert.equal(first.workforce.remaining,0);
    assert.equal(prepare(22).workforce.days,0);
    const driver=prepare(1);
    driver.acquireWarehouse(0,'rent');
    fillBay(driver,0);
    driver.closeDay();driver.nextDay();
    driver.configureVehicle(0,driver.vehicles[0],false);
    driver.closeDay();
    assert.equal(driver.workforce.days,1);
});
test('legacy teams over quota keep their shifts and may reduce headcount or edit existing routes',()=>{
    const s=prepare();
    s.acquireWarehouse(2,'rent');
    for(let i=0;i<6;i++)assert.ok(s.assignVehicle(i,0));
    const old=copy(s);
    // Before the talent market all six drivers could be employed on day one.
    for(const v of old.warehouse.vehicles)v.driver=true;
    const shop=ShopState.restore(old);
    assert.equal(shop.workforce.count,6);
    assert.equal(shop.workforce.remaining,0);
    assert.equal(shop.driverWages,72);
    assert.ok(shop.configureVehicle(0,{...shop.vehicles[0],start:570},true));
    assert.equal(shop.setManager(true),false);
    for(const i of [5,4,3])assert.ok(shop.configureVehicle(i,shop.vehicles[i],false));
    assert.equal(shop.invest('clerk'),false);
    assert.ok(shop.configureVehicle(2,shop.vehicles[2],false));
    assert.ok(shop.invest('clerk'));
    const loaded=ShopState.restore(copy(shop));
    assert.equal(loaded.workforce.count,3);
    assert.equal(loaded.vehicles[0].start,570);
    assert.equal(loaded.payroll,36);
});

