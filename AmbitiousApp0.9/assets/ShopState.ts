import type { Rival } from './CityView';
import type { Layout } from './ShopLayout';

const groceries = {
    cola:  { name: '可乐',   price: 5, cost: 3, capacity: 6 },
    chips: { name: '薯片',   price: 7, cost: 4, capacity: 6 },
    water: { name: '矿泉水', price: 2, cost: 1, capacity: 6 },
    bread: { name: '面包',   price: 5, cost: 3, capacity: 6 },
} as const;

export type Sku = keyof typeof groceries;
type Catalog = Record<Sku, { name: string; price: number; cost: number; capacity: number }>;
const item = (name: string, price: number, cost: number) => ({ name, price, cost, capacity: 6 });
export const shops: { title: string; color: string; catalog: Catalog }[] = [
    { title: '便利店', color: '#397158', catalog: groceries },
    { title: '服装店', color: '#a84f69', catalog: {
        cola: item('短袖', 39, 19), chips: item('牛仔裤', 69, 38),
        water: item('连衣裙', 89, 48), bread: item('棒球帽', 29, 14) } },
    { title: '数码店', color: '#326682', catalog: {
        cola: item('手机', 699, 550), chips: item('耳机', 89, 50),
        water: item('平板', 499, 390), bread: item('相机', 399, 300) } },
    { title: '综合超市', color: '#a15a24', catalog: {
        cola: item('牛奶', 8, 5), chips: item('苹果', 6, 3),
        water: item('洗衣液', 25, 15), bread: item('面包', 5, 3) } },
];

// A play session (including its branches) uses a single catalog. Select it before decoding its save.
export let format = 0;
export let products: Catalog = groceries;
export function selectCatalog(index: number) {
    format = index;
    products = shops[index].catalog;
    initialStockCost = stockCost();
    branchFunding = branchCash + setupFee + initialStockCost;
}
export const skus = Object.keys(products) as Sku[];

export const sportsDay = (day: number) => format === 0 && day === 2;
// Indexed by arrivals, never by successful sales. Reloads and fast-forward use the same queue.
const sportsRequests: Sku[] = ['water', 'chips', 'water', 'bread', 'water', 'water', 'chips', 'water', 'bread', 'water'];
export function sportsDemand(index: number): Sku {
    return index === 7 || index === 37 ? 'cola' : sportsRequests[index % sportsRequests.length];
}

// Live visits and repeatable playtests use the same queue rules. Only the caller supplies randomness.
export function requestFor(day: number, index: number, introductions: Sku[], random = Math.random): Sku {
    if (sportsDay(day)) return sportsDemand(index);
    const pool = introductions.length ? introductions : skus;
    const position = Math.floor(random() * pool.length);
    if (!index && day === 1) return 'cola';
    return introductions.length ? introductions.splice(position, 1)[0] : pool[position];
}

export type Cart = Partial<Record<Sku, number>>;
export const caseSize = 5;
export type Contract = 'wholesale' | 'trade';
export const tradeMinimum = 100;
export const wholesaleCost = (sku: Sku, channel: Contract = 'wholesale') =>
    products[sku].cost * (channel === 'trade' ? 6 : 8) / 10;
export const amount = (n: number) => Math.round(n * 10) / 10;
export const weekday = (day: number) => '周' + '一二三四五六日'[(day - 1) % 7];

// One current address per save. Purchased homes are retained after moving.
export const homes = [
    {name:'贫民窟',   area:10,  space:0,  garage:0, growth:70,  rent:2,  price:120},
    {name:'老旧小区', area:24,  space:6,  garage:0, growth:100, rent:5,  price:350},
    {name:'普通小区', area:45,  space:11, garage:0, growth:120, rent:10, price:800},
    {name:'高档公寓', area:75,  space:16, garage:1, growth:150, rent:18, price:1600},
    {name:'高档住宅', area:120, space:21, garage:2, growth:200, rent:32, price:3200},
    {name:'豪宅别墅', area:220, space:28, garage:4, growth:250, rent:60, price:7200},
] as const;
export const furnishings = {
    desk:   {name:'电脑桌套装',space:4,price:220,benefit:'管理门店、即时进货和调度仓库',comfort:0},
    tv:     {name:'电视机',space:2,price:100,benefit:'收看活动与需求预告',comfort:0},
    phone:  {name:'电话',space:1,price:40,benefit:'签订供货协议，预约周一送货',comfort:0},
    fridge: {name:'冰箱',space:2,price:120,benefit:'每天节省 ¥3 生活费',comfort:0},
    books:  {name:'书柜',space:3,price:80,benefit:'成长速度增加 10 个百分点',comfort:0},
    bed:    {name:'床',space:6,price:110,benefit:'舒适度 +5，成长速度同步提升',comfort:5},
    sofa:   {name:'沙发',space:5,price:90,benefit:'舒适度 +5，成长速度同步提升',comfort:5},
    ac:     {name:'空调',space:2,price:140,benefit:'舒适度 +5，成长速度同步提升',comfort:5},
} as const;
export type HomeItem=keyof typeof furnishings;
export const itemIds=Object.keys(furnishings) as HomeItem[];
export type Placement={id:HomeItem; day:number; spot:number};
export const floorSpots=[0,1,2,3,4,5,6,7];
export const wallSpots=[8,9];
export const homeSpots=(id:HomeItem)=>id==='ac'?wallSpots:floorSpots;
export const dailyLiving=6, fridgeSaving=3;
export function roomEffects(items:readonly Placement[]) {
    let comfort=0, study=0, living=dailyLiving;
    for(const p of items)if(p.spot>=0){
        comfort+=furnishings[p.id].comfort;
        if(p.id==='books')study=10;
        if(p.id==='fridge')living-=fridgeSaving;
    }
    return {comfort,bonus:comfort+study,living};
}
type Loan = { amount:number; rate:number; due:number; remaining:number; collateral?:number };
type BankEntry = { issued?:Loan; paid?:number; sold?:number; late?:boolean; failed?:boolean; auto?:boolean };
export function bankFlow(entry?:BankEntry){
    return (entry?.issued?.amount??0) + (entry?.sold===undefined?0:homes[entry.sold].price/2) - (entry?.paid??0);
}
function installment(loan:Loan){
    const principal=loan.amount/2, interest=Math.ceil(principal*loan.rate/100);
    return {principal,interest,total:principal+interest};
}
function terms(credit:number,collateral?:number){
    const secured=collateral!==undefined;
    const limit=secured?2*Math.floor(homes[collateral].price*(30+credit/4)/200):credit*10;
    const rate=Math.ceil((100-credit)/10)+(secured?2:5);
    return {limit,rate};
}

type Residence = { index:number; bought:number[]; items?:Placement[] };
export type MoveMode = 'rent'|'buy'|'return';

export const warehouseTypes = [
    { name:'小仓库', racks:6, capacity:300, parking:1, rent:12, price:600, upkeep:2 },
    { name:'中仓库', racks:16, capacity:800, parking:3, rent:28, price:1400, upkeep:5 },
    { name:'大仓库', racks:40, capacity:2000, parking:6, rent:60, price:3000, upkeep:10 },
];
export const personalModels = [
    {name:'城市小车',price:450,color:'#42ac97',style:'薄荷绿 · 两厢'},
    {name:'家用轿车',price:780,color:'#4b89c9',style:'湖水蓝 · 三厢'},
    {name:'越野车',price:1280,color:'#e48b35',style:'琥珀橙 · 四驱'},
    {name:'双门跑车',price:2400,color:'#d64342',style:'樱桃红 · 双门'},
] as const;
export const vehicleTypes = [
    {name:'小型面包车',capacity:500,price:300},
    {name:'中型货车',capacity:2000,price:900},
    {name:'大型货车',capacity:6000,price:1800},
];
export type VehiclePlan = { model:number; start:number; route:number[] };
export type Drop = { store:number; eta:number; units:number; counts:number[]; cargo?:Partial<Record<Sku,number[]>> };
export type Dispatch = { day:number; trips:number; back:number; repeat:boolean; stops:Drop[]; reasons:string[] };
export const driverWage = 12;
// Entries without a purchase date are only kept to unload pre-upgrade cargo.
export type Vehicle = VehiclePlan & { bought?:number; driver?:boolean; run?:Dispatch };
type ParkedVehicle = { model:number; bought:number };
export type Warehouse = { size:number; mode:'rent'|'buy'; since:number; stock:Record<Sku,number[]>;
    vehicles?:(Vehicle|null)[]; targets?:number[][] };
const validPlan = (p:VehiclePlan,stores:number) => Number.isInteger(p.model) && !!vehicleTypes[p.model]
    && Number.isInteger(p.start) && p.start>=420 && p.start<=1140 && p.start%30===0
    && Array.isArray(p.route) && p.route.length>0 && p.route.length<=stores && new Set(p.route).size===p.route.length
    && p.route.every(i=>Number.isInteger(i) && i>=0 && i<stores);
const validTargets = (targets:number[])=>Array.isArray(targets) && targets.length===skus.length
    && targets.every(n=>Number.isInteger(n) && n>=0 && n<=100);
export const courses = {
    management:'企业管理', hr:'人力资源', purchasing:'采购谈判',
    marketing:'市场营销', logistics:'物流管理', trade:'国际贸易',
};
export type Course=keyof typeof courses;
export const courseIds=Object.keys(courses) as Course[];
export const classMinutes=60, tuition=20;
type Lesson={course:Course; day:number; start:number; xp:number; fee:number};
function progress(course:Course,experience:number) {
    const goals=course==='management'?[(chainUnlock-1)*100,2100]:course==='hr'?[700,2100]:[300,900];
    const level=1+goals.filter(n=>experience>=n).length;
    return {experience,level,next:goals[level-1]??0};
}
function lessonXP(lessons:readonly Lesson[],course:Course,day=Infinity) {
    return lessons.reduce((n,l)=>l.course===course && l.day<=day?n+l.xp:n,0);
}
export const adChannels=[
    {name:'街头传单',boost:12,gain:2,tip:'短期引流最强，知名度增长较慢'},
    {name:'本地推送',boost:9,gain:4,tip:'兼顾即时客流与知名度'},
    {name:'户外大牌',boost:6,gain:6,tip:'知名度增长最快，适合持续投放'},
] as const;
const marketStories={
    heat:{name:'持续高温',days:7,traffic:0,slot:0,detail:'可乐、矿泉水的基础需求增加 50%',tip:'多备饮料，留意货架余量'},
    rain:{name:'连续暴雨',days:7,traffic:-30,slot:-1,detail:'全市门店客流减少 30%',tip:'放慢补货，适当促销消化库存'},
    festival:{name:'节日购物潮',days:7,traffic:40,slot:3,detail:'综合超市客流增加 40%',tip:'留足库存，及时补货'},
    school:{name:'开学季',days:7,traffic:30,slot:2,detail:'数码店客流增加 30%',tip:'检查数码商品库存和周转金'},
    fashion:{name:'换季购衣潮',days:7,traffic:30,slot:1,detail:'服装店客流增加 30%',tip:'提前补齐热销款式'},
    shortage:{name:'供应紧张',days:14,traffic:0,slot:-1,detail:'进货价上涨 20%',tip:'已下单的货物仍按原价送达'},
    boom:{name:'经济繁荣',days:14,traffic:25,slot:-1,detail:'全市门店客流增加 25%',tip:'检查库存，避免旺季缺货'},
    slump:{name:'经济低迷',days:14,traffic:-20,slot:-1,detail:'全市门店客流减少 20%',tip:'控制库存，留足租金和工资'},
} as const;
type Story=keyof typeof marketStories;
export type MarketEvent={kind:Story;start:number};
const storyIds=Object.keys(marketStories) as Story[];
function availableStories(history:readonly MarketEvent[]){
    const last=history[history.length-1];
    return storyIds.filter(id=>{
        const slot=marketStories[id].slot;
        if(slot!==-1 && slot!==format)return false;
        if(!last)return true;
        if(last.kind===id)return false;
        return !(last.kind==='boom' && id==='slump' || last.kind==='slump' && id==='boom');
    });
}
// Events last at most two weeks, so only the last two Mondays can affect a date.
export function marketEvents(history:readonly MarketEvent[]=[],day:number){
    const active:MarketEvent[]=[];
    for(let i=history.length-1;i>=0 && history[i].start>day-14;i--){
        const e=history[i];
        if(e.start<=day && day<e.start+marketStories[e.kind].days)active.unshift(e);
    }
    return active.map(e=>{
        const story=marketStories[e.kind],end=e.start+story.days-1;
        const detail=e.kind==='shortage'?products.chips.name+story.detail:story.detail;
        return {...story,...e,detail,end,remaining:end-day+1};
    });
}
export function marketAttraction(base:number,history:readonly MarketEvent[]=[],day:number,baseVisitors=50){
    const rate=marketEvents(history,day).reduce((n,e)=>n*(1+e.traffic/100),1);
    return Math.round(((100+base)*rate*(baseVisitors/50)-100)*100)/100;
}
const marketCost=(cost:number,raised:boolean)=>raised?amount(cost*1.2):cost;

export const discounts=[9,8,7,6,5];
export type Promotion={sku:Sku;discount:number;start:number;days:number};
export function promotionAt(plans:readonly Promotion[]=[],day:number){
    const plan=plans.find(p=>p.start<=day && day<p.start+p.days);
    return plan && {...plan};
}
export function promotionBonus(plan?:Promotion){return plan?(10-plan.discount)*5:0;}
export function sellingPrice(sku:Sku,plan?:Promotion){
    return products[sku].price*(plan?.sku===sku?plan.discount:10)/10;
}
function validPromotion(p:Promotion){
    return p && skus.indexOf(p.sku)>=0 && discounts.indexOf(p.discount)>=0 && Number.isInteger(p.days) && p.days>=1 && p.days<=30;
}

export const adBudgets=[5,10,20,40,80];
export type Campaign={channel:number;budget:number;days:number;booked:number;start:number};
function validAd(channel:number,budget:number,days:number){
    return Number.isInteger(channel) && !!adChannels[channel] && adBudgets.indexOf(budget)>=0 &&
        Number.isInteger(days) && days>=1 && days<=30;
}
export function adEffect(ads:readonly Campaign[]=[],day:number){
    let awareness=0, last=0, boost=0;
    let active:Campaign;
    for(const ad of ads){
        if(ad.start>day)break;
        const method=adChannels[ad.channel],scale=Math.sqrt(ad.budget/adBudgets[0]);
        const elapsed=Math.min(ad.days,day-ad.start+1);
        awareness=Math.max(0,awareness-3*(ad.start-last-1));
        awareness=Math.min(100,awareness+elapsed*Math.round(method.gain*scale));
        last=ad.start+elapsed-1;
        if(last===day){active={...ad};boost=Math.round(method.boost*scale);}
    }
    awareness=Math.max(0,awareness-3*(day-last));
    return {awareness,active,bonus:boost+Math.floor(awareness/3)};
}

export function marketingBonus(lessons:readonly Lesson[]=[]) {
    return 4*(progress('marketing',lessonXP(lessons,'marketing')).level-1);
}
function enterpriseLevel(lessons:readonly Lesson[],day:number) {
    return progress('management',100*(day-1)+lessonXP(lessons,'management',day));
}
const negotiatedCost=(sku:Sku,channel:Contract,tier:number)=>amount(wholesaleCost(sku,channel)-tier*.2);
type StoragePool = { market?:MarketEvent[]; lessons?:Lesson[]; warehouse?:Warehouse; reserved:number; team:Set<ShopState> };

// City storage is measured by product volume. Store backrooms still count pieces.
const volumes = [[1,2,1,2], [3,3,3,1], [1,1,2,2], [2,1,5,2]];
export function volume(sku:Sku) { return volumes[format][skus.indexOf(sku)]; }

type SupplyBooking={day:number;channel:Contract;cart:Cart;toWarehouse:boolean};
export interface Purchase {
    readonly toWarehouse?: boolean;
    readonly byManager?: boolean;
    readonly wholesale?: boolean;
    readonly channel?: Contract;
    readonly lines: ReadonlyArray<{ sku: Sku; count: number; cost: number }>;
    readonly units: number;
    readonly total: number;
    readonly cashAfter: number;
    readonly spaceAfter: number;
}

interface Sale {
    readonly id: number;
    readonly sku: Sku;
    readonly price: number;
    readonly cost: number;
}

