import type { ShopState, Sku } from './ShopState';
import type { Facing, Visit } from './ShopSave';

export type Kind = Sku | 'plant' | 'counter';
export type Point = { x: number; y: number };
export type Fixture = Point & { kind: Kind; level: number; rotated: boolean; stored: boolean };
export type FloorLevel = 0 | 1 | 2;
export const finishes = [
    { name: '毛坯地板', rate: 0 },
    { name: '木地板', rate: 4 },
    { name: '高级瓷砖', rate: 8 },
] as const;
export type Layout = { size: number; flooring?: FloorLevel; fixtures: Fixture[] };
export type Stop = Point & { facing: Facing };
export type Desk = { id: number; spots: Point[]; turn: number; facing: Facing };
export interface Routes {
    entrance: Point;
    backroom: Point;
    stops: Map<number, Stop>;
    desks: Desk[];
    needsEdit: boolean;
    cell: number;
    path: (a: Point, b: Point) => Point[];
}

export const sizes = [
    { name: '小型', width: 8, height: 10, racks: 4, counters: 1 },
    { name: '中型', width: 10, height: 12, racks: 6, counters: 1 },
    { name: '大型', width: 14, height: 16, racks: 10, counters: 2 },
    { name: '超大型', width: 20, height: 20, racks: 18, counters: 3 },
];
export function area(size: number) { return sizes[size].width * sizes[size].height / 4; }
const cell = 41;
export function panLimit(size: number) {
    return { x: (sizes[size].width - sizes[0].width) * cell / 2,
        y: (sizes[size].height - sizes[0].height) * cell / 2 };
}

// Old saves used screen-sized coordinates even when the shop filled a larger grid.
export function migrateVisits(size: number, visits: Visit[]) {
    const { width, height } = sizes[size];
    const ratio = cell / Math.min(328 / width, 410 / height);
    const scale = (value: number, origin: number) => origin + Math.round((value - origin) * ratio * 2) / 2;
    for (const v of visits) {
        if (v.x === undefined) continue;
        v.x = scale(v.x, 180);
        v.fromY = scale(v.fromY, 445);
        v.toY = scale(v.toY, 445);
        if (v.path) {
            v.path = v.path.map(p => ({ x: scale(p.x, 180), y: scale(p.y, 445) }));
            v.elapsed *= ratio;
            v.seconds *= ratio;
        }
    }
}
export const upgradePrices = [0, 0, 30, 60];
export const priceOf = (kind: Kind) => kind === 'plant' ? 12 : kind === 'counter' ? 90 : 45;
export function isRack(kind: Kind): kind is Sku { return kind !== 'plant' && kind !== 'counter'; }
export function fixture(kind: Kind, x = 0, y = 0): Fixture {
    return { kind, x, y, level: 1, rotated: false, stored: false };
}

export function defaultLayout(expanded = false, size = 0): Layout {
    const fixtures = [fixture('cola', 0, 0), fixture('chips', 5, 0), fixture('water', 0, 3),
        fixture('bread', 5, 3), fixture('counter', 5, 7)];
    for (const f of fixtures) {
        f.x += (sizes[size].width - sizes[0].width) / 2;
        f.y += (sizes[size].height - sizes[0].height) / 2;
        if (expanded && isRack(f.kind)) f.level = 2;
    }
    return { size, fixtures };
}

// Each playable store begins stocked, with a clear approach to every display.
export function starterLayout(size: number): Layout {
    if (!size) return defaultLayout();
    const xs = size === 1 ? [1, 6] : size === 2 ? [1, 5, 10] : [1, 5, 11, 16];
    const ys = size === 1 ? [0, 3, 6] : size === 2 ? [1, 5, 9] : [1, 5, 9, 13];
    const kinds: Sku[] = ['cola', 'chips', 'water', 'bread'];
    const fixtures: Fixture[] = [];
    for (const y of ys) for (const x of xs) fixtures.push(fixture(kinds[fixtures.length % 4], x, y));
    const tills = size === 1 ? [6] : size === 2 ? [1, 10] : [5, 12];
    fixtures.splice(4, 0, ...tills.map(x => fixture('counter', x, sizes[size].height - 3)));
    return { size, fixtures };
}

