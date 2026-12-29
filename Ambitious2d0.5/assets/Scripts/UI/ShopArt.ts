import { Graphics, Node } from 'cc';
import { IShelfSlot } from '../Data/DataInterfaces';
import { box, color, caption, card, child, paint, palette as p, place, type } from './ShopTheme';

/** 开发期像素商品，其他类别保留原配置图标。每架最多画六个，数量以标签为准。 */
function product(g: Graphics, id: string, x: number) {
    const block = (dx: number, y: number, w: number, h: number, ink: string) =>
        box(g, x+dx, y, w, h, ink);
    if (id === 'cola' || id === 'water') {
        const water = id === 'water';
        const body = water ? p.glass : p.cola;
        const band = water ? p.water : p.red;
        block(0, 23, 39, 68, body);
        block(0, 58, 30, 14, body);
        block(0, 72, 18, 22, body);
        block(0, 83, 23, 9, band);
        block(0, 19, 39, 35, band);
        for (let i=0; i<5; i++) block(i*5-10, i*3+12, 8, 6, p.paper);
    } else if (id === 'bread') {
        box(g, x, 27, 47, 78, p.plank, 15);
        box(g, x, 25, 37, 65, p.gold, 10);
        for (let j=0; j<2; j++)
            for (let i=0; i<4; i++) block(i*5-9, 12+i*4+j*18, 7, 5, p.plank);
    } else {
        block(0, 30, 45, 82, p.orange);
        block(0, 68, 49, 10, p.gold);
        block(0, -7, 49, 10, p.gold);
        box(g, x, 30, 33, 33, p.gold, 15);
        block(0, 30, 25, 7, p.red);
    }
}

export function drawShelf(node: Node, slot: IShelfSlot | null, urgent: boolean) {
    const g = card(node, p.wood, p.edge, 14);
    if (urgent) {
        g.strokeColor = color(p.alert);
        g.lineWidth = 7;
        g.roundRect(-211, -116, 422, 232, 22);
        g.stroke();
        box(g, 0, -63, 380, 68, p.danger, 8);
    }
    box(g, 0, 38, 378, 116, p.shelf);
    box(g, 0, 32, 354, 94, p.wood);
    box(g, 0, 92, 378, 10, p.gold);
    box(g, 0, -22, 378, 12, p.plank);
    const custom = slot && ['bread','chips','water','cola'].includes(slot.itemId);
    if (custom) for (let i=0; i<Math.min(6,slot.stock); i++) product(g, slot.itemId, -144+i*58);
    return !!custom;
}

/** 小店员与短提示共用底图。 */
export function tip(parent: Node, y: number) {
    const bubble = place(child(parent, 'ShopTip'), 64, y, 652, 102);
    const g = card(bubble, p.paper, p.edge, 20, false);
    const colors: Record<string,string> = {
        h:p.plank, b:p.edge, s:p.gold, w:p.paper, g:p.green, d:p.pine,
    };
    const rows = ['...hhhhhh...', '..hhhhhhhh..', '.hhhhhhhhhh.', 'hbbbbbbbbbbb',
        '.bbbssssssb.', '.bbssbssbsb.', '..bssbssbs..', '...ssssss...', '..gggwwggg..',
        '.gggggggggg.', '.ssggggggss.', '...gggggg...', '...dddddd...', '...bb..bb...'];
    rows.forEach((line,j) => [...line].forEach((c,i) => {
        if (colors[c]) box(g, -475+i*11, 72-j*11, 11, 11, colors[c]);
    }));
    return caption(bubble, 'Message', '', 0, 0, 602, type.body, p.edge);
}
