import test from 'node:test';
import assert from 'node:assert/strict';
import {ShopState,homes,shops,chainTotals} from '../assets/ShopState.ts';
import {CityView,homePoints,neighborhood,districtAt,warehousePoint,talentPoint,suppliers,rivals,listings,lot} from '../assets/CityView.ts';
import {dailyVisitors} from '../assets/ShopHours.ts';

const copy=s=>JSON.parse(JSON.stringify(s.snapshot()));
const restore=s=>ShopState.restore(copy(s));
function morning(s) {assert.ok(s.closeDay());assert.ok(s.nextDay());}

test('six residential tiers occupy six different districts, with no overlap even after every branch opens',()=>{
    assert.deepEqual(homePoints.map(h=>districtAt(h).name),['贫民区','老城区','普通居民区','商业中心','港口区','富人区']);
    assert.equal(new Set(homePoints.map(districtAt)).size,homes.length);
    assert.deepEqual(homes.map(h=>h.growth),[70,100,120,150,200,250]);
    assert.deepEqual(homes.map(h=>h.space),[0,6,11,16,21,28]);
    const other=[warehousePoint,talentPoint,...suppliers.map(s=>s.point),...rivals.map(r=>r.point),
        ...listings.flatMap(l=>[l.point,l.branch]),...shops.flatMap((_,i)=>[lot(i,true),lot(i,false)])];
    for(const zoom of [.39,.42,.8,1.85])for(const h of homePoints){
        const v=new CityView();v.zoom=zoom;v.move(-h.x*zoom,-h.y*zoom-212);
        const p=v.screen(h);
        assert.ok(p.x>26 && p.x<334 && p.y>110 && p.y<695);
        for(const [dx,dy] of [[0,0],[26,-56*zoom-11],[0,-56*zoom-30]]){
            const at={x:p.x+dx,y:p.y+dy};
            assert.deepEqual(homePoints.filter(q=>v.hitsHome(at,q,q===h)),[h]);
            assert.ok(!other.some(q=>v.hits(at,q)));
        }
    }
});

test('rents are billed once at closing, moves only bill the last address, no impact on store profit',()=>{
    const s=new ShopState(2000);
    assert.equal(s.homeIndex,0);
    assert.equal(s.homeRent,0);
    assert.equal(s.moveHome(3,'buy'),true);
    assert.equal(s.cash,400);
    assert.equal(s.moveHome(3,'buy'),false);
    assert.equal(s.moveHome(2,'rent'),true);
    assert.equal(s.moveHome(1,'rent'),true);
    assert.equal(s.cash,400);
    const a=restore(s);
    assert.equal(a.homeIndex,1);
    assert.equal(a.homeRent,5);
    const r=a.closeDay();
    assert.equal(r.homePayment,1600);
    assert.equal(r.homeRent,5);
    assert.equal(r.profit,-80);
    assert.equal(r.livingCost,6);
    assert.equal(r.closingCash,309);
    const b=restore(a);
    assert.equal(b.cash,309);
    assert.deepEqual(b.closeDay(),r);
    assert.equal(b.moveHome(3,'return'),false);
    b.nextDay();
    assert.equal(b.homePayment,0);
    assert.equal(b.moveHome(3,'return'),true);
    assert.equal(b.homeRent,0);
    assert.equal(b.cash,309);
    assert.equal(restore(b).homeIndex,3);
    assert.equal(b.closeDay().closingCash,223);
});

test('every tier supports renting, purchasing and moving back without a second charge',()=>{
    for(const [i,h] of homes.entries()){
        const s=new ShopState(50000);
        if(i===0)assert.ok(s.moveHome(1,'rent'));
        assert.ok(s.moveHome(i,'rent'));
        assert.equal(s.homeRent,h.rent);
        morning(s);
        assert.ok(s.moveHome(i,'buy'));
        assert.equal(s.homePayment,h.price);
        assert.equal(s.homeRent,0);
        assert.equal(s.moveHome(i,'rent'),false);
        assert.ok(s.moveHome((i+1)%6,'buy'));
        const b=restore(s);
        assert.ok(b.moveHome(i,'return'));
        const bill=b.closeDay();
        assert.equal(bill.homePayment,h.price+homes[(i+1)%6].price);
        assert.equal(restore(b).cash,50000-h.rent-bill.homePayment-160-12);
    }
});

test('housing expenses are shared once with the first store and reserved in driver and warehouse budgets',()=>{
    const small=new ShopState(385);
    small.acquireWarehouse(0,'rent');
    assert.ok(small.moveHome(1,'rent'));
    assert.equal(small.assignVehicle(0,0),false);
    const s=new ShopState(20000);
    while(s.day<8)morning(s);
    assert.ok(s.setManager(true));
    const b=s.openBranch();
    assert.ok(s.moveHome(4,'buy'));
    assert.equal(b.moveHome(3,'rent'),false);
    const {state:branch,other:first}=ShopState.restorePair(copy(b),copy(s));
    assert.equal(first.homeIndex,4);
    assert.equal(branch.homePayment,0);
    const profit=chainTotals(first,branch).profit;
    assert.equal(first.closeDay().homePayment,3200);
    assert.equal(branch.closeDay().homePayment,undefined);
    assert.equal(chainTotals(first,branch).profit,profit);
    assert.equal(branch.workforce.experience,200);
});

test('growth applies to staffed days at the current address and is not recalculated after moving',()=>{
    const s=new ShopState(50000);
    morning(s);morning(s);assert.ok(s.invest('clerk'));
    morning(s);
    assert.equal(s.workforce.experience,70);
    for(const i of [1,2,3,4,5]){
        assert.ok(s.moveHome(i,'rent'));
        morning(s);
    }
    assert.equal(restore(s).workforce.experience,890);
    assert.equal(s.workforce.days,6);
    assert.equal(s.workforce.level,2);
    assert.equal(s.week(7).housing,5+10+18+32);
    const legacy=copy(s);
    delete legacy.reports[2].homeIndex;
    assert.equal(ShopState.restore(legacy).workforce.experience,920);
});

test('invalid purchases, changes after opening and damaged ownership records are rejected',()=>{
    const s=new ShopState(500);
    for(const [i,mode] of [[2,'buy'],[2,'return'],[5,'invalid'],[-1,'rent'],[6,'buy'],[1.5,'rent']])
        assert.equal(s.moveHome(i,mode),false);
    assert.equal(s.cash,500);
    assert.ok(s.moveHome(1,'buy'));
    s.serve('cola');
    assert.equal(s.moveHome(5,'rent'),false);
    s.closeDay();
    for(const bad of [r=>r.index=99,r=>r.bought=[1],r=>r.bought[1]=2,r=>r.bought[5]=1]){
        const broken=copy(s);bad(broken.residence);
        assert.throws(()=>ShopState.restore(broken));
    }
});

test('the same site forecast is usable in a signed contract, with local housing and facility bonuses',()=>{
    for(const site of listings)for(const slot of shops.keys()){
        const n=neighborhood(site,slot);
        const s=new ShopState(1000,1,{size:site.size,mode:'rent',dailyRate:site.rate,attraction:n.attraction});
        assert.equal(restore(s).attraction,n.attraction);
        assert.equal(n.attraction,site.attraction+n.housing+(n.facility?2:0));
        assert.ok(dailyVisitors(false,s.attraction)>=dailyVisitors(false,site.attraction));
    }
    const old=listings.find(l=>l.name==='石桥街');
    assert.ok(neighborhood(old,0).housing>neighborhood(old,2).housing);
    assert.equal(neighborhood(listings.find(l=>l.name==='中央广场'),1).facility.name,'人才市场');
});