export const initialCash = 1000;
export const dailyRent = 80;
export type Tenure = 'rent' | 'build' | 'buy';
// Existing saves without baseVisitors retain the original 50-customer schedule.
export const openingProfiles = [
    { visitors:50, units:0 }, { visitors:14, units:8 },
    { visitors:8, units:3 }, { visitors:50, units:0 },
] as const;
export function starterSite(size:number):Site {
    return size===0 ? {size,mode:'rent',dailyRate:60} : {size,mode:'rent'};
}
export type Site = Readonly<{ size: number; mode: Tenure; dailyRate?: number; attraction?: number; baseVisitors?: number }>;
export const tenureNames = { rent: '租用', build: '新建', buy: '购买' };
const basicSite: Site = { size: 0, mode: 'rent' };
const rates = [
    { rent: dailyRent, build: 160, buy: 480 },
    { rent: 90, build: 250, buy: 600 },
    { rent: 100, build: 360, buy: 760 },
    { rent: 110, build: 480, buy: 920 },
];

export function siteTerms(site: Site) {
    if (!site || !Number.isInteger(site.size) || !rates[site.size]
        || typeof site.mode !== 'string' || !Object.prototype.hasOwnProperty.call(tenureNames, site.mode)) throw Error('无效的店铺类型');
    if (site.dailyRate !== undefined && (site.mode !== 'rent' || !Number.isSafeInteger(site.dailyRate) || site.dailyRate < 1))
        throw Error('无效的铺位日租');
    if (site.attraction !== undefined && (!Number.isInteger(site.attraction) || site.attraction < -50 || site.attraction > 50))
        throw Error('无效的铺位客流');
    if (site.baseVisitors !== undefined && !openingProfiles.some(p=>p.visitors===site.baseVisitors))
        throw Error('无效的门店基础客流');
    const rate = rates[site.size];
    return {
        upfront: site.mode === 'rent' ? 0 : rate[site.mode],
        rent: site.mode === 'buy' ? 0 : site.mode === 'build' ? rate.rent / 2 : site.dailyRate ?? rate.rent,
    };
}
export const expansionCost = 120;
export const dailyWage = 12;
export const managerWage = 16;
export const chainUnlock = 8;
export const branchCash = 150;
export const setupFee = 100;
const initialReserve = 12;
const stockCost = () => skus.reduce((sum, sku) =>
    sum + (products[sku].capacity + initialReserve) * products[sku].cost, 0);
export let initialStockCost = stockCost();
export let branchFunding = branchCash + setupFee + initialStockCost;
type Target=Pick<Rival,'name'|'slot'|'size'|'rate'|'pedestrians'>;
type Acquisition=Target & {day:number;price:number;status:'pending'|'closed'|'branch'|'third'};

// The seller's reservation price increases with passing trade. Repeating a
// rejected bid never changes the answer. Only the agreed price is paid.
export function rivalTerms(target:Target){
    const catalog=shops[target.slot].catalog;
    const stock=skus.reduce((sum,k)=>sum+(catalog[k].capacity+initialReserve)*catalog[k].cost,0);
    const valuation=10*Math.ceil((stock+branchCash+target.rate*3+target.pedestrians/10)/10);
    const step=Math.ceil(valuation/100)*10;
    const minimum=valuation+step*(target.pedestrians>=900?4:target.pedestrians>=500?3:2);
    return {valuation,minimum,step};
}
export const expandedCapacity = 8;
export const lowStock = 2;
export type Investment = 'shelves' | 'clerk';

type Drink = 'water' | 'cola';
type DrinkStock = { shelf: number; backroom: number; sold: number };
interface Replay {
    water: DrinkStock;
    cola: DrinkStock;
    shortage: number;
}

export const levelCapacity = [0, 6, 8, 12];
export function stockAt(layout: Layout, index: number, total: number, spread=false) {
    const f = layout.fixtures[index];
    if (f.stored) return 0;
    if (spread) {
        // Fill one item per matching display before starting the next layer.
        let count=0;
        for(let layer=0;layer<levelCapacity[f.level];layer++){
            for(let i=0;i<layout.fixtures.length;i++){
                const rack=layout.fixtures[i];
                if(rack.stored || rack.kind!==f.kind || levelCapacity[rack.level]<=layer)continue;
                if(total--<=0)return count;
                if(i===index)count++;
            }
        }
        return count;
    }
    for (let i = 0; i < index; i++) {
        const prior = layout.fixtures[i];
        if (prior.kind === f.kind && !prior.stored) total -= levelCapacity[prior.level];
    }
    return Math.max(0, Math.min(levelCapacity[f.level], total));
}
type Capacities = Record<Sku, number>;

export function capacities(layout: Layout): Capacities {
    const slots = { cola: 0, chips: 0, water: 0, bread: 0 };
    for (const f of layout.fixtures) {
        if (f.kind !== 'counter' && f.kind !== 'plant' && !f.stored) slots[f.kind] += levelCapacity[f.level];
    }
    return slots;
}

function capacityFor(sku: Sku, doubleWater: boolean, slots: number | Capacities) {
    if (doubleWater && sku === 'cola') return 0;
    const base = typeof slots === 'number' ? slots : slots[sku];
    return doubleWater && sku === 'water' ? base + (typeof slots === 'number' ? slots : slots.cola) : base;
}

export const storeNames=['首店','分店','三店'];
export const storeStops=['first','branch','third'] as const;
export type StoreStop=typeof storeStops[number];
export function isStoreStop(to:Destination):to is StoreStop {
    return to==='first'||to==='branch'||to==='third';
}
// Permanent industrial lots. Site indices are persisted in the owner's save.
export const factorySites=[
    {name:'河西厂房',point:{x:-840,y:185},cost:600},
    {name:'机厂街厂房',point:{x:-840,y:387},cost:900},
    {name:'南站厂房',point:{x:-600,y:589},cost:1200},
] as const;
// Recipes use packs per ten finished units. Shared ingredients draw from one bin per factory.
export const batchSize=10;
const materialPrices={
    水源:1,糖浆:2,瓶组:1,土豆:2,食用油:2,包装袋:1,面粉:2,酵母:1,食糖:1,
    棉布:4,牛仔布:8,里布:3,缝纫线:2,纽扣:1,帽檐:3,
    芯片:60,屏幕:80,电池:20,扬声器:8,外壳:6,镜头:70,
    生乳:3,纸盒:1,鲜果:2,清洁剂:5,香精:2,
};
type Material=keyof typeof materialPrices;
type Ingredients=Partial<Record<Material,number>>;
const breadRecipe={面粉:5,酵母:1,食糖:2,包装袋:2};
const recipes:Record<Sku,Ingredients>[]=[
    {cola:{水源:4,糖浆:4,瓶组:2},chips:{土豆:8,食用油:2,包装袋:2},
        water:{水源:3,瓶组:2},bread:breadRecipe},
    {cola:{棉布:20,缝纫线:5,包装袋:2},chips:{牛仔布:25,缝纫线:10,纽扣:10,包装袋:2},
        water:{棉布:40,里布:25,缝纫线:10,纽扣:10},bread:{棉布:8,帽檐:10,缝纫线:5,包装袋:2}},
    {cola:{芯片:20,屏幕:20,电池:10,外壳:10},chips:{扬声器:20,电池:4,外壳:10},
        water:{芯片:10,屏幕:16,电池:15,外壳:10},bread:{芯片:10,镜头:10,电池:10,外壳:10}},
    {cola:{生乳:8,纸盒:5},chips:{鲜果:8,包装袋:2},water:{清洁剂:15,香精:5,瓶组:5},bread:breadRecipe},
];
type FactoryRecord={site:number;day:number;materials?:Ingredients;plan?:{sku:Sku;batches:number}};
const materialNames=(stock:Ingredients)=>Object.keys(stock) as Material[];
function copyFactory(f:FactoryRecord):FactoryRecord{
    return {site:f.site,day:f.day,...(f.materials?{materials:{...f.materials}}:{}),...(f.plan?{plan:{...f.plan}}:{})};
}
function validBatch(sku:Sku,batches:number){
    if(skus.indexOf(sku)<0 || !Number.isSafeInteger(batches) || batches<1)return false;
    const recipe=recipes[format][sku];
    const cost=materialNames(recipe).reduce((n,k)=>n+recipe[k]*materialPrices[k],0);
    return Number.isSafeInteger(batches*batchSize) && Number.isSafeInteger(batches*cost);
}

// Shops and factories each consume a single place in the company's allowance.
export function enterpriseCapacity(level:number,stores:number,factories=0){
    if(!Number.isInteger(level)||level<1||level>3||![stores,factories].every(n=>Number.isInteger(n)&&n>=0))
        throw Error('企业名额无效');
    const limit=level, count=stores+factories;
    return {level,limit,stores,factories,count,remaining:Math.max(0,limit-count)};
}
type ThirdContract={day:number;site:Site};
export type Destination=StoreStop|'warehouse'|'talent'|'wholesale'|'trade'|'community'|'dealer'|'school'|number;
export const taxiFare=10, rideMinutes=30;
type Trip={to:Destination; depart:number; car?:number};
type Travel={origin:Destination; trips:Trip[]};
const validPlace=(p:Destination)=>typeof p==='number'?Number.isInteger(p) && !!homes[p]:
    ['first','branch','third','warehouse','talent','wholesale','trade','community','dealer','school'].indexOf(p)>=0;

export interface DayReport {
    tuition?:number;
    fares?:number;
    carPayment?:number;
    returnedAt?:number;
    homeIndex?: number;
    homePayment?: number;
    homeRent?: number;
    furnishingCost?: number;
    livingCost?: number;
    homeBonus?: number;
    television?: boolean;
    warehouseFee?: number;
    vehicleFee?: number; // Historical receipts only.
    driverWages?: number;
    vehiclePayment?: number;
    transport?: string;
    managed?: boolean;
    branchPayment?: number;
    slotCapacity?: number;
    capacities?: Capacities;
    investment?: number;
    adPayment?:number;
    acquisitionPayment?:number;
    factoryPayment?:number;
    materialPayment?:number;
    wages?: number;
    manualFills?: number;
    autoFills?: number;
    comparison?: { doubleWater: boolean; water: number; cola: number; shortage: number; costs?: Record<Drink, number> };
    inventory?: Record<Sku, number>;
    inventoryCost?: Record<Sku, number>;
    day: number;
    items: { sku: Sku; unitPrice?:number; sold: number; missed: number; revenue: number; cost: number }[];
    sold: number;
    missed: number;
    revenue: number;
    cost: number;
    gross: number;
    spending: number;
    rent: number;
    profit: number;
    openingCash: number;
    closingCash: number;
    bank?:BankEntry;
}

// In the full-shelf trial, order cannot change the outcome: each visitor wants one item
// and neither layout refills. In the replay only the two drinks can differ from the receipt.
export function compareShelves(report: DayReport, mode: 'replay' | 'full') {
    const alt = report.comparison;
    if (mode === 'replay' && (!alt || alt.shortage)) return null;
    function outcome(doubleWater: boolean) {
        const result = { sold: 0, missed: 0, gross: 0, water: 0, cola: 0, profits: { water: 0, cola: 0 } };
        for (const line of report.items) {
            const { sku } = line;
            const demand = line.sold + line.missed;
            const changed = mode === 'replay' && doubleWater !== alt.doubleWater;
            const sold = mode === 'full' ? Math.min(demand, capacityFor(sku, doubleWater, report.capacities ?? report.slotCapacity ?? products[sku].capacity))
                : changed && (sku === 'water' || sku === 'cola') ? alt[sku] : line.sold;
            if (sku === 'water' || sku === 'cola') result[sku] = sold;
            result.sold += sold;
            result.missed += demand - sold;
            const cost = mode === 'full' ? sold * products[sku].cost
                : changed && (sku === 'water' || sku === 'cola') && alt.costs ? alt.costs[sku]
                : sold === line.sold ? line.cost : sold * products[sku].cost;
            const gain = amount(sold * (line.unitPrice??products[sku].price) - cost);
            if (sku === 'water' || sku === 'cola') result.profits[sku] = gain;
            result.gross = amount(result.gross + gain);
        }
        return result;
    }
    return { standard: outcome(false), extra: outcome(true) };
}

interface Basket {
    id: number;
    sku: Sku;
    pending: Sale | null;
}

export interface ShopSnapshot {
    market?:MarketEvent[];
    promotions?:Promotion[];
    campaigns?:Campaign[];
    acquisitions?:Acquisition[];
    factories?:FactoryRecord[];
    materialPayment?:number;
    lessons?:Lesson[];
    travel?:Travel;
    bank?:BankEntry;
    residence?: Residence;
    parked?: ParkedVehicle[];
    personal?: ParkedVehicle[];
    warehouse?: Warehouse;
    site?: Site;
    branchSite?: Site;
    thirdContract?:ThirdContract;
    third?:boolean;
    legacyRent?: boolean;
    layout?: Layout;
    renovation?: number;
    firstDay?: number;
    branchDay?: number;
    managed?: boolean;
    booking?:SupplyBooking;
    delivery?: Purchase | null;
    costs?: Partial<Record<Sku, number[]>>;
    expansionDay?: number;
    staffed?: boolean;
    manualFills?: number;
    autoFills?: number;
    replay?: Replay;
    doubleWater?: boolean;
    stock: Record<Sku, { shelf: number; backroom: number }>;
    misses: Record<Sku, number>;
    visitor: Sku | null;
    pending: Sale | null;
    visitors?: Basket[];
    sales: Sale[];
    orders: Purchase[];
    openingCash: number;
    day: number;
    reports: DayReport[];
}

