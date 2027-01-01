// City units are source pixels. The HUD uses the shop's 360 x 780 design grid.
export type Position = { x: number; y: number };
export const citySize = 128 * 16;
export const mapCenter = { x: 180, y: 390 };
export const minZoom = 0.39;
export const maxZoom = 1.85;
export const defaultZoom = 0.42;

// Bounds follow the canal and north/south avenues, relative to the city center.
// Base weekday demand is ordered by catalog: convenience, clothing, electronics, supermarket.
export interface District {
    name: string;
    north: boolean;
    left: number;
    right: number;
    color: string;
    demand: readonly [number, number, number, number];
    population: number;
    traffic: string;
    spending: string;
    rent: string;
    description: string;
}

export const districts: District[] = [
    { name: '贫民区', north: true, left: -1024, right: -480, color: '#865943',
        demand: [85, 60, 50, 80], population: 18600, traffic: '高', spending: '低', rent: '极低', description: '铁皮屋沿街密布，居民偏爱平价日用品。' },
    { name: '老城区', north: true, left: -480, right: 0, color: '#994834',
        demand: [100, 75, 60, 85], population: 12400, traffic: '中等', spending: '较低', rent: '低', description: '红瓦老宅围着街心公园，邻里熟客多。' },
    { name: '普通居民区', north: true, left: 0, right: 480, color: '#346a4d',
        demand: [100, 90, 80, 95], population: 21500, traffic: '高', spending: '中等', rent: '中等', description: '公寓楼和绿荫步道相间，家庭住户多。' },
    { name: '富人区', north: true, left: 480, right: 1024, color: '#735080',
        demand: [65, 85, 75, 70], population: 4200, traffic: '较低', spending: '极高', rent: '极高', description: '独栋别墅自带花园，住户重视商品品质。' },
    { name: '工业区', north: false, left: -1024, right: -480, color: '#4e5967',
        demand: [75, 50, 60, 65], population: 8600, traffic: '中等', spending: '中等', rent: '低', description: '厂房与货场集中，换班时街上最热闹。' },
    { name: '商业中心', north: false, left: -480, right: 480, color: '#8d5024',
        demand: [180, 150, 120, 140], population: 9600, traffic: '极高', spending: '高', rent: '高', description: '写字楼林立，通勤和购物人群汇聚于此。' },
    { name: '港口区', north: false, left: 480, right: 1024, color: '#266580',
        demand: [60, 55, 55, 65], population: 5100, traffic: '较低', spending: '中等', rent: '较低', description: '码头与集装箱堆场相连，货运繁忙。' },
];

export function districtAt(point: Position): District {
    return districts.find(d => d.north === (point.y < 0) && point.x >= d.left
        && (point.x < d.right || d.right === citySize/2));
}

export function lot(slot: number, branch: boolean) {
    const x = (slot % 2 ? 1 : -1) * 120;
    const y = (slot >= 2 ? 1 : -1) * (branch ? 387 : 185);
    return { x, y };
}

// Rental keys are permanent addresses and must not depend on a chosen catalog.
export interface Listing {
    id: number;
    name: string;
    point: Position;
    branch: Position;
    size: number;
    rate: number;
    pedestrians: number;
    attraction: number;
}

// Permanent sites in the same district as each original lease. The two
// full northern blocks use the last row just above the avenue.
export function thirdLot(slot:number,lease?:Listing):Position{
    const lots:Record<number,Position>={
        0:{x:-120,y:-791},1:{x:120,y:-948},2:{x:-120,y:791},3:{x:120,y:791},
        101:{x:-840,y:-791},102:{x:-360,y:-948},103:{x:360,y:-948},
        104:{x:840,y:-791},105:{x:-840,y:791},106:{x:-360,y:589},107:{x:840,y:791},
    };
    return lots[lease?.id??slot];
}

