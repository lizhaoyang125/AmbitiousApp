import { Color, Graphics, Label, Node, UITransform } from 'cc';

// All positions are centers in the parent's top-left, 3:1 pixel grid.
export function place(node: Node, x: number, y: number) {
    const parent = node.parent.getComponent(UITransform);
    node.setPosition(x * 3 - parent.width / 2, parent.height / 2 - y * 3);
}

export function part(parent: Node, name: string, x: number, y: number, w: number, h: number) {
    const node = new Node(name);
    node.layer = parent.layer;
    parent.addChild(node);
    node.addComponent(UITransform).setContentSize(w * 3, h * 3);
    place(node, x, y);
    return node;
}

export const green = '#28493a', cream = '#fff5d8', ink = '#603d2e', orange = '#bd4826';

export function paint(node: Node) {
    const ui = node.getComponent(UITransform);
    const g = node.getComponent(Graphics) || node.addComponent(Graphics);
    g.clear();
    return (x: number, y: number, w: number, h: number, color: string) => {
        g.fillColor = new Color().fromHEX(color);
        g.rect(x * 3 - ui.width / 2, ui.height / 2 - (y + h) * 3, w * 3, h * 3);
        g.fill();
    };
}

export function caption(parent: Node, name: string, x: number, y: number, w: number,
                        size: number, str: string, color = green) {
    const label = part(parent, name, x, y, w, size + 10).addComponent(Label);
    label.fontSize = size * 3;
    label.lineHeight = (size + 3) * 3;
    label.isBold = true;
    label.enableWrapText = false;
    label.overflow = Label.Overflow.SHRINK;
    label.horizontalAlign = Label.HorizontalAlign.CENTER;
    label.verticalAlign = Label.VerticalAlign.CENTER;
    label.color = new Color().fromHEX(color);
    label.string = str;
    return label;
}

export function button(parent: Node, name: string, x: number, y: number, w: number,
                       title: string, onTap: () => void) {
    const node = part(parent, name, x, y, w, 40);
    const box = paint(node);
    box(0, 0, w, 40, '#1a382b');
    box(2, 2, w - 4, 34, '#397158');
    box(2, 2, w - 4, 2, '#76a179');
    caption(node, 'Title', w / 2, 19, w - 8, 15, title, cream);
    node.on(Node.EventType.TOUCH_END, onTap);
    return node;
}

// Original pixel shopper. Mirrored profile at the shelf and register.
export function drawShopper(node: Node, facing: 'up' | 'down' | 'left' | 'right',
                            step: number, carrying: boolean) {
    const rect = paint(node);
    const box = (x: number, y: number, w: number, h: number, color: string) =>
        rect(facing === 'left' ? 40 - x - w : x, y, w, h, color);
    const dark = '#322c38', hair = '#513439', skin = '#ffd39e';
    const side = facing === 'left' || facing === 'right';
    const back = facing === 'up';
    box(4, 46, 32, 4, '#7b472951');
    for (const direction of [-1, 1]) {
        const x = 15 + direction * 6;
        const y = 36 - Math.max(0, direction * step) * 3;
        box(x, y, 10, 12, dark);
        box(x + 2, y, 6, 6, '#3e6474');
        box(x + 2, y + 8, 6, 2, cream);
    }
    const dy = step === 0 ? 0 : -2;
    const pixel = (x: number, y: number, w: number, h: number, c: string) =>
        box(x, y + dy, w, h, c);
    pixel(8, 24, 24, 16, dark);
    pixel(10, 26, 20, 12, '#e47b32');
    pixel(12, 26, 16, 10, '#ffb532');
    pixel(18, 26, 4, 8, back ? '#ed9131' : cream);
    for (const x of (side ? [14] : [4, 28])) {
        pixel(x, 26, 8, 12, dark);
        pixel(x + 2, 26, 4, 6, '#ffba44');
        pixel(x + 2, 32, 4, 4, skin);
    }
    pixel(6, 8, 28, 16, dark);
    pixel(10, 4, 20, 22, dark);
    pixel(14, 2, 12, 4, dark);
    pixel(8, 10, 24, 10, hair);
    pixel(12, 6, 16, 10, hair);
    pixel(12, 8, 8, 2, '#905349');
    if (!back) {
        pixel(side ? 18 : 10, 14, side ? 14 : 8, 8, skin);
        pixel(22, 14, 8, 8, skin);
        pixel(12, 18, 16, 6, skin);
        pixel(side ? 28 : 24, 16, 2, 4, dark);
        if (!side) pixel(14, 16, 2, 4, dark);
        pixel(side ? 22 : 10, 20, 4, 2, '#f49072');
    }
    if (carrying) {
        pixel(28, 24, 6, 6, '#ce3826');
        pixel(26, 28, 10, 14, dark);
        pixel(26, 32, 10, 6, '#e34728');
        pixel(28, 34, 6, 2, cream);
    }
}
