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
export const wholesaleCost = (sku: Sku) => products[sku].cost * 8 / 10;
export const amount = (n: number) => Math.round(n * 10) / 10;
export const weekday = (day: number) => '周' + '一二三四五六日'[(day - 1) % 7];

export interface Purchase {
    readonly byManager?: boolean;
    readonly wholesale?: boolean;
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
export type Site = Readonly<{ size: number; mode: Tenure }>;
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
    const rate = rates[site.size];
    return {
        upfront: site.mode === 'rent' ? 0 : rate[site.mode],
        rent: site.mode === 'buy' ? 0 : site.mode === 'build' ? rate.rent / 2 : rate.rent,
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

export interface DayReport {
    managed?: boolean;
    branchPayment?: number;
    slotCapacity?: number;
    capacities?: Capacities;
    investment?: number;
    wages?: number;
    manualFills?: number;
    autoFills?: number;
    comparison?: { doubleWater: boolean; water: number; cola: number; shortage: number; costs?: Record<Drink, number> };
    inventory?: Record<Sku, number>;
    inventoryCost?: Record<Sku, number>;
    day: number;
    items: { sku: Sku; sold: number; missed: number; revenue: number; cost: number }[];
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
            const gain = amount(sold * products[sku].price - cost);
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
    site?: Site;
    branchSite?: Site;
    legacyRent?: boolean;
    layout?: Layout;
    renovation?: number;
    firstDay?: number;
    branchDay?: number;
    managed?: boolean;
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
    private legacyRent = false;
    private furniture?: Layout;
    private renovation = 0;
    get layout() { return this.furniture; }
    get attraction() { return (this.layout?.flooring ?? 0) * 10; }
    readonly stock = {} as Record<Sku, { shelf: number; backroom: number }>;
    readonly misses = {} as Record<Sku, number>;
    readonly demand = {} as Record<Sku, number>;
    private readonly visitors = new Map<number, Basket>();
    private readonly sales: Sale[] = [];
    private readonly orders: Purchase[] = [];
    private scheduled: Purchase | null = null;
    // Only mixed-price SKUs need a FIFO ledger. Shelf transfers leave total stock unchanged.
    private readonly costs: Partial<Record<Sku, number[]>> = {};
    private openingCash: number;
    private dayNumber = 1;
    private doubleWater = false;
    private expansionDay = 0;
    private staffed = false;
    private manager = false;
    private branchDay = 0;
    manualFills = 0;
    autoFills = 0;
    onAutoFill?: (sku: Sku, count: number) => void;
    private replay?: Replay;
    private readonly reports: DayReport[] = [];
    readonly capacity = 100;

    readonly firstDay: number;
    constructor(openingCash = initialCash, firstDay = 1, site: Site = basicSite) {
        siteTerms(site);
        this.site = Object.freeze({ size: site.size, mode: site.mode });
        this.dayNumber = this.firstDay = firstDay;
        this.openingCash = openingCash;
        for (const sku of skus) {
            this.stock[sku] = { shelf: products[sku].capacity, backroom: initialReserve };
            this.demand[sku] = 0;
            this.misses[sku] = 0;
        }
    }

    get ledger(): readonly Sale[] { return this.sales; }
    get revenue() { return this.sales.reduce((sum, sale) => sum + sale.price, 0); }
    get cost() { return amount(this.sales.reduce((sum, sale) => sum + sale.cost, 0)); }
    get gross() { return amount(this.revenue - this.cost); }
    get delivery() { return this.scheduled; }
    nextCost(sku: Sku) { return this.costs[sku]?.[0] ?? products[sku].cost; }
    stockValue(sku: Sku) {
        const stock = this.stock[sku];
        return this.costs[sku] ? amount(this.costs[sku].reduce((n, cost) => n + cost, 0))
            : (stock.shelf + stock.backroom) * products[sku].cost;
    }
    get purchases(): readonly Purchase[] { return this.orders; }
    get spending() { return this.orders.reduce((sum, order) => sum + order.total, 0); }
    get day() { return this.dayNumber; }
    get history(): readonly DayReport[] { return this.reports; }
    report(day: number) { return this.reports[day - this.firstDay]; }
    get closed() { return !!this.report(this.day); }
    get expanded() { return this.expansionDay > 0; }
    get slotCapacity() { return this.expanded ? expandedCapacity : products.cola.capacity; }
    get rent() { return this.legacyRent ? dailyRent : siteTerms(this.site).rent; }
    get sitePayment() { return this.day === 1 ? siteTerms(this.site).upfront : 0; }
    get investment() { return this.sitePayment + this.renovation + (this.expansionDay === this.day ? expansionCost : 0); }
    get managed() { return this.manager; }
    get branch() { return this.firstDay > 1; }
    get branchPayment() { return this.branchDay === this.day ? this.funding : 0; }
    private get funding() { return branchFunding + siteTerms(this.branchSite ?? basicSite).upfront; }
    get wages() { return this.manager ? managerWage : this.staffed ? dailyWage : 0; }
    get cash() { return this.openingCash + this.revenue - this.spending - this.investment - this.branchPayment - this.wages - (this.closed ? this.rent : 0); }
    get occupied() { return skus.reduce((sum, sku) => sum + this.stock[sku].backroom, 0); }
    get missed() { return skus.reduce((n, sku) => n + this.misses[sku], 0); }
    get missedGross() {
        return skus.reduce((n, sku) => n + this.misses[sku] * (products[sku].price - products[sku].cost), 0);
    }
    get admitted() { return this.sales.length + this.missed + this.visitors.size; }
    get nextId() { return this.admitted + 1; }

    get canManage() {
        return !this.branch && !this.branchDay && this.day >= chainUnlock && !this.closed && !this.admitted;
    }

    setManager(enabled: boolean) {
        if (!this.canManage || enabled === this.manager || (enabled && this.cash + this.wages < managerWage)) return false;
        this.staffed = false;
        this.manager = enabled;
        return true;
    }

    openBranch(site: Site = basicSite) {
        if (!this.canManage || !this.manager || this.cash < branchFunding + siteTerms(site).upfront + this.rent) return null;
        const branch = new ShopState(branchCash, this.day, site);
        this.branchSite = branch.site;
        this.branchDay = this.day;
        return branch;
    }

    invest(option: Investment) {
        if (this.closed || this.day < 3 || this.admitted || this.expanded || this.wages) return false;
        if (option === 'shelves' && !this.layout && this.cash >= expansionCost) this.expansionDay = this.day;
        else if (option === 'clerk' && this.cash >= dailyWage) this.staffed = true;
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
        this.furniture = { ...layout, fixtures: layout.fixtures.map(f => ({ ...f })) };
        this.renovation += cost;
        for (const sku of skus) {
            const stock = this.stock[sku];
            const returned = Math.max(0, stock.shelf - this.shelfCapacity(sku));
            stock.shelf -= returned;
            stock.backroom += returned;
        }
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
            firstDay: this.firstDay, managed: this.manager, branchDay: this.branchDay,
            site: this.site, branchSite: this.branchSite, legacyRent: this.legacyRent,
            layout: this.layout, renovation: this.renovation,
            delivery: this.scheduled, costs: this.costs,
            stock: this.stock, misses: this.misses, visitor: single ? single.sku : null,
            pending: single ? single.pending : null,
            visitors: single || !this.visitors.size ? undefined : Array.from(this.visitors.values()),
            sales: this.sales, orders: this.orders, openingCash: this.openingCash,
            day: this.day, reports: this.reports, doubleWater: this.doubleWater, replay: this.replay,
            expansionDay: this.expansionDay, staffed: this.staffed, manualFills: this.manualFills, autoFills: this.autoFills,
        };
    }

    static restorePair(active: ShopSnapshot, background?: ShopSnapshot) {
        const state = ShopState.restore(active);
        const other = background && ShopState.restore(background);
        const first = state.branch ? other : state;
        const branch = state.branch ? state : other;
        if (first && branch && !first.branchSite && !branch.legacyRent) throw Error('缺少分店合同');
        if (first?.branchSite && (!branch || first.branchSite.size !== branch.site.size
            || first.branchSite.mode !== branch.site.mode)) throw Error('分店合同不匹配');
        if (!first || first.branch || (branch ? !branch.branch || first.branchDay !== branch.firstDay : !!first.branchDay)
            || (other && (other.day !== state.day || other.closed !== state.closed
                || (other.attraction === state.attraction && other.admitted !== state.admitted) || other.visitors.size))) throw Error('门店进度不一致');
        return { state, other };
    }

    static restore(data: ShopSnapshot): ShopState {
        const count = (n: number) => Number.isSafeInteger(n) && n >= 0;
        const decimal = (n: number) => Number.isSafeInteger(n * 10);
        const validCost = (sku: Sku, n: number) => n === products[sku].cost || n === wholesaleCost(sku);
        const validSale = (sale: Sale) => count(sale.id) && sale.id > 0 && skus.indexOf(sale.sku) >= 0
            && validCost(sale.sku, sale.cost) && count(sale.price);
        const site = data.site === undefined ? { size: data.layout?.size ?? 0, mode: 'rent' as const } : data.site;
        const shop = new ShopState(data.openingCash, data.firstDay ?? 1, site);
        if (data.layout && data.layout.size !== site.size) throw Error('存档中的店铺面积不匹配');
        shop.legacyRent = data.site === undefined || data.legacyRent === true;
        if (data.branchSite) {
            siteTerms(data.branchSite);
            if (!data.branchDay) throw Error('无效的分店合同');
            shop.branchSite = Object.freeze({ ...data.branchSite });
        }
        shop.manager = data.managed ?? false;
        shop.branchDay = data.branchDay ?? 0;
        if (!count(shop.firstDay) || shop.firstDay < 1 || shop.firstDay > data.day
            || (shop.branch && shop.firstDay < chainUnlock) || typeof shop.manager !== 'boolean'
            || (shop.manager && (shop.branch || data.day < chainUnlock || data.staffed))
            || !count(shop.branchDay) || (shop.branchDay && (!shop.manager || shop.branchDay < chainUnlock
                || shop.branchDay > data.day))) throw Error('无效的门店记录');
        if (!Number.isSafeInteger(data.openingCash) || !count(data.day) || data.day < 1
            || !Array.isArray(data.sales) || !Array.isArray(data.orders) || !Array.isArray(data.reports)
            || (data.reports.length !== data.day - shop.firstDay && data.reports.length !== data.day - shop.firstDay + 1)
            || (data.visitor !== null && skus.indexOf(data.visitor) < 0)) throw Error('无效的营业记录');
        shop.dayNumber = data.day;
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
                || (report.branchPayment ?? 0) !== (report.day === shop.branchDay ? shop.funding : 0)
                || report.rent !== shop.rent
                || (report.managed && (shop.branch || report.wages !== managerWage))
                || report.items.length !== skus.length || report.items.some((item, i) =>
                    item.sku !== skus[i] || ![item.sold, item.missed, item.revenue].every(count) || !decimal(item.cost) || item.cost < 0)
                || ![report.sold, report.missed, report.revenue, report.rent, report.spending].every(count)
                || ![report.profit, report.gross, report.cost].every(decimal) || report.cost < 0
                || ![report.openingCash, report.closingCash].every(Number.isSafeInteger)
                || (report.inventory !== undefined && skus.some(sku => !count(report.inventory[sku])))
                || (report.inventoryCost !== undefined && skus.some(sku =>
                    !decimal(report.inventoryCost[sku]) || report.inventoryCost[sku] < 0))
                || ![report.wages ?? 0, report.investment ?? 0, report.manualFills ?? 0, report.autoFills ?? 0].every(count)
                || [products.cola.capacity, expandedCapacity].indexOf(report.slotCapacity ?? products.cola.capacity) < 0
                || (report.capacities && skus.some(sku => !count(report.capacities[sku])))
                || report.profit !== amount(report.gross - report.rent - (report.wages ?? 0))
                || report.closingCash !== report.openingCash + report.revenue - report.spending - report.rent
                    - (report.investment ?? 0) - (report.wages ?? 0) - (report.branchPayment ?? 0))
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
        if (shop.occupied > shop.capacity) throw Error('后仓超容');
        for (const order of data.orders) {
            if (!Array.isArray(order.lines) || !order.lines.length || !count(order.units) || !count(order.total)
                || !count(order.spaceAfter) || !count(order.cashAfter)
                || (order.byManager && (!shop.manager || order.wholesale))
                || (order.wholesale && (shop.day % 7 !== 1 || shop.day === 1 || shop.orders.length))
                || order.lines.some(line => skus.indexOf(line.sku) < 0 || !count(line.count) || !line.count
                    || (order.wholesale ? line.cost !== wholesaleCost(line.sku) || line.count % caseSize : line.cost !== products[line.sku].cost))
                || order.units !== order.lines.reduce((n, line) => n + line.count, 0)
                || order.total !== order.lines.reduce((n, line) => n + line.count * line.cost, 0))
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
        if (data.delivery != null) {
            const cart: Cart = {};
            for (const line of data.delivery.lines) cart[line.sku] = line.count;
            const saved = data.delivery;
            if (!shop.placeWholesale(cart) || saved.wholesale !== true || saved.units !== shop.delivery.units
                || saved.total !== shop.delivery.total || saved.spaceAfter !== shop.delivery.spaceAfter
                || saved.cashAfter !== shop.delivery.cashAfter || saved.lines.length !== shop.delivery.lines.length
                || saved.lines.some((line, i) => line.sku !== shop.delivery.lines[i].sku || line.cost !== wholesaleCost(line.sku)))
                throw Error('无效的待配送订单');
        }
        return shop;
    }

    closeDay(): DayReport | null {
        if (this.closed) return this.report(this.day);
        if (this.visitors.size) return null;
        const items = skus.map(sku => {
            const sales = this.sales.filter(sale => sale.sku === sku);
            return {
                sku, sold: sales.length, missed: this.misses[sku],
                revenue: sales.reduce((sum, sale) => sum + sale.price, 0),
                cost: amount(sales.reduce((sum, sale) => sum + sale.cost, 0)),
            };
        });
        const report: DayReport = {
            day: this.day, items, sold: this.sales.length, missed: this.missed,
            revenue: this.revenue, cost: this.cost, gross: this.gross,
            spending: this.spending, rent: this.rent, profit: amount(this.gross - this.rent - this.wages),
            slotCapacity: this.slotCapacity, investment: this.investment, wages: this.wages,
            managed: this.manager, branchPayment: this.branchPayment,
            manualFills: this.manualFills, autoFills: this.autoFills,
            openingCash: this.openingCash, closingCash: this.cash - this.rent,
        };
        if (this.layout) report.capacities = this.slots;
        if (this.day % 7 === 0) {
            report.inventory = {} as Record<Sku, number>;
            report.inventoryCost = {} as Record<Sku, number>;
            for (const sku of skus) {
                report.inventory[sku] = this.stock[sku].shelf + this.stock[sku].backroom;
                report.inventoryCost[sku] = this.stockValue(sku);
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
        return report;
    }

    nextDay(): boolean {
        if (!this.closed) return false;
        const delivery = this.scheduled;
        if (delivery && (delivery.units + this.occupied > this.capacity || delivery.total > this.cash - this.nextWage)) return false;
        this.openingCash = this.cash;
        this.renovation = 0;
        this.dayNumber++;
        this.replay = undefined;
        this.sales.length = 0;
        this.orders.length = 0;
        this.manualFills = this.autoFills = 0;
        if (this.staffed && this.openingCash < dailyWage) this.staffed = false;
        if (delivery) {
            this.receive(delivery);
            this.scheduled = null;
        }
        for (const sku of skus) {
            this.demand[sku] = 0;
            this.misses[sku] = 0;
        }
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
                capital: last.inventoryCost?.[sku], missedGross: missed * (products[sku].price - products[sku].cost) };
        });
        return {
            number: end / 7, sold: sum(r => r.sold), missed: sum(r => r.missed),
            revenue: sum(r => r.revenue), gross: sum(r => r.gross), spending: sum(r => r.spending),
            rent: sum(r => r.rent), wages: sum(r => r.wages || 0), investment: sum(r => r.investment || 0),
            profit: sum(r => r.profit), cash: last.closingCash,
            branchPayment: sum(r => r.branchPayment || 0), start: days[0].day,
            items, missedGross: items.reduce((n, item) => n + item.missedGross, 0),
            left: last.inventory && items.reduce((n, item) => n + item.left, 0),
            capital: last.inventoryCost && amount(items.reduce((n, item) => n + item.capital, 0)),
        };
    }