// A picked item belongs to its shopper until payment, even if another shopper pays first.
export class ShopState {
    readonly site: Site;
    private branchSite?: Site;
    private thirdContract?:ThirdContract;
    private legacyRent = false;
    private furniture?: Layout;
    private renovation = 0;
    get layout() { return this.furniture; }
    get customLayout() { return !!this.layout && !this.layout.standard; }
    // Run once after all shops have settled their Sunday deliveries, before building the morning clocks.
    startMarketWeek(random=Math.random){
        const day=this.day,history=this.pool.market??[];
        if(this.branch || this.gameOver || day<8 || day%7!==1 || this.stores.some(s=>s.day!==day || s.closed || s.admitted)
            || history[history.length-1]?.start===day)return false;
        const choices=availableStories(history);
        this.pool.market=[...history,{kind:choices[Math.floor(random()*choices.length)],start:day}];
        return true;
    }
    events(day=this.day){return marketEvents(this.pool.market,day);}
    forecastAttraction(day:number,base:number){return marketAttraction(base,this.pool.market,day,this.site.baseVisitors);}
    private shortage(sku:Sku,day:number){return sku==='chips' && this.events(day).some(e=>e.kind==='shortage');}
    purchaseCost(sku:Sku,day=this.day){return marketCost(products[sku].cost,this.shortage(sku,day));}
    private promotions:Promotion[]=[];
    promotion(day=this.day){return promotionAt(this.promotions,day);}
    get plannedPromotion(){
        const plan=this.promotions[this.promotions.length-1];
        return plan && plan.start+plan.days>this.day?{...plan}:undefined;
    }
    promotionStart(trading=false){return this.day+(trading || this.stores.some(s=>s.admitted)?1:0);}
    promote(sku:Sku,discount:number,days:number,trading=false){
        const plan={sku,discount,days,start:this.promotionStart(trading)};
        if(this.closed || this.stores[0].gameOver || this.plannedPromotion || !validPromotion(plan))return false;
        this.promotions.push(plan);
        return true;
    }
    unitPrice(sku:Sku){return sellingPrice(sku,this.promotion());}
    request(index:number,introductions:Sku[],random=Math.random){
        const tutorial=this.day===1 && (!index || introductions.length>0);
        let normal=requestFor(this.day,index,introductions,random);
        // Half of non-drink customers switch to drinks, raising the baseline share from 50% to 75%.
        if((normal==='chips' || normal==='bread') && this.events().some(e=>e.kind==='heat') && random()<.5)
            normal=random()<.5?'cola':'water';
        const plan=this.promotion();
        return !tutorial && plan && random()<(10-plan.discount)/10?plan.sku:normal;
    }
    private campaigns:Campaign[]=[];
    get baseAttraction(){return this.marketing+(this.site.attraction??0)+(this.layout?.flooring??0)*10;}
    attractionWithFloor(level:number){
        return this.forecastAttraction(this.day,this.baseAttraction+(level-(this.layout?.flooring??0))*10+
            this.publicity().bonus+promotionBonus(this.promotion()));
    }
    get attraction(){return this.attractionWithFloor(this.layout?.flooring??0);}
    publicity(day=this.day){return adEffect(this.campaigns,day);}
    get campaign(){
        const ad=this.campaigns[this.campaigns.length-1];
        return ad && ad.start+ad.days>this.day?{...ad}:undefined;
    }
    get adPayment(){
        const ad=this.campaigns[this.campaigns.length-1];
        return ad?.booked===this.day?ad.budget*ad.days:0;
    }
    adQuote(channel:number,budget:number,days:number,trading=false){
        if(!validAd(channel,budget,days))return null;
        const start=this.day+(trading || this.stores.some(s=>s.admitted)?1:0);
        const ad={channel,budget,days,start,booked:this.day};
        const total=budget*days,balance=this.cash-total,end=start+days-1;
        const issue=this.closed || this.stores[0].gameOver?'打烊后不能投放':this.campaign?'该店已有广告排期':
            balance<0?'本店现金还差 ¥'+(-balance):'';
        const schedule=[...this.campaigns,ad];
        return {ad,total,balance,end,issue,before:this.publicity(start),first:adEffect(schedule,start),last:adEffect(schedule,end)};
    }
    advertise(channel:number,budget:number,days:number,trading=false){
        const quote=this.adQuote(channel,budget,days,trading);
        if(!quote || quote.issue)return false;
        this.campaigns.push(quote.ad);
        return true;
    }
    readonly stock = {} as Record<Sku, { shelf: number; backroom: number }>;
    readonly misses = {} as Record<Sku, number>;
    readonly demand = {} as Record<Sku, number>;
    private readonly visitors = new Map<number, Basket>();
    private readonly sales: Sale[] = [];
    private readonly orders: Purchase[] = [];
    private booking?:SupplyBooking;
    private scheduled: Purchase | null = null;
    private travel?:Travel;
    private residence?:Residence;
    private bank?:BankEntry;
    private score=60;
    private overdue=false;
    private debt?:Loan;
    get credit(){return this.score;}
    get gameOver(){return !!this.bank?.failed;}
    get inArrears(){return this.overdue;}
    get bankPayment(){return this.bank?.paid??0;}
    get foreclosure(){return this.bank?.sold;}
    get loan(){return this.debt && {...this.debt,...installment(this.debt)};}
    get bankOpen(){return !this.branch && !this.gameOver && !this.stores.some(s=>s.closed || s.admitted);}
    loanQuote(collateral?:number){
        if(collateral!==undefined && (!Number.isInteger(collateral) || !this.ownsHome(collateral)))return null;
        const {limit,rate}=terms(this.credit,collateral);
        const offer={amount:limit,rate,collateral,due:this.day+7,remaining:2};
        return {...offer,...installment(offer)};
    }
    borrow(collateral?:number){
        if(!this.canBorrow)return false;
        const offer=this.loanQuote(collateral);
        if(!offer || !offer.amount)return false;
        const {amount,rate,due,remaining}=offer;
        this.recordBank({issued:{amount,rate,due,remaining,collateral}});
        return true;
    }
    get canBorrow(){return this.bankOpen && !this.debt && !this.bank;}
    repay(){
        if(!this.canRepay)return false;
        this.recordBank({paid:this.loan.total});
        return true;
    }
    get canRepay(){return this.bankOpen && !!this.debt && !this.bank && this.cash>=this.loan.total;}
    paymentOn(day:number){
        const l=this.loan;
        return l && (day===l.due || (l.remaining===2 && day===l.due+7))?l.total:0;
    }
    // Rebuild the outstanding loan and credit from receipts, including today's unclosed entry.
    private recordBank(entry:BankEntry,day=this.day){
        const l=this.debt;
        const invalid=()=>{throw Error('银行流水无效');};
        if(this.branch || !entry || this.gameOver)invalid();
        if(entry.issued){
            const a=entry.issued, i=a.collateral;
            if(l || (i!==undefined && (!Number.isInteger(i) || !homes[i])))invalid();
            const t=terms(this.credit,i);
            if(!a.amount || a.amount!==t.limit || a.rate!==t.rate || a.remaining!==2 || a.due!==day+7
                || entry.auto || entry.late || entry.paid!==undefined || entry.sold!==undefined || entry.failed)invalid();
            this.debt={...a};
        }else{
            if(!l || (entry.auto && entry.late) ||
                (entry.auto || entry.late ? day!==l.due+1 : day>l.due))invalid();
            if(entry.late){
                const i=entry.sold;
                if(i===undefined){
                    if(entry.failed!==true || entry.paid!==undefined || l.collateral!==undefined)invalid();
                }else{
                    if(!Number.isInteger(i) || !homes[i] || entry.failed || (l.collateral!==undefined && l.collateral!==i))invalid();
                    l.collateral=undefined;
                }
                this.score=Math.max(0,this.score-20);
                this.overdue=true;
                if(!entry.paid)l.due=day;
            }else if(entry.failed || entry.sold!==undefined || !entry.paid)invalid();
            if(entry.paid!==undefined){
                if(entry.paid!==installment(l).total)invalid();
                if(!this.overdue)this.score=Math.min(100,this.score+5);
                this.overdue=false;
                if(--l.remaining===0)this.debt=undefined;
                else l.due+=7;
            }
        }
        this.bank={...entry};
    }
    private collectLoan(){
        const l=this.loan;
        if(!l || this.day<=l.due)return;
        if(this.cash>=l.total){
            this.recordBank({paid:l.total,auto:true});
            return;
        }
        const sold=l.collateral??homes.findIndex((_,i)=>this.ownsHome(i));
        if(sold<0)return this.recordBank({late:true,failed:true});
        const h=this.residence;
        h.bought[sold]=0;
        if(h.index===sold){
            h.index=Math.max(0,h.bought.findIndex(Boolean));
            h.items=this.moveLayout(h.index);
            if(this.travel)this.travel={origin:h.index,trips:[]};
        }
        const enough=this.cash+homes[sold].price/2>=l.total;
        this.recordBank({late:true,sold,paid:enough?l.total:undefined});
    }
    private parked: ParkedVehicle[] = [];
    private personal: ParkedVehicle[] = [];
    private pool: StoragePool = { reserved:0, team:new Set([this]) };
    // Only mixed-price SKUs need a FIFO ledger. Shelf transfers leave total stock unchanged.
    private readonly costs: Partial<Record<Sku, number[]>> = {};
    private openingCash: number;
    private dayNumber = 1;
    private doubleWater = false;
    private expansionDay = 0;
    private staffed = false;
    private manager = false;
    private branchDay = 0;
    private deals:Acquisition[]=[];
    private agreedBid?:{target:Target;price:number;day:number};
    private plants:FactoryRecord[]=[];
    private rawSpending=0;
    manualFills = 0;
    autoFills = 0;
    onAutoFill?: (sku: Sku, count: number) => void;
    private replay?: Replay;
    private readonly reports: DayReport[] = [];
    readonly capacity = 100;

    readonly firstDay: number;
    constructor(openingCash = initialCash, firstDay = 1, site: Site = basicSite) {
        siteTerms(site);
        this.site = Object.freeze({ ...site });
        this.dayNumber = this.firstDay = firstDay;
        this.openingCash = openingCash;
        for (const sku of skus) {
            this.stock[sku] = { shelf: products[sku].capacity, backroom: initialReserve };
            this.demand[sku] = 0;
            this.misses[sku] = 0;
        }
    }

    static open(site:Site,layout?:Layout) {
        const {visitors,units}=openingProfiles[format];
        const shop=new ShopState(initialCash,1,{...site,baseVisitors:visitors});
        if(layout && !shop.applyLayout(layout,0))throw Error('无法使用开店布局');
        for(const k of skus){
            const capacity=shop.shelfCapacity(k);
            const shelf=units ? Math.min(units,capacity) : capacity;
            shop.stock[k]={shelf,backroom:units ? units-shelf : initialReserve};
        }
        return shop;
    }
    get spreadStock(){return (this.site.baseVisitors??50)<50;}

    get ledger(): readonly Sale[] { return this.sales; }
    get revenue() { return amount(this.sales.reduce((sum, sale) => sum + sale.price, 0)); }
    get cost() { return amount(this.sales.reduce((sum, sale) => sum + sale.cost, 0)); }
    get gross() { return amount(this.revenue - this.cost); }
    get delivery() {
        return this.scheduled?.toWarehouse ? {...this.scheduled,spaceAfter:this.warehouseFree} : this.scheduled;
    }
    // A save has one player. Its first shop owns the day's route and pays fares.
    startRoute(origin:Destination) {
        if(!this.travel && !this.branch && !this.closed && validPlace(origin))this.travel={origin,trips:[]};
    }
    get trips():readonly Readonly<Trip>[] { return this.travel?.trips ?? []; }
    get location() { return this.trips[this.trips.length-1]?.to ?? this.travel?.origin; }
    get arrival() {
        const last=this.trips[this.trips.length-1];
        const at=last?last.depart+rideMinutes:typeof this.location==='number'?360:480;
        return this.location==='school' && this.todayLesson?.start===at ? at+classMinutes : at;
    }
    get lessons():readonly Lesson[]{return this.pool.lessons??[];}
    get todayLesson(){
        const last=this.lessons[this.lessons.length-1];
        return last?.day===this.day?last:undefined;
    }
    get marketing(){return marketingBonus(this.lessons);}
    get tradeMinimum(){return tradeMinimum-20*(this.skill('trade').level-1);}
    get stopMinutes(){return 5-2*(this.skill('logistics').level-1);}
    contractCost(sku:Sku,channel:Contract){return marketCost(negotiatedCost(sku,channel,this.skill('purchasing').level-1),this.shortage(sku,this.day));}
    skill(course:Course){
        if(course==='management')return enterpriseLevel(this.lessons,this.day);
        return progress(course,course==='hr'?this.workforce.experience:lessonXP(this.lessons,course));
    }
    get tuition(){return this.branch?0:this.todayLesson?.fee??0;}
    get classXP(){return this.growth*2;}
    classIssue(course:Course){
        if(this.branch || this.location!=='school' || courseIds.indexOf(course)<0)return '请到培训学校上课';
        if(Array.from(this.pool.team).some(s=>s.closed || s.admitted))return '请在开门前上课';
        if(this.todayLesson)return '今天已学过'+courses[this.todayLesson.course]+'，明早再来';
        if(!this.skill(course).next)return '这门课已满级';
        const gap=this.fixedFees+tuition+(this.driving?0:taxiFare)-this.cash;
        if(gap>0)return '预留今日费用与回店车费后还差 ¥'+gap;
        if(this.arrival+classMinutes+rideMinutes>=1200)return '时间不足，请预留回店开门的时间';
        return '';
    }
    study(course:Course){
        if(this.classIssue(course))return false;
        this.pool.lessons=[...this.lessons,{course,day:this.day,start:this.arrival,xp:this.classXP,fee:tuition}];
        return true;
    }
    // The garage takes the first N vehicles in priority order. Overflow stays in storage.
    get personalCars():readonly Readonly<ParkedVehicle>[] { return this.personal; }
    get dailyCar(){return this.home.garage?this.personal[0]?.model:undefined;}
    get driving(){return this.dailyCar!==undefined;}
    get carPayment(){return this.personal.reduce((n,c)=>n+(c.bought===this.day?personalModels[c.model].price:0),0);}
    get taxiTrips(){return this.trips.filter(t=>t.car===undefined).length;}
    get fares(){return this.taxiTrips*taxiFare;}
    get emptyBay(){
        if(!this.warehouse || this.admitted || this.closed)return -1;
        for(let i=0;i<this.warehouseType.parking;i++)if(!this.vehicles[i] && this.canEditBay(i))return i;
        return -1;
    }
    purchaseIssue(kind:'personal'|'truck',model:number) {
        if(this.branch || this.closed || this.location!=='dealer')return '请到汽车销售中心办理';
        const item=kind==='personal'?personalModels[model]:kind==='truck'?vehicleTypes[model]:undefined;
        if(!Number.isInteger(model) || !item)return '无效车型';
        if(kind==='personal' && this.personal.some(v=>v.model===model))return '这款私家车已拥有';
        const gap=item.price+this.fixedFees-this.cash;
        return gap>0?'预留今日费用后还差 ¥'+gap:'';
    }
    buyVehicle(kind:'personal'|'truck',model:number) {
        if(this.purchaseIssue(kind,model))return false;
        const car={model,bought:this.day};
        if(kind==='personal')this.personal=[...this.personal,car];
        else{
            const bay=this.emptyBay;
            this.parked.push(car);
            if(bay>=0)this.assignVehicle(bay,model);
        }
        return true;
    }
    selectDailyCar(model:number) {
        const car=this.personal.find(c=>c.model===model);
        if(!car || this.branch || !this.home.garage || this.location!==this.homeIndex || this.dailyCar===model)return false;
        this.personal=[car,...this.personal.filter(c=>c!==car)];
        return true;
    }
    private addTrip(to:Destination,depart:number){
        this.travel={origin:this.travel.origin,trips:[...this.trips,{to,depart,car:this.dailyCar}]};
    }
    taxiQuote(to:Destination,depart:number) {
        const local=to===this.location, shop=isStoreStop(to);
        const fare=local || this.driving?0:taxiFare, arrive=depart+(local?0:rideMinutes);
        const cashAfter=this.cash-fare;
        let issue='';
        if(this.branch || !this.travel || this.closed || !validPlace(to) || (shop && storeStops.indexOf(to)>=this.storeCount)
            || !Number.isFinite(depart) || depart<this.arrival)issue='当前无法出发';
        else if(!local && (this.admitted?arrive>1200:arrive>=(shop?1200:1170)))
            issue=this.admitted?'到达时已打烊，请等待自动返家':'请预留回店开门的时间';
        else if(fare && cashAfter<0 && (!shop || isStoreStop(this.location)) && to!==this.homeIndex)issue='首店现金不足，无法打车';
        return {local,depart,arrive,fare,cashAfter,issue};
    }
    ride(to:Destination,depart:number){
        const q=this.taxiQuote(to,depart);
        if(q.issue)return false;
        if(!q.local)this.addTrip(to,depart);
        return true;
    }
    private returnHome(){
        if(this.travel && this.location!==this.homeIndex)
            this.addTrip(this.homeIndex,1200);
    }
    get homeIndex() { return this.residence?.index ?? 0; }
    get home() { return homes[this.homeIndex]; }
    ownsHome(index:number) { return !!this.residence?.bought[index]; }
    get homeRent() {
        return !this.residence || this.ownsHome(this.homeIndex) ? 0 : this.home.rent;
    }
    get homePayment() {
        return this.residence?.bought.reduce((n,day,i)=>n+(day===this.day?homes[i].price:0),0) ?? 0;
    }
    get homeItems():readonly Readonly<Placement>[] { return this.residence?.items ?? []; }
    hasPlaced(id:HomeItem) { return this.homeItems.some(p=>p.id===id && p.spot>=0); }
    get usedArea() { return this.homeItems.reduce((n,p)=>n+(p.spot<0?0:furnishings[p.id].space),0); }
    get comfort() { return roomEffects(this.homeItems).comfort; }
    get homeBonus() { return roomEffects(this.homeItems).bonus; }
    get growth() { return this.home.growth+this.homeBonus; }
    get television() { return Array.from(this.pool.team)[0].hasPlaced('tv'); }
    marketNews(day:number) {
        if(!this.television || day<this.day || day>this.day+1)return '';
        if(sportsDay(day))return '校运会 · 矿泉水需求上升';
        return day%7===0 || day%7===6?'周末客流增加，提前补货':'';
    }
    get furnishingCost() {
        return this.homeItems.reduce((n,p)=>n+(p.day===this.day?furnishings[p.id].price:0),0);
    }
    get livingCostForHome() { return this.residence ? roomEffects(this.homeItems).living : 0; }
    get livingCost() {
        // Closed legacy receipts predate household expenses.
        if(this.closed)return this.report(this.day).livingCost??0;
        return this.livingCostForHome;
    }
    get canDecorate() {
        return !this.branch && this.home.space>0 && !Array.from(this.pool.team).some(s=>s.closed || s.admitted);
    }
    placementIssue(id:HomeItem,spot?:number) {
        if(!this.home.space)return '贫民窟不能添置或摆放家具';
        if(!this.canDecorate)return '请在开门前布置';
        if(itemIds.indexOf(id)<0)return '无效的家具';
        const piece=this.homeItems.find(p=>p.id===id), item=furnishings[id];
        if(spot===-1)return piece && piece.spot>=0?'':'这件家具尚未摆放';
        if(spot!==undefined && homeSpots(id).indexOf(spot)<0)return '请选择合适的摆放位置';
        if(piece && piece.spot===spot)return '已在这个位置';
        if(!piece || piece.spot<0) {
            const gap=this.usedArea+item.space-this.home.space;
            if(gap>0)return '面积还差 '+gap+' ㎡，请先收起其他家具';
            if(spot!==undefined && this.homeItems.some(p=>p.spot===spot))return '该位置已有家具';
        }
        const due=piece?0:item.price;
        const extra=due+this.fixedFees-this.cash-(!piece && id==='fridge'?fridgeSaving:0);
        if(due && extra>0)return '预留今日费用后还差 ¥'+extra;
        return '';
    }
    arrange(id:HomeItem,spot:number) {
        if(!Number.isInteger(spot) || this.placementIssue(id,spot))return false;
        const items=this.homeItems.map(p=>({...p}));
        const piece=items.find(p=>p.id===id);
        if(piece) {
            const other=spot<0?undefined:items.find(p=>p.spot===spot);
            if(other)other.spot=piece.spot;
            piece.spot=spot;
        } else items.push({id,day:this.day,spot});
        this.residence={...this.residence,items};
        return true;
    }
    // Keep placed items in purchase order. Stored pieces stay stored until selected.
    moveLayout(index:number):Placement[] {
        let space:number=homes[index].space;
        return this.homeItems.map(p=>{
            if(p.spot<0 || furnishings[p.id].space>space)return {...p,spot:-1};
            space-=furnishings[p.id].space;
            return {...p};
        });
    }
    homeIssue(index:number,mode:MoveMode) {
        if(this.branch || Array.from(this.pool.team).some(s=>s.admitted || s.closed)) return '请在开门前办理';
        if(!Number.isInteger(index) || !homes[index] || !['buy','rent','return'].some(m=>mode===m)) return '无效的住房选择';
        if(this.ownsHome(index)!==(mode==='return'))return this.ownsHome(index)?'已拥有这套住宅':'尚未购买这套住宅';
        if(index===this.homeIndex && mode!=='buy')return '当前正在这里居住';
        if(mode==='return') return '';
        const cost=mode==='buy'?homes[index].price:homes[index].rent;
        const gap=cost+this.rent+roomEffects(this.moveLayout(index)).living-this.cash;
        return gap>0?'预留今日费用后还差 ¥'+gap:'';
    }
    moveHome(index:number,mode:MoveMode) {
        if(this.homeIssue(index,mode))return false;
        const bought=this.residence?.bought.slice() ?? homes.map(()=>0);
        if(mode==='buy')bought[index]=this.day;
        this.residence={index,bought,items:this.moveLayout(index)};
        return true;
    }
    get warehouse() { return this.pool.warehouse; }
    get warehouseType() { return this.warehouse && warehouseTypes[this.warehouse.size]; }
    get warehouseReserved() { return this.pool.reserved; }
    get warehouseUsed() {
        return this.warehouse ? skus.reduce((n,k)=>n+this.warehouse.stock[k].length*volume(k),0) : 0;
    }
    get warehouseFree() { return (this.warehouseType?.capacity ?? 0)-this.warehouseUsed-this.warehouseReserved; }
    get warehouseFee() {
        if (this.branch || !this.warehouse) return 0;
        return this.warehouse.mode==='rent' ? this.warehouseType.rent : this.warehouseType.upkeep;
    }
    get vehicles(): readonly (Vehicle|null)[] { return this.warehouse?.vehicles ?? []; }
    get driverWages() { return this.branch ? 0 : this.vehicles.filter(v=>v?.driver).length*driverWage; }
    get vehiclePayment() {
        if(this.branch) return 0;
        const paid=(v:Vehicle|ParkedVehicle)=>v?.bought===this.day ? vehicleTypes[v.model].price : 0;
        return this.vehicles.reduce((n,v)=>n+paid(v),0)+this.parked.reduce((n,v)=>n+paid(v),0);
    }
    parkedCount(model:number) { return this.parked.filter(v=>v.model===model).length; }
    get targets() { return this.warehouse?.targets?.[this.storeIndex] ?? [24,24,24,24]; }
    get inbound() {
        const drops:Drop[]=[];
        for (const v of this.vehicles) if(v?.run?.day===this.day) {
            for(const stop of v.run.stops) if(stop.cargo && stop.store===this.storeIndex) drops.push(stop);
        }
        return drops;
    }
    get incoming() { return this.inbound.reduce((n,stop)=>n+stop.units,0); }
    get freeBackroom() { return this.capacity-this.occupied-this.incoming; }
    get inTransitValue() {
        return amount(this.inbound.reduce((n,d)=>n+skus.reduce((v,k)=>
            v+(d.cargo[k]??[]).reduce((sum,c)=>sum+c,0),0),0));
    }
    private canEditBay(bay:number) {
        return !!this.warehouse && !this.branch && !this.closed && !this.admitted && Number.isInteger(bay)
            && bay>=0 && bay<this.warehouseType.parking && !this.vehicles.some(v=>v?.run?.day===this.day);
    }

