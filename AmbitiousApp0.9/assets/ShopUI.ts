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
export const money = (value: number) => (value < 0 ? '−¥' : '¥')
    + String(Math.round(Math.abs(value) * 10) / 10).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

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

type ButtonStyle = 'primary' | 'quiet' | 'accent' | 'disabled';

export function styleButton(node: Node, style: ButtonStyle) {
    const w = node.getComponent(UITransform).width / 3;
    const box = paint(node);
    const [border, fill, highlight, text] = {
        primary: ['#1a382b', '#397158', '#76a179', cream],
        quiet: ['#ac8659', '#f5e7c0', '#fffbe8', ink],
        accent: ['#783322', orange, '#ed9254', cream],
        disabled: ['#a9a58f', '#dcd8c0', '#e9e5d4', '#666352'],
    }[style];
    box(0, 0, w, 40, border);
    box(2, 2, w - 4, 34, fill);
    box(2, 2, w - 4, 2, highlight);
    node.getChildByName('Title').getComponent(Label).color = new Color().fromHEX(text);
}

export function button(parent: Node, name: string, x: number, y: number, w: number,
                       title: string, onTap: () => void, style: ButtonStyle = 'primary') {
    const node = part(parent, name, x, y, w, 40);
    caption(node, 'Title', w / 2, 19, w - 8, 15, title);
    styleButton(node, style);
    node.on(Node.EventType.TOUCH_END, onTap);
    return node;
}
