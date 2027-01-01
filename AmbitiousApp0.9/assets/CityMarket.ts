import { Color, Node, sys } from 'cc';
import { Listing, Position, storePoint, Premises, Rival, districtAt, neighborhood, listings, lot, marketAt, rivals } from './CityView';
import { ShopSave } from './ShopSave';
import type { WarehouseAccess } from './CityWarehouse';
import { openingProfiles,marketAttraction,promotionAt,promotionBonus,adEffect, rivalTerms, branchCash, homes, marketingBonus, StoreStop, initialCash, shops, skus, ShopSnapshot } from './ShopState';
import { area } from './ShopLayout';
import { dailyVisitors, isWeekend } from './ShopHours';
import { dayCard } from './ShopDayUI';
import { button, caption, cream, green, ink, money, orange, paint, part, styleButton } from './ShopUI';

export type Facility = 'school'|'dealer'|'wholesale'|'trade'|'community'|'warehouse'|'talent'|{home:number}|{factory:number}|{rival:string}|{ads:true;promo?:boolean};
export type OpenShop = (slot: number, fresh: boolean, store?:StoreStop, lease?: Listing, facility?: Facility) => void;
export type Store = {
    slot: number;
    branch: boolean;
    point: Position;
    save?: ShopSnapshot;
    lease?: Listing;
    rival?: Rival;
    acquired?:Rival;
    retired?:Rival;
    pendingBy?:number;
    marketing?:number;
    market?:ShopSnapshot['market'];
    lockedShare?: number;
    suspended?: boolean;
    suspend?: () => string;
};

function readStores(id: number, lease?: Listing): Store[] {
    const saves = new ShopSave(id);
    const progress = saves.load(sys.localStorage, p => {
        if (lease && (!Number.isInteger(p.catalog) || !shops[p.catalog])) throw Error('铺位店型异常');
        if (!Array.isArray(p.shop?.reports) || !Array.isArray(p.shop.sales)) throw Error('存档异常');
        return p;
    });
    const slot = lease ? (progress?.catalog ?? -1) : id;
    const point = lease?.point ?? lot(slot,false);
    if (!progress) return [{slot,branch:false,point,lease}];
    const owner=[progress.shop,progress.other,progress.extra].find(s=>s && !(s.firstDay>1));
    const marketing=marketingBonus(owner?.lessons);
    const pair: Store[] = [progress.shop,progress.other,progress.extra].filter(Boolean).map(save => {
        const branch = save.firstDay > 1;
        const index=save.third?2:branch?1:0;
        const name=branch && owner?.acquisitions?.find(d=>d.status===(save.third?'third':'branch'))?.name;
        const acquired=name?rivals.find(r=>r.name===name && r.slot===slot):undefined;
        return {slot, branch, lease, save, marketing, market:owner?.market, acquired, point:storePoint(slot,lease,index,acquired?.name),
            lockedShare:progress.preparing ? undefined : progress.marketShares?.[index] ?? progress.marketShare ?? 1,
            suspended:!!progress.suspended};
    });
    if (progress.preparing && !progress.suspended && !saves.warning) {
        const first = pair.find(s=>!s.branch);
        if (first) first.suspend = () => {
            saves.write(sys.localStorage,{...progress,suspended:true});
            if (!saves.warning) pair.forEach(s=>s.suspended=true);
            return saves.warning;
        };
    }
    return pair;
}

export function rentalStores(): Store[] {
    const stores: Store[] = [];
    for (const lease of listings) stores.push(...readStores(lease.id,lease));
    return stores;
}

export function destinations(): Store[] {
    const stores: Store[] = [];
    shops.forEach((_,slot)=>stores.push(...readStores(slot)));
    stores.push(...rentalStores());
    for(const rival of rivals){
        if(stores.some(s=>s.acquired===rival))continue;
        const buyer=stores.find(s=>s.slot===rival.slot && s.save?.acquisitions?.some(d=>d.name===rival.name));
        const deal=buyer?.save.acquisitions.find(d=>d.name===rival.name);
        const address={point:rival.point,slot:rival.slot,branch:false};
        if(deal?.status==='closed')stores.push({...address,retired:rival});
        else stores.push({...address,rival,pendingBy:buyer && (buyer.lease?.id??buyer.slot)});
    }
    return stores;
}