    // Live games only transfer vehicles already purchased at the dealership.
    // Legacy simulations without a city route retain direct acquisition.
    assignVehicle(bay:number,model:number) {
        if(!this.canEditBay(bay) || this.vehicles[bay] || !Number.isInteger(model) || !vehicleTypes[model]) return false;
        const index=this.parked.findIndex(v=>v.model===model);
        if(index<0 && (this.travel || this.cash<this.fixedFees+vehicleTypes[model].price)) return false;
        const owned=index<0 ? {model,bought:this.day} : this.parked.splice(index,1)[0];
        if(!this.warehouse.vehicles) this.warehouse.vehicles=Array(this.warehouseType.parking).fill(null);
        this.warehouse.vehicles[bay]={...owned,start:420,route:[0],driver:false};
        return true;
    }
    parkVehicle(bay:number) {
        const car=this.vehicles[bay];
        if(!this.canEditBay(bay) || !car?.bought || car.driver) return false;
        this.parked.push({model:car.model,bought:car.bought});
        this.warehouse.vehicles[bay]=null;
        return true;
    }
    configureVehicle(bay:number,plan:VehiclePlan,driver:boolean) {
        const car=this.vehicles[bay];
        if(!this.canEditBay(bay) || !car?.bought || !plan || car.model!==plan.model
            || typeof driver!=='boolean' || !validPlan(plan,this.storeCount)
            || (driver && !car.driver && this.hiringIssue('driver',bay))) return false;
        this.warehouse.vehicles[bay]={model:car.model,bought:car.bought,driver,start:plan.start,route:plan.route.slice()};
        return true;
    }
    setTargets(targets:number[]) {
        if(!this.warehouse || this.closed || this.admitted || this.vehicles.some(v=>v?.run?.day===this.day) || !validTargets(targets)) return false;
        if(!this.warehouse.targets) this.warehouse.targets=[[24,24,24,24],[24,24,24,24]];
        this.warehouse.targets[this.storeIndex]=targets.slice();
        return true;
    }
    // At dispatch the depot's FIFO batches move to the truck. An undelivered
    // stop reserves the destination backroom even during manual purchases.
    receiveDrop(stop:Drop) {
        if (!stop.cargo || !this.inbound.some(s=>s===stop) || this.closed) return false;
        const replay=this.replay;
        if(replay && !replay.shortage) {
            const used=replay.water.backroom+replay.cola.backroom+this.stock.bread.backroom+this.stock.chips.backroom;
            replay.shortage=Math.max(0,used+stop.units-this.capacity);
            for(const k of ['water','cola'] as const) replay[k].backroom+=stop.cargo[k]?.length ?? 0;
        }
        for(const k of skus) {
            const batch=stop.cargo[k];
            if (!batch?.length) continue;
            const stock=this.stock[k];
            if (!this.costs[k]) this.costs[k]=Array(stock.shelf+stock.backroom).fill(products[k].cost);
            this.costs[k].push(...batch);
            stock.backroom+=batch.length;
        }
        delete stop.cargo;
        this.clerkRound();
        return true;
    }
    private transportSummary() {
        if (this.branch || !this.vehicles.some(Boolean)) return '';
        const runs=this.vehicles.map(v=>v?.run).filter(r=>r?.day===this.day);
        const units=runs.reduce((n,r)=>n+r.stops.reduce((s,d)=>s+d.units,0),0);
        const notes=Array.from(new Set(runs.reduce((a,r)=>a.concat(r.reasons),[] as string[]))).filter(n=>!units || n.indexOf('库存足')<0);
        if(this.vehicles.some(v=>v?.bought && !v.driver)) notes.push('有车未聘司机');
        return '车队送达 '+units+' 件'+(notes.length?' · '+notes.slice(0,2).join('、')+(notes.length>2?'等':''):'');
    }
    get warehousePayment() {
        return !this.branch && this.warehouse?.mode==='buy' && this.warehouse.since===this.day ? this.warehouseType.price : 0;
    }
    warehouseValue(k:Sku) {
        return this.warehouse ? amount(this.warehouse.stock[k].reduce((sum,cost)=>sum+cost,0)) : 0;
    }
    acquireWarehouse(size:number, mode:Warehouse['mode']) {
        const type=warehouseTypes[size];
        if (this.branch || this.closed || this.admitted || this.warehouse || !Number.isInteger(size) || !type
            || (mode!=='rent' && mode!=='buy')) return false;
        if (this.cash < this.fixedFees+(mode==='rent' ? type.rent : type.price+type.upkeep)) return false;
        this.pool.warehouse={size,mode,since:this.day,stock:{cola:[],chips:[],water:[],bread:[]}};
        return true;
    }
    releaseWarehouse() {
        if (this.branch || this.closed || this.admitted || this.warehouse?.mode!=='rent'
            || this.warehouseUsed || this.warehouseReserved || this.stores.some(s=>s.booking?.toWarehouse) || this.vehicles.some(Boolean)) return false;
        this.pool.warehouse=undefined;
        return true;
    }

    transferLimit(sku:Sku, toWarehouse:boolean) {
        if (!this.warehouse || this.closed || this.admitted || skus.indexOf(sku)<0) return 0;
        return toWarehouse ? Math.min(this.stock[sku].backroom,Math.floor(this.warehouseFree/volume(sku)))
            : Math.min(this.warehouse.stock[sku].length,this.freeBackroom);
    }

    transfer(sku:Sku, units:number, toWarehouse:boolean) {
        if (!Number.isSafeInteger(units) || units<1 || units>this.transferLimit(sku,toWarehouse)) return false;
        const stock=this.stock[sku];
        const depot=this.warehouse.stock[sku];
        // Shelf units occupy the front of the store's FIFO cost queue.
        if (toWarehouse) {
            const moved=this.costs[sku]?.splice(stock.shelf,units) ?? Array(units).fill(products[sku].cost);
            depot.push(...moved);
            stock.backroom-=units;
        } else {
            if (!this.costs[sku]) this.costs[sku]=Array(stock.shelf+stock.backroom).fill(products[sku].cost);
            this.costs[sku].push(...depot.splice(0,units));
            stock.backroom+=units;
        }
        return true;
    }
    nextCost(sku: Sku) { return this.costs[sku]?.[0] ?? products[sku].cost; }
    stockValue(sku: Sku) {
        const stock = this.stock[sku];
        return this.costs[sku] ? amount(this.costs[sku].reduce((n, cost) => n + cost, 0))
            : (stock.shelf + stock.backroom) * products[sku].cost;
    }
    get purchases(): readonly Purchase[] { return this.orders; }
    get spending() { return amount(this.orders.reduce((sum, order) => sum + order.total, this.rawSpending)); }
    get day() { return this.dayNumber; }
    get history(): readonly DayReport[] { return this.reports; }
    report(day: number) { return this.reports[day - this.firstDay]; }
    get closed() { return !!this.report(this.day); }
    get expanded() { return this.expansionDay > 0; }
    get slotCapacity() { return this.expanded ? expandedCapacity : products.cola.capacity; }
    get siteRent() { return this.legacyRent ? dailyRent : siteTerms(this.site).rent; }
    get rent() { return this.siteRent + this.warehouseFee + (this.report(this.day)?.vehicleFee ?? 0); }
    get fixedFees() { return this.rent+this.homeRent+this.livingCost; }
    get sitePayment() { return this.day === 1 ? siteTerms(this.site).upfront : 0; }
    get factories(){
        return this.stores[0].plants.map(f=>({...factorySites[f.site],...copyFactory(f)}));
    }
    get materialValue(){
        return this.plants.reduce((total,f)=>total+materialNames(f.materials??{}).reduce(
            (sum,k)=>sum+f.materials[k]*materialPrices[k],0),0);
    }
    planRecipe(site:number,sku:Sku,batches:number){
        const factory=this.plants.find(f=>f.site===site);
        if(!factory || !validBatch(sku,batches) || this.closed || this.gameOver)return false;
        factory.plan={sku,batches};
        return true;
    }
    recipeQuote(site:number,sku:Sku,batches:number){
        const factory=this.plants.find(f=>f.site===site);
        if(!factory || !validBatch(sku,batches))return null;
        const recipe=recipes[format][sku];
        const lines=materialNames(recipe).map(name=>{
            const perBatch=recipe[name],price=materialPrices[name];
            const need=perBatch*batches,have=factory.materials?.[name]??0;
            const missing=Math.max(0,need-have);
            return {name,price,need,have,missing,cost:missing*price,available:Math.floor(have/perBatch)};
        });
        const total=lines.reduce((n,line)=>n+line.cost,0);
        if(!Number.isSafeInteger(total))return null;
        const available=Math.min(...lines.map(l=>l.available));
        const balance=this.cash-total;
        const issue=this.closed || this.gameOver?'已打烊，明早可采购':!total?'原料已齐备':
            balance<0?'首店现金还差 ¥'+(-balance):'';
        return {lines,total,balance,available,issue};
    }
    buyMaterials(site:number,sku:Sku,batches:number){
        const quote=this.recipeQuote(site,sku,batches);
        if(!quote || quote.issue)return false;
        const factory=this.plants.find(f=>f.site===site);
        const stock={...factory.materials};
        for(const line of quote.lines)stock[line.name]=line.have+line.missing;
        factory.materials=stock;
        factory.plan={sku,batches};
        this.rawSpending+=quote.total;
        return true;
    }
    private factoryCost(day:number){
        return this.plants.reduce((n,f)=>n+(f.day===day?factorySites[f.site].cost:0),0);
    }
    get factoryPayment(){return this.factoryCost(this.day);}
    factoryIssue(site:number){
        if(!Number.isInteger(site) || !factorySites[site])return '无效厂址';
        if(this.branch)return '请从首店办理';
        if(this.plants.some(f=>f.site===site))return '已在这里开办工厂';
        if(this.gameOver || this.stores.some(s=>s.closed || s.admitted))return '请在开门前办理';
        const q=this.enterprises;
        if(!q.remaining)return q.next?'名额已满，企业管理升到 '+(q.level+1)+' 级可开办':'企业名额已满';
        const gap=factorySites[site].cost+this.fixedFees-this.cash;
        return gap>0?'预留今日固定费用后还差 ¥'+gap:'';
    }
    openFactory(site:number){
        if(this.factoryIssue(site))return false;
        this.plants.push({site,day:this.day});
        return true;
    }
    get acquisitions():readonly Readonly<Acquisition>[] {return this.stores[0].deals;}
    get acquiredName(){
        return this.branch?this.acquisitions.find(d=>d.status===storeStops[this.storeIndex])?.name:undefined;
    }
    private acquisitionCost(day:number){
        return this.deals.reduce((n,d)=>n+(d.day===day?d.price:0),0);
    }
    get acquisitionPayment(){return this.acquisitionCost(this.day);}
    bidIssue(target:Target,price:number){
        if(this.branch || target.slot!==format)return '请从同类首店发起收购';
        if(this.gameOver || this.closed)return '请在下一天办理';
        if(this.deals.some(d=>d.name===target.name))return '该店已成交';
        if(!Number.isSafeInteger(price) || price<=0)return '报价无效';
        if(price>this.cash)return '首店现金还差 ¥'+(price-this.cash);
        return '';
    }
    offerRival(target:Target,price:number){
        this.agreedBid=undefined;
        if(this.bidIssue(target,price) || price<rivalTerms(target).minimum)return false;
        this.agreedBid={target,price,day:this.day};
        return true;
    }
    cancelBid(){this.agreedBid=undefined;}
    buyRival(target:Target,price:number){
        const offer=this.agreedBid;
        if(!offer || offer.target!==target || offer.price!==price || offer.day!==this.day || this.bidIssue(target,price))return false;
        this.cancelBid();
        const {name,slot,size,rate,pedestrians}=target;
        this.deals.push({name,slot,size,rate,pedestrians,price,day:this.day,status:'pending'});
        return true;
    }
    decideRival(name:string,keep:boolean){
        const d=this.deals.find(t=>t.name===name && t.status==='pending');
        if(!d || this.gameOver || this.closed)return false;
        if(!keep){d.status='closed';return true;}
        if(this.expansionIssue())return false;
        const store=this.addStore({mode:'rent',size:d.size,dailyRate:d.rate});
        d.status=store.storeIndex===1?'branch':'third';
        return true;
    }
    get investment() { return this.acquisitionPayment + this.factoryPayment + this.vehiclePayment + this.warehousePayment + this.sitePayment + this.renovation + (this.expansionDay === this.day ? expansionCost : 0); }
    get managed() { return this.manager; }
    get branch() { return this.firstDay > 1; }
    get stores(){return Array.from(this.pool.team);}
    get storeCount(){return this.thirdContract?3:this.branchDay?2:this.pool.team.size;}
    get storeIndex(){return this.branch?Math.max(1,this.stores.indexOf(this)):0;}
    get storeName(){return this.acquiredName??storeNames[this.storeIndex];}
    get enterprises(){
        const first=this.stores[0];
        const skill=first.skill('management');
        return {...skill,...enterpriseCapacity(skill.level,first.storeCount,first.plants.length)};
    }
    private fundingOn(day:number){
        return (this.branchDay===day && !this.deals.some(d=>d.status==='branch')?this.funding:0)
            +(this.thirdContract?.day===day && !this.deals.some(d=>d.status==='third')?branchFunding+siteTerms(this.thirdContract.site).upfront:0);
    }
    get branchPayment() { return this.fundingOn(this.day); }
    private get funding() { return branchFunding + siteTerms(this.branchSite ?? basicSite).upfront; }
    get wages() { return this.manager ? managerWage : this.staffed ? dailyWage : 0; }
    get payroll() { return this.wages + this.driverWages; }
    get cash() { return amount(this.openingCash + bankFlow(this.bank) - this.adPayment + this.revenue - this.spending - this.investment - this.branchPayment - this.payroll
        - this.homePayment - this.furnishingCost - this.carPayment - this.tuition - this.fares - (this.closed ? this.fixedFees : 0)); }
    get occupied() { return skus.reduce((sum, sku) => sum + this.stock[sku].backroom, 0); }
    get missed() { return skus.reduce((n, sku) => n + this.misses[sku], 0); }
    get missedGross() {
        return amount(skus.reduce((n, sku) => n + this.misses[sku] * (this.unitPrice(sku) - products[sku].cost), 0));
    }
    get admitted() { return this.sales.length + this.missed + this.visitors.size; }
    get nextId() { return this.admitted + 1; }