export const listings: Listing[] = [
    {id:101, name:'南巷口', point:{x:-600,y:-387}, branch:{x:-600,y:-791}, size:0, rate:38, pedestrians:680, attraction:8},
    {id:102, name:'石桥街', point:{x:-360,y:-185}, branch:{x:-360,y:-791}, size:0, rate:56, pedestrians:480, attraction:0},
    {id:103, name:'银杏路', point:{x:360,y:-589}, branch:{x:360,y:-791}, size:1, rate:86, pedestrians:820, attraction:16},
    {id:104, name:'湖畔路', point:{x:600,y:-387}, branch:{x:600,y:-791}, size:2, rate:148, pedestrians:360, attraction:-12},
    {id:105, name:'机厂街', point:{x:-600,y:387}, branch:{x:-600,y:791}, size:1, rate:60, pedestrians:510, attraction:0},
    {id:106, name:'中央广场', point:{x:360,y:185}, branch:{x:360,y:791}, size:3, rate:132, pedestrians:1260, attraction:30},
    {id:107, name:'东港路', point:{x:600,y:387}, branch:{x:600,y:791}, size:2, rate:74, pedestrians:390, attraction:-8},
];

export type Premises = Pick<Listing, 'size' | 'rate' | 'pedestrians'>;
export type Rival = Premises & { name: string; slot: number; point: Position };
export const rivals: Rival[] = [
    {name:'阿福杂货',slot:0,point:{x:-840,y:-589},size:0,rate:35,pedestrians:640},
    {name:'街角衣铺',slot:1,point:{x:-600,y:-185},size:1,rate:46,pedestrians:720},
    {name:'桥西小卖部',slot:0,point:{x:-360,y:-589},size:0,rate:52,pedestrians:440},
    {name:'四季生鲜',slot:3,point:{x:360,y:-185},size:3,rate:114,pedestrians:890},
    {name:'邻里百货',slot:0,point:{x:120,y:-791},size:0,rate:68,pedestrians:760},
    {name:'白鹭衣舍',slot:1,point:{x:840,y:-589},size:1,rate:134,pedestrians:380},
    {name:'星瀚数码',slot:2,point:{x:600,y:-185},size:2,rate:155,pedestrians:410},
    {name:'工友便利',slot:0,point:{x:-840,y:589},size:0,rate:42,pedestrians:550},
    {name:'极点电子',slot:2,point:{x:-360,y:185},size:2,rate:122,pedestrians:1180},
    {name:'悦购生活',slot:3,point:{x:360,y:589},size:3,rate:142,pedestrians:1300},
    {name:'远航商行',slot:3,point:{x:600,y:589},size:2,rate:76,pedestrians:430},
];

type Business = {
    point: Position;
    slot: number;
    rival?: Rival;
    lease?: Listing;
    save?: unknown;
    suspended?: boolean;
};

// Exclude the active save when replacing its on-disk footprint with its live
// store count (e.g. an as-yet unsaved branch, a restart, or a reopening).
export function marketAt<T extends Business>(stores: readonly T[], point: Position, slot: number, excludeId?: number) {
    const zone = districtAt(point);
    const demand = zone.demand[slot];
    const nearby = stores.filter(s => s.slot === slot && districtAt(s.point) === zone);
    const rivals = nearby.filter(s => s.rival).length;
    const own = nearby.filter(s => s.save && !s.suspended && (s.lease?.id ?? s.slot) !== excludeId);
    const count = rivals + own.length;
    // A full share preserves the shop's normal weekend, location and decor bonuses.
    const share = (added = 0) => Math.min(1, demand / (50 * Math.max(1, count + added)));
    return { zone, demand, rivals, own, count, share };
}

// A converted store stays at the seller's address, including across save reloads.
export function storePoint(slot:number,lease:Listing|undefined,index:number,acquiredName?:string){
    if(acquiredName){
        const target=rivals.find(r=>r.name===acquiredName && r.slot===slot);
        if(!target)throw Error('收购店址无效');
        return target.point;
    }
    return index===2?thirdLot(slot,lease):index===1?lease?.branch??lot(slot,true):lease?.point??lot(slot,false);
}

export function districtShares(stores:readonly Business[],slot:number,saveId:number,points:Position[]){
    const zones=points.map(districtAt);
    return points.map((p,i)=>marketAt(stores,p,slot,saveId).share(zones.filter(z=>z===zones[i]).length));
}

// One residential complex per district, in the same order as the housing catalog.
export const homePoints:Position[]=[
    {x:-840,y:-387},{x:-360,y:-387},{x:360,y:-387},
    {x:120,y:589},{x:840,y:387},{x:840,y:-387},
];
export const agencyPoint={x:-360,y:791};
export const schoolPoint = {x:120,y:-589};
export const dealerPoint = {x:-120,y:589};
export const talentPoint = {x:360,y:387};
export const warehousePoint = {x:-360,y:387};