export function copyLayout(layout: Layout): Layout {
    return { ...layout, fixtures: layout.fixtures.map(f => ({ ...f })) };
}

export function resetLayout(layout: Layout) {
    const initial = defaultLayout(false, layout.size);
    layout.fixtures.forEach((f, i) => {
        const original = initial.fixtures[i];
        f.stored = !original;
        if (original) {
            f.x = original.x;
            f.y = original.y;
            f.rotated = false;
        }
    });
    const [cola, chips, water, bread, counter] = layout.fixtures;
    water.y = cola.y + footprint(cola).h + 1;
    bread.y = chips.y + footprint(chips).h + 1;
    counter.y = Math.min(sizes[layout.size].height - 2, bread.y + footprint(bread).h + 2);
}

export function footprint(f: Fixture) {
    const w = f.kind === 'plant' ? 1 : 3;
    const h = f.kind === 'plant' ? 1 : f.level === 3 ? 3 : 2;
    return f.rotated ? { w: h, h: w } : { w, h };
}

// A rack needs an uninterrupted row in front of its entire display, including after rotation.
export function blockedRacks(layout: Layout) {
    const blocked = new Set<number>();
    layout.fixtures.forEach((rack, index) => {
        if (rack.stored || !isRack(rack.kind)) return;
        const { w, h } = footprint(rack);
        const row = rack.y + h;
        if (row >= sizes[layout.size].height || layout.fixtures.some(other => {
            if (other.stored || other === rack) return false;
            const size = footprint(other);
            return other.y <= row && row < other.y + size.h
                && other.x < rack.x + w && other.x + size.w > rack.x;
        })) blocked.add(index);
    });
    return blocked;
}

export function grid(layout: Layout) {
    const { width, height } = sizes[layout.size];
    const left = 180 - cell * width / 2, top = 445 - cell * height / 2;
    const center = (x: number, y: number) => ({ x: left + (x + 0.5) * cell, y: top + (y + 0.5) * cell });
    const point = (p: Point) => ({ x: Math.floor((p.x - left) / cell), y: Math.floor((p.y - top) / cell) });
    return { width, height, cell, left, top, center, point };
}

export function layoutCost(original: Layout, next: Layout) {
    if (next.size !== original.size) throw Error('开店后面积固定，无法更改');
    if (next.fixtures.length < original.fixtures.length) throw Error('不能移除已购物品');
    const oldFloor = original.flooring ?? 0, newFloor = next.flooring ?? 0;
    if (!Number.isInteger(newFloor) || !finishes[newFloor] || newFloor < oldFloor)
        throw Error('地板只能升级');
    let cost = area(next.size) * (finishes[newFloor].rate - finishes[oldFloor].rate);
    next.fixtures.forEach((f, i) => {
        const old = original.fixtures[i];
        if (old && (old.kind !== f.kind || f.level < old.level)) throw Error('货架信息不匹配');
        if (!old) cost += priceOf(f.kind);
        for (let l = (old?.level ?? 1) + 1; l <= f.level; l++) cost += upgradePrices[l];
    });
    return cost;
}

export function canAdd(layout: Layout, kind: Kind) {
    const size = sizes[layout.size];
    const limit = kind === 'counter' ? size.counters : kind === 'plant' ? 8 : size.racks;
    return layout.fixtures.filter(f => isRack(kind) ? isRack(f.kind) : f.kind === kind).length < limit;
}