    // Shared by the shops in one save. A staffed day counts only once,
    // regardless of headcount, store switches or how often a receipt is opened.
    get workforce() {
        const team=Array.from(this.pool.team);
        const [first]=team;
        const count=team.filter(s=>s.wages>0).length + first.vehicles.filter(v=>v?.driver).length;
        const staffed=first.history.filter(r=>r.wages || r.driverWages || team.slice(1).some(s=>s.report(r.day)?.wages));
        // Historical days before housing retain their original 100% experience.
        const experience=lessonXP(first.lessons,'hr')+staffed.reduce((n,r)=>n+(r.homeIndex===undefined?100:homes[r.homeIndex].growth+(r.homeBonus??0)),0);
        const {level,next}=progress('hr',experience);
        const limit=[3,5,8][level-1];
        return {count,days:staffed.length,experience,level,limit,next,remaining:Math.max(0,limit-count)};
    }
    hiringIssue(role:'clerk'|'manager'|'driver',bay?:number) {
        if(this.closed || this.admitted || Array.from(this.pool.team).some(s=>s.closed || s.admitted)) return '请在开门前招聘';
        if(role==='manager') {
            if(this.branch) return '仅首店可聘店长';
            if(this.manager) return '店长已在岗';
            if(this.skill('management').level<2) return '管理 2 级可聘，最迟第 '+chainUnlock+' 天';
        } else if(role==='clerk') {
            if(this.wages) return this.managed?'店长已兼管理货':'理货员已在岗';
            if(this.day<3) return '第 3 天可聘理货员';
            if(this.expanded) return '整店扩容后不能聘理货员';
        } else {
            if(this.branch || !this.vehicles[bay]?.bought) return '请先购车并调入仓库';
            if(this.vehicles[bay].driver) return '司机已在岗';
        }
        const replace=role==='manager' && this.staffed;
        if(!replace && !this.workforce.remaining) return '员工名额已满';
        const cost=role==='manager'?managerWage-this.wages:role==='driver'?driverWage+this.fixedFees:dailyWage;
        if(this.cash<cost) return (role==='driver'?'预留场地费后':'')+'还差 ¥'+(cost-this.cash);
        return '';
    }

    get canManage() {
        return !this.branch && !this.branchDay && this.skill('management').level>=2 && !this.closed && !this.admitted;
    }

    setManager(enabled: boolean) {
        if (!this.canManage || enabled === this.manager || (enabled && this.hiringIssue('manager'))) return false;
        this.staffed = false;
        this.manager = enabled;
        return true;
    }

    expansionIssue(){
        if(this.branch)return '请从首店办理';
        if(this.stores.some(s=>s.closed || s.admitted))return '请在开门前办理';
        const quota=this.enterprises;
        if(!quota.remaining)return quota.next?'企业管理升到 '+(quota.level+1)+' 级可扩店':'企业名额已满';
        if(!this.manager)return '请先聘请店长';
        return '';
    }
    branchIssue(site: Site = basicSite){
        const issue=this.expansionIssue();
        if(issue)return issue;
        const gap=branchFunding+siteTerms(site).upfront+this.fixedFees-this.cash;
        return gap>0?'还差 ¥'+gap:'';
    }
    openBranch(site: Site = basicSite) {
        if (this.branchIssue(site)) return null;
        return this.addStore(site);
    }
    private addStore(site:Site){
        const branch = new ShopState(branchCash, this.day, this.site.baseVisitors ? {...site,baseVisitors:this.site.baseVisitors} : site);
        branch.pool = this.pool;
        this.pool.team.add(branch);
        if(!this.branchDay){
            this.branchSite = branch.site;
            this.branchDay = this.day;
        }else this.thirdContract={day:this.day,site:branch.site};
        return branch;
    }

    invest(option: Investment) {
        if (this.closed || this.day < 3 || this.admitted || this.expanded || this.wages) return false;
        if (option === 'shelves' && !this.customLayout && this.cash >= expansionCost) {
            this.expansionDay = this.day;
            if (this.layout) for (const f of this.layout.fixtures) {
                if (f.kind !== 'counter' && f.kind !== 'plant') f.level = 2;
            }
        }
        else if (option === 'clerk' && !this.hiringIssue('clerk')) this.staffed = true;
        else return false;
        return true;
    }

    cancelClerk() {
        if (!this.staffed || this.closed || this.admitted) return false;
        this.staffed = false;
        return true;
    }

    // Drink display changes keep the fixtures in place. Fill dedicated water racks first.
    shelfProduct(slot: Sku): Sku {
        return this.doubleWater && slot === 'cola' ? 'water' : slot;
    }

    get slots() {
        const n = this.slotCapacity;
        return this.layout ? capacities(this.layout) : { cola: n, chips: n, water: n, bread: n };
    }

    shelfCapacity(sku: Sku, alternate = false) {
        return capacityFor(sku, alternate ? !this.doubleWater : this.doubleWater, this.slots);
    }

    layoutShortage(layout: Layout) {
        const slots = capacities(layout);
        return Math.max(0, this.occupied - this.capacity + skus.reduce((sum, sku) =>
            sum + Math.max(0, this.stock[sku].shelf - capacityFor(sku, this.doubleWater, slots)), 0));
    }

    // Apply a validated floor plan and its quote together, returning surplus stock to storage.
    applyLayout(layout: Layout, cost: number) {
        const level = layout.flooring ?? 0;
        if (!Number.isInteger(level) || level > 2 || level < (this.layout?.flooring ?? 0)) return false;
        if (layout.size !== this.site.size || this.closed || this.admitted || !Number.isSafeInteger(cost) || cost < 0
            || (cost > 0 && cost > this.cash) || this.layoutShortage(layout)) return false;
        this.furniture = { ...layout, standard: undefined, fixtures: layout.fixtures.map(f => ({ ...f })) };
        this.renovation += cost;
        for (const sku of skus) {
            const stock = this.stock[sku];
            const returned = Math.max(0, stock.shelf - this.shelfCapacity(sku));
            stock.shelf -= returned;
            stock.backroom += returned;
        }
        return true;
    }

    rackChange(layout: Layout, index: number, to: Sku) {
        if (this.layout && layout !== this.layout) return null;
        const rack = layout.fixtures[index];
        if (this.closed || this.admitted || !rack || rack.stored || rack.kind === 'counter'
            || rack.kind === 'plant' || skus.indexOf(to) < 0) return null;
        const from = this.shelfProduct(rack.kind);
        if (from === to) return null;
        const capacity = levelCapacity[rack.level];
        // Identical products share stock. Other displays keep as much as they can hold.
        const returning = Math.max(0, this.stock[from].shelf + capacity - this.shelfCapacity(from));
        const loading = Math.min(capacity, this.stock[to].backroom);
        const shortage = Math.max(0, this.occupied + returning - loading - this.capacity);
        // Materialize the legacy water layout so the preview and the committed rack agree.
        const next:Layout = { ...layout, standard: !this.customLayout, fixtures: layout.fixtures.map((f, i) => ({
            ...f, kind: i === index ? to : f.kind === 'cola' ? this.shelfProduct('cola') : f.kind,
        })) };
        const before=stockAt(layout,index,this.onShelf(rack.kind),this.spreadStock);
        const after=stockAt(next,index,this.stock[to].shelf+loading,this.spreadStock);
        return { from, returning, loading, shortage, next, before, after };
    }

    changeRack(layout: Layout, index: number, to: Sku) {
        const change = this.rackChange(layout, index, to);
        if (!change || change.shortage) return false;
        const { from, returning, loading } = change;
        this.furniture = change.next;
        this.doubleWater = false;
        this.stock[from].shelf -= returning;
        this.stock[from].backroom += returning;
        this.stock[to].shelf += loading;
        this.stock[to].backroom -= loading;
        return true;
    }

    onShelf(slot: Sku, total = this.stock[this.shelfProduct(slot)].shelf) {
        return this.doubleWater && slot === 'cola' ? Math.max(0, total - this.slots.water)
            : Math.min(total, this.slots[slot]);
    }

    shelfChange() {
        const from: Drink = this.doubleWater ? 'water' : 'cola';
        const to: Drink = this.doubleWater ? 'cola' : 'water';
        const returning = this.onShelf('cola');
        const space = this.capacity - this.occupied;
        const shortage = Math.max(0, returning - space);
        const allowed = this.day > 1 && !this.closed && !this.admitted && !shortage && this.slots.cola > 0;
        return { from, to, returning, space, shortage, allowed };
    }

    changeShelf() {
        const { from, returning, allowed } = this.shelfChange();
        if (!allowed) return false;
        this.stock[from].shelf -= returning;
        this.stock[from].backroom += returning;
        this.doubleWater = !this.doubleWater;
        return true;
    }

    // Keep a separate drink inventory for the opposite layout. Start with the same
    // upper-shelf quantity, subject to the available replacement stock.
    private startReplay() {
        const { from, to, returning, shortage } = this.shelfChange();
        const other: Replay = {
            water: { ...this.stock.water, sold: 0 }, cola: { ...this.stock.cola, sold: 0 }, shortage,
        };
        this.replay = other;
        if (shortage) return;
        const moved = Math.min(returning, other[to].backroom);
        other[from].shelf -= returning;
        other[from].backroom += returning;
        other[to].shelf += moved;
        other[to].backroom -= moved;
    }

    private replayVisit(sku: Sku) {
        if (!this.replay || this.replay.shortage || (sku !== 'cola' && sku !== 'water')) return;
        const other = this.replay[sku];
        if (other.shelf > 0) {
            other.shelf--;
            other.sold++;
        }
    }

    // Live and alternate drink displays reach the threshold at different times.
    private clerkRound() {
        if (!this.wages || !this.admitted || this.closed) return;
        for (const sku of skus) {
            const stock = this.stock[sku];
            const count = this.restockLimit(sku);
            if (stock.shelf <= lowStock && count > 0) {
                stock.backroom -= count;
                stock.shelf += count;
                this.autoFills++;
                this.onAutoFill?.(sku, count);
            }
            if (!this.replay || this.replay.shortage || (sku !== 'cola' && sku !== 'water')) continue;
            const other = this.replay[sku];
            if (other.shelf > lowStock) continue;
            const moved = Math.min(other.backroom, this.shelfCapacity(sku, true) - other.shelf);
            other.backroom -= moved;
            other.shelf += moved;
        }
    }

    // Serialized immediately by the save writer. Cash, demand and margins are derived on load.
    snapshot(): ShopSnapshot {
        // The old single-visitor format implies that the last arrival is the unpaid one.
        const single = this.visitors.size === 1 && this.visitors.get(this.admitted);
        return {
            third:this.storeIndex===2?true:undefined,thirdContract:this.thirdContract,
            firstDay: this.firstDay, managed: this.manager, branchDay: this.branchDay,
            site: this.site, branchSite: this.branchSite, legacyRent: this.legacyRent,
            layout: this.layout, renovation: this.renovation,
            market:this.branch?undefined:this.pool.market?.map(e=>({...e})),
            lessons:this.branch?undefined:this.pool.lessons,
            promotions:this.promotions.length?this.promotions.map(p=>({...p})):undefined,
            campaigns:this.campaigns.length?this.campaigns.map(a=>({...a})):undefined,
            acquisitions:this.deals.length?this.deals.map(d=>({...d})):undefined,
            factories:this.plants.length?this.plants.map(copyFactory):undefined,
            materialPayment:this.rawSpending||undefined,
            bank:this.closed?undefined:this.bank,residence:this.residence, travel:this.travel,personal:this.personal.length?this.personal:undefined,
            parked: this.parked.length ? this.parked : undefined,
            warehouse: this.branch ? undefined : this.warehouse,
            booking:this.booking?{...this.booking,cart:{...this.booking.cart}}:undefined,
            delivery: this.delivery, costs: this.costs,
            stock: this.stock, misses: this.misses, visitor: single ? single.sku : null,
            pending: single ? single.pending : null,
            visitors: single || !this.visitors.size ? undefined : Array.from(this.visitors.values()),
            sales: this.sales, orders: this.orders, openingCash: this.openingCash,
            day: this.day, reports: this.reports, doubleWater: this.doubleWater, replay: this.replay,
            expansionDay: this.expansionDay, staffed: this.staffed, manualFills: this.manualFills, autoFills: this.autoFills,
        };
    }

    // The active snapshot comes first on disk. Rebuild the shared warehouse and
    // reservations in permanent store order, even if the player was in shop 3.
    static restorePair(active: ShopSnapshot, background?: ShopSnapshot, extra?:ShopSnapshot) {
        const records=[active,background,extra].filter(Boolean);
        const slot=(d:ShopSnapshot)=>d.third?2:(d.firstDay??1)>1?1:0;
        const ordered=records.slice().sort((a,b)=>slot(a)-slot(b));
        if(!active || (extra && !background) || ordered.some((d,i)=>slot(d)!==i))throw Error('门店进度不一致');
        const first=ShopState.restore(ordered[0]);
        if(first.branch || first.storeCount!==records.length)throw Error('门店进度不一致');
        const stores=[first,...ordered.slice(1).map(d=>ShopState.restore(d,first.pool))];
        const [state,other,additional]=records.map(d=>stores[slot(d)]);
        for(const store of stores){
            if(store!==first){
                const third=store.storeIndex===2;
                const site=third?first.thirdContract.site:first.branchSite;
                if(!store.branch || store.firstDay!==(third?first.thirdContract.day:first.branchDay))throw Error('门店进度不一致');
                if((!site && !store.legacyRent) || (site && (site.size!==store.site.size || site.mode!==store.site.mode || site.dailyRate!==store.site.dailyRate)))
                    throw Error('分店合同不匹配');
            }
            if(store!==state && (store.day!==state.day || store.closed!==state.closed || store.visitors.size ||
                (stores.length===2 && !first.deals.some(d=>d.status==='branch') && store.attraction===state.attraction && store.admitted!==state.admitted)))
                throw Error('门店进度不一致');
        }
        return {state,other,additional};
    }

