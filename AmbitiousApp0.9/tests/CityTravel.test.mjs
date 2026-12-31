import test from 'node:test';
import assert from 'node:assert/strict';
import {ShopState,rideMinutes,taxiFare} from '../assets/ShopState.ts';
import {ShopHours,opening,closing,wakeUp} from '../assets/ShopHours.ts';
import {agenda} from '../assets/CityAgenda.ts';

const copy=s=>JSON.parse(JSON.stringify(s.snapshot()));
const restore=s=>ShopState.restore(copy(s));
function morning(cash=1000){
    const s=new ShopState(cash);
    s.startRoute(s.homeIndex);
    return s;
}

test('a preview, a cancelled ride and revisiting the current building never take money or time',()=>{
    const s=morning();
    assert.equal(rideMinutes,30);
    assert.equal(taxiFare,10);
    assert.equal(s.arrival,wakeUp);
    const before=copy(s);
    for(const to of ['first','warehouse','talent','trade','wholesale','community',1,2,3,4,5]){
        assert.deepEqual(s.taxiQuote(to,wakeUp),{depart:360,arrive:390,cashAfter:990,local:false,issue:'',fare:10});
    }
    assert.deepEqual(copy(s),before);
    assert.ok(s.ride(0,wakeUp));
    assert.equal(s.ride('branch',wakeUp),false);
    assert.ok(s.ride('warehouse',wakeUp));
    assert.equal(s.ride('first',wakeUp),false);
    assert.ok(s.ride('warehouse',390));
    assert.equal(s.arrival,390);
    assert.equal(s.cash,990);
    const a=restore(s);
    assert.equal(a.location,'warehouse');
    assert.equal(a.fares,10);
    assert.ok(a.ride('talent',390));
    assert.ok(a.ride('first',420));
    assert.equal(a.arrival,450);
    assert.equal(a.cash,970);
    assert.equal(agenda(a,undefined,1).fares,30);
});

test('auto return at 20:00 adds one trip to the closing receipt, never to store profit',()=>{
    let s=morning();
    for(let day=1;day<=7;day++){
        assert.ok(s.ride('first',wakeUp));
        s.serve('cola');
        const before=s.cash;
        const r=s.closeDay();
        assert.equal(r.fares,20);
        assert.equal(r.returnedAt,1230);
        assert.equal(r.profit,r.gross-80);
        assert.equal(r.closingCash,before-80-10);
        assert.deepEqual(restore(s).closeDay(),r);
        assert.equal(s.ride('first',closing),false);
        assert.ok(s.nextDay());
        s=restore(s);
        assert.equal(s.arrival,wakeUp);
        assert.equal(s.fares,0);
        assert.equal(s.cash,r.closingCash);
    }
    assert.equal(s.week(7).fares,140);
    assert.equal(agenda(s,undefined,7).fares,20);
});

test('moving, coming home early and waiting for closing cannot add phantom trips',()=>{
    const s=morning();
    assert.ok(s.ride(1,360));
    assert.ok(s.moveHome(1,'rent'));
    assert.ok(s.ride('first',390));
    s.serve('chips');
    assert.ok(s.ride(s.homeIndex,1140));
    const bill=s.closeDay();
    assert.equal(bill.fares,30);
    assert.equal(bill.homeRent,5);
    assert.equal(bill.returnedAt,1200);
    assert.equal(restore(s).location,1);
    assert.ok(s.nextDay());
    assert.equal(s.location,1);
});

test('round trips outside business hours cannot strand a player with an empty wallet',()=>{
    const s=morning(0);
    assert.equal(s.ride('warehouse',360),false);
    assert.ok(s.ride('first',360));
    assert.equal(s.cash,-10);
    s.serve('cola');
    assert.equal(s.ride(0,1171),false);
    assert.ok(s.ride(0,1170));
    assert.equal(s.closeDay().fares,20);
    assert.equal(restore(s).arrival,1200);
    const a=morning();
    assert.equal(a.ride('talent',1140),false);
    assert.ok(a.ride('first',1140));
});

test('the first shop alone pays for branch travel and both stores keep their own arrival counts',()=>{
    const a=new ShopState(18000);
    while(a.day<8){a.closeDay();a.nextDay();}
    a.startRoute(0);
    assert.ok(a.setManager(true));
    const b=a.openBranch();
    assert.ok(a.ride('first',360));
    const branchCash=b.cash;
    assert.equal(b.ride('first',390),false);
    assert.ok(a.ride('branch',480.5));
    assert.equal(a.arrival,510.5);
    const pair=ShopState.restorePair(copy(b),copy(a));
    assert.equal(pair.state.cash,branchCash);
    assert.equal(pair.other.location,'branch');
    assert.equal(pair.other.cash,a.cash);
    assert.equal(pair.other.closeDay().fares,30);
    assert.equal(pair.state.closeDay().fares,undefined);
    assert.equal(agenda(pair.other,pair.state,8).fares,30);
    assert.ok(ShopState.restorePair(copy(pair.other),copy(pair.state)));
});

test('elapsed arrivals are missed at late opening, subsequent visits can still sell normally',()=>{
    const s=morning();
    const h=new ShopHours(1,null);
    assert.ok(s.ride('first',480));
    h.follow(s.arrival,0);
    while(h.nextTime(s.admitted)<s.arrival)s.missBeforeOpening('cola');
    assert.equal(s.missed,2);
    assert.equal(s.stock.cola.shelf,6);
    assert.equal(s.cash,990);
    const loaded=restore(s);
    assert.equal(loaded.admitted,2);
    assert.equal(ShopHours.restore(h.exactTime,loaded.admitted,1,h.arrivals).time,opening+30);
    loaded.serve('cola');
    assert.equal(loaded.ledger.length,1);
    assert.equal(loaded.stock.cola.shelf,5);
});

test('legacy stores start at their saved location for free, malformed journeys are rejected',()=>{
    const old=restore(new ShopState(500));
    old.startRoute('first');
    assert.equal(old.arrival,480);
    assert.equal(old.fares,0);
    assert.ok(old.ride('warehouse',480));
    for(const patch of [{depart:479},{depart:1201},{to:'branch'},{to:'first'},{to:6},{to:'invalid'}]){
        const saved=copy(old);
        Object.assign(saved.travel.trips[0],patch);
        assert.throws(()=>ShopState.restore(saved));
    }
    old.closeDay();
    const bad=copy(old);bad.reports[0].fares=0;
    assert.throws(()=>ShopState.restore(bad));
});