export const suppliers = [
    {id:'community', name:'社区供货站', label:'供货站', point:{x:-120,y:-589}},
    {id:'wholesale', name:'批发市场', label:'批发', point:{x:-600,y:185}},
    {id:'trade', name:'进出口贸易公司', label:'贸易', point:{x:600,y:185}},
] as const;
export type Supplier = typeof suppliers[number];

// New leases lock in neighborhood footfall at signing. Moving the player
// does not move the residents, nor does it alter an existing store contract.
export function neighborhood(lease:Listing,slot:number) {
    const p=lease.point;
    const index=homePoints.findIndex(h=>districtAt(h)===districtAt(p));
    const distance=(q:Position)=>Math.hypot(p.x-q.x,p.y-q.y);
    const housing=index<0 || distance(homePoints[index])>480 ? 0 :
        [[6,2,0,4],[6,2,2,6],[4,4,2,6],[4,6,6,2],[2,6,6,4],[2,6,8,2]][index][slot];
    const facility=[...suppliers,{point:talentPoint,name:'人才市场'},{point:warehousePoint,name:'城市仓库'}]
        .find(f=>districtAt(f.point)===districtAt(p) && distance(f.point)<=260);
    return {index,housing,facility,attraction:lease.attraction+housing+(facility?2:0)};
}

export class CityView {
    northMargin=0;
    zoom = defaultZoom;
    offset = { x: 0, y: 0 };

    reset() {
        this.zoom = defaultZoom;
        this.move(0, 0);
    }

    move(x: number, y: number) {
        const half = citySize * this.zoom / 2;
        const clamp = (v: number, limit: number) => Math.max(-limit, Math.min(limit, v));
        this.offset = { x: clamp(x, half - mapCenter.x), y: Math.max(mapCenter.y-half,Math.min(y,half-mapCenter.y+this.northMargin)) };
    }

    world(p: Position): Position {
        return { x: (p.x - mapCenter.x - this.offset.x) / this.zoom,
                 y: (p.y - mapCenter.y - this.offset.y) / this.zoom };
    }

    // Keep the chosen lot above the confirmation card even near the southern map edge.
    focusFactory(point:Position) {
        const targetY=200;
        this.zoom=Math.max(.8,(2*mapCenter.y-targetY)/(citySize/2-point.y));
        this.move(-point.x*this.zoom,targetY-mapCenter.y-point.y*this.zoom);
    }

    focus(district: District) {
        this.zoom = 0.75;
        this.move(-(district.left + district.right) / 2 * this.zoom,
            (district.north ? 1 : -1) * citySize / 4 * this.zoom);
    }

    screen(p: Position) {
        return { x: mapCenter.x + this.offset.x + p.x * this.zoom,
                 y: mapCenter.y + this.offset.y + p.y * this.zoom };
    }

    // Anchor zoom to the pointer or the midpoint between two moving fingers.
    transform(before: Position, after: Position, factor: number) {
        const z = Math.max(minZoom, Math.min(maxZoom, this.zoom * factor));
        const ratio = z / this.zoom;
        this.zoom = z;
        this.move(after.x - mapCenter.x - (before.x - mapCenter.x - this.offset.x) * ratio,
                  after.y - mapCenter.y - (before.y - mapCenter.y - this.offset.y) * ratio);
    }

    hitsHome(p:Position,point:Position,current:boolean) {
        const center=this.screen(point);
        const y=p.y-center.y+56*this.zoom+11;
        return this.hits(p,point) || (Math.abs(p.x-center.x)<=28 && y>=-13 && y<=13)
            || (current && Math.abs(p.x-center.x)<=22 && y>=-33 && y<=-13);
    }

    hits(p: Position, point: Position) {
        const center = this.screen(point);
        const dx = Math.abs(p.x - center.x), dy = p.y - center.y;
        return (dx <= 74 * this.zoom && Math.abs(dy) <= 56 * this.zoom)
            || (dx <= 21 && Math.abs(dy + 56 * this.zoom + 11) <= 23);
    }
}
