import { Color, Node, sys } from 'cc';
import { Listing, Position, Premises, Rival, districtAt, neighborhood, listings, lot, marketAt, rivals } from './CityView';
import { ShopSave } from './ShopSave';
import { homes, marketingBonus, initialCash, shops, skus, ShopSnapshot } from './ShopState';
import { area } from './ShopLayout';
import { dailyVisitors } from './ShopHours';
import { dayCard } from './ShopDayUI';
import { button, caption, cream, green, ink, money, orange, paint, part, styleButton } from './ShopUI';

export type Facility = 'school'|'dealer'|'wholesale'|'trade'|'community'|'warehouse'|'talent'|{home:number};
export type OpenShop = (slot: number, fresh: boolean, branch?: boolean, lease?: Listing, facility?: Facility) => void;
export type Store = {
    slot: number;
    branch: boolean;
    point: Position;
    save?: ShopSnapshot;
    lease?: Listing;
    rival?: Rival;
    marketing?:number;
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
    const marketing=marketingBonus((progress.shop.firstDay>1?progress.other:progress.shop)?.lessons);
    const pair: Store[] = [progress.shop,progress.other].filter(Boolean).map(save => {
        const branch = save.firstDay > 1;
        return {slot, branch, lease, save, marketing, point:branch ? lease?.branch ?? lot(slot,true) : point,
            lockedShare:progress.preparing ? undefined : progress.marketShare ?? 1,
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
    for (const rival of rivals) stores.push({point:rival.point,slot:rival.slot,branch:false,rival});
    return stores;
}

export function storeAttraction(store: Store) {
    return (store.marketing??0) + (store.save?.site?.attraction ?? 0) + (store.save?.layout?.flooring ?? 0)*10;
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
    button(card,'Close',163,height-36,288,savedOnly?'返回存档':'返回地图',()=>dismiss(modal),'quiet');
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

export function showRival(root: Node, store: Store) {
    const {title,catalog} = shops[store.slot];
    const zone = districtAt(store.point);
    const {modal,card,box} = dayCard(root,'Rival',330,store.rival.name);
    caption(card,'Location',163,82,294,16,zone.name+'  ·  '+title,ink);
    premises(card,box,store.rival,106);
    caption(card,'Products',163,205,284,16,skus.map(k=>catalog[k].name).join(' · '));
    caption(card,'Owner',163,246,298,15,'其他店主经营中，不能接管或租用',orange);
    button(card,'Back',163,289,288,'返回地图',()=>dismiss(modal),'quiet');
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
        open(selected,true,false,lease);
    },'accent');
    function choose(slot:number) {
        selected = slot;
        choices.forEach((choice,i)=>styleButton(choice,i===slot?'primary':'quiet'));
        goods.string = skus.map(k=>shops[slot].catalog[k].name).join(' · ');
        const market = marketAt(stores,lease.point,slot);
        const area=neighborhood(lease,slot);
        const home=area.index<0?'工业区':homes[area.index].name;
        surroundings.string=home+' 客流 +'+area.housing+'%'+(area.facility?'   '+area.facility.name+' +2%':'');
        const before = dailyVisitors(false,area.attraction);
        const estimate = dailyVisitors(false,area.attraction,market.share(1));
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