    get nextWage() { return this.manager ? managerWage : this.staffed && this.cash >= dailyWage ? dailyWage : 0; }

    wholesaleQuote(cart: Cart) {
        const { order, error } = this.price(cart, true);
        const retail = order.lines.reduce((n, l) => n + l.count * products[l.sku].cost, 0);
        return { order, retail, error };
    }

    placeWholesale(cart: Cart) {
        const { order, error } = this.wholesaleQuote(cart);
        if (error) return false;
        this.scheduled = order;
        return true;
    }

    cancelWholesale() {
        if (!this.scheduled) return false;
        this.scheduled = null;
        return true;
    }

    quote(cart: Cart) { return this.price(cart, false); }

    private price(cart: Cart, wholesale: boolean) {
        const lines = skus.map(sku => ({ sku, count: cart[sku] ?? 0, cost: wholesale ? wholesaleCost(sku) : products[sku].cost }));
        const invalid = Object.keys(cart).some(key => skus.indexOf(key as Sku) < 0)
            || lines.some(line => !Number.isSafeInteger(line.count) || line.count < 0);
        const units = lines.reduce((sum, line) => sum + line.count, 0);
        const total = lines.reduce((sum, line) => sum + line.count * line.cost, 0);
        const cashAfter = this.cash - total - (wholesale ? this.nextWage : 0);
        const spaceAfter = this.capacity - this.occupied - units;
        const order: Purchase = {
            ...(wholesale ? { wholesale: true } : {}),
            lines: lines.filter(line => line.count > 0), units, total, cashAfter, spaceAfter,
        };
        const error = wholesale && (!this.closed || this.day % 7) ? '仅周日打烊后可订货'
            : wholesale && this.scheduled ? '已有待配送订单' : !wholesale && this.closed ? '今日已打烊'
            : invalid ? '进货数量无效' : !units ? '请选择进货数量'
            : wholesale && lines.some(line => line.count % caseSize) ? '请按整箱订货'
            : spaceAfter < 0 && cashAfter < 0 ? '仓位和现金都不足'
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
            const stock = this.stock[sku];
            if (order.wholesale && !this.costs[sku]) {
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
            const count = Math.min(6, this.capacity - this.occupied, Math.floor((this.cash - this.rent) / products[sku].cost));
            if (count > 0) this.buy({ [sku]: count }, true);
        }
        this.clerkRound();
        return id;
    }

    // A background visit uses the same sales, FIFO, restocking and missed-sale logic as the shop floor.
    serve(sku: Sku) {
        const id = this.arrive(sku);
        if (this.pick(id, sku)) this.pay(id);
        else this.miss(id, sku);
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
        const { price } = products[sku];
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
    const internalTransfer = shops.some(s => s.branch) && shops.some(s => s.branchPayment) ? branchCash : 0;
    return {
        cash: sum(s => s.cash), revenue: sum(s => s.revenue), gross: sum(s => s.gross),
        sold: sum(s => s.ledger.length), missed: sum(s => s.missed), wages: sum(s => s.wages),
        rent: sum(s => s.rent), spending: sum(s => s.spending),
        profit: sum(s => s.gross - s.rent - s.wages),
        investment: sum(s => s.investment + s.branchPayment) - internalTransfer,
        inventory: sum(s => skus.reduce((n, sku) => n + s.stockValue(sku), 0)),
    };
}
