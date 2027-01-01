import type { Cart, Contract, ShopSnapshot, ShopState, Sku } from './ShopState';
import type { Point } from './ShopLayout';

export type Stage = 'enter' | 'choose' | 'wait' | 'pick' | 'carry' | 'queue' | 'checkout' | 'pay' | 'miss' | 'exit';
export type Facing = 'left' | 'right' | 'up' | 'down';

export interface Visit {
    x?: number;
    path?: Point[];
    desk?: number;
    id: number;
    stage: Stage;
    sku: Sku;
    elapsed: number;
    seconds: number;
    fromY: number;
    toY: number;
    facing: Facing;
}

type LegacyVisit = Omit<Visit, 'id' | 'stage'> & { stage: Stage | 'gap' };
export type Progress = {
    catalog?: number;
    marketShare?: number;
    marketShares?:number[];
    suspended?: boolean;
    weekend?: boolean;
    shop: ShopSnapshot;
    other?: ShopSnapshot;
    extra?: ShopSnapshot;
    extraArrivals?: number[];
    minutes: number;
    paused: boolean;
    speed?: number;
    continuous?: boolean;
    otherArrivals?: number[];
    preparing: boolean;
    // The shop schedule stays at 08:00 until the player leaves home.
    waking?: boolean;
} & (LegacyVisit | { visits: Visit[]; arrivals: number[] });

function inLine(v: Visit) {
    return v.stage === 'queue' || v.stage === 'checkout' || v.stage === 'pay';
}

// Validate the animation and the ledger together. A paid or departing shopper has no basket.
export function checkVisit(p: Progress, limit = 60): Visit[] {
    const { shop } = p;
    const completed = shop.sales.length + Object.keys(shop.misses).reduce((sum, sku) => sum + shop.misses[sku], 0);
    const baskets = shop.visitors ?? (shop.visitor ? [{
        id: completed + 1, sku: shop.visitor, pending: shop.pending,
    }] : []);
    const admitted = completed + baskets.length;
    const visits: Visit[] = 'visits' in p ? p.visits : p.stage === 'gap' ? [] : [{
        id: admitted, stage: p.stage, sku: p.sku, facing: p.facing,
        fromY: p.fromY, toY: p.toY, elapsed: p.elapsed, seconds: p.seconds,
    }];
    if (p.waking!==undefined && (typeof p.waking!=='boolean' || (p.waking && (!p.preparing || admitted>0))))
        throw Error('无效的起床进度');
    if (typeof p.paused !== 'boolean' || typeof p.preparing !== 'boolean' || !Array.isArray(visits)
        || ('visits' in p && !Array.isArray(p.arrivals)) || (p.preparing && visits.length)
        || visits.length > limit || new Set(visits.map(v => v.id)).size !== visits.length)
        throw Error('无效的顾客进度');
    const stages: Stage[] = ['enter', 'choose', 'wait', 'pick', 'carry', 'queue', 'checkout', 'pay', 'miss', 'exit'];
    for (const v of visits) {
        const { id, stage, sku } = v;
        const basket = baskets.find(b => b.id === id);
        const sold = shop.sales.find(s => s.id === id);
        const carrying = ['pick', 'carry', 'queue', 'checkout'].indexOf(stage) >= 0;
        const active = carrying || ['enter', 'choose', 'wait'].indexOf(stage) >= 0;
        const head = visits.find(other => inLine(other) && other.desk === v.desk);
        if (!Number.isInteger(id) || id < 1 || id > admitted || stages.indexOf(stage) < 0
            || (v.x !== undefined && !Number.isFinite(v.x))
            || (v.desk !== undefined && !Number.isInteger(v.desk))
            || (v.path !== undefined && (!Array.isArray(v.path) || !v.path.length || v.path.length > 401
                || v.path.some(pt => !Number.isFinite(pt.x) || !Number.isFinite(pt.y))))
            || !Object.prototype.hasOwnProperty.call(shop.stock, sku) || ['up', 'down', 'left', 'right'].indexOf(v.facing) < 0
            || ![v.elapsed, v.seconds, v.fromY, v.toY].every(Number.isFinite)
            || v.seconds <= 0 || v.elapsed < 0 || (stage === 'queue' ? v.elapsed > v.seconds : v.elapsed >= v.seconds)
            || active !== !!basket || (basket && basket.sku !== sku) || carrying !== !!basket?.pending
            || (sold ? sold.sku !== sku || (stage !== 'pay' && stage !== 'exit') : stage === 'pay')
            || ((stage === 'checkout' || stage === 'pay') && v !== head))
            throw Error('无效的顾客进度');
    }
    if (baskets.some(b => !visits.some(v => v.id === b.id))) throw Error('缺少顾客进度');
    return visits;
}

