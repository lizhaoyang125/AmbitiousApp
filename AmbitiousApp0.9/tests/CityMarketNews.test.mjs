import test from 'node:test';
import assert from 'node:assert/strict';
import {ShopState,selectCatalog,marketAttraction} from '../assets/ShopState.ts';
import {dailyVisitors} from '../assets/ShopHours.ts';

const copy=s=>JSON.parse(JSON.stringify(s.snapshot()));
const reload=s=>ShopState.restore(copy(s));
function advance(s,day){
    while(s.day<day){
        for(const store of s.stores)assert.ok(store.closeDay());
        for(const store of s.stores)assert.ok(store.nextDay());
    }
    return s;
}
const monday=()=>advance(new ShopState(50000),8);

test('only Mondays after sleeping can draw, once per save, regardless of TV ownership',()=>{
    let s=new ShopState(50000);
    for(let day=1;day<=7;day++){
        advance(s,day);
        assert.equal(s.startMarketWeek(),false);
    }
    advance(s,8);
    assert.equal(s.television,false);
    assert.ok(s.startMarketWeek(()=>.25));
    assert.equal(s.attraction,-30);
    assert.equal(s.events()[0].remaining,7);
    s=reload(s);
    assert.equal(s.startMarketWeek(()=>assert.fail('redrawn')),false);
    assert.equal(s.attraction,-30);
    assert.ok(s.moveHome(1,'rent'));
    assert.ok(s.arrange('tv',1));
    assert.ok(s.television);
    assert.equal(s.startMarketWeek(),false);
    advance(s,14);
    assert.equal(s.events()[0].remaining,1);
    assert.equal(s.startMarketWeek(),false);
    advance(s,15);
    assert.equal(s.attraction,0);
    assert.equal(s.events().length,0);
    assert.ok(s.startMarketWeek(()=>0));
    assert.equal(reload(s).events(8)[0].kind,'rain');
});

test('one new story per week, at most two active and no conflicting economic news',()=>{
    let s=monday();
    for(let w=0;w<32;w++){
        advance(s,8+w*7);
        assert.ok(s.startMarketWeek(()=>w%2?.99:.65));
        const events=s.events();
        assert.ok(events.length<=2);
        assert.equal(events.filter(e=>e.start===s.day).length,1);
        assert.ok(events.filter(e=>['boom','slump'].includes(e.kind)).length<=1);
        if(w===0)assert.equal(events[0].remaining,14);
        if(w===1)assert.equal(events[0].remaining,7);
        s=reload(s);
    }
});

test('branches share one event and traffic previews include ads, flooring and promotions',()=>{
    const s=monday();
    assert.ok(s.setManager(true));
    const b=s.openBranch();
    assert.ok(s.startMarketWeek(()=>.65));
    assert.equal(b.startMarketWeek(),false);
    assert.equal(s.attraction,25);
    assert.equal(b.attraction,25);
    assert.ok(b.promote('water',8,7));
    assert.ok(b.advertise(0,10,3));
    const pair=ShopState.restorePair(copy(b),copy(s));
    assert.deepEqual(pair.state.events(),s.events());
    const expected=marketAttraction(10+b.publicity().bonus,copy(s).market,8);
    assert.equal(pair.state.attraction,expected);
    assert.ok(pair.state.attractionWithFloor(1)>expected);
    assert.ok(dailyVisitors(false,expected)>dailyVisitors(false,s.attraction));
    advance(s,15);
    assert.ok(s.startMarketWeek(()=>.4));
    assert.equal(s.events()[1].kind,'rain');
    assert.equal(s.attraction,-12.5);
    advance(s,22);
    assert.equal(s.attraction,0);
});

test('heat shifts the drink share from half to three quarters, then expires',()=>{
    const s=monday();
    s.startMarketWeek(()=>0);
    assert.equal(s.events()[0].kind,'heat');
    let drinks=0;
    for(let i=0;i<4;i++)for(let j=0;j<2;j++){
        const draws=[(i+.1)/4,(j+.1)/2,.75];
        if(['cola','water'].includes(s.request(10,[],()=>draws.shift())))drinks++;
    }
    assert.equal(drinks,6);
    advance(s,15);
    assert.equal(s.request(1,[],()=>.26),'chips');
});

test('shortage preserves prior orders, FIFO costs, fractional receipts and Sunday quotes after expiry',()=>{
    let s=advance(new ShopState(50000),7);
    s.closeDay();
    assert.ok(s.placeWholesale({chips:5}));
    advance(s,8);
    assert.ok(s.startMarketWeek(()=>.45));
    assert.equal(s.events()[0].kind,'shortage');
    assert.equal(s.purchases[0].total,16);
    assert.equal(s.purchaseCost('chips'),4.8);
    assert.equal(s.purchaseCost('water'),1);
    assert.equal(s.contractCost('chips','wholesale'),3.8);
    assert.ok(s.purchase({chips:2}));
    assert.equal(s.spending,25.6);
    s=reload(s);
    for(let i=0;i<24;i++){
        if(!s.stock.chips.shelf)s.restock('chips',s.restockLimit('chips'));
        s.serve('chips');
    }
    assert.equal(s.ledger[17].cost,4);
    assert.equal(s.ledger[18].cost,3.2);
    assert.equal(s.ledger[23].cost,4.8);
    s=reload(s);
    advance(s,15);
    s.startMarketWeek(()=>0);
    advance(s,21);
    s.closeDay();
    assert.ok(s.placeWholesale({chips:5}));
    assert.equal(s.delivery.total,19);
    s=reload(s);
    advance(s,22);
    s.startMarketWeek(()=>.01);
    assert.equal(s.purchaseCost('chips'),4);
    assert.equal(s.contractCost('chips','wholesale'),3.2);
    assert.equal(reload(s).purchases[0].total,19);
});

test('local weekly stories match each business type',()=>{
    try{
        for(let slot=1;slot<4;slot++){
            selectCatalog(slot);
            const s=monday();
            s.startMarketWeek(()=>.3);
            assert.equal(s.events()[0].slot,slot);
            assert.equal(reload(s).attraction,slot===3?40:30);
        }
    }finally{selectCatalog(0);}
});

test('legacy saves start next Monday and malformed histories are rejected',()=>{
    const s=reload(advance(new ShopState(50000),13));
    assert.deepEqual(s.events(),[]);
    advance(s,15);
    s.startMarketWeek(()=>.65);
    assert.equal(reload(s).events()[0].kind,'boom');
    for(const event of [{kind:'none',start:15},{kind:'school',start:15},{kind:'rain',start:14},{kind:'heat',start:22}]){
        assert.throws(()=>ShopState.restore({...copy(s),market:[event]}));
    }
    assert.throws(()=>ShopState.restore({...copy(s),market:[{kind:'slump',start:8},...copy(s).market]}));
});
