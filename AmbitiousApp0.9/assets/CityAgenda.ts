import type { ShopState } from './ShopState';

// Four Monday-to-Sunday weeks per page. Day numbers never restart.
export function calendarPage(day:number) {
    if(!Number.isSafeInteger(day) || day<1)throw Error('无效的游戏日期');
    return 1+Math.floor((day-1)/28)*28;
}

export function agenda(first:ShopState,branch:ShopState|undefined,day:number) {
    const today=first.day;
    const shops=branch?[first,branch]:[first];
    const actual=day<today || (day===today && first.closed);
    const records=shops.map(s=>s.report(day)).filter(Boolean);
    const report=records[0];
    const forecast=day>today;
    const shopsRent=actual?records.reduce((n,r)=>n+r.rent-(r.warehouseFee??0)-(r.vehicleFee??0),0)
        :shops.reduce((n,s)=>n+s.siteRent,0);
    const storage=actual?records.reduce((n,r)=>n+(r.warehouseFee??0)+(r.vehicleFee??0),0):first.warehouseFee;
    const housing=actual?(report?.homeRent??0):first.homeRent;
    const living=actual?(report?.livingCost??0):first.livingCostForHome;
    const wages=actual?records.reduce((n,r)=>n+(r.wages??0)+(r.driverWages??0),0)
        :shops.reduce((n,s)=>n+(forecast && first.closed?s.nextWage:s.payroll),0);
    const profit=records.reduce((n,r)=>n+r.profit,0);
    const deliveries=shops.map(s=>day===today+1?s.delivery:day===today?s.purchases.find(p=>p.wholesale):undefined)
        .filter(Boolean);
    const units=deliveries.reduce((n,p)=>n+p.units,0);
    const cost=deliveries.reduce((n,p)=>n+p.total,0);
    const starts=day<today?[]:first.vehicles.filter(v=>v?.driver && v.route.length).map(v=>v.start).sort((a,b)=>a-b);
    const news=first.marketNews(day);
    const fares=actual?(report?.fares??0):forecast?0:first.fares;
    return {fares,actual,forecast,shopsRent,storage,housing,living,wages,profit,units,cost,starts,news,
        sunday:day%7===0, fixed:shopsRent+storage+housing+living+wages};
}

