import { Canvas, Color, EventTouch, Label, Node, UITransform, Vec3 } from 'cc';
import { canAdd, commitLayout, copyLayout, defaultLayout, fixture, footprint, grid, isRack, Kind,
    Layout, plan, priceOf, quote, resetLayout, sizes, upgradePrices } from './ShopLayout';
import { Furnishings } from './ShopFurnishings';
import { levelCapacity, products, ShopState, skus } from './ShopState';
import { button, caption, cream, green, ink, money, orange, paint, part, styleButton } from './ShopUI';

export function editLayout(root: Node, shop: ShopState, finish: (saved: boolean) => void) {
    const modal = part(root, 'Decorator', 180, 390, 360, 780);
    modal.on(Node.EventType.TOUCH_END, e => e.propagationStopped = true);
    const bg = paint(modal);
    bg(0, 0, 360, 780, green);
    bg(6, 64, 348, 704, cream);
    bg(9, 232, 342, 425, '#b78553');
    bg(12, 235, 336, 419, '#ebc18b');
    caption(modal, 'Title', 77, 33, 138, 21, '装修布局', cream);
    const balance = caption(modal, 'Balance', 249, 32, 194, 14, '', cream);
    const name = caption(modal, 'Selected', 180, 85, 326, 16, '');
    const hint = caption(modal, 'Hint', 180, 213, 332, 14, '', ink);
    const ground = part(modal, 'Grid', 180, 390, 360, 780);
    const pieces = part(modal, 'Fixtures', 180, 390, 360, 780);
    const view = new Furnishings(pieces, root.getChildByName('Interior'));
    const touch = part(modal, 'Move', 180, 445, 342, 420);
    const history: { layout: Layout; index: number }[] = [];
    let draft = copyLayout(shop.layout ?? defaultLayout(shop.expanded));
    let index = 0;
    let valid = true;
    const desc = (kind: Kind) => kind === 'counter' ? '收银台' : kind === 'plant' ? '盆栽' : products[shop.shelfProduct(kind)].name + '架';
    const title = (n: Node, text: string) => n.getChildByName('Title').getComponent(Label).string = text;
    function remember() {
        history.push({ layout: copyLayout(draft), index });
        if (history.length > 50) history.shift();
    }
    function update(change: () => void) {
        remember();
        change();
        render();
    }
    const rotate = button(modal, 'Rotate', 64, 127, 100, '旋转', () => {
        if (!current() || current().kind === 'plant') return;
        update(() => {
            const f = current();
            f.rotated = !f.rotated;
            fit(f);
        });
    }, 'quiet');
    const upgrade = button(modal, 'Upgrade', 182, 127, 124, '', () => {
        if (!current() || !isRack(current().kind) || current().level >= 3) return;
        update(() => {
            current().level++;
            fit(current());
        });
    });
    const store = button(modal, 'Store', 298, 127, 94, '收纳', () => {
        if (current()) update(() => { current().stored = true; index = -1; });
    }, 'quiet');
    button(modal, 'Catalog', 94, 174, 158, '购置 / 取出', () => catalog(), 'accent');
    const expand = button(modal, 'Expand', 264, 174, 161, '', () => {
        if (sizes[draft.size + 1]) update(() => {
            const old = sizes[draft.size++];
            const next = sizes[draft.size];
            for (const f of draft.fixtures) {
                f.x += (next.width - old.width) / 2;
                f.y += (next.height - old.height) / 2;
            }
        });
    });
    const undo = button(modal, 'Undo', 64, 685, 98, '撤销', () => {
        const last = history.pop();
        if (!last) return;
        draft = last.layout;
        index = last.index;
        render();
    }, 'quiet');
    button(modal, 'Reset', 184, 685, 123, '默认布局', () => update(() => {
        resetLayout(draft);
        index = 0;
    }), 'quiet');
    button(modal, 'Cancel', 299, 685, 92, '取消', () => finish(false), 'quiet');
    const save = button(modal, 'Save', 180, 735, 330, '', () => {
        if (!valid) return;
        try { commitLayout(shop, draft); }
        catch (error) { hint.string = error.message; return; }
        finish(true);
    }, 'accent');

    function current() { return draft.fixtures[index]; }
    function fit(f: Layout['fixtures'][number]) {
        const { w, h } = footprint(f);
        const { width, height } = sizes[draft.size];
        f.x = Math.max(0, Math.min(width - w, f.x));
        f.y = Math.max(0, Math.min(height - h, f.y));
    }
    function render() {
        const f = current();
        const { left, top, cell, width, height } = grid(draft);
        const next = sizes[draft.size + 1];
        const rack = f && isRack(f.kind);
        const up = rack && f.level < 3;
        name.string = width + '×' + height + '  ·  ' + (!f ? '点选设施或取出已收纳物品'
            : desc(f.kind) + (rack ? '  Lv.' + f.level + '  /  ' + levelCapacity[f.level] + ' 件' : ''));
        title(upgrade, up ? '升级 ' + money(upgradePrices[f.level + 1]) : rack ? '已满级' : '升级');
        title(expand, next ? '扩建 ' + next.width + '×' + next.height + ' ' + money(next.price) : '已达最大面积');
        styleButton(rotate, f && f.kind !== 'plant' ? 'quiet' : 'disabled');
        styleButton(upgrade, up ? 'primary' : 'disabled');
        styleButton(store, f ? 'quiet' : 'disabled');
        styleButton(expand, next ? 'primary' : 'disabled');
        styleButton(undo, history.length ? 'quiet' : 'disabled');
        const box = paint(ground);
        for (let x = 0; x < width; x++) for (let y = 0; y < height; y++) {
            box(left + cell*x, top + cell*y, cell-1, cell-1, (x+y)%2 ? '#f6d6a7' : '#ffdeb4');
        }
        valid = false;
        try {
            const { cost, routes } = quote(shop, draft);
            valid = true;
            for (const desk of routes.desks) desk.spots.forEach((p, i) => {
                const r = cell * 0.13;
                const next = desk.spots[i - 1];
                if (next) {
                    box(Math.min(next.x,p.x)-1, Math.min(next.y,p.y)-1,
                        Math.abs(next.x-p.x)+2, Math.abs(next.y-p.y)+2, '#83a682');
                }
                box(p.x-r, p.y-r, r*2, r*2, i ? '#578a64' : green);
            });
            hint.string = '绿线为排队路线 · 货架下方请留一格宽的通道';
            balance.string = '余额 ' + money(shop.cash - cost) + '  /  花费 ' + money(cost);
            title(save, cost ? '保存布局并支付 ' + money(cost) : '保存布局');
        } catch (error) {
            hint.string = error.message;
            balance.string = '现金 ' + money(shop.cash);
            title(save, '请先调整布局');
        }
        hint.color = new Color().fromHEX(valid ? ink : orange);
        styleButton(save, valid ? 'accent' : 'disabled');
        for (const row of [0, height - 1]) {
            const door = left + (width / 2 - 1)*cell;
            box(door, top + row*cell, cell-1, cell-1, '#adcfac');
            const sign = row === 0 ? -1 : 1;
            for (let i = 0; i < 4; i++) box(door + cell/2 - (4-i)*2,
                top + (row+0.5)*cell + (i-1)*sign*2, (4-i)*4, 2, green);
        }
        if (f) {
            const { w, h } = footprint(f);
            const x = left + f.x*cell, y = top + f.y*cell;
            const color = valid ? '#398950' : '#dd4c2f';
            box(x-2, y-2, w*cell+4, h*cell+4, color);
        }
        view.draw(draft, shop, undefined, index);
    }

    function catalog(page = 0) {
        const sheet = part(modal, 'CatalogPanel', 180, 390, 360, 780);
        sheet.on(Node.EventType.TOUCH_END, e => e.propagationStopped = true);
        const box = paint(sheet);
        box(0, 0, 360, 780, '#112921a8');
        box(12, 112, 336, 550, green);
        box(15, 115, 330, 544, cream);
        const size = sizes[draft.size];
        caption(sheet, 'Header', 180, 148, 314, 18, '设施商店  ·  收纳箱');
        caption(sheet, 'Limit', 180, 182, 318, 14, '本店上限  ' + size.racks + ' 个货架  /  ' + size.counters + ' 个收银台', ink);
        const close = () => { sheet.active = false; sheet.destroy(); };
        const add = (kind: Kind, stored = -1) => {
            if (stored < 0 && !canAdd(draft, kind)) return;
            close();
            update(() => {
                index = stored >= 0 ? stored : draft.fixtures.push(fixture(kind)) - 1;
                const f = current();
                f.stored = false;
                const { w, h } = footprint(f);
                for (let y = 0; y <= size.height-h; y++) for (let x = 0; x <= size.width-w; x++) {
                    f.x = x; f.y = y;
                    try { plan(draft); return; } catch { /* try the next grid cell */ }
                }
            });
        };
        const kinds: Kind[] = [...skus, 'counter', 'plant'];
        kinds.forEach((kind, i) => {
            const ok = canAdd(draft, kind);
            const label = kind === 'cola' && shop.shelfProduct('cola') === 'water' ? '可乐区水架' : desc(kind);
            button(sheet, 'Buy_' + kind, 101 + (i%2)*158, 228 + Math.floor(i/2)*50, 148,
                label + (ok ? ' ' + money(priceOf(kind)) : ' · 已满'), () => add(kind), ok ? 'primary' : 'disabled');
        });
        const stored = draft.fixtures.map((f, i) => ({ f, i })).filter(({ f }) => f.stored);
        caption(sheet, 'Stored', 180, 381, 300, 15, '已收纳 ' + stored.length + ' 件 · 点选取出');
        stored.slice(page*6, page*6 + 6).forEach(({ f, i }, k) => {
            button(sheet, 'Take' + i, 101 + (k%2)*158, 425 + Math.floor(k/2)*48, 148,
                desc(f.kind) + (isRack(f.kind) ? ' Lv.' + f.level : ''), () => add(f.kind, i), 'quiet');
        });
        if (stored.length > 6) button(sheet, 'Page', 180, 568, 160, '下一页', () => {
            close(); catalog((page + 1) % Math.ceil(stored.length / 6));
        }, 'quiet');
        button(sheet, 'Back', 180, 618, 296, '返回布局', close, 'accent');
    }

    const camera = root.parent.getComponent(Canvas).cameraComponent;
    function local(e: EventTouch) {
        const p = e.getLocation();
        const world = camera.screenToWorld(new Vec3(p.x, p.y, 0));
        const v = modal.getComponent(UITransform).convertToNodeSpaceAR(world);
        return grid(draft).point({ x: v.x / 3 + 180, y: 390 - v.y / 3 });
    }
    let drag: { dx: number; dy: number; changed: boolean } | null = null;
    touch.on(Node.EventType.TOUCH_START, (event: EventTouch) => {
        const p = local(event);
        const hitTest = (f: Layout['fixtures'][number]) => {
            const { w, h } = footprint(f);
            return !f.stored && p.x >= f.x && p.x < f.x + w && p.y >= f.y && p.y < f.y + h;
        };
        const hit = current() && hitTest(current()) ? index : draft.fixtures.findIndex(hitTest);
        if (hit < 0) return;
        index = hit;
        drag = { dx: p.x-current().x, dy: p.y-current().y, changed: false };
        render();
    });
    touch.on(Node.EventType.TOUCH_MOVE, (event: EventTouch) => {
        if (!drag) return;
        const f = current(), p = local(event);
        const candidate = { ...f, x: p.x - drag.dx, y: p.y - drag.dy };
        fit(candidate);
        if (candidate.x === f.x && candidate.y === f.y) return;
        if (!drag.changed) remember();
        drag.changed = true;
        f.x = candidate.x; f.y = candidate.y;
        render();
    });
    const end = () => drag = null;
    touch.on(Node.EventType.TOUCH_END, end);
    touch.on(Node.EventType.TOUCH_CANCEL, end);
    render();
    return modal;
}