// The editor and the simulation share a four-way grid. Reserve the two door cells first.
export function plan(layout: Layout, existing = false): Routes {
    if (!Number.isInteger(layout.size) || !sizes[layout.size] || !Array.isArray(layout.fixtures)
        || layout.fixtures.length < 5) throw Error('无效的店铺尺寸');
    const { width, height, cell, center, point } = grid(layout);
    const key = (x: number, y: number) => x + y * width;
    const pixel = (id: number) => center(id % width, Math.floor(id / width));
    const entry = key(width / 2 - 1, height - 1), rear = key(width / 2 - 1, 0);
    const occupied = new Set<number>();
    const initial = defaultLayout();
    let checkouts = 0, racks = 0;
    for (let i = 0; i < layout.fixtures.length; i++) {
        const f = layout.fixtures[i];
        if (['water','cola','chips','bread','counter','plant'].indexOf(f.kind) < 0
            || (i < 5 && initial.fixtures[i].kind !== f.kind) || !Number.isInteger(f.level)
            || f.level < 1 || f.level > (isRack(f.kind) ? 3 : 1) || typeof f.rotated !== 'boolean'
            || typeof f.stored !== 'boolean' || !Number.isInteger(f.x) || !Number.isInteger(f.y))
            throw Error('无效的设施');
        if (isRack(f.kind)) racks++;
        if (f.kind === 'counter') checkouts++;
        if (f.stored) continue;
        const { w, h } = footprint(f);
        if (f.x < 0 || f.y < 0 || f.x + w > width || f.y + h > height) throw Error('请放在店内网格中');
        for (let x = f.x; x < f.x + w; x++) for (let y = f.y; y < f.y + h; y++) {
            const id = key(x, y);
            if (id === entry || id === rear) throw Error('请留出入口和后仓通道');
            if (occupied.has(id)) throw Error('设施重叠，请换个位置');
            occupied.add(id);
        }
    }
    const size = sizes[layout.size];
    if (racks > size.racks || checkouts > size.counters || layout.fixtures.length - racks - checkouts > 8)
        throw Error('已超过本店的设施上限');
    const neighbors = (id: number) => [id - width, id + width, id - 1, id + 1].filter(n =>
        n >= 0 && n < width * height && !occupied.has(n) && Math.abs(n % width - id % width) <= 1);
    function search(start: number, end?: number, avoid?: Set<number>) {
        const from = new Map<number, number>([[start, start]]);
        const open = [start];
        for (let i = 0; i < open.length && !from.has(end); i++) {
            for (const n of neighbors(open[i])) if (!from.has(n) && (n === end || !avoid?.has(n))) {
                from.set(n, open[i]);
                open.push(n);
            }
        }
        return from;
    }
    const reachable = search(entry);
    if (!reachable.has(rear)) throw Error('入口与后仓之间需要通道');
    const stops = new Map<number, Stop>(), desks: Desk[] = [];
    const reserved = new Set([entry, rear]);
    const blocked = blockedRacks(layout);
    const counters = layout.fixtures.filter(f => f.kind === 'counter' && !f.stored);
    const fronts = new Set<number>();
    const usable = (x: number, y: number) => x >= 0 && x < width && y >= 0 && y < height
        && reachable.has(key(x, y)) && !reserved.has(key(x, y));
    function sides(f: Fixture) {
        const { w, h } = footprint(f);
        const result: { id: number; facing: Facing }[] = [];
        const add = (x: number, y: number, facing: Facing) => {
            if (x >= 0 && x < width && y >= 0 && y < height && reachable.has(key(x, y)))
                result.push({ id: key(x, y), facing });
        };
        for (let i = 0; i < w; i++) {
            add(f.x + i, f.y - 1, 'down');
            add(f.x + i, f.y + h, 'up');
        }
        for (let i = 0; i < h; i++) {
            add(f.x - 1, f.y + i, 'right');
            add(f.x + w, f.y + i, 'left');
        }
        return result;
    }
    // Keep legacy floor plans playable until the next opportunity to redecorate.
    let needsEdit = false;
    layout.fixtures.forEach((f, index) => {
        if (f.stored || !isRack(f.kind)) return;
        const { w, h } = footprint(f);
        const y = f.y + h;
        const cells = Array.from({ length: w }, (_, i) => f.x + i);
        cells.sort((a, b) => Math.abs(a - f.x - (w-1)/2) - Math.abs(b - f.x - (w-1)/2));
        const x = cells.find(col => usable(col, y));
        if (blocked.has(index) || x === undefined) {
            if (!existing) throw Error('货架下方须留出一整排可通行的空格');
            needsEdit = true;
            const old = sides(f)[0];
            if (!old) throw Error('有货架无法到达');
            stops.set(index, { ...pixel(old.id), facing: old.facing });
            return;
        }
        cells.forEach(col => fronts.add(key(col, y)));
        stops.set(index, { ...center(x, y), facing: 'up' });
        reserved.add(key(x, y));
    });

    // Build an L from the till outwards. Shoppers walk it in reverse, turning out of the aisle.
    for (const f of counters) {
        const { w } = footprint(f);
        const row = f.y - 1;
        const id = layout.fixtures.indexOf(f);
        let best: { tiles: number[]; turn: number; score: number } | undefined;
        for (let head = f.x; head < f.x + w; head++) {
            if (!usable(head, row)) continue;
            for (const dx of [-1, 1]) {
                const horizontal = [key(head, row)];
                for (let x = head + dx; usable(x, row); x += dx) {
                    horizontal.push(key(x, row));
                    if (x >= f.x && x < f.x + w) continue;
                    for (const dy of [-1, 1]) {
                        const tiles = horizontal.slice();
                        for (let y = row + dy; usable(x, y); y += dy) {
                            if (fronts.has(key(x, y))) break;
                            tiles.push(key(x, y));
                        }
                        const run = tiles.length - horizontal.length;
                        if (run < 1 || tiles.length < 4) continue;
                        const offset = Math.abs(head - f.x - (w - 1) / 2);
                        const across = x < f.x ? f.x - x : x - (f.x + w - 1);
                        const score = run * 3 - across * 5 - offset * 4 + (dy < 0 ? 2 : 0);
                        if (!best || best.score < score) best = { tiles, score, turn: horizontal.length - 1 };
                    }
                    // Stay near the register instead of spanning the shop to reach a distant aisle.
                    if (x <= f.x - 2 || x >= f.x + w + 1) break;
                }
            }
        }
        if (best) {
            best.tiles.forEach(n => reserved.add(n));
            desks.push({ id, spots: best.tiles.map(pixel), turn: best.turn, facing: 'down' });
        } else {
            if (!existing) throw Error('请在收银台上方留出空位，并连通纵向过道');
            needsEdit = true;
            const old = sides(f)[0];
            if (!old) throw Error('收银台旁没有通道');
            const tiles = [old.id];
            while (tiles.length < 3) {
                const next = neighbors(tiles[tiles.length - 1]).find(n => tiles.indexOf(n) < 0);
                if (next === undefined) break;
                tiles.push(next);
            }
            desks.push({ id, spots: tiles.map(pixel), turn: 0, facing: old.facing });
        }
    }
    if (!desks.length) throw Error('请至少摆放一个收银台');
    if (!stops.size) throw Error('请至少摆放一个货架');
    const queueTiles = new Set<number>();
    for (const desk of desks) for (const p of desk.spots) {
        const tile = point(p);
        queueTiles.add(key(tile.x, tile.y));
    }
    function path(a: Point, b: Point) {
        const start = point(a), end = point(b);
        const source = key(start.x, start.y), dest = key(end.x, end.y);
        if (!reachable.has(source) || !reachable.has(dest)) throw Error('通道不可达');
        // Walk around checkout lines whenever another aisle is available.
        let from = search(source, dest, queueTiles);
        if (!from.has(dest)) from = search(source, dest);
        const ids = [dest];
        while (ids[ids.length - 1] !== source) ids.push(from.get(ids[ids.length - 1]));
        return ids.reverse().map(pixel);
    }
    return { entrance: pixel(entry), backroom: pixel(rear), stops, desks, cell, path, needsEdit };
}

export function quote(shop: ShopState, next: Layout) {
    const routes = plan(next);
    const cost = layoutCost(shop.layout ?? defaultLayout(shop.expanded, shop.site.size), next);
    const shortage = shop.layoutShortage(next);
    if (shortage) throw Error('退货还需 ' + shortage + ' 个后仓空位');
    if (cost && cost > shop.cash) throw Error('现金还差 ¥' + (cost - shop.cash));
    return { cost, routes };
}

export function commitLayout(shop: ShopState, next: Layout) {
    const { cost } = quote(shop, next);
    if (!shop.applyLayout(next, cost)) throw Error('仅限开门前装修');
}
