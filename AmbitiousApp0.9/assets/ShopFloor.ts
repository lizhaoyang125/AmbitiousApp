import type { Facing, Stage, Visit } from './ShopSave';
import type { ShopState, Sku } from './ShopState';
import type { Desk, Point, Routes } from './ShopLayout';

const speed = 158;
const entrance = 720;
const counter = 611;
const spacing = 43;
const lineStart = counter - 2 * spacing;
const waitSeconds = 4;

export function positionY(v: Visit) {
    if (v.path) return pose(v).y;
    return v.fromY + (v.toY - v.fromY) * v.elapsed / v.seconds;
}

export function pose(v: Visit): Point & { facing: Facing } {
    const t = Math.min(1, v.elapsed / v.seconds);
    const path = v.path;
    if (!path || path.length < 2) return { x: v.x ?? 180, y: v.fromY + (v.toY - v.fromY) * t, facing: v.facing };
    const distance = t * (path.length - 1);
    const i = Math.min(path.length - 2, Math.floor(distance));
    const a = path[i], b = path[i + 1], f = distance - i;
    return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f,
        facing: a.x === b.x ? (b.y > a.y ? 'down' : 'up') : b.x > a.x ? 'right' : 'left' };
}

function stage(v: Visit, next: Stage, facing: Facing, seconds: number, y = v.toY) {
    if (v.path) {
        v.x = v.path[v.path.length - 1].x;
        delete v.path;
    }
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

type ShelfLocation = (sku: Sku) => { x?: number; y: number; facing: Facing };

export class ShopFloor {
    private readonly shop: ShopState;
    private readonly shelf: ShelfLocation;
    private readonly routes?: Routes;
    readonly capacity: number;
    readonly visits: Visit[];

    constructor(shop: ShopState, shelf: ShelfLocation, visits: Visit[] = [], routes?: Routes) {
        this.shop = shop;
        this.shelf = shelf;
        this.visits = visits;
        this.routes = routes;
        this.capacity = routes ? routes.desks.reduce((n, d) => n + d.spots.length, 0) : 3;
        if (routes) for (const v of visits) {
            const desk = routes.desks.find(d => d.id === v.desk) ?? routes.desks[0];
            const index = this.line.filter(other => (other.desk ?? routes.desks[0].id) === desk.id).indexOf(v);
            const end = v.path?.[v.path.length - 1];
            const oldPosition = index >= 0 && (!desk.spots.some(p => p.x === v.x && p.y === v.fromY)
                || desk.spots.findIndex(p => p.x === (end?.x ?? v.x) && p.y === v.toY) < index);
            if (v.x === undefined || oldPosition || (index === 0 && v.stage !== 'queue'
                && (v.x !== desk.spots[0].x || v.toY !== desk.spots[0].y))) {
                // Anchor old queues to the current till without replaying pickup or payment.
                const stop = shelf(v.sku);
                const p = index >= 0 ? desk.spots[index] : v.stage === 'enter' ? routes.entrance : stop;
                delete v.path;
                v.x = p.x;
                v.fromY = v.toY = p.y;
                if (index >= 0 || v.stage === 'carry') v.desk = desk.id;
                if (index >= 0) v.facing = this.lineFacing(desk, index);
                if (v.stage === 'enter') this.move(v, 'enter', stop as Point);
                if (v.stage === 'carry') this.approach(v, desk);
                if (v.stage === 'exit') this.move(v, 'exit', routes.entrance);
            }
        }
    }

    private lineFacing(desk: Desk, index: number): Facing {
        if (!index) return desk.facing;
        const next = desk.spots[index - 1], here = desk.spots[index];
        return next.x === here.x ? (next.y < here.y ? 'up' : 'down') : next.x < here.x ? 'left' : 'right';
    }

    private load(desk: Desk) {
        return this.visits.filter(v => v.desk === desk.id && v.stage !== 'exit').length;
    }

    private approach(v: Visit, desk: Desk) {
        v.desk = desk.id;
        // Join just before the bend when quiet. As the line grows, go straight to its tail.
        const index = Math.max(desk.turn + 1, this.load(desk) - 1);
        this.move(v, 'carry', desk.spots[Math.min(index, desk.spots.length - 1)]);
    }

    // A second approach may reach the same bend before the first customer has moved on.
    // Leave a cell between them, or walk to the new tail if the original spot filled up.
    private waitToJoin(v: Visit, dt: number) {
        const step = this.routes.cell / speed;
        if (v.seconds - v.elapsed > step + dt) return false;
        const desk = this.routes.desks.find(d => d.id === v.desk);
        const line = this.line.filter(other => other.desk === desk.id);
        if (!line.length) return false;
        const dest = v.path[v.path.length - 1];
        const at = desk.spots.findIndex(p => p.x === dest.x && p.y === dest.y);
        if (at < line.length) {
            const before = v.path[Math.max(0, v.path.length - 2)];
            delete v.path;
            v.x = before.x;
            v.toY = before.y;
            this.approach(v, desk);
            return true;
        }
        const last = line[line.length - 1];
        const start = desk.spots.findIndex(p => p.x === last.x && p.y === last.fromY);
        const progress = last.path ? last.elapsed / step : 0;
        const gap = at - start + progress;
        return gap < 1 && (v.seconds - v.elapsed - dt) / step + gap < 1;
    }

    private move(v: Visit, next: Stage, target: Point, steps?: Point[]) {
        const path = steps ?? this.routes.path({ x: v.x, y: v.toY }, target);
        stage(v, next, 'down', Math.max(0.01, (path.length - 1) * this.routes.cell / speed), target.y);
        v.path = path;
    }

    get line() {
        // Joining the line moves a visit to the end, regardless of admission ID.
        return this.visits.filter(v => v.stage === 'queue' || v.stage === 'checkout' || v.stage === 'pay');
    }

    enter(sku: Sku) {
        if (this.visits.length >= this.capacity) throw Error('店内已满');
        const id = this.shop.arrive(sku);
        const stop = this.shelf(sku);
        const v: Visit = { id, sku, stage: 'enter', facing: 'up', fromY: entrance, toY: stop.y,
            seconds: (entrance - stop.y) / speed, elapsed: 0 };
        if (this.routes) {
            v.x = this.routes.entrance.x;
            v.toY = this.routes.entrance.y;
            this.move(v, 'enter', stop as Point);
        }
        this.visits.push(v);
    }

    restocked() {
        for (const v of this.visits) {
            if (v.stage === 'wait' && this.shop.stock[v.sku].backroom) v.seconds = waitSeconds;
            if (['enter', 'choose', 'wait'].indexOf(v.stage) < 0) continue;
            if (this.routes) {
                if (v.stage !== 'enter') this.redirect(v);
                continue;
            }
            if (v.sku !== 'water') continue;
            const y = this.shelf(v.sku).y;
            if (y !== v.toY) {
                v.toY = positionY(v);
                walk(v, 'enter', y);
            }
        }
    }

    private redirect(v: Visit) {
        if (!this.routes) return false;
        const stop = this.shelf(v.sku);
        if (stop.x === v.x && stop.y === v.toY) return false;
        this.move(v, 'enter', stop as Point);
        return true;
    }

    // Pay the checkout line first. Paid and missed visits may still be walking out.
    settleAll() {
        for (const v of this.line) {
            if (v.stage !== 'pay' && !this.shop.pay(v.id)) throw Error('收款状态异常');
        }
        for (const { id, sku, stage } of this.visits) {
            if (stage === 'pick' || stage === 'carry') {
                if (!this.shop.pay(id)) throw Error('收款状态异常');
            } else if (stage === 'enter' || stage === 'choose' || stage === 'wait') {
                if (this.shop.pick(id, sku)) this.shop.pay(id);
                else if (!this.shop.miss(id, sku)) throw Error('漏单状态异常');
            }
        }
        this.visits.length = 0;
    }
    tick(dt: number) {
        let changed = false;
        for (const v of this.visits.slice()) {
            if (v.stage === 'queue') continue;
            if (this.routes && v.stage === 'carry' && this.waitToJoin(v, dt)) continue;
            if (v.stage === 'enter' && (this.routes ? v.seconds - v.elapsed < this.routes.cell / speed
                : Math.abs(positionY(v) - v.toY) <= spacing) && this.visits.some(other =>
                other !== v && other.sku === v.sku && other.toY === v.toY
                && ['choose', 'pick', 'wait', 'miss'].indexOf(other.stage) >= 0)) continue;
            v.elapsed += dt;
            if (v.elapsed < v.seconds && !(v.stage === 'wait' && this.shop.stock[v.sku].shelf)) continue;
            this.advance(v);
            changed = true;
        }
        const line = this.line;
        line.forEach(v => {
            if (v.stage !== 'queue') return;
            const index = line.filter(other => other.desk === v.desk).indexOf(v);
            const desk = this.routes?.desks.find(d => d.id === v.desk);
            const target = desk ? desk.spots[index].y : counter - index * spacing;
            if (desk && !v.path && (target !== v.toY || desk.spots[index].x !== v.x)) {
                const current = desk.spots.findIndex(p => p.x === v.x && p.y === v.toY);
                this.move(v, 'queue', desk.spots[index], desk.spots.slice(index, current + 1).reverse());
                changed = true;
            } else if (!desk && target !== v.toY) {
                v.toY = positionY(v);
                walk(v, 'queue', target);
                changed = true;
            }
            v.elapsed = Math.min(v.seconds, v.elapsed + dt);
            if (desk && v.path && v.elapsed === v.seconds) {
                const at = desk.spots.findIndex(p => p.x === v.path[v.path.length - 1].x && p.y === v.toY);
                stage(v, 'queue', this.lineFacing(desk, at), 0.01);
                v.elapsed = v.seconds;
            }
            if (desk && !v.path && v.x === desk.spots[index].x && v.toY === target)
                v.facing = this.lineFacing(desk, index);
            if (index === 0 && v.elapsed === v.seconds && (!desk || (v.x === desk.spots[0].x && v.toY === desk.spots[0].y))) {
                stage(v, 'checkout', desk?.facing ?? 'right', 2.2);
                changed = true;
            }
        });
        return changed;
    }

    private advance(v: Visit) {
        const { sku, id } = v;
        if (v.path) {
            v.x = v.path[v.path.length - 1].x;
            delete v.path;
        }
        const stock = this.shop.stock[sku];
        switch (v.stage) {
            case 'enter':
                if (this.redirect(v)) break;
                stage(v, 'choose', this.shelf(sku).facing, 0.45);
                break;
            case 'choose':
            case 'wait':
                if (this.redirect(v)) break;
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
            case 'pick': {
                if (!this.routes) { walk(v, 'carry', lineStart); break; }
                const desks = this.routes.desks.filter(d => this.load(d) < d.spots.length);
                const desk = desks.sort((a,b) => this.load(a) - this.load(b))[0];
                this.approach(v, desk);
                break;
            }
            case 'carry':
                this.visits.splice(this.visits.indexOf(v), 1);
                this.visits.push(v);
                stage(v, 'queue', 'down', 0.01);
                break;
            case 'checkout':
                if (!this.shop.pay(id)) throw Error('收款状态异常');
                stage(v, 'pay', v.facing, 0.85);
                break;
            case 'miss':
            case 'pay':
                if (this.routes) this.move(v, 'exit', this.routes.entrance);
                else walk(v, 'exit', entrance);
                break;
            case 'exit': this.visits.splice(this.visits.indexOf(v), 1); break;
        }
    }
}
