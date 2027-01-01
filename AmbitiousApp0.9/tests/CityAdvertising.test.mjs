import test from 'node:test';
import assert from 'node:assert/strict';
import {ShopState,adBudgets,adChannels,adEffect,chainTotals,factorySites,shops} from '../assets/ShopState.ts';
import {agencyPoint,CityView,homePoints,suppliers,schoolPoint,dealerPoint,warehousePoint,talentPoint,
    listings,rivals,thirdLot,lot,districtAt,marketAt} from '../assets/CityView.ts';
import {ShopHours,dailyVisitors,isWeekend} from '../assets/ShopHours.ts';

const copy=s=>JSON.parse(JSON.stringify(s.snapshot()));
const reload=s=>ShopState.restore(copy(s));
function next(s){assert.ok(s.closeDay());assert.ok(s.nextDay());}
function prepare(day=1){
    const s=new ShopState(20000);
    while(s.day<day)next(s);
    return s;
}

test('commercial district agency and pin are accessible without overlapping other sites',()=>{
    const points=[...homePoints,schoolPoint,dealerPoint,warehousePoint,talentPoint,
        ...[...suppliers,...rivals,...factorySites].map(s=>s.point),
        ...listings.flatMap(l=>[l.point,l.branch,thirdLot(0,l)]),
        ...shops.flatMap((_,i)=>[lot(i,false),lot(i,true),thirdLot(i)])];
    assert.equal(districtAt(agencyPoint).name,'商业中心');
    assert.ok(points.every(p=>Math.abs(p.x-agencyPoint.x)>=186 || Math.abs(p.y-agencyPoint.y)>=148));
    const v=new CityView();
    v.zoom=.85;
    v.move(-agencyPoint.x*v.zoom,-agencyPoint.y*v.zoom);
    const center=v.screen(agencyPoint);
    assert.ok(center.y<660 && center.y>150 && v.hits(center,agencyPoint));
    assert.ok(v.hitsHome({x:center.x+25,y:center.y-56*v.zoom-11},agencyPoint,false));
});

test('channels trade immediate visits for recognition and higher budgets improve results',()=>{
    const s=prepare();
    const before=copy(s);
    const offers=adChannels.map((_,i)=>s.adQuote(i,10,7));
    assert.ok(offers[0].first.bonus>offers[1].first.bonus && offers[1].first.bonus>offers[2].first.bonus);
    assert.ok(offers[2].last.awareness>offers[1].last.awareness && offers[1].last.awareness>offers[0].last.awareness);
    for(let channel=0;channel<adChannels.length;channel++){
        let last=0;
        for(const budget of adBudgets){
            const q=s.adQuote(channel,budget,3);
            assert.equal(q.total,budget*3);
            assert.ok(q.first.bonus>last);
            last=q.first.bonus;
        }
    }
    assert.deepEqual(copy(s),before);
});

test('booking is paid once and reported as an operating expense across days and weeks',()=>{
    let s=prepare(),cash=s.cash;
    const q=s.adQuote(2,20,4);
    assert.ok(s.advertise(2,20,4));
    assert.equal(s.cash,cash-80);
    assert.equal(s.publicity().awareness,12);
    assert.equal(s.advertise(0,10,1),false);
    assert.equal(chainTotals(s).profit,-s.rent-80);
    s=reload(s);
    const receipt=s.closeDay();
    assert.equal(receipt.adPayment,80);
    assert.equal(receipt.profit,-receipt.rent-80);
    s=reload(s);
    assert.ok(s.nextDay());
    assert.equal(s.cash,receipt.closingCash);
    assert.equal(s.adPayment,0);
    next(s);next(s);
    assert.equal(s.publicity().awareness,q.last.awareness);
    assert.equal(s.advertise(1,10,1),false);
    next(s);
    assert.equal(s.campaign,undefined);
    assert.equal(s.publicity().awareness,q.last.awareness-3);
    assert.ok(s.attraction>0 && s.attraction<q.last.bonus);
    next(s);next(s);
    s.closeDay();
    assert.equal(reload(s).week(7).advertising,80);
    assert.equal(s.advertise(1,10,1),false);
});

test('midday booking preserves the live schedule and starts tomorrow with the weekend bonus',()=>{
    const s=prepare(5);
    const hours=new ShopHours(s.day,null,s.attraction);
    s.serve('water');
    assert.ok(s.advertise(1,10,2));
    assert.equal(s.campaign.start,6);
    assert.equal(s.attraction,0);
    assert.equal(reload(s).attraction,0);
    assert.deepEqual(new ShopHours(5,null,s.attraction).arrivals,hours.arrivals);
    next(s);
    assert.ok(new ShopHours(6,null,s.attraction).arrivals.length>60);
    assert.equal(s.adPayment,0);
    assert.ok(prepare().adQuote(0,5,1,true).ad.start===2);
});

test('only the promoted branch pays and gains traffic after competition and save reload',()=>{
    const first=prepare(8);
    assert.ok(first.setManager(true));
    const branch=first.openBranch();
    const cash=first.cash;
    const market=marketAt(rivals.map(rival=>({...rival,rival})),lot(0,false),0);
    const share=market.share(2);
    const visitors=s=>dailyVisitors(isWeekend(s.day),s.attraction,share);
    assert.equal(visitors(first),33);
    assert.ok(branch.advertise(2,20,4));
    assert.equal(first.cash,cash);
    assert.equal(first.attraction,0);
    assert.equal(visitors(branch),39);
    assert.equal(chainTotals(first,branch).advertising,80);
    const pair=ShopState.restorePair(copy(branch),copy(first));
    assert.equal(visitors(pair.state),39);
    assert.equal(visitors(pair.other),33);
    assert.equal(pair.state.cash,70);
    assert.ok(pair.other.advertise(0,5,3));
    assert.equal(pair.state.campaign.channel,2);
});

test('awareness caps at 100, fades to zero, and carries into later campaigns',()=>{
    const s=prepare();
    assert.ok(s.advertise(2,80,7));
    assert.equal(s.publicity(7).awareness,100);
    assert.equal(s.publicity(8).awareness,97);
    assert.equal(s.publicity(41).awareness,0);
    while(s.day<9)next(s);
    assert.ok(s.advertise(0,5,1));
    assert.equal(s.publicity().awareness,99);
    assert.equal(reload(s).publicity().awareness,99);
    assert.equal(adEffect(copy(s).campaigns,1).awareness,24);
});

test('invalid, unaffordable, overlapping and forged bookings fail safely',()=>{
    const s=new ShopState(100);
    for(const args of [[-1,10,2],[4,10,2],[0,0,1],[1,5,0],[1,5,31],[2,10,2.5],[1,80,2]])
        assert.equal(s.advertise(...args),false);
    assert.equal(s.cash,100);
    assert.ok(s.advertise(0,10,2));
    s.closeDay();
    for(const change of [d=>d.campaigns.push(d.campaigns[0]),d=>d.campaigns[0].days=1,
        d=>d.campaigns[0].start=3,d=>delete d.campaigns,d=>d.reports[0].adPayment=0]){
        const d=copy(s);change(d);
        assert.throws(()=>ShopState.restore(d));
    }
});
