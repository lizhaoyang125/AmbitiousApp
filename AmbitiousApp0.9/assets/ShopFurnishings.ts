import { EventTouch, Label, Node, Sprite, UITransform } from 'cc';
import { blockedRacks, Fixture, footprint, grid, isRack, Layout } from './ShopLayout';
import { format, shops, capacities, levelCapacity, products, ShopState, Sku } from './ShopState';
import { caption, cream, green, ink, orange, paint, part, place } from './ShopUI';
import { drawProduct, ShopVisual } from './ShopVisual';

export function stockAt(layout: Layout, index: number, total: number) {
    const f = layout.fixtures[index];
    for (let i = 0; i < index; i++) {
        const prior = layout.fixtures[i];
        if (prior.kind === f.kind && !prior.stored) total -= levelCapacity[prior.level];
    }
    return Math.max(0, Math.min(levelCapacity[f.level], total));
}

export function targetRack(layout: Layout, shop: ShopState, sku: Sku) {
    const slot = sku === 'water' && (shop.stock.water.shelf > shop.slots.water
        || (!shop.slots.water && shop.shelfProduct('cola') === 'water')) ? 'cola' : sku;
    const count = shop.onShelf(slot);
    let target = -1;
    layout.fixtures.forEach((f, i) => {
        if (f.stored || f.kind !== slot) return;
        if (target < 0 || stockAt(layout, i, count)) target = i;
    });
    return target;
}

function setLabel(node: Node, name: string, text: string, x: number, y: number, w: number, size: number, color = ink) {
    const existing = node.getChildByName(name);
    if (!existing) return caption(node, name, x, y, w, size, text, color);
    const label = existing.getComponent(Label);
    label.fontSize = size * 3;
    label.lineHeight = (size + 2) * 3;
    label.overflow = Label.Overflow.SHRINK;
    label.enableWrapText = false;
    existing.getComponent(UITransform).setContentSize(w * 3, (size + 5) * 3);
    place(existing, x, y);
    label.string = text;
    return label;
}

function sprite(node: Node, source: Node, x: number, y: number, w: number, h: number) {
    let icon = node.getChildByName(source.name);
    if (!icon) {
        icon = part(node, source.name, x, y, w, h);
        const copy = icon.addComponent(Sprite);
        copy.sizeMode = Sprite.SizeMode.CUSTOM;
        copy.spriteFrame = source.getComponent(Sprite).spriteFrame;
    }
    place(icon, x, y);
    icon.getComponent(UITransform).setContentSize(w * 3, h * 3);
}

function rack(node: Node, f: Fixture, sku: Sku, count: number, width: number, height: number, changing: boolean) {
    const box = paint(node);
    const w = width - 3, h = height - 4;
    const trim = format && f.level === 1 ? shops[format].color : ['', '#bb7846', '#4d8978', '#376053'][f.level];
    const edge = f.level === 3 ? '#ffd16a' : format === 2 ? '#99ebff' : '#ffe0a3';
    const cols = f.rotated ? (f.level === 3 ? 3 : 2) : (f.level === 1 ? 3 : 4);
    const rows = levelCapacity[f.level] / cols;
    const labelHeight = Math.min(21, Math.max(12, h * 0.26));
    const cellH = (h - labelHeight - 6) / rows;
    box(3, 4, w, h, '#703b295b');
    box(0, 0, w, h, ink);
    box(2, 2, w - 4, h - 4, trim);
    box(3, 2, w - 6, 2, edge);
    box(5, 5, w - 10, h - labelHeight - 6, ['#72402b','#885264','#426384','#635239'][format]);
    for (let r = 0; r < rows; r++) {
        const bottom = 5 + cellH * (r + 1);
        const inset = changing && r * cellH < 20 ? 42 : 0;
        const cellW = (w - 10 - inset) / cols;
        box(4, bottom - 4, w - 8, 4, ink);
        box(3, bottom - 4, w - 6, 2, edge);
        for (let c = 0; c < cols; c++) {
            const mid = 5 + inset + (c + 0.5) * cellW;
            if (c) box(mid - cellW / 2, bottom - cellH, 1, cellH - 4, '#5f3425');
            if (r * cols + c >= count) continue;
            const scale = Math.min(0.75, (cellH - 5) / 27, (cellW - 1) / 25);
            drawProduct((x, y, width, height, color) =>
                box(mid + (x - 10) * scale, bottom - 4 + (y - 27) * scale, width * scale, height * scale, color),
                sku, 0, 0);
        }
    }
    box(4, h - labelHeight, w - 8, labelHeight - 3, count ? cream : '#ffd6ad');
    const y = h - labelHeight / 2 - 1;
    const size = Math.min(13, labelHeight - 3);
    setLabel(node, 'Product', products[sku].name, w * 0.32, y, w * 0.49, size);
    setLabel(node, 'Quantity', count + '/' + levelCapacity[f.level], w * 0.77, y, w * 0.33, size, green);
    const hint = setLabel(node, 'Empty', '空架', w / 2, (h - labelHeight) / 2, w - 10, 13, cream);
    hint.node.active = !count;
    if (!count) box(w * 0.2, (h - labelHeight) / 2 - 10, w * 0.6, 20, orange);
}

export class Furnishings {
    private alerts?: Node;
    private nodes: Node[] = [];
    private drawn: string[] = [];
    private root: Node;
    private interior: Node;
    private tap?: (index: number, event: EventTouch) => void;
    constructor(root: Node, interior: Node, tap?: (index: number, event: EventTouch) => void) {
        this.root = root;
        this.interior = interior;
        this.tap = tap;
        if (tap) {
            for (const name of ['Shelf_cola', 'Shelf_chips', 'Shelf_water', 'Shelf_bread', 'Checkout']) {
                const node = root.getChildByName(name);
                node.getComponent(ShopVisual).enabled = false;
                const index = this.nodes.length;
                node.on(Node.EventType.TOUCH_END, (event: EventTouch) => tap(index, event));
                this.nodes.push(node);
            }
            for (const name of ['CashDesk', 'CounterPlant']) interior.getChildByName(name).active = false;
        }
    }