export function storeAttraction(store: Store,day=store.save?.day??1) {
    const base=promotionBonus(promotionAt(store.save?.promotions,day)) + adEffect(store.save?.campaigns,day).bonus + (store.marketing??0) + (store.save?.site?.attraction ?? 0) + (store.save?.layout?.flooring ?? 0)*10;
    return marketAttraction(base,store.market??store.save?.market,day,store.save ? store.save.site?.baseVisitors : openingProfiles[store.slot]?.visitors);
}

function dismiss(layer: Node) {
    layer.active = false;
    layer.destroy();
}

export function showListings(root: Node, stores: Store[], select: (s: Store) => void, savedOnly = false) {
    const rows = stores.filter(s=>s.lease && !s.branch && (!savedOnly || s.save));
    const height = 166 + rows.length*62;
    const {modal,card} = dayCard(root,'Leases',height,savedOnly?'租赁门店存档':'小满市 · 铺位一览');
    caption(card,'Guide',163,76,298,14,savedOnly?'点击继续经营，歇业门店将复业':'点击查看位置、租金和周边同行',ink);
    rows.forEach((s,i)=>{
        const {lease,save} = s;
        const row=part(card,'Lease'+lease.id,163,123+i*62,294,56);
        const b=paint(row);
        b(0,0,294,56,save?'#dce9cc':'#f1e4c3');
        b(0,0,4,56,save?green:'#23627f');
        caption(row,'Name',92,17,168,15,districtAt(s.point).name+' · '+lease.name);
        caption(row,'Terms',92,39,168,13,area(lease.size)+' ㎡   '+money(lease.rate)+' / 天',ink);
        caption(row,'State',230,28,118,14,save?shops[s.slot].title+(s.suspended?' · 歇业':' · 第'+save.day+'天'):'招租  ›',save?green:'#23627f');
        row.on(Node.EventType.TOUCH_END,()=>{dismiss(modal);select(s);});
    });
    button(card,'Close',savedOnly?163:83,height-36,savedOnly?288:132,savedOnly?'返回存档':'返回地图',()=>dismiss(modal),'quiet');
    if(!savedOnly)button(card,'Rivals',237,height-36,146,'同行收购 ›',()=>{
        dismiss(modal);
        const available=stores.filter(s=>s.rival);
        const h=180+available.length*44;
        const page=dayCard(root,'Rival',h,'小满市 · 同行收购');
        caption(page.card,'Guide',163,83,298,14,available.length?'点选同行查看估值，已收购的店可决定去留':'暂无可收购的同行',ink);
        available.forEach((s,i)=>{
            const name=districtAt(s.point).name+' · '+s.rival.name+'    '+(s.pendingBy!==undefined?'待决定':shops[s.slot].title);
            button(page.card,'Rival'+i,163,125+i*44,292,name+' ›',()=>{dismiss(page.modal);select(s);},s.pendingBy!==undefined?'primary':'quiet');
        });
        button(page.card,'Back',163,h-34,290,'返回地图',()=>dismiss(page.modal));
    });
}

function premises(card: Node, box: ReturnType<typeof paint>, site: Premises, top: number) {
    const terms = [['每日租金',money(site.rate)],['街道人流',site.pedestrians+' 人/日'],['面积',area(site.size)+' ㎡']];
    box(14,top,298,72,'#efe5c5');
    terms.forEach(([name,value],i)=>{
        if (i) box(14+i*99,top+12,1,48,'#c9b88f');
        caption(card,'Term'+i,64+99*i,top+20,95,13,name,ink);
        caption(card,'Amount'+i,64+99*i,top+48,95,17,value);
    });
}

