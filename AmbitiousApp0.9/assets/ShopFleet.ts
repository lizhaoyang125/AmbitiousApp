import type { ShopState, Vehicle, Sku, Drop, Dispatch } from './ShopState';
import type { Position } from './CityView';

export interface FleetContext {
    shops: ShopState[]; // First shop, then its branches, regardless of the visible store.
    depot: Position;
    sites: Position[];
    models: readonly {capacity:number}[];
    volume: (k:Sku)=>number;
}

const closing=20*60;
const shift=8*60;
export function drivingMinutes(a:Position,b:Position) {
    return Math.ceil((Math.abs(a.x-b.x)+Math.abs(a.y-b.y))/45)+4;
}
function launch(ctx:FleetContext, car:Vehicle, at:number) {
    const {shops,depot,sites,volume}=ctx;
    const first=shops[0], stock=first.warehouse.stock;
    const keys=Object.keys(first.stock) as Sku[];
    const deadline=Math.min(closing,car.start+shift);
    const run:Dispatch=car.run?.day===first.day ? car.run :
        {day:first.day,trips:0,back:at,repeat:false,stops:[],reasons:[]};
    car.run=run;
    run.repeat=false;
    const note=(text:string)=>{if(run.reasons.indexOf(text)<0) run.reasons.push(text);};
    let left=ctx.models[car.model].capacity;
    let current=depot, time=at+5, loaded=false;
    for (const index of car.route) {
        const shop=shops[index], site=sites[index];
        const name=shop.storeName;
        const counts:number[]=[];
        let space=shop.freeBackroom, size=0, units=0, needed=false, limited=false;
        const target=shop.targets;
        const incoming=shop.inbound;
        for(const [i,k] of keys.entries()) {
            const pending=incoming.reduce((n,s)=>n+(s.cargo[k]?.length ?? 0),0);
            const want=target[i]-shop.stock[k].shelf-shop.stock[k].backroom-pending;
            if(want<=0) { counts.push(0);continue; }
            needed=true;
            const available=Math.min(want,stock[k].length);
            if(available<Math.min(want,space)) note(name+'货源缺货');
            if(want>space) note(name+'后仓满');
            const n=Math.min(available,space,Math.floor((left-size)/volume(k)));
            if (n<Math.min(available,space)) limited=true;
            counts.push(n);
            size+=n*volume(k);
            units+=n;
            space-=n;
        }
        if(!needed && !run.trips) note(name+'库存足');
        if(!units) {
            if(limited && loaded) run.repeat=true;
            continue;
        }
        const eta=time+drivingMinutes(current,site)+first.stopMinutes+Math.ceil(size/50);
        if(eta+drivingMinutes(site,depot)>deadline) {
            note(name+'工时不足');
            continue;
        }
        const cargo:Drop['cargo']={};
        keys.forEach((k,i)=>{ if(counts[i]) cargo[k]=stock[k].splice(0,counts[i]); });
        run.stops.push({store:index,eta,units,counts,cargo});
        current=site;
        time=eta;
        left-=size;
        loaded=true;
        if(limited) run.repeat=true;
    }
    if(loaded) {
        run.trips++;
        run.back=time+drivingMinutes(current,depot);
    } else {
        run.back=at;
        run.repeat=false;
    }
}

// Events are processed in timestamp order. At ties, receive before loading,
// then use bay order. Advancing twice to the same minute is a no-op.
export function advanceFleet(ctx:FleetContext, until:number) {
    const first=ctx.shops[0];
    if(!first || first.closed || !first.vehicles.length) return false;
    let changed=false;
    for(;;) {
        let next=Infinity, departure:Vehicle, arrival:Drop;
        for(const car of first.vehicles) {
            if(!car) continue;
            const run=car.run?.day===first.day?car.run:undefined;
            const at=!car.driver?Infinity:!run?car.start:run.repeat?run.back:Infinity;
            if(at<next){ next=at;departure=car;arrival=undefined; }
            if(run) for(const stop of run.stops) {
                if(stop.cargo && (stop.eta<next || (stop.eta===next && !arrival))) {
                    next=stop.eta;arrival=stop;
                }
            }
        }
        if(next>until || !Number.isFinite(next)) break;
        if(arrival) {
            if(!ctx.shops[arrival.store].receiveDrop(arrival)) throw Error('车辆到货记录不一致');
        } else launch(ctx,departure,next);
        changed=true;
    }
    return changed;
}