    private changing = false;

    setPreparing(active: boolean) {
        this.changing = active;
    }

    hitsChange(index: number, event: EventTouch) {
        const badge = this.nodes[index].getChildByName('Change');
        return badge?.active && badge.getComponent(UITransform).hitTest(event.getLocation());
    }

    draw(layout: Layout, shop: ShopState, fill?: { sku: Sku; shown: number }, selected = -1) {
        const { cell, center } = grid(layout);
        const slots = capacities(layout);
        for (let i = layout.fixtures.length; i < this.nodes.length; i++) this.nodes[i].active = false;
        layout.fixtures.forEach((f, i) => {
            let node = this.nodes[i];
            // Undo, buying another kind of fixture and changing stores can reuse an index.
            if (node && i >= 5 && node.name !== f.kind + i) {
                node.active = false;
                node.destroy();
                this.drawn[i] = '';
                node = undefined;
            }
            if (!node) {
                node = part(this.root, f.kind + i, 0, 0, 1, 1);
                this.nodes[i] = node;
                if (this.tap) {
                    node.on(Node.EventType.TOUCH_END, (event: EventTouch) => this.tap(i, event));
                    node.setSiblingIndex(this.nodes[4].getSiblingIndex() + 1);
                }
            }
            node.active = !f.stored;
            if (f.stored) return;
            const { w, h } = footprint(f);
            const pos = center(f.x + (w - 1) / 2, f.y + (h - 1) / 2);
            place(node, pos.x, pos.y);
            const pad = isRack(f.kind) && f.level === 1 ? 0.87 : 0.97;
            const width = cell * w * pad, height = cell * h * 0.97;
            node.getComponent(UITransform).setContentSize(width * 3, height * 3);
            if (isRack(f.kind)) {
                const sku = shop.shelfProduct(f.kind);
                const total = fill?.sku === sku ? fill.shown : shop.stock[sku].shelf;
                const available = f.kind === 'cola' && sku === 'water' ? total - slots.water : total;
                const count = stockAt(layout, i, available);
                const key = [format, sku, count, f.level, f.rotated, width, height, this.changing].join('/');
                if (this.drawn[i] === key) return;
                this.drawn[i] = key;
                rack(node, f, sku, count, width, height, this.changing);
                if (this.tap) {
                    let badge = node.getChildByName('Change');
                    if (!badge) {
                        badge = part(node, 'Change', 0, 0, 46, 25);
                        const draw = paint(badge);
                        draw(0, 0, 46, 25, cream);
                        draw(2, 2, 42, 21, green);
                        caption(badge, 'Title', 23, 12, 40, 14, '换货', cream);
                    }
                    place(badge, 24, 13);
                    badge.active = this.changing;
                }
            } else if (f.kind === 'plant') {
                sprite(node, this.interior.getChildByName('EntryFern'), width / 2, height / 2, width * 0.75, height);
            } else {
                const box = paint(node);
                box(2, 3, width - 2, height - 3, '#71382e55');
                box(0, 0, width - 2, height - 3, ink);
                box(3, 3, width - 8, height - 9, '#be7452');
                box(4, 4, width - 10, height * 0.55, ['#e89c6c','#e8a9ac','#8dbad7','#f5ad5a'][format]);
                box(4, 5, width - 10, 2, '#ffd493');
                const a = width * 0.48, b = height * 0.1, s = Math.min(width / 115, height / 78);
                const till = (x: number, y: number, w: number, h: number, color: string) =>
                    box(a + x * s, b + y * s, w * s, h * s, color);
                till(0, 14, 44, 20, green);
                till(3, 17, 38, 14, '#84ba98');
                till(4, 0, 36, 24, green);
                till(7, 3, 30, 18, cream);
                till(12, 8, 20, 7, '#346957');
                for (let j = 0; j < 4; j++) till(6 + 9 * j, 26, 6, 4, cream);
                sprite(node, this.interior.getChildByName('CounterPlant'), width * 0.23, height * 0.3, 30*s, 42*s);
                box(5, height * 0.64, width - 12, height * 0.26, cream);
                setLabel(node, 'Title', '收银台', width / 2, height * 0.77, width - 12, Math.min(14, height * 0.22));
            }
        });
        if (selected >= 0) this.nodes[selected].setSiblingIndex(this.root.children.length - 1);
        const blocked = blockedRacks(layout);
        if (this.alerts) this.alerts.active = blocked.size > 0;
        if (!blocked.size) return;
        if (!this.alerts) this.alerts = part(this.root, 'RackWarnings', 180, 390, 360, 780);
        this.alerts.setSiblingIndex(this.root.children.length - 1);
        const badge = paint(this.alerts);
        // Pixel-art exclamation marks stay legible even on devices without emoji fonts.
        blocked.forEach(i => {
            const f = layout.fixtures[i];
            const r = Math.min(13, cell * 0.48);
            const { x, y } = center(f.x + footprint(f).w - 1, f.y);
            badge(x-r+2, y-r-1, r*2-4, r*2+2, cream);
            badge(x-r-1, y-r+2, r*2+2, r*2-4, cream);
            badge(x-r+3, y-r+1, r*2-6, r*2-2, '#ce3720');
            badge(x-r+1, y-r+3, r*2-2, r*2-6, '#ce3720');
            badge(x-2, y-r*0.62, 4, r*0.75, cream);
            badge(x-2, y+r*0.34, 4, 3, cream);
        });
    }
}
