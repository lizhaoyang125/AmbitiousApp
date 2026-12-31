import test from 'node:test';
import assert from 'node:assert/strict';
import {ShopState, furnishings, itemIds} from '../assets/ShopState.ts';

const copy=s=>JSON.parse(JSON.stringify(s.snapshot()));
const restore=s=>ShopState.restore(copy(s));
function morning(s){assert.ok(s.closeDay());assert.ok(s.nextDay());}
function furnished(){
    const s=new ShopState(20000);
    assert.ok(s.moveHome(5,'buy'));
    itemIds.forEach((id,i)=>assert.ok(s.arrange(id,id==='ac'?8:i)));
    return s;
}

test('only unlocked homes accept furniture and purchases protect closing expenses',()=>{
    const s=new ShopState(310);
    assert.equal(s.livingCost,0);
    for(const id of itemIds)assert.equal(s.arrange(id,0),false);
    assert.ok(s.moveHome(1,'rent'));
    for(const spot of [-1,8,9,1.5,undefined,null])assert.equal(s.arrange('desk',spot),false);
    assert.match(s.placementIssue('desk'),/还差 ¥1/);
    assert.equal(s.arrange('desk',0),false);
    assert.equal(s.arrange('ac',1),false);
    assert.equal(s.arrange('unknown',1),false);
    assert.equal(s.cash,310);
    const f=new ShopState(208);
    assert.ok(f.moveHome(1,'rent'));
    assert.ok(f.arrange('fridge',1));
    assert.equal(f.closeDay().closingCash,0);
});

test('old apartment fits exactly the desk and TV, swaps and storage are free and persistent',()=>{
    const s=new ShopState(1000);
    assert.ok(s.moveHome(1,'rent'));
    assert.ok(s.arrange('desk',0));
    assert.equal(s.arrange('tv',0),false);
    assert.ok(s.arrange('tv',1));
    assert.equal(s.usedArea,6);
    assert.equal(s.television,true);
    assert.match(s.placementIssue('phone'),/还差 1 ㎡/);
    assert.equal(s.arrange('phone',2),false);
    const old=s.snapshot();
    assert.ok(s.arrange('tv',0));
    assert.deepEqual(old.residence.items.map(p=>p.spot),[0,1]);
    assert.deepEqual(restore(s).homeItems.map(p=>p.spot),[1,0]);
    assert.ok(s.arrange('tv',-1));
    assert.equal(s.television,false);
    assert.equal(s.usedArea,4);
    assert.ok(s.arrange('tv',7));
    assert.equal(s.cash,680);
    s.serve('cola');
    assert.equal(s.arrange('tv',-1),false);
    const r=s.closeDay();
    assert.equal(r.furnishingCost,320);
    assert.equal(r.television,true);
    assert.equal(restore(s).cash,r.closingCash);
    assert.equal(s.arrange('tv',2),false);
});

test('downsizing retains items in purchase order, stores overflow and never rebills a move',()=>{
    const s=furnished();
    assert.equal(s.usedArea,25);
    assert.equal(s.comfort,15);
    assert.equal(s.growth,275);
    assert.equal(s.livingCost,3);
    const preview=s.moveLayout(1);
    assert.equal(s.usedArea,25);
    assert.ok(s.moveHome(1,'rent'));
    assert.deepEqual(s.homeItems,preview);
    assert.deepEqual(preview.filter(p=>p.spot>=0).map(p=>p.id),['desk','tv']);
    assert.equal(s.growth,100);
    assert.equal(s.livingCost,6);
    assert.ok(s.moveHome(0,'rent'));
    assert.equal(s.television,false);
    assert.equal(s.usedArea,0);
    assert.equal(s.arrange('tv',0),false);
    const a=restore(s);
    assert.ok(a.moveHome(5,'return'));
    assert.equal(a.usedArea,0);
    morning(a);
    assert.ok(a.arrange('ac',9));
    assert.ok(a.arrange('fridge',0));
    assert.equal(a.growth,255);
    assert.equal(a.livingCost,3);
    assert.equal(a.furnishingCost,0);
    assert.equal(a.cash,20000-7200-900-80-6);
});

test('household expenses settle once outside profit and staffed days retain their actual growth',()=>{
    const s=furnished();
    const r=s.closeDay();
    assert.equal(r.profit,-80);
    assert.equal(r.closingCash,20000-7200-900-80-3);
    assert.deepEqual(restore(s).closeDay(),r);
    s.nextDay();morning(s);
    assert.ok(s.invest('clerk'));
    morning(s);
    assert.equal(s.workforce.experience,275);
    assert.ok(s.arrange('books',-1));
    assert.ok(s.arrange('bed',-1));
    assert.ok(s.arrange('fridge',-1));
    while(s.day<8)morning(s);
    assert.equal(restore(s).workforce.experience,275+260*4);
    assert.equal(s.week(7).household,900+3*3+4*6);
    assert.equal(s.week(7).housing,7200);
});

test('one home shares news across branches and only the first store pays',()=>{
    const s=new ShopState(20000);
    while(s.day<8)morning(s);
    s.setManager(true);
    const b=s.openBranch();
    assert.ok(s.moveHome(2,'rent'));
    assert.ok(s.arrange('tv',0));
    assert.equal(b.arrange('tv',1),false);
    const {state:branch,other:first}=ShopState.restorePair(copy(b),copy(s));
    assert.equal(branch.television,true);
    assert.equal(branch.closeDay().livingCost,undefined);
    assert.equal(first.arrange('tv',-1),false);
    assert.equal(first.closeDay().furnishingCost,100);
    assert.equal(first.cash,first.report(8).closingCash);
});

test('legacy housing saves retain closed balances and resume living expenses the next day',()=>{
    const s=new ShopState(1000);
    s.moveHome(1,'rent');
    s.closeDay();
    const legacy=copy(s), r=legacy.reports[0];
    delete legacy.residence.items;
    r.closingCash+=r.livingCost;
    for(const k of ['television','livingCost','furnishingCost','homeBonus'])delete r[k];
    const saved=ShopState.restore(legacy);
    assert.equal(saved.cash,915);
    saved.nextDay();
    assert.equal(saved.livingCost,6);
});

test('damaged positions, duplicate purchases, false receipts and overfilled rooms are rejected',()=>{
    const s=furnished();
    s.closeDay();
    for(const edit of [
        a=>a[0].spot=1,a=>a[1].id='desk',a=>a[1].id='missing',a=>a[7].spot=7,
        a=>a[2].spot=8,a=>a[3].day=2,a=>a.pop()
    ]){
        const bad=copy(s);edit(bad.residence.items);
        assert.throws(()=>ShopState.restore(bad));
    }
    const bad=copy(s);bad.residence.index=1;
    assert.throws(()=>ShopState.restore(bad),/面积/);
    assert.equal(itemIds.reduce((sum,id)=>sum+furnishings[id].price,0),900);
});
