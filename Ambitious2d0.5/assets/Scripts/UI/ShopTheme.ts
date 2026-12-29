import { Button, Color, EditBox, Graphics, Label, Node, Sprite, Toggle, UITransform, Widget } from 'cc';

/** 全局主题 v0.1。换肤只改这里，页面只负责布局和数据。见 docs/UI_STYLE.md。 */
export const palette = {
    sage: '#D9E4CE', pine: '#28493A', green: '#38725C', deep: '#19392D',
    cream: '#FFF5D8', paper: '#FFFAF0', floor: '#EFDBAC', grid: '#E1CA99',
    wood: '#855238', edge: '#67442B', plank: '#EDAC61', shelf: '#AF7348',
    orange: '#DF663D', gold: '#FED486', danger: '#B5391F', alert: '#DB512D',
    muted: '#657166', disabled: '#DBDECF', shadow: '#15312133', veil: '#132F25A8',
    water: '#318BB5', glass: '#CAEFF3', cola: '#532F23', red: '#E64931',
};
const p = palette;
export const type = { logo: 86, title: 48, action: 38, body: 34, small: 30, caption: 26 };
export const color = (hex: string) => new Color().fromHEX(hex);

export function child(parent: Node, name: string) {
    const node = new Node(name);
    node.layer = parent.layer;
    node.addComponent(UITransform);
    parent.addChild(node);
    return node;
}

/** 仅在手动布局的节点上接管位置，保留 Canvas 的自适应规则。 */
export function place(n: Node, x: number, y: number, w?: number, h?: number) {
    const widget = n.getComponent(Widget);
    if (widget) widget.enabled = false;
    n.setPosition(x, y);
    if (w !== undefined) n.getComponent(UITransform).setContentSize(w, h);
    return n;
}

export function text(l: Label, size = type.body, ink = p.pine, bold = true) {
    l.fontFamily = 'sans-serif';
    l.fontSize = size;
    l.lineHeight = Math.ceil(size * 1.28);
    l.color = color(ink);
    l.isBold = bold;
    l.enableWrapText = false;
    l.overflow = Label.Overflow.SHRINK;
    return l;
}

export function caption(parent: Node, name: string, value: string, x: number, y: number,
    width: number, size = type.body, ink = p.pine) {
    const node = place(child(parent, name), x, y, width, Math.ceil(size * 1.6));
    const label = text(node.addComponent(Label), size, ink);
    label.string = value;
    return label;
}

/** 用独立底图保留原节点、输入框、点击事件和预制体引用。 */
export function paint(n: Node) {
    const sprite = n.getComponent(Sprite);
    if (sprite) sprite.enabled = false;
    let layer = n.getChildByName('_ShopSkin');
    if (!layer) {
        layer = child(n, '_ShopSkin');
        layer.setSiblingIndex(0);
        layer.addComponent(Graphics);
    }
    const g = layer.getComponent(Graphics);
    g.clear();
    return g;
}

export function box(g: Graphics, x: number, y: number, w: number, h: number, fill: string, r = 0) {
    g.fillColor = color(fill);
    if (r) g.roundRect(x - w / 2, y - h / 2, w, h, r);
    else g.rect(x - w / 2, y - h / 2, w, h);
    g.fill();
}

export function card(n: Node, fill = p.paper, edge = p.edge, radius = 18, shadow = true) {
    const {width: w, height: h} = n.getComponent(UITransform);
    const g = paint(n);
    if (shadow) box(g, 0, -10, w, h, p.shadow, radius);
    box(g, 0, 0, w, h, edge, radius);
    box(g, 0, 0, w - 8, h - 8, fill, radius - 4);
    return g;
}

export function storefront(root: Node, headingHeight: number) {
    const bg = place(root.getChildByName('BackgroundLayer'), 0, 0, 1080, 2340);
    const g = paint(bg);
    box(g, 0, 0, 6000, 2600, p.sage);
    box(g, 0, -20, 1016, 2180, p.shadow, 42);
    box(g, 0, 0, 1016, 2180, p.pine, 42);
    box(g, 0, 0, 992, 2156, p.cream, 32);
    const top = 1090 - headingHeight;
    box(g, 0, (top-700)/2, 992, top+700, p.floor);
    for (let x = -396; x <= 396; x += 99) box(g, x, (top-700)/2, 2, top+700, p.grid);
    for (let y = -700; y < top; y += 85) box(g, 0, y, 992, 2, p.grid);
    box(g, 0, 1090-headingHeight/2, 1016, headingHeight, p.pine, 40);
    box(g, 0, top+20, 1016, 50, p.pine);
    box(g, 0, top-45, 992, 60, p.shadow, 12);
    for (let i = 0; i < 11; i++) {
        const x = (i-5)*90;
        const fill = i%2 ? p.cream : p.orange;
        box(g, x, top-32, 90, 64, fill, 12);
        box(g, x, top-20, 90, 40, fill);
    }
}

