import type { Facing, Stage, Visit } from './ShopSave';
import type { ShopState, Sku } from './ShopState';

const speed = 158;
const entrance = 720;
const counter = 611;
const spacing = 43;
export const maxShoppers = 3;
const lineStart = counter - (maxShoppers - 1) * spacing;
const waitSeconds = 4;

export function positionY(v: Visit) {
    return v.fromY + (v.toY - v.fromY) * v.elapsed / v.seconds;
}

function stage(v: Visit, next: Stage, facing: Facing, seconds: number, y = v.toY) {
    v.fromY = v.toY;
    v.toY = y;
    v.stage = next;
    v.facing = facing;
    v.seconds = seconds;
    v.elapsed = 0;
}

function walk(v: Visit, next: Stage, y: number) {
    stage(v, next, v.toY > y ? 'up' : 'down', Math.max(0.01, Math.abs(v.toY - y) / speed), y);
}

type ShelfLocation = (sku: Sku) => { y: number; facing: Facing };

export class ShopFloor {
    private readonly shop: ShopState;
    private readonly shelf: ShelfLocation;
    readonly visits: Visit[];

    constructor(shop: ShopState, shelf: ShelfLocation, visits: Visit[] = []) {
        this.shop = shop;
        this.shelf = shelf;
        this.visits = visits;
    }

    get line() {
        // Joining the line moves a visit to the end, regardless of admission ID.
        return this.visits.filter(v => v.stage === 'queue' || v.stage === 'checkout' || v.stage === 'pay');
    }

    enter(sku: Sku) {
        if (this.visits.length >= maxShoppers) throw Error('店内已满');
        const id = this.shop.arrive(sku);
        const y = this.shelf(sku).y;
        this.visits.push({ id, sku, stage: 'enter', facing: 'up', fromY: entrance, toY: y,
            seconds: (entrance - y) / speed, elapsed: 0 });
    }

    restocked() {
        for (const v of this.visits) {
            if (v.stage === 'wait' && this.shop.stock[v.sku].backroom) v.seconds = waitSeconds;
            if (v.sku !== 'water' || ['enter', 'choose', 'wait'].indexOf(v.stage) < 0) continue;
            const y = this.shelf(v.sku).y;
            if (y !== v.toY) {
                v.toY = positionY(v);
                walk(v, 'enter', y);
            }
        }
    }

    // Use the same transitions for normal play, fast-forward and switching stores.
    tick(dt: number) {
        let changed = false;
        for (const v of this.visits.slice()) {
            if (v.stage === 'queue') continue;
            if (v.stage === 'enter' && Math.abs(positionY(v) - v.toY) <= spacing && this.visits.some(other =>
                other !== v && other.sku === v.sku && other.toY === v.toY
                && ['choose', 'pick', 'wait', 'miss'].indexOf(other.stage) >= 0)) continue;
            v.elapsed += dt;
            if (v.elapsed < v.seconds && !(v.stage === 'wait' && this.shop.stock[v.sku].shelf)) continue;
            this.advance(v);
            changed = true;
        }
        this.line.forEach((v, index) => {
            if (v.stage !== 'queue') return;
            const target = counter - index * spacing;
            if (target !== v.toY) {
                v.toY = positionY(v);
                walk(v, 'queue', target);
                changed = true;
            }
            v.elapsed = Math.min(v.seconds, v.elapsed + dt);
            if (index === 0 && v.elapsed === v.seconds) {
                stage(v, 'checkout', 'right', 2.2);
                changed = true;
            }
        });
        return changed;
    }

    private advance(v: Visit) {
        const { sku, id } = v;
        const stock = this.shop.stock[sku];
        switch (v.stage) {
            case 'enter':
                stage(v, 'choose', this.shelf(sku).facing, 0.45);
                break;
            case 'choose':
            case 'wait':
                if (stock.shelf) {
                    if (!this.shop.pick(id, sku)) throw Error('取货状态异常');
                    stage(v, 'pick', v.facing, 0.85);
                } else if (v.stage === 'choose' && this.shop.shelfCapacity(sku)) {
                    stage(v, 'wait', v.facing, stock.backroom ? waitSeconds : 1.2);
                } else {
                    if (!this.shop.miss(id, sku)) throw Error('漏单状态异常');
                    stage(v, 'miss', v.facing, 0.95);
                }
                break;
            case 'pick': walk(v, 'carry', lineStart); break;
            case 'carry':
                this.visits.splice(this.visits.indexOf(v), 1);
                this.visits.push(v);
                stage(v, 'queue', 'down', 0.01);
                break;
            case 'checkout':
                if (!this.shop.pay(id)) throw Error('收款状态异常');
                stage(v, 'pay', 'right', 0.85);
                break;
            case 'miss':
            case 'pay': walk(v, 'exit', entrance); break;
            case 'exit': this.visits.splice(this.visits.indexOf(v), 1); break;
        }
    }
}
