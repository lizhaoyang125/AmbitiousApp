// Run node tools/ShopBalance.mjs from the project root.
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {ShopState, starterSite, shops, skus, initialCash, selectCatalog, amount} from '../assets/ShopState.ts';
import {ShopHours,wakeUp} from '../assets/ShopHours.ts';
import {lot,rivals,districtShares} from '../assets/CityView.ts';
import {starterLayout,plan} from '../assets/ShopLayout.ts';

const city=rivals.map(rival=>({...rival,rival}));
function randomStream(seed){
    return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
const inventory=s=>amount(skus.reduce((sum,k)=>sum+s.stockValue(k),0));
const reload=s=>ShopState.restore(JSON.parse(JSON.stringify(s.snapshot())));

// Stock enough for one wave without inspecting its random requests. Keep rent and taxi money.
function prepare(s){
    for(const k of skus){
        const stock=s.stock[k];
        const need=Math.max(0,6-stock.shelf-stock.backroom);
        const canAfford=Math.floor((s.cash-s.fixedFees-10)/s.purchaseCost(k));
        const qty=Math.min(s.freeBackroom,need,canAfford);
        if(qty>0)assert.ok(s.purchase({[k]:qty}));
        const refill=s.restockLimit(k);
        if(refill)assert.ok(s.restock(k,refill));
    }
}

export function runStore(slot,seed,{days=14,active=true,legacy=false,checkpoints=false}={}){
    selectCatalog(slot);
    seed=Math.imul(seed,0x9e3779b1);
    const requests=randomStream(seed),events=randomStream(seed^0x8e1206);
    const [share]=districtShares(city,slot,slot,[lot(slot,false)]);
    let s=legacy ? new ShopState(initialCash,1,{size:slot,mode:'rent'}) : ShopState.open(starterSite(slot),slot?starterLayout(slot):undefined);
    if(legacy && slot){
        const layout=starterLayout(slot);
        plan(layout);
        assert.ok(s.applyLayout(layout,0));
        for(const k of skus)s.stock[k].shelf=s.shelfCapacity(k);
    }
    const gift=inventory(s),reports=[];
    for(let day=1;day<=days;day++){
        if(day>1)assert.ok(s.nextDay());
        s.startMarketWeek(events);
        s.startRoute(s.homeIndex);
        assert.ok(s.ride('first',wakeUp));
        const hours=new ShopHours(day,null,s.attraction,share);
        const intro=day===1?skus.slice(1):[];
        while(!hours.ended){
            if(active)prepare(s);
            const end=hours.waveEndCount;
            while(s.admitted<end)s.serve(s.request(s.admitted,intro,requests));
            hours.skip();
        }
        const r=s.closeDay();
        assert.equal(r.sold+r.missed,hours.arrivals.length);
        const prior=reports.at(-1)?.stock??gift;
        assert.equal(inventory(s),amount(prior+r.spending-r.cost));
        const net=amount(r.profit-r.fares-(r.livingCost??0));
        assert.equal(amount(r.closingCash-r.openingCash+inventory(s)-prior)||0,net||0);
        reports.push({day,net,sold:r.sold,missed:r.missed,cash:s.cash,stock:inventory(s),profit:r.profit});
        if(active && day%7===0 && day<days){
            const cart=Object.fromEntries(skus.map(k=>[k,5]));
            if(!s.wholesaleQuote(cart).error)assert.ok(s.placeWholesale(cart));
        }
        if(checkpoints){
            const saved=reload(s);
            assert.equal(saved.cash,s.cash);
            assert.equal(inventory(saved),inventory(s));
            s=saved;
        }
    }
    return {gift,reports};
}
export function compare(trials=50,legacy=false){
    const result=shops.map(({title},slot)=>{
        const runs=Array.from({length:trials},(_,i)=>runStore(slot,i+1,{legacy}));
        const avg=fn=>amount(runs.reduce((sum,r)=>sum+fn(r.reports),0)/trials);
        const sum=(list,key)=>list.reduce((a,b)=>a+b[key],0);
        return {title,stock:runs[0].gift,idleCash:runStore(slot,1,{legacy,active:false,days:1}).reports[0].cash,
            week1:avg(r=>sum(r.slice(0,7),'net')),week2:avg(r=>sum(r.slice(7),'net')),
            missed:avg(r=>sum(r,'missed')),cash:avg(r=>r.at(-1).cash)};
    });
    selectCatalog(0);
    return result;
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){console.table(compare(50,true));console.table(compare());}