export function showRival(root:Node,store:Store,stores:Store[],open:OpenShop,access:WarehouseAccess|undefined,refresh:()=>void){
    const target=store.rival??store.retired,slot=target.slot;
    const {title,catalog}=shops[slot],market=marketAt(stores,target.point,slot);
    const first=access?.first;
    const buyer=stores.find(s=>!s.branch && !s.rival && !s.retired && s.slot===slot && (s.lease?.id??s.slot)===access?.saveId);
    const {valuation,step}=rivalTerms(target);
    let layer:Node;
    function panel(height:number,title:string){
        if(layer)dismiss(layer);
        const result=dayCard(root,'Rival',height,title);
        layer=result.modal;
        return result;
    }
    const leave=()=>{first?.cancelBid();dismiss(layer);};
    if(store.retired){
        const {card}=panel(282,target.name+' · 已关店');
        caption(card,'Location',163,94,294,17,market.zone.name+' · '+title);
        caption(card,'Result',163,142,294,15,'已退出竞争，区内仍营业的同类店 '+market.count+' 家',ink);
        caption(card,'Timing',163,176,294,14,'当天已开门的店从次日调整客流',ink);
        button(card,'Back',163,237,280,'返回地图',leave,'quiet');
        return;
    }
    if(!buyer || (store.pendingBy!==undefined && store.pendingBy!==access.saveId)){
        const choices=stores.filter(s=>s.slot===slot && !s.branch && !s.retired && !s.rival &&
            (store.pendingBy===undefined || store.pendingBy===(s.lease?.id??s.slot)));
        const height=326+choices.length*46;
        const {card,box}=panel(height,target.name+' · '+market.zone.name);
        premises(card,box,target,72);
        caption(card,'Goods',163,175,295,15,skus.map(k=>catalog[k].name).join(' · '),ink);
        caption(card,'Value',163,212,294,16,'估值 '+money(valuation)+'  ·  '+title);
        caption(card,'Select',163,245,294,14,store.pendingBy!==undefined?'进入收购方存档决定去留':'请选择同类门店存档发起收购',orange);
        choices.forEach((s,i)=>button(card,'Buyer'+i,163,282+46*i,284,
            (s.lease?.name??'小满')+' · '+title+(s.save?'   进入 ›':'   新开首店 ›'),()=>{
                if(layer.activeInHierarchy)open(slot,!s.save,'first',s.lease,{rival:target.name});
            }));
        button(card,'Back',163,height-36,284,'返回地图',leave,'quiet');
        return;
    }
    let price=valuation;
    const nextDay=buyer.lockedShare===undefined?first.day:first.day+1;
    const weekend=isWeekend(nextDay);
    const mine=market.own.filter(s=>(s.lease?.id??s.slot)===access.saveId);
    const average=(field:'price'|'cost')=>skus.reduce((n,k)=>n+catalog[k][field],0)/skus.length;
    function forecast(keep:boolean){
        const share=market.share(keep?0:-1);
        const guests=mine.reduce((n,s)=>n+dailyVisitors(weekend,storeAttraction(s,nextDay),share),0);
        const added=keep?dailyVisitors(weekend,first.forecastAttraction(nextDay,first.marketing),share):0;
        const fees=mine.reduce((n,s)=>{
            const shop=first.stores[s.save.third?2:s.branch?1:0];
            return n+shop.siteRent+shop.wages;
        },0);
        const margin=average('price')-average('cost');
        const profit=guests*margin-fees;
        return {guests,added,profit:Math.round(profit+added*margin-(keep?target.rate:0)),
            rate:guests?Math.round(100*profit/(guests*average('price')))+'%':'—',base:Math.round(profit)};
    }
    const keep=forecast(true),shut=forecast(false);
    const payback=(profit:number)=>profit>keep.base?Math.ceil(price/(profit-keep.base))+' 天':'难回本';
    function outcome(retain:boolean){
        if(!first.decideRival(target.name,retain))return decision();
        access.changed(true);
        refresh();
        const {card}=panel(314,retain?'已转为自营门店':'已永久关店');
        caption(card,'Shop',163,93,292,18,target.name+' · '+market.zone.name);
        caption(card,'Result',163,139,295,16,retain?'按原址营业，每日租金 '+money(target.rate):
            '同区同类店 '+market.count+' → '+(market.count-1)+' 家',ink);
        caption(card,'Traffic',163,179,295,16,retain?'预计进店 '+keep.added+' 人，可从地图进入':
            '本企业区内原店预计 '+keep.guests+' → '+shut.guests+' 人');
        caption(card,'Timing',163,216,294,14,'已开门的店从次日调整客流',ink);
        button(card,'Back',163,269,284,'返回地图',leave);
    }
    function decision(){
        const deal=first.acquisitions.find(d=>d.name===target.name);
        const {card,box}=panel(510,'收购成功 · '+target.name);
        const issue=buyer.lockedShare!==undefined?'明早开门前可转为自营':first.expansionIssue();
        caption(card,'Paid',163,87,294,17,'已支付 '+money(deal.price)+'   ·   首店余额 '+money(first.cash));
        box(14,118,298,145,'#e1ebd2');
        caption(card,'Keep',163,143,285,15,'原址转为分店  ·  占用 1 个企业名额');
        caption(card,'Cash',163,174,285,14,'含首批存货和 '+money(branchCash)+' 周转金，不再拨款',ink);
        button(card,'KeepShop',163,222,272,issue?'继续经营 · '+issue:'继续经营  ·  日租 '+money(target.rate),()=>{
            if(!issue && card.activeInHierarchy)outcome(true);
        },issue?'disabled':'primary');
        caption(card,'Closure',163,297,296,15,'关店将永久退出竞争，收购款不退',orange);
        button(card,'CloseShop',163,342,282,'永久关店…',()=>{
            const {card}=panel(300,'确认永久关店？');
            caption(card,'Name',163,95,292,16,target.name+' 将停止营业，不会退还收购款',orange);
            caption(card,'Impact',163,139,294,15,'本企业区内原店预计 '+keep.guests+' → '+shut.guests+' 人');
            caption(card,'Warning',163,183,294,14,'关店后无法恢复，已开门的店明天重新分流',ink);
            button(card,'Cancel',85,252,133,'取消',decision,'quiet');
            button(card,'Confirm',240,252,137,'确认关店',()=>{if(card.activeInHierarchy)outcome(false);},'accent');
        },'accent');
        caption(card,'Pending',163,400,298,14,'稍后可点地图「待定」处理，期间仍参与分流',ink);
        button(card,'Later',163,455,284,'稍后决定',leave,'quiet');
    }
    if(store.pendingBy!==undefined)return decision();
    function offer(reply:'new'|'no'|'yes'|'taken'='new'){
        const {card,box}=panel(696,target.name+' · 收购报价');
        caption(card,'Location',163,78,296,15,market.zone.name+'  ·  '+title+'   ·   同类 '+market.count+' 家',ink);
        premises(card,box,target,100);
        caption(card,'Valuation',163,200,296,16,'估值 '+money(valuation)+'   ·   首店 '+money(first.cash));
        const accepted=reply==='yes',issue=first.bidIssue(target,price);
        if(!accepted){
            for(const dir of [-1,1]){
                const can=dir>0 || price>valuation;
                button(card,dir<0?'Minus':'Plus',163+dir*116,246,56,dir<0?'−':'＋',()=>{
                    if(can && card.activeInHierarchy){price+=dir*step;offer();}
                },can?'quiet':'disabled');
            }
        }
        caption(card,'Price',163,246,168,21,'报价 '+money(price));
        box(14,283,298,159,'#e2eacf');
        const rows=[['区内预测','继续经营','立即关店'],['原店客流',keep.guests+' 人',shut.guests+' 人'],
            ['原店利润率',keep.rate,shut.rate],['合计日利润',money(keep.profit),money(shut.profit)],
            ['预计回本',payback(keep.profit),payback(shut.profit)]];
        rows.forEach((row,i)=>row.forEach((v,j)=>caption(card,'Cell'+i+j,65+98*j,301+i*31,96,14,v,i?ink:green)));
        caption(card,'Basis',163,464,298,13,'按区内本企业门店、每客 1 件均价和足量库存估算',ink);
        caption(card,'Rule',163,491,298,13,'扣门店租金与工资，已开门的店次日调整客流',ink);
        const blocked=buyer.lockedShare!==undefined?'明早可办理接管':first.expansionIssue();
        caption(card,'KeepRule',163,526,298,14,blocked?'继续经营条件  ·  '+blocked:'继续经营需 1 个名额，收购价含存货及周转金',blocked?orange:green);
        const status=reply==='taken'?'店铺已转让，请重新打开地图':accepted?'店主同意报价！确认后扣款，再决定去留':
            reply==='no'?'店主拒绝了这个价格，请提高报价':'店主要求溢价收购，发出报价不会扣款';
        caption(card,'Reply',163,571,300,16,status,accepted?green:orange);
        caption(card,'Cost',163,605,298,14,issue || '成交后首店余额 '+money(first.cash-price),ink);
        button(card,'Back',83,651,130,accepted?'放弃收购':'返回地图',leave,'quiet');
        button(card,'Offer',237,651,147,accepted?'确认收购':'发出报价',()=>{
            if(!card.activeInHierarchy || issue || reply==='taken')return;
            if(!accepted)return offer(first.offerRival(target,price)?'yes':'no');
            if(!destinations().some(s=>s.rival===target && s.pendingBy===undefined))return offer('taken');
            if(!first.buyRival(target,price))return offer();
            access.changed();
            refresh();
            decision();
        },issue || reply==='taken'?'disabled':'accent');
    }
    offer();
}