// Alternate keys. A failed write never replaces the last successfully loaded slot.
const defaultKeys = ['AmbitiousApp0.9.shop.v1.a', 'AmbitiousApp0.9.shop.v1.b'];
type Store = Pick<Storage, 'getItem' | 'setItem'>;

// Contracts belong to the local city, independent of any one store's save slot.
const supplierKey = (channel: Contract) => 'AmbitiousApp0.9.supplier.v1.' + channel;

export function contracted(store: Store, channel: Contract) {
    try { return store.getItem(supplierKey(channel)) === 'signed'; }
    catch { return false; }
}

export function signSupplier(store: Store, channel: Contract) {
    if (contracted(store,channel)) return true;
    try {
        store.setItem(supplierKey(channel),'signed');
        return contracted(store,channel);
    } catch { return false; }
}

export function reserveFromSupplier(store: Store,shop:ShopState,channel:Contract,cart:Cart,toWarehouse=false){
    return contracted(store,channel) && shop.bookSupply(cart,channel,toWarehouse);
}

export function orderFromSupplier(store: Store, shop: ShopState, channel: Contract, cart: Cart, toWarehouse=false) {
    return contracted(store,channel) && shop.placeWholesale(cart,channel,toWarehouse);
}

export class ShopSave {
    private readonly keys: string[];

    constructor(slot = -1) {
        this.keys = slot < 0 ? defaultKeys : defaultKeys.map(key => key + '.demo.' + slot);
    }

    private raw: (string | null)[] = [];
    private next = 0;
    private revision = 0;
    private locked = true;
    warning = '';

    load<T>(store: Store, decode: (value: Progress) => T): T | null {
        try {
            this.raw = this.keys.map(key => store.getItem(key));
        } catch {
            this.warning = '本机存储不可用，进度未保存';
            return null;
        }
        let best: T | null = null;
        let damaged = false;
        this.raw.forEach((raw, index) => {
            if (raw === null) return;
            try {
                const record = JSON.parse(raw);
                if (!Number.isSafeInteger(record.revision) || record.revision < 1) throw Error('无效版本');
                if (record.revision <= this.revision) return;
                best = decode(record.progress);
                this.next = 1 - index;
                this.revision = record.revision;
            } catch {
                damaged = true;
            }
        });
        this.locked = damaged && !best;
        if (damaged) this.warning = this.locked ? '存档异常，临时试玩不覆盖原档' : '已从备份恢复';
        return best;
    }

    write(store: Store, progress: Progress) {
        if (this.locked) return;
        try {
            if (this.keys.some((key, index) => store.getItem(key) !== this.raw[index])) {
                this.locked = true;
                this.warning = '其他窗口已更新存档，请重新打开';
                return;
            }
            const raw = JSON.stringify({ revision: this.revision + 1, progress });
            store.setItem(this.keys[this.next], raw);
            this.raw[this.next] = raw;
            this.revision++;
            this.next = 1 - this.next;
            this.warning = '';
        } catch {
            this.warning = '保存失败，请检查可用存储空间';
        }
    }
}