    static restore(data: ShopSnapshot, shared?: StoragePool): ShopState {
        const count = (n: number) => Number.isSafeInteger(n) && n >= 0;
        const decimal = (n: number) => typeof n === "number" && Number.isSafeInteger(n * 10);
        // Goods already received keep the price agreed before later courses.
        const bulkCost=(sku:Sku,n:number,channel:Contract='wholesale',raised=false)=>
            [0,1,2].some(tier=>tier<shop.skill('purchasing').level && n===marketCost(negotiatedCost(sku,channel,tier),raised));
        const validCost=(sku:Sku,n:number)=>[false,true].some(raised=>{
            if(raised && (sku!=='chips' || !shop.pool.market?.some(e=>e.kind==='shortage')))return false;
            return n===marketCost(products[sku].cost,raised) || bulkCost(sku,n,'wholesale',raised) || bulkCost(sku,n,'trade',raised);
        });
        const validSale = (sale: Sale) => count(sale.id) && sale.id > 0 && skus.indexOf(sale.sku) >= 0
            && validCost(sale.sku, sale.cost) && sale.price===shop.unitPrice(sale.sku);
        const site = data.site === undefined ? { size: data.layout?.size ?? 0, mode: 'rent' as const } : data.site;
        const shop = new ShopState(data.openingCash, data.firstDay ?? 1, site);
        if (data.layout && data.layout.size !== site.size) throw Error('存档中的店铺面积不匹配');
        shop.legacyRent = data.site === undefined || data.legacyRent === true;
        if (data.branchSite) {
            siteTerms(data.branchSite);
            if (!data.branchDay) throw Error('无效的分店合同');
            shop.branchSite = Object.freeze({ ...data.branchSite });
        }
        if (shared) { shop.pool=shared;shared.team.add(shop); }
        if(data.market!==undefined){
            if(shared || shop.branch || !Array.isArray(data.market))throw Error('市场记录无效');
            const history:MarketEvent[]=[];
            for(const e of data.market){
                if(!e || !count(e.start) || e.start<8 || e.start%7!==1 || e.start>data.day
                    || (history.length && e.start!==history[history.length-1].start+7)
                    || availableStories(history).indexOf(e.kind)<0)throw Error('市场事件无效');
                history.push({kind:e.kind,start:e.start});
            }
            shop.pool.market=history;
        }
        if(data.lessons!==undefined){
            if(shared || shop.branch || !Array.isArray(data.lessons) || data.lessons.length>data.day ||
                data.lessons.some((l,i)=>!l || courseIds.indexOf(l.course)<0 || !count(l.day) ||
                    l.day<=(data.lessons[i-1]?.day??0) || l.day>data.day || !count(l.xp) || l.xp<140 || l.xp>550 || l.xp%10!==0 || l.fee!==tuition ||
                    !count(l.start) || l.start<390 || l.start+classMinutes+rideMinutes>=1200))
                throw Error('培训记录无效');
            shop.pool.lessons=data.lessons.map(l=>({...l}));
        }
        const unlocked=(day:number)=>enterpriseLevel(shop.lessons,day).level>=2;
        shop.manager = data.managed ?? false;
        shop.branchDay = data.branchDay ?? 0;
        if(data.third!==undefined && (data.third!==true || !shared || shop.storeIndex!==2))throw Error('三店编号无效');
        if(data.thirdContract!==undefined){
            const t=data.thirdContract;
            if(!t || !shop.branchDay || !count(t.day) || t.day<shop.branchDay || t.day>data.day ||
                enterpriseLevel(shop.lessons,t.day).level<3)throw Error('三店合同无效');
            siteTerms(t.site);
            shop.thirdContract={day:t.day,site:Object.freeze({...t.site})};
        }
        if (!count(shop.firstDay) || shop.firstDay < 1 || shop.firstDay > data.day
            || (shop.branch && !unlocked(shop.firstDay)) || typeof shop.manager !== 'boolean'
            || (shop.manager && (shop.branch || !unlocked(data.day) || data.staffed))
            || !count(shop.branchDay) || (shop.branchDay && (!shop.manager || !unlocked(shop.branchDay)
                || shop.branchDay > data.day))) throw Error('无效的门店记录');
        if (!decimal(data.openingCash) || !count(data.day) || data.day < 1
            || !Array.isArray(data.sales) || !Array.isArray(data.orders) || !Array.isArray(data.reports)
            || (data.reports.length !== data.day - shop.firstDay && data.reports.length !== data.day - shop.firstDay + 1)
            || (data.visitor !== null && skus.indexOf(data.visitor) < 0)) throw Error('无效的营业记录');
        shop.dayNumber = data.day;
        const validPurchase=(day:number)=>count(day) && day>=1 && day<=data.day;
        if(data.promotions!==undefined){
            if(!Array.isArray(data.promotions))throw Error('促销排期无效');
            let next=shop.firstDay;
            for(const p of data.promotions){
                if(!validPromotion(p) || !count(p.start) || p.start<next || p.start>shop.day+1)
                    throw Error('促销排期无效');
                next=p.start+p.days;
                shop.promotions.push({...p});
            }
        }
        const adPayments=new Map<number,number>();
        if(data.campaigns!==undefined){
            if(!Array.isArray(data.campaigns))throw Error('广告排期无效');
            let next=shop.firstDay;
            for(const ad of data.campaigns){
                if(!ad || !validAd(ad.channel,ad.budget,ad.days) || !validPurchase(ad.booked) || ad.booked<next ||
                    (ad.start!==ad.booked && ad.start!==ad.booked+1))throw Error('广告排期无效');
                next=ad.start+ad.days;
                shop.campaigns.push({...ad});
                adPayments.set(ad.booked,ad.budget*ad.days);
            }
        }
        if(data.acquisitions!==undefined){
            const deals=data.acquisitions;
            if(shared || shop.branch || !Array.isArray(deals))throw Error('收购档案无效');
            for(const d of deals){
                if(!d || typeof d.name!=='string' || !d.name || d.slot!==format || !validPurchase(d.day)
                    || !count(d.rate) || !d.rate || !count(d.size) || !rates[d.size] || !count(d.pedestrians)
                    || !count(d.price) || d.price<rivalTerms(d).minimum || shop.deals.some(a=>a.name===d.name))
                    throw Error('收购记录无效');
                if(d.status==='branch' || d.status==='third'){
                    const third=d.status==='third';
                    const site=third?shop.thirdContract?.site:shop.branchSite;
                    if(!site || site.size!==d.size || site.dailyRate!==d.rate ||
                        d.day>(third?shop.thirdContract.day:shop.branchDay) || shop.deals.some(a=>a.status===d.status))
                        throw Error('收购门店合同无效');
                }else if(d.status!=='closed' && d.status!=='pending')throw Error('收购状态无效');
                shop.deals.push({...d});
            }
        }
        if(data.factories!==undefined){
            const records=data.factories;
            if(shared || shop.branch || !Array.isArray(records) || records.length>factorySites.length ||
                records.some(f=>!f || !count(f.site) || !factorySites[f.site] || !validPurchase(f.day)) ||
                new Set(records.map(f=>f.site)).size!==records.length)throw Error('厂址记录无效');
            // Check capacity on every opening date, even if a later level-up would mask an overrun.
            const openings=[...records.map(f=>f.day),shop.branchDay,shop.thirdContract?.day].filter(Boolean).sort((a,b)=>a-b);
            if(openings.some((day,i)=>i+2>enterpriseLevel(shop.lessons,day).level))throw Error('企业名额超限');
            const allowed=new Set<Material>();
            for(const sku of skus)for(const k of materialNames(recipes[format][sku]))allowed.add(k);
            for(const f of records){
                if(f.plan!==undefined && (!f.plan || !validBatch(f.plan.sku,f.plan.batches)))throw Error('生产计划无效');
                const m=f.materials;
                if(m!==undefined && (!m || typeof m!=='object' || Array.isArray(m) ||
                    materialNames(m).some(k=>!allowed.has(k) || !count(m[k]) || !m[k])))throw Error('原料库存无效');
            }
            shop.plants=records.map(copyFactory);
        }
        if(data.materialPayment!==undefined){
            if(!shop.plants.length || !count(data.materialPayment))throw Error('原料采购金额无效');
            shop.rawSpending=data.materialPayment;
        }
        if(data.personal!==undefined){
            const cars=data.personal;
            if(shared || shop.branch || !Array.isArray(cars) || cars.length>personalModels.length ||
                cars.some(c=>!c || !count(c.model) || !personalModels[c.model] || !validPurchase(c.bought)) ||
                new Set(cars.map(c=>c.model)).size!==cars.length)throw Error('私家车记录无效');
            shop.personal=cars.map(c=>({model:c.model,bought:c.bought}));
        }
        if(!shared && shop.todayLesson && !data.travel?.trips?.some(t=>t.to==='school' && t.depart+rideMinutes===shop.todayLesson.start))
            throw Error('缺少到校记录');
        if(data.travel!==undefined) {
            const t=data.travel;
            if(!t || shared || shop.branch || (isStoreStop(t.origin) && storeStops.indexOf(t.origin)>=shop.storeCount) || !validPlace(t.origin) || !Array.isArray(t.trips)
                || t.trips.length>29)throw Error('出行记录无效');
            shop.startRoute(t.origin);
            for(const leg of t.trips){
                if(!leg || (leg.car!==undefined && !shop.personal.some(c=>c.model===leg.car)) || !validPlace(leg.to) || leg.to===shop.location || !Number.isFinite(leg.depart)
                    || leg.depart<shop.arrival || (isStoreStop(leg.to) && storeStops.indexOf(leg.to)>=shop.storeCount)
                    || (leg.depart===1200 ? leg.to!==(data.residence?.index??0) : leg.depart+rideMinutes>1200))
                    throw Error('出行时间或地点无效');
                shop.travel.trips.push({...leg});
            }
            const finished=data.reports.length===data.day;
            if((finished && shop.location!==(data.residence?.index??0)) || (!finished && shop.arrival>=1200))
                throw Error('返家记录无效');
        }
        if(data.residence!==undefined) {
            const h=data.residence;
            if(shared || shop.branch || !h || !count(h.index) || !homes[h.index] ||
                !Array.isArray(h.bought) || h.bought.length!==homes.length ||
                h.bought.some(day=>!count(day) || day>data.day)) throw Error('住宅记录无效');
            const items=h.items===undefined?[]:h.items;
            if(!Array.isArray(items) || items.length>itemIds.length || items.some(p=>!p ||
                itemIds.indexOf(p.id)<0 || !count(p.day) || !p.day || p.day>data.day ||
                (p.spot!==-1 && homeSpots(p.id).indexOf(p.spot)<0)) ||
                new Set(items.map(p=>p.id)).size!==items.length)throw Error('家具记录无效');
            const placed=items.filter(p=>p.spot>=0);
            if(new Set(placed.map(p=>p.spot)).size!==placed.length)throw Error('家具位置重叠');
            shop.residence={index:h.index,bought:h.bought.slice(),items:items.map(p=>({...p}))};
            if(shop.usedArea>shop.home.space)throw Error('家具超出住宅面积');
        }
        if(data.parked!==undefined) {
            if(shared || shop.branch || !Array.isArray(data.parked) || data.parked.some(v=>!v || !count(v.model)
                || !vehicleTypes[v.model] || !validPurchase(v.bought))) throw Error('无效的闲置车辆');
            shop.parked=data.parked.map(v=>({model:v.model,bought:v.bought}));
        }
        if (data.warehouse !== undefined) {
            const w = data.warehouse;
            if (shared || shop.branch || !w || !Number.isInteger(w.size) || !warehouseTypes[w.size]
                || (w.mode!=='rent' && w.mode!=='buy') || !count(w.since) || !w.since || w.since>data.day
                || skus.some(k=>!Array.isArray(w.stock?.[k]) || w.stock[k].some(c=>!validCost(k,c))))
                throw Error('无效的仓库记录');
            shop.pool.warehouse={...w,stock:{cola:w.stock.cola.slice(),chips:w.stock.chips.slice(),
                water:w.stock.water.slice(),bread:w.stock.bread.slice()}};
            if (shop.warehouseFree<0) throw Error('城市仓库超容');
            if(w.targets!==undefined) {
                if(!Array.isArray(w.targets) || (w.targets.length!==2 && !(shop.thirdContract && w.targets.length===3)) || !w.targets.every(validTargets))
                    throw Error('目标库存无效');
                shop.warehouse.targets=w.targets.map(row=>row.slice());
            }
            if(w.vehicles!==undefined) {
                if(!Array.isArray(w.vehicles) || w.vehicles.length!==shop.warehouseType.parking)
                    throw Error('车位记录无效');
                for(const car of w.vehicles) {
                    if(car===null) continue;
                    if(!car || !validPlan(car,shop.storeCount)) throw Error('车辆路线无效');
                    if(car.bought===undefined ? car.driver!==undefined :
                        !validPurchase(car.bought) || typeof car.driver!=='boolean' || (!car.driver && car.run))
                        throw Error('购车或司机记录无效');
                    const r=car.run;
                    if(!r) continue;
                    if(!count(r.day) || r.day<w.since || r.day>data.day || !count(r.trips)
                        || !count(r.back) || r.back<car.start || r.back>Math.min(car.start+480,1200)
                        || typeof r.repeat!=='boolean' || !Array.isArray(r.reasons) || r.reasons.some(s=>typeof s!=='string')
                        || !Array.isArray(r.stops) || r.stops.length>r.trips*car.route.length)
                        throw Error('配送记录无效');
                    let previous=car.start;
                    for(const stop of r.stops) {
                        if(!count(stop.eta) || stop.eta<=previous || stop.eta>r.back || !count(stop.units)
                            || stop.units<1 || stop.units>shop.capacity || car.route.indexOf(stop.store)<0
                            || !validTargets(stop.counts) || stop.counts.reduce((sum,n)=>sum+n,0)!==stop.units
                            || skus.reduce((total,k,i)=>total+stop.counts[i]*volume(k),0)>vehicleTypes[car.model].capacity)
                            throw Error('配送站点无效');
                        previous=stop.eta;
                        if(stop.cargo===undefined) continue;
                        if(r.day!==data.day || !stop.cargo || Object.keys(stop.cargo).some(k=>skus.indexOf(k as Sku)<0)
                            || skus.some(k=>stop.cargo[k]!==undefined && (!Array.isArray(stop.cargo[k])
                                || stop.cargo[k].some(c=>!validCost(k,c))))
                            || skus.some((k,i)=>(stop.cargo[k]?.length??0)!==stop.counts[i]))
                            throw Error('在途商品无效');
                    }
                }
                // Retire old rentals without purchasing on the player's behalf.
                // Only cargo already deducted from the depot must finish its journey.
                shop.warehouse.vehicles=w.vehicles.map(car=>{
                    if(!car || (!car.bought && !(car.run?.day===data.day && car.run.stops.some(s=>s.cargo)))) return null;
                    const copy:Vehicle=JSON.parse(JSON.stringify(car));
                    if(!copy.bought) copy.run.repeat=false;
                    return copy;
                });
            }
        }
        shop.renovation = data.renovation ?? 0;
        if (!count(shop.renovation) || (shop.renovation && !data.layout)) throw Error('无效的装修支出');
        if (data.layout) {
            const level = data.layout.flooring ?? 0;
            if (!Number.isInteger(level) || level < 0 || level > 2) throw Error('地板等级无效');
            shop.furniture = { ...data.layout, fixtures: data.layout.fixtures.map(f => ({ ...f })) };
        }
        shop.expansionDay = data.expansionDay ?? 0;
        shop.staffed = data.staffed ?? false;
        shop.manualFills = data.manualFills ?? 0;
        shop.autoFills = data.autoFills ?? 0;
        if (![shop.expansionDay, shop.manualFills, shop.autoFills].every(count)
            || (shop.expanded && (shop.expansionDay < 3 || shop.expansionDay > shop.day))
            || typeof shop.staffed !== 'boolean' || (shop.staffed && (shop.day < 3 || shop.expanded))
            || (!shop.wages && shop.autoFills)) throw Error('无效的升级或补货记录');
        if (data.doubleWater !== undefined && (typeof data.doubleWater !== 'boolean'
            || (data.day === 1 && data.doubleWater))) throw Error('无效的货架布局');
        shop.doubleWater = data.doubleWater === true;
        for (const report of data.reports) {
            if (report.day !== shop.reports.length + shop.firstDay || !Array.isArray(report.items)
                || (report.branchPayment ?? 0) !== shop.fundingOn(report.day)
                || (report.homeIndex!==undefined && (!count(report.homeIndex) || !homes[report.homeIndex] || shop.branch))
                || (report.tuition??0)!==(shop.branch?0:shop.lessons.find(l=>l.day===report.day)?.fee??0)
                || !count(report.carPayment??0) || (report.carPayment??0)!==shop.personal.reduce((n,c)=>n+(c.bought===report.day?personalModels[c.model].price:0),0)
                || !count(report.fares??0) || (report.fares??0)%taxiFare!==0 || (report.fares??0)>29*taxiFare
                || (report.returnedAt!==undefined && (shop.branch || (report.returnedAt!==1200 && report.returnedAt!==1230)))
                || (shop.branch && !!report.fares)
                || (report.day===shop.day && ((report.fares??0)!==shop.fares ||
                    (shop.travel && report.returnedAt!==Math.max(1200,shop.arrival))))
                || !count(report.furnishingCost??0) || [0,dailyLiving,dailyLiving-fridgeSaving].indexOf(report.livingCost??0)<0
                || !count(report.homeBonus??0) || (report.homeBonus??0)>25 || (report.homeBonus??0)%5!==0
                || (report.television!==undefined && typeof report.television!=='boolean')
                || (report.day===shop.day && ((report.furnishingCost??0)!==shop.furnishingCost ||
                    (report.homeBonus??0)!==shop.homeBonus || (report.livingCost!==undefined && report.livingCost!==shop.livingCost)))
                || !count(report.homePayment ?? 0) || !count(report.homeRent ?? 0)
                || ((report.homeRent??0)>0 && homes[report.homeIndex]?.rent!==report.homeRent)
                || (report.day===shop.day && ((report.homePayment ?? 0)!==shop.homePayment
                    || (report.homeRent ?? 0)!==shop.homeRent
                    || (report.homeIndex!==undefined && report.homeIndex!==shop.homeIndex)))
                || !count(report.warehouseFee ?? 0) || !count(report.vehicleFee ?? 0)
                || (report.transport!==undefined && typeof report.transport!=='string')
                || report.rent !== shop.siteRent+(report.warehouseFee ?? 0)+(report.vehicleFee ?? 0)
                || !count(report.driverWages ?? 0) || !count(report.vehiclePayment ?? 0)
                || !count(report.materialPayment??0) || (report.materialPayment??0)>report.spending
                || (report.materialPayment && !shop.plants.some(f=>f.day<=report.day))
                || (report.day===shop.day && (report.materialPayment??0)!==shop.rawSpending)
                || (report.adPayment??0)!==(adPayments.get(report.day)??0)
                || (report.acquisitionPayment??0)!==shop.acquisitionCost(report.day)
                || (report.factoryPayment??0)!==shop.factoryCost(report.day)
                || (report.vehiclePayment ?? 0)+(report.factoryPayment??0)+(report.acquisitionPayment??0)>(report.investment ?? 0)
                || (report.day===shop.day && (report.rent!==shop.siteRent+shop.warehouseFee+(report.vehicleFee ?? 0)
                    || (report.driverWages ?? 0)!==shop.driverWages || (report.vehiclePayment ?? 0)!==shop.vehiclePayment))
                || (report.managed && (shop.branch || report.wages !== managerWage))
                || report.items.length !== skus.length || report.items.some((item, i) =>
                    item.sku !== skus[i] || ![item.sold, item.missed].every(count)
                    || (item.unitPrice??products[item.sku].price)!==sellingPrice(item.sku,shop.promotion(report.day))
                    || item.revenue!==amount(item.sold*(item.unitPrice??products[item.sku].price)) || !decimal(item.cost) || item.cost < 0)
                || ![report.sold, report.missed, report.rent].every(count) || !decimal(report.spending) || report.spending<0
                || report.revenue!==amount(report.items.reduce((n,line)=>n+line.revenue,0))
                || ![report.profit, report.gross, report.cost].every(decimal) || report.cost < 0
                || ![report.openingCash, report.closingCash].every(decimal)
                || (report.inventory !== undefined && skus.some(sku => !count(report.inventory[sku])))
                || (report.inventoryCost !== undefined && skus.some(sku =>
                    !decimal(report.inventoryCost[sku]) || report.inventoryCost[sku] < 0))
                || ![report.wages ?? 0, report.investment ?? 0, report.manualFills ?? 0, report.autoFills ?? 0].every(count)
                || [products.cola.capacity, expandedCapacity].indexOf(report.slotCapacity ?? products.cola.capacity) < 0
                || (report.capacities && skus.some(sku => !count(report.capacities[sku])))
                || report.profit !== amount(report.gross - report.rent - (report.adPayment??0) - (report.wages ?? 0) - (report.driverWages ?? 0))
                || report.closingCash !== amount(report.openingCash + bankFlow(report.bank) - (report.adPayment??0) + report.revenue - report.spending - report.rent
                    - (report.carPayment??0) - (report.tuition??0) - (report.fares??0) - (report.homePayment ?? 0) - (report.homeRent ?? 0) - (report.furnishingCost??0) - (report.livingCost??0)
                    - (report.investment ?? 0) - (report.wages ?? 0) - (report.driverWages ?? 0) - (report.branchPayment ?? 0)))
                throw Error('无效的打烊小票');
            const alt = report.comparison;
            if (alt !== undefined && (!alt || typeof alt.doubleWater !== 'boolean' || !count(alt.shortage)
                || (alt.costs !== undefined && ![alt.costs.water, alt.costs.cola].every(decimal))
                || report.items.some(({ sku, sold, missed }) => (sku === 'cola' || sku === 'water')
                    && (!count(alt[sku]) || alt[sku] > sold + missed)))) throw Error('无效的对照小票');
            shop.reports.push(report);
        }
        for (const sku of skus) {
            const { shelf, backroom } = data.stock[sku];
            if (!count(shelf) || shelf > shop.shelfCapacity(sku) || !count(backroom) || !count(data.misses[sku]))
                throw Error('无效的库存或漏单');
            shop.stock[sku] = { shelf, backroom };
            const costs = data.costs?.[sku];
            if (costs !== undefined) {
                if (!Array.isArray(costs) || costs.length !== shelf + backroom || costs.some(n => !validCost(sku, n)))
                    throw Error('无效的库存进价');
                shop.costs[sku] = costs.slice();
            }
            shop.demand[sku] = shop.misses[sku] = data.misses[sku];
        }
        if (shop.freeBackroom < 0 || (shop.closed && shop.incoming)) throw Error('后仓超容');
        for (const order of data.orders) {
            if (!Array.isArray(order.lines) || !order.lines.length || !count(order.units) || !decimal(order.total) || order.total<0
                || !count(order.spaceAfter) || !decimal(order.cashAfter) || order.cashAfter<0
                || (order.toWarehouse !== undefined && (order.toWarehouse!==true || !order.wholesale))
                || (order.channel !== undefined && (!order.wholesale || (order.channel !== 'wholesale' && order.channel !== 'trade')))
                || (order.channel === 'trade' && order.units < shop.tradeMinimum)
                || (order.byManager && (!shop.manager || order.wholesale))
                || (order.wholesale && (shop.day % 7 !== 1 || shop.day === 1 || shop.orders.length))
                || order.lines.some(line => skus.indexOf(line.sku) < 0 || !count(line.count) || !line.count
                    || (order.wholesale ? !bulkCost(line.sku,line.cost,order.channel,shop.shortage(line.sku,shop.day-1)) || line.count % caseSize : line.cost !== shop.purchaseCost(line.sku)))
                || order.units !== order.lines.reduce((n, line) => n + line.count, 0)
                || order.total !== amount(order.lines.reduce((n, line) => n + line.count * line.cost, 0)))
                throw Error('无效的进货记录');
            shop.orders.push(order);
        }
        const ids = new Set<number>();
        for (const sale of data.sales) {
            if (!validSale(sale) || ids.has(sale.id)) throw Error('无效的销售记录');
            ids.add(sale.id);
            shop.sales.push(sale);
            shop.demand[sale.sku]++;
        }
        const visitors = data.visitor ? [{ id: shop.nextId, sku: data.visitor, pending: data.pending }]
            : data.visitors ?? [];
        if (!Array.isArray(visitors) || (data.visitor && data.visitors) || (!data.visitor && data.pending !== null)
            || (shop.closed && visitors.length)) throw Error('顾客与流水不符');
        for (const { id, sku, pending } of visitors) {
            if (!count(id) || !id || ids.has(id) || skus.indexOf(sku) < 0 || (pending !== null
                && (!validSale(pending) || pending.sku !== sku || pending.id !== id)))
                throw Error('顾客与流水不符');
            ids.add(id);
            shop.visitors.set(id, { id, sku, pending });
            shop.demand[sku]++;
        }
        for (const id of ids) if (id > shop.admitted) throw Error('顾客编号无效');
        const paidMaterials=shop.history.reduce((n,r)=>n+(r.materialPayment??0),shop.closed?0:shop.rawSpending);
        if(!Number.isSafeInteger(paidMaterials) || paidMaterials!==shop.materialValue)throw Error('原料账目不一致');
        // A closed day already has its bank entry in the receipt. Never apply it twice.
        let soldValue=0;
        const replayBank=(day:number,entry?:BankEntry)=>{
            if(shop.gameOver || (!entry && shop.debt && day>shop.debt.due))throw Error('缺少还款记录');
            shop.bank=undefined;
            if(!entry)return;
            shop.recordBank(entry,day);
            if(entry.sold!==undefined)soldValue+=homes[entry.sold].price;
        };
        for(const r of shop.history)replayBank(r.day,r.bank);
        if(!shop.closed)replayBank(shop.day,data.bank);
        else if(data.bank)throw Error('重复的银行流水');
        if((shop.debt?.collateral!==undefined && !shop.ownsHome(shop.debt.collateral)) ||
            (shop.gameOver && homes.some((_,i)=>shop.ownsHome(i))) || (soldValue && !shop.residence))throw Error('抵押记录无效');
        const bills=new Map<number,number>();
        for(const p of shop.homeItems)bills.set(p.day,(bills.get(p.day)??0)+furnishings[p.id].price);
        if(shop.history.some(r=>(r.furnishingCost??0)!==(bills.get(r.day)??0)))throw Error('家具账目不一致');
        if(shop.residence) {
            const paid=shop.residence.bought.reduce((total,day,i)=>day && shop.report(day)?total+homes[i].price:total,0);
            if(paid+soldValue!==shop.history.reduce((total,r)=>total+(r.homePayment??0),0)) throw Error('购房记录不一致');
        }
        const replay = data.replay;
        if (replay !== undefined) {
            const drinks: Drink[] = ['water', 'cola'];
            if (!replay || !count(replay.shortage) || drinks.some(sku => {
                const line = replay[sku];
                return !line || ![line.sold, line.shelf, line.backroom].every(count)
                    || line.sold > shop.demand[sku] || (!replay.shortage && line.shelf > shop.shelfCapacity(sku, true));
            })) throw Error('无效的换架复盘');
            shop.replay = replay;
        }
        if(data.booking!==undefined){
            const b=data.booking;
            // Cash and free space can change between the phone call and Sunday settlement.
            if(!b || data.delivery!=null || !count(b.day) || b.day<shop.firstDay || b.day>shop.day ||
                Math.ceil(b.day/7)!==Math.ceil(shop.day/7) || (b.channel!=='wholesale' && b.channel!=='trade') ||
                typeof b.toWarehouse!=='boolean' || (b.toWarehouse && !shop.warehouse) ||
                !b.cart || typeof b.cart!=='object' || Array.isArray(b.cart) ||
                Object.keys(b.cart).some(k=>skus.indexOf(k as Sku)<0 || !count(b.cart[k]) || b.cart[k]%caseSize))
                throw Error('无效的电话预约');
            const units=skus.reduce((n,k)=>n+(b.cart[k]??0),0);
            const used=skus.reduce((n,k)=>n+(b.cart[k]??0)*volume(k),0);
            if(!units || (b.channel==='trade' && units<shop.tradeMinimum) ||
                (b.toWarehouse?used>shop.warehouseType.capacity:units>shop.capacity))throw Error('无效的预约数量');
            shop.booking={...b,cart:{...b.cart}};
        }
        if (data.delivery != null) {
            const cart: Cart = {};
            for (const line of data.delivery.lines) cart[line.sku] = line.count;
            const saved = data.delivery;
            if (!shop.placeWholesale(cart,saved.channel,saved.toWarehouse) || saved.wholesale !== true || saved.units !== shop.delivery.units
                || saved.total !== shop.delivery.total || !count(saved.spaceAfter)
                || (saved.toWarehouse ? saved.toWarehouse!==true || saved.spaceAfter>shop.warehouseType.capacity
                    : saved.spaceAfter!==shop.delivery.spaceAfter)
                || saved.cashAfter !== shop.delivery.cashAfter || saved.lines.length !== shop.delivery.lines.length
                || saved.lines.some((line, i) => line.sku !== shop.delivery.lines[i].sku || line.cost !== shop.delivery.lines[i].cost))
                throw Error('无效的待配送订单');
        }
        return shop;
    }

