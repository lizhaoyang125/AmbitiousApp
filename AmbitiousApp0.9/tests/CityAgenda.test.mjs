import test from 'node:test';
import assert from 'node:assert/strict';
import {ShopState,weekday,selectCatalog} from '../assets/ShopState.ts';
import {ShopHours,opening,wakeUp,closing} from '../assets/ShopHours.ts';
import {ShopSave,checkVisit} from '../assets/ShopSave.ts';
import {agenda,calendarPage} from '../assets/CityAgenda.ts';

function advance(s) {assert.ok(s.closeDay());assert.ok(s.nextDay());}
const copy=s=>JSON.parse(JSON.stringify(s.snapshot()));

test('pages always begin Monday and include four full weeks',()=>{
    for(let day=1;day<=365;day++){
        const start=calendarPage(day);
        assert.ok(start<=day && day<start+28);
        assert.equal(weekday(start),'周一');
        assert.equal(weekday(start+27),'周日');
    }
    assert.equal(calendarPage(29),29);
    for(const d of [-1,0,1.5,NaN])assert.throws(()=>calendarPage(d));
    assert.deepEqual([wakeUp,opening,closing],[360,480,1200]);
});

test('wake-up and departure survive a reload without admitting shoppers or charging rent',()=>{
    const s=new ShopState(2000);
    const store=new Map();
    const storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
    const save=new ShopSave(0);
    save.load(storage,p=>p);
    const progress={shop:copy(s),waking:true,minutes:opening,preparing:true,paused:false,
        visits:[],arrivals:new ShopHours().arrivals.slice()};
    for(const waking of [true,false]){
        save.write(storage,{...progress,waking});
        const p=new ShopSave(0).load(storage,p=>p);
        assert.equal(p.waking,waking);
        assert.deepEqual(checkVisit(p),[]);
        const shop=ShopState.restore(p.shop);
        assert.equal(shop.admitted,0);
        assert.equal(shop.cash,2000);
        assert.equal(shop.nextDay(),false);
    }
    const legacy={...progress};delete legacy.waking;
    assert.deepEqual(checkVisit(legacy),[]);
    assert.throws(()=>checkVisit({...progress,preparing:false}),/起床/);
    assert.throws(()=>checkVisit({...progress,waking:'yes'}),/起床/);
});

test('the calendar gates today and tomorrow demand news on the placed TV, not on ownership',()=>{
    const s=new ShopState(2000);
    s.moveHome(1,'rent');
    const day=d=>agenda(s,undefined,d);
    assert.equal(day(2).news,'');
    s.arrange('tv',1);
    assert.match(day(2).news,/校运会/);
    assert.equal(day(6).news,'');
    selectCatalog(1);
    try{assert.equal(day(2).news,'');}finally{selectCatalog(0);}
    assert.ok(s.arrange('tv',-1));
    assert.equal(day(2).news,'');
    assert.ok(s.arrange('tv',2));
    while(s.day<5)advance(s);
    assert.match(day(6).news,/周末/);
    assert.equal(day(7).sunday,true);
    assert.equal(day(7).news,'');
});

test('calendar uses historical costs after moving and previews actual scheduled payroll and trucks',()=>{
    const s=new ShopState(15000);
    assert.ok(s.moveHome(1,'rent'));
    assert.ok(s.arrange('fridge',0));
    assert.ok(s.acquireWarehouse(1,'rent'));
    assert.ok(s.assignVehicle(0,0));
    assert.ok(s.configureVehicle(0,{model:0,start:540,route:[0]},true));
    const before=agenda(s,undefined,1);
    assert.deepEqual(before.starts,[540]);
    assert.equal(before.fixed,80+28+5+3+12);
    assert.equal(before.actual,false);
    const receipt=s.closeDay();
    assert.equal(agenda(s,undefined,1).profit,receipt.profit);
    assert.equal(agenda(s,undefined,1).actual,true);
    assert.ok(s.nextDay());
    assert.ok(s.moveHome(4,'buy'));
    assert.ok(s.arrange('fridge',-1));
    const old=agenda(s,undefined,1);
    assert.equal(old.fixed,before.fixed);
    assert.equal(old.living,3);
    assert.equal(old.housing,5);
    assert.equal(agenda(s,undefined,2).housing,0);
    assert.equal(agenda(s,undefined,3).living,6);
});

test('Sunday order appears on Monday, sleep processes it once and cancellation removes it',()=>{
    const s=new ShopState(5000);
    while(s.day<7)advance(s);
    assert.equal(s.canStartTomorrow,false);
    const r=s.closeDay();
    assert.equal(s.canStartTomorrow,true);
    assert.ok(s.placeWholesale({water:10}));
    assert.equal(agenda(s,undefined,8).units,10);
    assert.ok(s.cancelWholesale());
    assert.equal(agenda(s,undefined,8).units,0);
    assert.ok(s.placeWholesale({water:15}));
    const saved=ShopState.restore(copy(s));
    const cost=saved.delivery.total;
    assert.equal(saved.closeDay().closingCash,r.closingCash);
    assert.equal(saved.cash,r.closingCash);
    assert.ok(saved.nextDay());
    assert.equal(saved.cash,r.closingCash-cost);
    assert.equal(saved.nextDay(),false);
    const monday=ShopState.restore(copy(saved));
    assert.equal(agenda(monday,undefined,8).units,15);
    assert.equal(agenda(monday,undefined,8).cost,cost);
    assert.equal(monday.purchases.length,1);
    assert.equal(monday.day,8);
});

test('two stores share a single calendar, including before the branch existed',()=>{
    const s=new ShopState(20000);
    while(s.day<8)advance(s);
    assert.ok(s.setManager(true));
    const b=s.openBranch();
    assert.ok(s.moveHome(2,'rent'));
    assert.equal(agenda(s,b,7).shopsRent,80);
    assert.equal(agenda(s,b,8).fixed,s.fixedFees+b.fixedFees+s.payroll+b.payroll);
    s.closeDay();b.closeDay();
    assert.equal(agenda(s,b,8).profit,s.report(8).profit+b.report(8).profit);
    assert.ok(s.canStartTomorrow && b.canStartTomorrow);
    assert.ok(s.nextDay() && b.nextDay());
    assert.equal(s.day,b.day);
    assert.equal(agenda(s,b,8).living,6);
});
