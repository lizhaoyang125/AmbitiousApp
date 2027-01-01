import test from 'node:test';
import assert from 'node:assert/strict';
import {ShopState,courseIds,tuition,shops,vehicleTypes,volume} from '../assets/ShopState.ts';
import {CityView,schoolPoint,dealerPoint,homePoints,warehousePoint,talentPoint,listings,rivals,suppliers,lot} from '../assets/CityView.ts';
import {advanceFleet} from '../assets/ShopFleet.ts';
import {ShopHours} from '../assets/ShopHours.ts';

const copy=s=>JSON.parse(JSON.stringify(s.snapshot()));
const restore=s=>ShopState.restore(copy(s));
function start(tier=3,budget=50000){
    const s=new ShopState(budget);
    if(tier)assert.ok(s.moveHome(tier,'rent'));
    s.startRoute(s.homeIndex);
    return s;
}
function learn(s,course){
    assert.ok(s.ride('school',360));
    assert.ok(s.study(course));
    assert.ok(s.ride('first',450));
}
function sleep(s){
    assert.ok(s.closeDay());
    assert.ok(s.nextDay());
}

test('school and sign are selectable at every zoom without overlapping other lots',()=>{
    const points=[dealerPoint,...homePoints,warehousePoint,talentPoint,...suppliers.map(s=>s.point),...rivals.map(s=>s.point),
        ...listings.flatMap(l=>[l.point,l.branch]),...shops.flatMap((_,i)=>[lot(i,false),lot(i,true)])];
    for(const zoom of [.39,.42,.8,1.85]){
        const view=new CityView();view.zoom=zoom;
        const p=view.screen(schoolPoint);
        for(const q of [p,{x:p.x,y:p.y-56*zoom-11}]){
            assert.ok(view.hits(q,schoolPoint));
            assert.ok(!points.some(o=>view.hits(q,o)));
        }
    }
});

test('one course per morning, one payment, consistent return time, boosts and calendar after reload',()=>{
    const s=start();
    assert.equal(courseIds.length,6);
    assert.ok(s.arrange('books',1));
    assert.ok(s.arrange('ac',8));
    assert.equal(s.study('marketing'),false);
    const cash=s.cash;
    learn(s,'marketing');
    assert.equal(s.arrival,480);
    assert.equal(s.cash,cash-20-tuition);
    assert.equal(s.todayLesson.xp,330);
    assert.equal(s.attraction,4);
    assert.equal(new ShopHours(1,null,s.attraction).arrivals.length,52);
    const loaded=restore(s);
    assert.ok(loaded.ride('school',480));
    assert.equal(loaded.study('hr'),false);
    assert.equal(loaded.arrival,510);
    const receipt=loaded.closeDay();
    assert.equal(receipt.tuition,20);
    assert.equal(receipt.closingCash,restore(loaded).cash);
    assert.ok(loaded.nextDay());
    assert.equal(loaded.tuition,0);
    assert.equal(loaded.todayLesson,undefined);
    while(loaded.day<7)sleep(loaded);
    loaded.closeDay();
    assert.equal(restore(loaded).week(7).tuition,20);
});

test('tuition reserves fixed fees and return fare, and classes cannot prevent returning before closing',()=>{
    const poor=start(0,119);
    assert.ok(poor.ride('school',360));
    assert.match(poor.classIssue('hr'),/还差/);
    assert.equal(poor.study('hr'),false);
    const s=start(0);
    assert.ok(s.ride('school',1080));
    assert.equal(s.study('hr'),false);
    assert.equal(s.lessons.length,0);
    const t=start(0);
    assert.ok(t.ride('school',360));
    assert.ok(t.study('hr'));
    assert.equal(t.workforce.experience,140);
    assert.equal(t.ride('first',390),false);
    assert.equal(restore(t).arrival,450);
    assert.equal(restore(t).study('marketing'),false);
});

test('management accelerates the manager and second store, HR stacks with staffed days in both stores',()=>{
    const s=start(5);
    learn(s,'management');sleep(s);
    assert.equal(s.canManage,false);
    learn(s,'management');
    assert.equal(s.canManage,true);
    assert.ok(s.setManager(true));
    const b=s.openBranch();
    assert.ok(b);
    for(let i=0;i<2;i++){
        s.closeDay();b.closeDay();s.nextDay();b.nextDay();
        learn(s,'hr');
    }
    const {state,other}=ShopState.restorePair(copy(b),copy(s));
    assert.equal(state.workforce.experience,1500);
    assert.equal(other.workforce.limit,5);
    assert.equal(state.tuition,0);
    assert.equal(other.tuition,20);
    assert.ok(other.managed);
    assert.equal(other.skill('management').next,2100);
});

test('trade threshold and contract discount affect new orders, earlier FIFO costs survive later training',()=>{
    let s=start(5);
    assert.ok(s.acquireWarehouse(0,'rent'));
    learn(s,'trade');sleep(s);
    learn(s,'purchasing');
    assert.equal(s.tradeMinimum,80);
    assert.equal(s.contractCost('water','wholesale'),.6);
    while(s.day<7)sleep(s);
    s.closeDay();
    assert.match(s.wholesaleQuote({water:75},'trade',true).error,/还差 5 件/);
    assert.match(s.wholesaleQuote({water:80},'trade').error,/仓位不足/);
    assert.ok(s.placeWholesale({water:80},'trade',true));
    s=restore(s);
    assert.equal(s.delivery.total,32);
    assert.ok(s.nextDay());
    learn(s,'purchasing');
    assert.equal(s.contractCost('water','trade'),.2);
    assert.equal(restore(s).warehouseValue('water'),32);
    assert.equal(restore(s).purchases[0].total,32);
    assert.equal(restore(s).purchases[0].lines[0].cost,.4);
    sleep(s);
    learn(s,'trade');
    assert.equal(restore(s).tradeMinimum,60);
});

test('logistics reduces real drop times and full courses cannot consume another hour',()=>{
    const eta=trained=>{
        const s=new ShopState(50000);
        assert.ok(s.acquireWarehouse(0,'rent'));
        assert.ok(s.assignVehicle(0,0));
        assert.ok(s.configureVehicle(0,{model:0,start:480,route:[0]},true));
        assert.ok(s.transfer('cola',5,true));
        assert.ok(s.moveHome(5,'rent'));
        s.startRoute(s.homeIndex);
        if(trained){
            learn(s,'logistics');sleep(s);
            learn(s,'logistics');sleep(s);
            assert.ok(s.ride('school',360));
            assert.equal(s.study('logistics'),false);
            assert.equal(s.tuition,0);
        }
        advanceFleet({shops:[s],models:vehicleTypes,volume,depot:warehousePoint,sites:[lot(0,false)]},480);
        return s.vehicles[0].run.stops[0].eta;
    };
    assert.equal(eta(false)-eta(true),4);
});

test('reject invalid fees, duplicate days, overlapping trips and courses outside the six subjects',()=>{
    const s=start();learn(s,'hr');
    for(const mutate of [d=>d.lessons[0].fee=0,d=>d.lessons[0].course='fake',d=>d.lessons.push(d.lessons[0]),
        d=>d.travel.trips[1].depart=405,d=>d.lessons[0].start=450]){
        const data=copy(s);mutate(data);
        assert.throws(()=>ShopState.restore(data));
    }
});