    closeDay(): DayReport | null {
        if (this.closed) return this.report(this.day);
        if (this.gameOver || this.visitors.size || this.incoming) return null;
        const items = skus.map(sku => {
            const sales = this.sales.filter(sale => sale.sku === sku);
            return {
                sku, sold: sales.length, missed: this.misses[sku],
                ...(this.promotion()?.sku===sku?{unitPrice:this.unitPrice(sku)}:{}),
                revenue: amount(sales.reduce((sum, sale) => sum + sale.price, 0)),
                cost: amount(sales.reduce((sum, sale) => sum + sale.cost, 0)),
            };
        });
        this.returnHome();
        const report: DayReport = {
            ...(this.rawSpending?{materialPayment:this.rawSpending}:{}),
            ...(this.adPayment?{adPayment:this.adPayment}:{}),
            ...(this.acquisitionPayment?{acquisitionPayment:this.acquisitionPayment}:{}),
            ...(this.factoryPayment?{factoryPayment:this.factoryPayment}:{}),
            ...(this.bank?{bank:this.bank}:{}),
            ...(this.tuition?{tuition:this.tuition}:{}),
            ...(this.travel?{fares:this.fares,returnedAt:Math.max(1200,this.arrival)}:{}),
            day: this.day, items, sold: this.sales.length, missed: this.missed,
            revenue: this.revenue, cost: this.cost, gross: this.gross,
            television:this.television,
            ...(!this.branch ? {homeIndex:this.homeIndex,homePayment:this.homePayment,homeRent:this.homeRent,
                carPayment:this.carPayment,furnishingCost:this.furnishingCost,livingCost:this.livingCost,homeBonus:this.homeBonus} : {}),
            warehouseFee: this.warehouseFee, vehiclePayment:this.vehiclePayment, driverWages:this.driverWages,
            transport:this.transportSummary(), spending: this.spending, rent: this.rent, profit: amount(this.gross - this.rent - this.payroll - this.adPayment),
            slotCapacity: this.slotCapacity, investment: this.investment, wages: this.wages,
            managed: this.manager, branchPayment: this.branchPayment,
            manualFills: this.manualFills, autoFills: this.autoFills,
            openingCash: this.openingCash, closingCash: amount(this.cash - this.fixedFees),
        };
        if (this.layout) report.capacities = this.slots;
        if (this.day % 7 === 0) {
            report.inventory = {} as Record<Sku, number>;
            report.inventoryCost = {} as Record<Sku, number>;
            for (const sku of skus) {
                report.inventory[sku] = this.stock[sku].shelf + this.stock[sku].backroom
                    + (this.branch ? 0 : this.warehouse?.stock[sku].length ?? 0);
                report.inventoryCost[sku] = amount(this.stockValue(sku)+(this.branch ? 0 : this.warehouseValue(sku)));
            }
        }
        if (this.replay) {
            const { water, cola, shortage } = this.replay;
            report.comparison = { doubleWater: this.doubleWater, water: water.sold, cola: cola.sold, shortage };
            if (this.costs.water || this.costs.cola) {
                const fifo = (sku: Drink, sold: number) => {
                    const costs = this.sales.filter(s => s.sku === sku).map(s => s.cost).concat(this.costs[sku] || []);
                    return this.costs[sku] ? amount(costs.slice(0, sold).reduce((n, c) => n + c, 0)) : sold * products[sku].cost;
                };
                report.comparison.costs = { water: fifo('water', water.sold), cola: fifo('cola', cola.sold) };
            }
        }
        this.reports.push(report);
        // The closed receipt includes all daily fees. Only now commit stock space and Monday payment.
        const b=this.booking;
        if(b && this.day%7===0)this.placeWholesale(b.cart,b.channel,b.toWarehouse);
        return report;
    }