// 旧模板的彩色表情在不同平台渲染差异很大，常规控件只显示动作名。
function plainLabel(value: string) {
    return value.replace(/[🏠🏪🤝👥📋🧹😊📦💰🛒📐🗃📈️]/gu, '').trim();
}

const repaints = new WeakMap<Button, () => void>();
export function setEnabled(button: Button, enabled: boolean) {
    button.interactable = enabled;
    repaints.get(button)?.();
}

export function styleButton(button: Button, primary = false, destructive = false) {
    const node = button.node;
    const toggle = node.getComponent(Toggle);
    button.transition = Button.Transition.NONE;
    if (toggle?.checkMark) {
        toggle.checkMark.node.active = false;
        toggle.checkMark = null;
    }
    const {width, height} = node.getComponent(UITransform);
    const label = node.getComponentInChildren(Label);
    if (label) {
        label.string = plainLabel(label.string);
        place(label.node, 0, 0, width - 16, height - 8);
        if (node.name === 'CloseBtn') label.string = '×';
    }
    let hover = false, down = false;
    const redraw = () => {
        const enabled = button.interactable;
        const dark = primary || toggle?.isChecked;
        const edge = destructive ? p.danger : dark ? p.pine : p.edge;
        const fill = dark ? (down ? p.deep : hover ? p.green : p.pine)
            : (down ? p.gold : hover ? p.cream : p.paper);
        card(node, enabled ? fill : p.disabled, enabled ? edge : p.muted, 15, !down);
        if (label) text(label, height >= 90 ? type.action : type.small,
            !enabled ? p.muted : dark ? p.paper : edge);
    };
    repaints.set(button, redraw);
    const ev = Node.EventType;
    node.on(ev.MOUSE_ENTER, () => { hover = true; redraw(); });
    node.on(ev.MOUSE_LEAVE, () => { hover = down = false; redraw(); });
    node.on(ev.TOUCH_START, () => { down = true; redraw(); });
    const release = () => { down = false; redraw(); };
    node.on(ev.TOUCH_END, release);
    node.on(ev.TOUCH_CANCEL, release);
    if (toggle) node.on(Toggle.EventType.TOGGLE, () => {
        for (const peer of node.parent.children) repaints.get(peer.getComponent(Toggle))?.();
    });
    redraw();
}

/** 静态场景一次性套用，包含尚未激活的弹层。动态控件在创建时调用同一套方法。 */
export function styleControls(root: Node) {
    const mainActions = ['BtnNewGame', 'BtnStartGame', 'BtnGoShop', 'BtnNext', 'BtnConfirm', 'Action'];
    function visit(n: Node) {
        if (n.name === '_ShopSkin' || n.name === 'ShelfSlot') return;
        const input = n.getComponent(EditBox);
        if (input) {
            card(n, p.paper, p.edge, 14, false);
            input.placeholder = n.name === 'NameInput' ? '输入店铺名称' : '输入你的名字';
            if (input.textLabel) text(input.textLabel, type.body);
            if (input.placeholderLabel) text(input.placeholderLabel, type.body, p.muted, false);
            return;
        }
        const b = n.getComponent(Button);
        if (b) {
            if (n.name === 'CloseBtn' && !n.getComponentInChildren(Label))
                caption(n, 'Label', '×', 0, 0, 70);
            styleButton(b, mainActions.includes(n.name), ['FireBtn','ToggleBtn'].includes(n.name));
            return;
        }
        const l = n.getComponent(Label);
        if (l) {
            const size = n.getComponent(UITransform);
            if (size.width < 60) size.width = 110;
            l.string = plainLabel(l.string);
            text(l, type.body);
        }
        for (const c of n.children) visit(c);
    }
    visit(root);
}
