import { Color, EventTouch, Label, Node } from 'cc';
import { contains, ShopViewport } from './ShopViewport';
import { dailyVisitors, isWeekend } from './ShopHours';
import { area, finishes, FloorLevel, Point, canAdd, commitLayout, copyLayout, defaultLayout, fixture, footprint, grid, isRack, Kind,
    Layout, plan, priceOf, quote, resetLayout, sizes, upgradePrices } from './ShopLayout';
import { Furnishings } from './ShopFurnishings';
import { displayName } from './ShopDisplay';
import { format, levelCapacity, products, ShopState, skus } from './ShopState';
import { button, caption, cream, green, ink, money, orange, paint, part, styleButton } from './ShopUI';

export function editLayout(root: Node, shop: ShopState, start: Point, finish: (savedView?: Point) => void, marketShare = 1) {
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
    const viewport = new ShopViewport(root, modal);
    const drawFloor = viewport.flooring(true);
    const ground = part(viewport.world, 'Grid', 180, 390, 360, 780);
    const pieces = part(viewport.world, 'Fixtures', 180, 390, 360, 780);
    const view = new Furnishings(pieces, root.getChildByName('Interior'));
    const touch = viewport.touch;
    const history: { layout: Layout; index: number }[] = [];
    let draft = copyLayout(shop.layout ?? defaultLayout(shop.expanded, shop.site.size));
    viewport.configure(draft.size);
    viewport.pan(start.x, start.y);
    let index = start.x || start.y ? -1 : draft.fixtures.findIndex(f => !f.stored);
    let valid = true;
    const desc = (kind: Kind) => {
        if(!isRack(kind))return kind==='counter'?'收银台':'盆栽';
        const sku=shop.shelfProduct(kind);
        return products[sku].name+' '+displayName(format,sku);
    };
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
    button(modal, 'Catalog', 70, 174, 112, '购置 / 取出', () => catalog(), 'accent');
    const floorButton = button(modal, 'Flooring', 184, 174, 104, '地板升级', () => flooring());
    const size = sizes[draft.size];
    let panOnly = false;
    function setPanMode(enabled: boolean) {
        panOnly = enabled;
        const toggle = modal.getChildByName('PanMode');
        if (!toggle) return;
        title(toggle, enabled ? '返回摆放' : '移动视野');
        styleButton(toggle, enabled ? 'accent' : 'quiet');
    }
    if (draft.size) {
        button(modal, 'PanMode', 294, 174, 102, '移动视野', () => {
            setPanMode(!panOnly);
            render();
        }, 'quiet');
    } else caption(modal, 'Room', 294, 174, 100, 14, size.width + '×' + size.height + ' 格');
    const undo = button(modal, 'Undo', 64, 685, 98, '撤销', () => {
        const last = history.pop();
        if (!last) return;
        draft = last.layout;
        index = last.index;
        if (current() && !current().stored) viewport.focus(draft, current());
        render();
    }, 'quiet');
    button(modal, 'Reset', 184, 685, 123, '默认布局', () => update(() => {
        resetLayout(draft);
        viewport.center();
        index = 0;
    }), 'quiet');
    button(modal, 'Cancel', 299, 685, 92, '取消', () => finish(), 'quiet');
    const save = button(modal, 'Save', 180, 735, 330, '', () => {
        if (!valid) return;
        try { commitLayout(shop, draft); }
        catch (error) { hint.string = error.message; return; }
        finish(viewport.position);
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

        const rack = f && isRack(f.kind);
        const up = rack && f.level < 3;
        name.string = size.name + ' ' + area(draft.size) + '㎡  ·  ' + (!f ? '点选设施或取出已收纳物品'
            : desc(f.kind) + (rack ? '  Lv.' + f.level + '  /  ' + levelCapacity[f.level] + ' 件' : ''));
        title(upgrade, up ? '升级 ' + money(upgradePrices[f.level + 1]) : rack ? '已满级' : '升级');

        styleButton(rotate, f && f.kind !== 'plant' ? 'quiet' : 'disabled');
        styleButton(upgrade, up ? 'primary' : 'disabled');
        styleButton(store, f ? 'quiet' : 'disabled');

        styleButton(undo, history.length ? 'quiet' : 'disabled');
        title(floorButton, '地板 · ' + ['毛坯','木质','瓷砖'][draft.flooring ?? 0]);
        drawFloor(draft);
        const box = paint(ground);
        for (let x = 0; x <= width; x++) box(left + cell*x, top, 1, height*cell, '#65473255');
        for (let y = 0; y <= height; y++) box(left, top + cell*y, width*cell, 1, '#65473255');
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
            hint.string = panOnly ? '拖动任意位置查看店内 · 点返回摆放继续装修'
                : draft.size ? '拖空地移视野 · 绿线为队伍 · 架下留一格' : '绿线为排队路线 · 货架下方请留一格宽的通道';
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

    function flooring() {
        const sheet = part(modal, 'FloorPanel', 180, 390, 360, 780);
        sheet.on(Node.EventType.TOUCH_END, e => e.propagationStopped = true);
        const box = paint(sheet);
        box(0,0,360,780,'#112921ac');
        box(13,120,334,540,green);
        box(16,175,328,482,cream);
        const installed = shop.layout?.flooring ?? 0;
        const selected = draft.flooring ?? 0;
        const metres = area(draft.size);
        caption(sheet,'Header',180,147,306,19,'地板升级  ·  ' + metres + '㎡',cream);
        caption(sheet,'Installed',180,200,304,14,'已铺设' + finishes[installed].name + '  ·  升级只付差价',ink);
        const close = () => { sheet.active = false; sheet.destroy(); };
        finishes.forEach(({name,rate}, i) => {
            const row = part(sheet,'Level'+i,180,276+i*106,304,96);
            const draw = paint(row);
            draw(0,0,304,96,i===selected ? green : '#c2a680');
            draw(2,2,300,92,i===selected ? '#dcebcf' : '#fff8e6');
            const tone = ['#c5c1b6','#e4aa6f','#b7bead'][i];
            draw(12,16,62,62,tone);
            for(let k=0;k<4;k++) {
                if(i===0) {
                    draw(18+k*12,25+k*9,4,2,'#a19f93');
                    draw(20+k*11,65-k*11,3,3,'#eeebe2');
                } else if(i===1) {
                    draw(13+k*15,17,1,60,'#a77446');
                    draw(14+k*15,18,2,58,'#ffd395');
                    draw(14+k*15,32+k%2*23,14,1,'#a77446');
                } else {
                    draw(13+k%2*30,17+Math.floor(k/2)*30,29,29,k===0||k===3?'#fff2d7':'#d5e8e6');
                }
            }
            const cost = (rate - finishes[installed].rate)*metres;
            const status = i<installed ? '不可降级' : i===installed ? '已铺设' : money(cost);
            caption(row,'Name',131,23,108,17,name,i<installed?'#887e71':green);
            caption(row,'Price',243,23,100,16,status,i>installed ? orange : ink);
            caption(row,'Bonus',187,51,218,14, '吸引力 +' + i*10 + '%    今日预计 ' +
                dailyVisitors(isWeekend(shop.day),shop.attractionWithFloor(i),marketShare) + ' 人',ink);
            caption(row,'Select',187,76,218,13,i===selected?'当前选择':i<installed?'':i===installed?'恢复原样':
                money(rate) + ' / ㎡    点击预览 ›',green);
            if (i>=installed) row.on(Node.EventType.TOUCH_END,()=>{
                close();
                if(i!==selected) update(()=> { draft.flooring = i as FloorLevel; });
            });
        });
        caption(sheet,'Tip',180,565,302,14,'保存布局后扣款，今日开门即生效',ink);
        button(sheet,'Back',180,614,280,'返回装修',close,'quiet');
    }

    function catalog(page = 0) {
        const sheet = part(modal, 'CatalogPanel', 180, 390, 360, 780);
        sheet.on(Node.EventType.TOUCH_END, e => e.propagationStopped = true);
        const box = paint(sheet);
        box(0, 0, 360, 780, '#112921a8');
        box(12, 112, 336, 550, green);
        box(15, 115, 330, 544, cream);
        caption(sheet, 'Header', 180, 148, 314, 18, '设施商店  ·  收纳箱');
        caption(sheet, 'Limit', 180, 182, 318, 14, '本店上限  ' + size.racks + ' 个货架  /  ' + size.counters + ' 个收银台', ink);
        const close = () => { sheet.active = false; sheet.destroy(); };
        const add = (kind: Kind, stored = -1) => {
            if (stored < 0 && !canAdd(draft, kind)) return;
            close();
            setPanMode(false);
            update(() => {
                index = stored >= 0 ? stored : draft.fixtures.push(fixture(kind)) - 1;
                const f = current();
                f.stored = false;
                const { w, h } = footprint(f);
                for (let y = 0; y <= size.height-h; y++) for (let x = 0; x <= size.width-w; x++) {
                    f.x = x; f.y = y;
                    try { plan(draft); } catch { continue; }
                    viewport.focus(draft, f);
                    return;
                }
                viewport.focus(draft, f);
            });
        };
        const kinds: Kind[] = [...skus, 'counter', 'plant'];
        kinds.forEach((kind, i) => {
            const ok = canAdd(draft, kind);
            const label = kind === 'cola' && shop.shelfProduct('cola') === 'water' ? products.cola.name+'区 · '+products.water.name : desc(kind);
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

    let drag: { dx: number; dy: number; changed: boolean } | null = null;
    let pan: Point | null = null;
    touch.on(Node.EventType.TOUCH_START, (event: EventTouch) => {
        const pos = viewport.local(event);
        const p = viewport.tile(draft, pos);
        const hit = current() && contains(current(), p) ? index : draft.fixtures.findIndex(f => contains(f, p));
        if (hit < 0 || panOnly) {
            pan = pos;
            return;
        }
        index = hit;
        drag = { dx: p.x-current().x, dy: p.y-current().y, changed: false };
        render();
    });
    touch.on(Node.EventType.TOUCH_MOVE, (event: EventTouch) => {
        const pos = viewport.local(event);
        if (pan) {
            viewport.pan(pos.x-pan.x, pos.y-pan.y);
            pan = pos;
            return;
        }
        if (!drag) return;
        if (draft.size) viewport.pan(pos.x < 40 ? 12 : pos.x > 320 ? -12 : 0,
            pos.y < 264 ? 12 : pos.y > 626 ? -12 : 0);
        const f = current(), p = viewport.tile(draft, pos);
        const candidate = { ...f, x: p.x - drag.dx, y: p.y - drag.dy };
        fit(candidate);
        if (candidate.x === f.x && candidate.y === f.y) return;
        if (!drag.changed) remember();
        drag.changed = true;
        f.x = candidate.x; f.y = candidate.y;
        render();
    });
    const end = () => { drag = null; pan = null; };
    touch.on(Node.EventType.TOUCH_END, end);
    touch.on(Node.EventType.TOUCH_CANCEL, end);
    render();
    return modal;
}