    get canStartTomorrow() {
        const delivery = this.scheduled;
        return !this.gameOver && this.closed && (!delivery || ((delivery.toWarehouse || delivery.units + this.occupied <= this.capacity)
            && delivery.total <= this.cash - this.nextWage));
    }

    nextDay(): boolean {
        if (!this.canStartTomorrow) return false;
        const delivery = this.scheduled;
        this.openingCash = this.cash;
        this.bank=undefined;
        this.renovation = 0;
        if(this.day%7===0)this.booking=undefined;
        this.dayNumber++;
        if(this.travel)this.travel={origin:this.homeIndex,trips:[]};
        if(!this.branch && this.warehouse?.vehicles) {
            this.warehouse.vehicles=this.vehicles.map(v=>v?.bought?v:null);
        }
        this.replay = undefined;
        this.sales.length = 0;
        this.orders.length = 0;
        this.rawSpending=0;
        this.manualFills = this.autoFills = 0;
        if (this.staffed && this.openingCash < dailyWage + this.driverWages) this.staffed = false;
        if (delivery) {
            if (delivery.toWarehouse) this.pool.reserved-=this.orderVolume(delivery);
            this.receive(delivery);
            this.scheduled = null;
        }
        for (const sku of skus) {
            this.demand[sku] = 0;
            this.misses[sku] = 0;
        }
        this.collectLoan();
        return true;
    }

    week(end: number) {
        const last = this.report(end);
        if (!Number.isInteger(end) || end < 7 || end % 7 !== 0 || !last) return null;
        const days = this.history.slice(Math.max(0, end - 6 - this.firstDay), end + 1 - this.firstDay);
        const sum = (f: (r: DayReport) => number) => amount(days.reduce((n, r) => n + f(r), 0));
        const items = skus.map((sku, i) => {
            const missed = sum(r => r.items[i].missed);
            return { sku, sold: sum(r => r.items[i].sold), missed, left: last.inventory?.[sku],
                capital: last.inventoryCost?.[sku], missedGross: sum(r=>r.items[i].missed*((r.items[i].unitPrice??products[sku].price)-products[sku].cost)) };
        });
        return {
            number: end / 7, sold: sum(r => r.sold), missed: sum(r => r.missed),
            revenue: sum(r => r.revenue), gross: sum(r => r.gross), spending: sum(r => r.spending),
            rent: sum(r => r.rent), wages: sum(r => (r.wages || 0)+(r.driverWages || 0)), investment: sum(r => r.investment || 0),
            advertising:sum(r=>r.adPayment??0),fares:sum(r=>r.fares??0),tuition:sum(r=>r.tuition??0),
            housing:sum(r=>(r.homePayment??0)+(r.homeRent??0)),
            household:sum(r=>(r.carPayment??0)+(r.livingCost??0)+(r.furnishingCost??0)),
            profit: sum(r => r.profit), cash: last.closingCash,
            branchPayment: sum(r => r.branchPayment || 0), start: days[0].day,
            items, missedGross: items.reduce((n, item) => n + item.missedGross, 0),
            left: last.inventory && items.reduce((n, item) => n + item.left, 0),
            capital: last.inventoryCost && amount(items.reduce((n, item) => n + item.capital, 0)),
        };
    }

    get nextWage() { return this.driverWages + (this.manager ? managerWage : this.staffed && this.cash >= dailyWage + this.driverWages ? dailyWage : 0); }

    get nextMonday(){return Math.ceil(this.day/7)*7+1;}
    get supplyBooking(){
        const b=this.booking;
        if(!b)return undefined;
        const {order,error}=this.wholesaleQuote(b.cart,b.channel,b.toWarehouse,true);
        return {order,error,arrival:this.nextMonday,failed:this.closed && this.day%7===0};
    }
    bookSupply(cart:Cart,channel:Contract,toWarehouse=false){
        if(typeof toWarehouse!=='boolean' || !this.stores[0].hasPlaced('phone') || this.booking || this.scheduled || this.stores[0].gameOver)return false;
        if(this.closed && this.day%7===0)return this.placeWholesale(cart,channel,toWarehouse);
        if(this.wholesaleQuote(cart,channel,toWarehouse,true).error)return false;
        this.booking={day:this.day,cart:{...cart},channel,toWarehouse};
        return true;
    }
    cancelBooking(){
        if(!this.booking)return false;
        this.booking=undefined;
        return true;
    }

    wholesaleQuote(cart: Cart, channel: Contract = 'wholesale', toWarehouse = false, advance=false) {
        const { order, error } = this.price(cart, true, channel, toWarehouse,advance);
        const retail = order.lines.reduce((n, l) => n + l.count * this.purchaseCost(l.sku), 0);
        return { order, retail, error };
    }

    private orderVolume(order:Purchase) {
        return order.lines.reduce((sum,l)=>sum+l.count*volume(l.sku),0);
    }

    placeWholesale(cart: Cart, channel: Contract = 'wholesale', toWarehouse = false) {
        const { order, error } = this.wholesaleQuote(cart,channel,toWarehouse);
        if (error) return false;
        if (toWarehouse) this.pool.reserved+=this.orderVolume(order);
        this.booking=undefined;
        this.scheduled = order;
        return true;
    }

    cancelWholesale() {
        if (!this.scheduled) return false;
        if (this.scheduled.toWarehouse) this.pool.reserved-=this.orderVolume(this.scheduled);
        this.scheduled = null;
        return true;
    }

    quote(cart: Cart) { return this.price(cart, false); }

    private price(cart: Cart, wholesale: boolean, channel: Contract = 'wholesale', toWarehouse = false, advance=false) {
        const lines = skus.map(sku => ({ sku, count: cart[sku] ?? 0, cost: wholesale ? this.contractCost(sku,channel) : this.purchaseCost(sku) }));
        const invalid = Object.keys(cart).some(key => skus.indexOf(key as Sku) < 0)
            || lines.some(line => !Number.isSafeInteger(line.count) || line.count < 0);
        const units = lines.reduce((sum, line) => sum + line.count, 0);
        const total = amount(lines.reduce((sum, line) => sum + line.count * line.cost, 0));
        const cashAfter = amount(this.cash - total - (wholesale ? this.nextWage : 0));
        const spaceAfter = toWarehouse ? this.warehouseFree-lines.reduce((n,l)=>n+l.count*volume(l.sku),0)
            : this.freeBackroom - units;
        const order: Purchase = {
            ...(wholesale ? { wholesale: true, channel } : {}),
            ...(toWarehouse ? {toWarehouse:true} : {}),
            lines: lines.filter(line => line.count > 0), units, total, cashAfter, spaceAfter,
        };
        const error = toWarehouse && !this.warehouse ? '请先租用或购买仓库'
            : wholesale && channel !== 'trade' && channel !== 'wholesale' ? '无效的供货渠道'
            : wholesale && !advance && (!this.closed || this.day % 7) ? '仅周日打烊后可订货'
            : wholesale && this.scheduled ? '已有待配送订单' : !wholesale && this.closed ? '今日已打烊'
            : invalid ? '进货数量无效' : !units ? '请选择进货数量'
            : wholesale && lines.some(line => line.count % caseSize) ? '请按整箱订货'
            : wholesale && channel === 'trade' && units < this.tradeMinimum ? '贸易订单满 '+this.tradeMinimum+' 件起订，还差 '+(this.tradeMinimum-units)+' 件'
            : spaceAfter < 0 && cashAfter < 0 ? '仓位和现金都不足'
            : toWarehouse && spaceAfter<0 ? '仓库容量还差 '+(-spaceAfter)
            : spaceAfter < 0 ? '仓位不足，请减少 ' + (-spaceAfter) + ' 件'
            : cashAfter < 0 ? '现金不足，还差 ¥' + (-cashAfter) : '';
        return { order, error };
    }

    purchase(cart: Cart): boolean {
        return this.buy(cart, false);
    }

    private buy(cart: Cart, byManager: boolean) {
        // Revalidate the entire basket before changing any SKU or cash.
        const { order, error } = this.quote(cart);
        if (error) return false;
        const other = this.replay;
        if (other && !other.shortage) {
            const used = other.water.backroom + other.cola.backroom + this.stock.bread.backroom + this.stock.chips.backroom;
            other.shortage = Math.max(0, used + order.units - this.capacity);
            for (const { sku, count } of order.lines) {
                if (sku === 'water' || sku === 'cola') other[sku].backroom += count;
            }
        }
        this.receive(byManager ? { ...order, byManager } : order);
        this.clerkRound();
        return true;
    }

    private receive(order: Purchase) {
        for (const { sku, count, cost } of order.lines) {
            if (order.toWarehouse) {
                this.warehouse.stock[sku].push(...Array(count).fill(cost));
                continue;
            }
            const stock = this.stock[sku];
            if (cost!==products[sku].cost && !this.costs[sku]) {
                this.costs[sku] = Array(stock.shelf + stock.backroom).fill(products[sku].cost);
            }
            if (this.costs[sku]) this.costs[sku].push(...Array(count).fill(cost));
            stock.backroom += count;
        }
        this.orders.push(order);
    }

    arrive(sku: Sku): number {
        if (this.closed) throw new Error('今日已打烊');
        const id = this.nextId;
        if (!format && this.day > 1 && !this.admitted) this.startReplay();
        this.visitors.set(id, { id, sku, pending: null });
        this.demand[sku]++;
        const stock = this.stock[sku];
        if (this.manager && this.shelfCapacity(sku) && stock.shelf + stock.backroom <= lowStock) {
            const count = Math.min(6, this.freeBackroom, Math.floor(Math.round((this.cash - this.fixedFees)*10) / Math.round(this.purchaseCost(sku)*10)));
            if (count > 0) this.buy({ [sku]: count }, true);
        }
        this.clerkRound();
        return id;
    }

    // A late opening turns elapsed arrivals into misses without taking shelf stock.
    missBeforeOpening(sku:Sku) {
        if(this.closed)throw Error('今日已打烊');
        this.misses[sku]++;
        this.demand[sku]++;
    }

    // A background visit uses the same sales, FIFO, restocking and missed-sale logic as the shop floor.
    serve(sku: Sku) {
        const id = this.arrive(sku);
        if (this.pick(id, sku)) this.pay(id);
        else this.miss(id, sku);
    }

    get refillable(){
        return this.closed ? 0 : skus.reduce((n,k)=>n+this.restockLimit(k),0);
    }

    restockAll(){
        let moved=0;
        for(const k of skus){
            const count=this.restockLimit(k);
            if(count>0 && this.restock(k,count))moved+=count;
        }
        return moved;
    }

    restockLimit(sku: Sku): number {
        const { shelf, backroom } = this.stock[sku];
        return Math.min(this.shelfCapacity(sku) - shelf, backroom);
    }

    restock(sku: Sku, count: number): boolean {
        if (this.closed || !Number.isInteger(count) || count < 1 || count > this.restockLimit(sku)) return false;
        this.stock[sku].backroom -= count;
        this.stock[sku].shelf += count;
        this.manualFills++;
        if (this.replay && !this.replay.shortage && (sku === 'water' || sku === 'cola')) {
            const other = this.replay[sku];
            const moved = Math.min(count, other.backroom, this.shelfCapacity(sku, true) - other.shelf);
            other.shelf += moved;
            other.backroom -= moved;
        }
        return true;
    }

    miss(id: number, sku: Sku): boolean {
        const visitor = this.visitors.get(id);
        if (visitor?.sku !== sku || visitor.pending || this.stock[sku].shelf > 0) return false;
        this.replayVisit(sku);
        this.misses[sku]++;
        this.visitors.delete(id);
        this.clerkRound();
        return true;
    }

    pick(id: number, sku: Sku): boolean {
        const visitor = this.visitors.get(id);
        if (visitor?.sku !== sku || visitor.pending || this.stock[sku].shelf <= 0) return false;
        const price = this.unitPrice(sku);
        const cost = this.costs[sku]?.shift() ?? products[sku].cost;
        this.replayVisit(sku);
        this.stock[sku].shelf--;
        visitor.pending = { id, sku, price, cost };
        return true;
    }

    pay(id: number): boolean {
        const pending = this.visitors.get(id)?.pending;
        if (!pending) return false;
        this.sales.push(pending);
        this.visitors.delete(id);
        this.clerkRound();
        return true;
    }
}

export function chainTotals(...shops: ShopState[]) {
    const sum = (value: (shop: ShopState) => number) => amount(shops.reduce((n, s) => n + value(s), 0));
    // Only eliminate the cash transfer when both sides are included in the same statement.
    const internalTransfer = shops.some(s=>s.branchPayment)?branchCash*shops.filter(s=>s.branch && !s.acquiredName && s.firstDay===s.day).length:0;
    return {
        cash: sum(s => s.cash), revenue: sum(s => s.revenue), gross: sum(s => s.gross),
        sold: sum(s => s.ledger.length), missed: sum(s => s.missed), wages: sum(s => s.payroll),
        rent: sum(s => s.rent), spending: sum(s => s.spending),
        advertising:sum(s=>s.adPayment),profit: sum(s => s.gross - s.rent - s.payroll - s.adPayment),
        investment: sum(s => s.investment + s.branchPayment) - internalTransfer,
        inventory: sum(s => s.materialValue + s.inTransitValue + skus.reduce((n, sku) => n + s.stockValue(sku) + (s.branch ? 0 : s.warehouseValue(sku)), 0)),
    };
}


// Personal holdings and shared facilities belong to the first store, even when
// a branch is active. Only purchased assets and outstanding principal count.
export function assetStatement(active:ShopState){
    const stores=active.stores, first=stores[0], loan=first.loan;
    const {cash,inventory}=chainTotals(...stores);
    const locations=stores.map(s=>({
        name:s.storeName, cash:s.cash, mode:s.site.mode, value:siteTerms(s.site).upfront,
        stock:amount(skus.reduce((n,k)=>n+s.stockValue(k),0)), transit:s.inTransitValue,
    }));
    const warehouseStock=amount(skus.reduce((n,k)=>n+first.warehouseValue(k),0));
    const residences=homes.map((h,i)=>({...h,index:i,mortgaged:loan?.collateral===i}))
        .filter(h=>first.ownsHome(h.index));
    const cars=first.personalCars.map((c,i)=>({...personalModels[c.model],garaged:i<first.home.garage}));
    const trucks=vehicleTypes.map((v,i)=>({
        name:v.name, price:v.price, parked:first.parkedCount(i),
        assigned:first.vehicles.filter(t=>t?.bought && t.model===i).length,
    })).filter(v=>v.parked+v.assigned>0);
    const housing=residences.reduce((n,h)=>n+h.price,0);
    const sites=locations.reduce((n,s)=>n+s.value,0);
    const factories=first.factories;
    const plants=factories.reduce((n,f)=>n+f.cost,0);
    const warehouse=first.warehouse?.mode==='buy'?first.warehouseType.price:0;
    const vehicles=cars.reduce((n,c)=>n+c.price,0)+trucks.reduce((n,t)=>n+t.price*(t.parked+t.assigned),0);
    const total=amount(cash+inventory+housing+sites+plants+warehouse+vehicles);
    const debt=loan?loan.principal*loan.remaining:0;
    return {cash,inventory,housing,sites,plants,warehouse,vehicles,total,debt,net:amount(total-debt),
        loan,locations,warehouseStock,materials:first.materialValue,residences,cars,trucks,factories};
}