export function showVacancy(root: Node, lease: Listing, stores: Store[], open: OpenShop) {
    const zone = districtAt(lease.point);
    const {modal,card,box} = dayCard(root,'Vacancy',580,zone.name+' · '+lease.name);
    premises(card,box,lease,69);
    caption(card,'Choose',163,167,300,16,'选择店型，签约后固定');
    let selected = 0;
    const goods = caption(card,'Products',163,314,300,15,'',ink);
    const nearby = caption(card,'Nearby',163,349,298,15,'');
    box(14,371,298,82,'#dce9cc');
    const traffic = caption(card,'Traffic',163,395,292,17,'');
    const impact = caption(card,'Impact',163,429,294,14,'',ink);
    const surroundings=caption(card,'Surroundings',163,470,298,14,'');
    caption(card,'Terms',163,495,302,13,'独立存档 · 启动金 '+money(initialCash)+' · 每晚扣租',ink);
    const choices = shops.map(({title},i)=>button(card,'Catalog'+i,89+148*(i%2),211+51*Math.floor(i/2),
        138,title,()=>choose(i),'quiet'));
    button(card,'Sign',236,534,146,'确认租用',()=>{
        if (!modal.active) return;
        const saves = new ShopSave(lease.id);
        const occupied = saves.load(sys.localStorage,()=>true);
        if (occupied || saves.warning) {
            nearby.string = occupied ? '铺位状态已更新，请重新打开地图' : saves.warning;
            return;
        }
        open(selected,true,'first',lease);
    },'accent');
    function choose(slot:number) {
        selected = slot;
        choices.forEach((choice,i)=>styleButton(choice,i===slot?'primary':'quiet'));
        goods.string = skus.map(k=>shops[slot].catalog[k].name).join(' · ');
        const market = marketAt(stores,lease.point,slot);
        const area=neighborhood(lease,slot);
        const home=area.index<0?'工业区':homes[area.index].name;
        surroundings.string=home+' 客流 +'+area.housing+'%'+(area.facility?'   '+area.facility.name+' +2%':'');
        const demand=marketAttraction(area.attraction,[],1,openingProfiles[slot].visitors);
        const before = dailyVisitors(false,demand);
        const estimate = dailyVisitors(false,demand,market.share(1));
        nearby.string = '同区同类店  ·  同行 '+market.rivals+' 家，自营 '+market.own.length+' 家';
        traffic.string = '首日预计 '+estimate+' 人  ·  '+(before>estimate?'分流 −'+(before-estimate)+' 人':'无分流');
        traffic.color = before>estimate ? new Color().fromHEX(orange) : new Color().fromHEX(green);
        const total = (share:number) => market.own.reduce((sum,shop) =>
            sum + dailyVisitors(false,storeAttraction(shop),share),0);
        const old = total(market.share()), next = total(market.share(1));
        impact.string = old ? '原自营店合计 '+old+' → '+next+' 人 / 工作日'
            : '本区基础需求 '+market.demand+' 人 / 日  ·  开店后 '+(market.count+1)+' 家';
    }
    button(card,'Back',86,534,136,'返回地图',()=>dismiss(modal),'quiet');
    choose(0);
}

// A shuttered shopfront, drawn on the same lot as the occupied building.
export function vacantBuilding(parent: Node,x:number,y:number) {
    const draw = paint(part(parent,'Shutter',x,y,160,128));
    draw(17,25,130,92,'#776457');
    draw(14,20,130,93,ink); draw(18,24,122,85,'#ecd4a5');
    draw(10,14,138,21,ink); draw(13,17,132,15,'#8297a0');
    draw(23,43,112,70,ink); draw(27,47,104,63,'#92a6ab');
    for(let i=0;i<8;i++) draw(27,48+i*8,104,3,'#cad4cf');
    draw(48,58,62,32,'#245971'); draw(51,61,56,26,cream);
    draw(62,69,13,10,'#245971'); draw(72,73,23,4,'#245971'); draw(89,73,4,9,'#245971');
    draw(65,72,5,4,cream);
}

