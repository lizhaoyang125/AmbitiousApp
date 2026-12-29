import { _decorator, Component, Label, Node } from 'cc';
import { products, ShopState, skus, Sku } from './ShopState';
import { ShopVisual } from './ShopVisual';
import { button, caption, cream, drawShopper, green, ink, orange, paint, part, place } from './ShopUI';

const { ccclass } = _decorator;
const money = (value: number) => '¥' + String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const item = products.cola;

// Center of the aisle is x=180. Changes of stage commit the corresponding
// shop action once, independently of frame rate and walking animation.
const route = [
    { stage: 'enter',    y: 720, to: 328, seconds: 4.5, facing: 'up' },
    { stage: 'choose',   y: 328, to: 328, seconds: 1.2, facing: 'left' },
    { stage: 'pick',     y: 328, to: 328, seconds: 1.2, facing: 'left' },
    { stage: 'carry',    y: 328, to: 611, seconds: 3.3, facing: 'down' },
    { stage: 'checkout', y: 611, to: 611, seconds: 1.1, facing: 'right' },
    { stage: 'pay',      y: 611, to: 611, seconds: 1.6, facing: 'right' },
    { stage: 'exit',     y: 611, to: 720, seconds: 1.4, facing: 'down' },
] as const;

@ccclass('ShopGame')
export class ShopGame extends Component {
    readonly state = new ShopState();
    private shopper: Node;
    private bubble: Node;
    private speech: Label;
    private ticketTitle: Label;
    private ticketLine: Label;
    private ticketValue: Label;
    private next: Node;
    private pause: Node;
    private modal: Node | null = null;
    private paused = false;
    private order = 0;
    private leg = 0;
    private elapsed = 0;
    private frame = -1;

    start() {
        for (const sku of skus) {
            const shelf = this.node.getChildByName('Shelf_' + sku);
            shelf.getChildByName('Product').getComponent(Label).string = products[sku].name;
            shelf.on(Node.EventType.TOUCH_END, () => this.details(sku), this);
            this.refreshShelf(sku);
        }
        this.node.getChildByName('Checkout').on(Node.EventType.TOUCH_END, () => this.details(), this);
        this.pause = part(this.node, 'Pause', 319, 39, 44, 46);
        this.pause.on(Node.EventType.TOUCH_END, this.togglePause, this);
        this.createTicket();
        this.shopper = part(this.node, 'Shopper', 180, 720, 40, 50);
        this.bubble = part(this.shopper, 'Bubble', 20, -21, 88, 32);
        this.speech = caption(this.bubble, 'Text', 44, 15, 82, 14, '', orange);
        this.refreshMoney();
        this.begin();
    }

    private createTicket() {
        const ticket = part(this.node, 'Ticket', 92, 603, 124, 90);
        const box = paint(ticket);
        box(3, 4, 124, 88, '#c99c64');
        box(0, 0, 124, 88, ink);
        box(2, 2, 120, 84, '#fffbe8');
        box(2, 2, 120, 25, green);
        for (let i = 0; i < 12; ++i) box(10 + i * 9, 56, 5, 1, '#c7ad83');
        this.ticketTitle = caption(ticket, 'Order', 62, 14, 110, 13, '', cream);
        this.ticketLine = caption(ticket, 'Item', 62, 42, 110, 15, '', ink);
        this.ticketValue = caption(ticket, 'Status', 62, 71, 114, 14, '');
        ticket.on(Node.EventType.TOUCH_END, () => this.details(), this);
        this.next = button(this.node, 'Next', 92, 676, 124, '下一位  ›', () => this.begin());
    }

    private refreshMoney() {
        const hud = this.node.getChildByName('HUD');
        hud.getChildByName('Cash').getComponent(Label).string = money(this.state.cash);
        hud.getChildByName('Gross').getComponent(Label).string = money(this.state.gross);
    }

    private refreshShelf(sku: Sku) {
        const shelf = this.node.getChildByName('Shelf_' + sku);
        const count = this.state.stock[sku].shelf;
        shelf.getComponent(ShopVisual).draw(count);
        shelf.getChildByName('Quantity').getComponent(Label).string = count + ' 件';
    }

    private begin() {
        if (this.paused || this.modal || !this.state.stock.cola.shelf) return;
        this.order = this.state.ledger.length + 1;
        this.shopper.active = true;
        this.next.active = false;
        this.ticketTitle.string = '第 ' + this.order + ' 单';
        this.ticketLine.string = item.name + ' × 1';
        this.ticketValue.string = '挑选中';
        this.leg = 0;
        this.elapsed = 0;
        this.enterLeg();
    }

    private enterLeg() {
        const { stage } = route[this.leg];
        this.frame = -1;
        this.bubble.active = stage === 'enter' || stage === 'pick' || stage === 'pay';
        if (this.bubble.active) {
            const box = paint(this.bubble);
            const inset = stage === 'pay' ? 23 : 0;
            box(inset, 0, 88 - inset * 2, 30, green);
            box(inset + 2, 2, 84 - inset * 2, 26, cream);
            box(39, 30, 10, 3, green);
            box(42, 33, 4, 3, green);
        }
        if (stage === 'enter') this.speech.string = '想买可乐';
        if (stage === 'pick') {
            if (!this.state.pick(this.order, 'cola')) throw new Error('取货失败');
            this.refreshShelf('cola');
            this.speech.string = '可乐 −1';
            this.ticketValue.string = '待付 ' + money(item.price);
        }
        if (stage === 'pay') {
            if (!this.state.pay(this.order)) throw new Error('收款失败');
            this.refreshMoney();
            this.speech.string = '+' + money(item.price);
            this.ticketLine.string = '实收 ' + money(item.price);
            this.ticketValue.string = '毛利 +' + money(item.price - item.cost);
        }
        this.pose();
    }

    update(dt: number) {
        if (this.paused || this.modal || !this.shopper.active) return;
        this.elapsed += Math.min(dt, 0.25);
        if (this.elapsed >= route[this.leg].seconds) {
            this.elapsed -= route[this.leg].seconds;
            if (++this.leg < route.length) this.enterLeg();
            else {
                this.shopper.active = false;
                this.next.active = this.state.stock.cola.shelf > 0;
                if (!this.next.active) this.ticketTitle.string = '可乐已售罄';
            }
        } else this.pose();
    }

    private pose() {
        const { y, to, seconds, facing, stage } = route[this.leg];
        place(this.shopper, 180, y + (to - y) * this.elapsed / seconds);
        const frame = y === to ? 0 : Math.floor(this.elapsed * 8) % 4;
        if (frame === this.frame) return;
        this.frame = frame;
        drawShopper(this.shopper, facing, [0, 1, 0, -1][frame],
            stage === 'pick' || stage === 'carry' || stage === 'checkout');
    }

    private togglePause() {
        this.paused = !this.paused;
        const box = paint(this.pause);
        if (this.paused) {
            box(2, 3, 40, 41, orange);
            for (let i = 0; i < 5; i++) box(15 + 3 * i, 13 + 2 * i, 3, 20 - 4 * i, cream);
        }
    }

    private details(sku?: Sku) {
        if (this.modal) return;
        const modal = this.modal = part(this.node, 'Details', 180, 390, 360, 780);
        paint(modal)(0, 0, 360, 780, '#162b27a8');
        const close = () => {
            modal.active = false;
            modal.destroy();
            this.modal = null;
        };
        modal.on(Node.EventType.TOUCH_END, close);
        const card = part(modal, 'Card', 180, 390, 284, 304);
        card.on(Node.EventType.TOUCH_END, event => event.propagationStopped = true);
        const box = paint(card);
        box(4, 6, 284, 304, '#19291c66');
        box(0, 0, 284, 304, green);
        box(3, 3, 278, 298, cream);
        box(3, 3, 278, 49, green);
        const shop = this.state;
        const title = sku ? products[sku].name + ' · 货架' : '当日流水';
        caption(card, 'Title', 142, 26, 252, 20, title, cream);
        const rows = sku ? [
            ['架上 / 容量', shop.stock[sku].shelf + ' / ' + products[sku].capacity],
            ['后仓库存', shop.stock[sku].backroom + ' 件'],
            ['进价', money(products[sku].cost)],
            ['售价', money(products[sku].price)],
            ['单件毛利', money(products[sku].price - products[sku].cost)],
        ] : [
            ['已收款', shop.ledger.length + ' 单'],
            ['销售收入', money(shop.revenue)],
            ['已售成本', money(shop.cost)],
            ['销售毛利', money(shop.gross)],
            ['当前现金', money(shop.cash)],
        ];
        rows.forEach(([key, value], i) => {
            const y = 77 + 36 * i;
            if (i === 4) for (let j = 0; j < 24; j++) box(23 + j * 10, y - 18, 5, 1, '#c7ad83');
            caption(card, 'Key' + i, 78, y, 130, 16, key, ink);
            caption(card, 'Value' + i, 210, y, 118, 17, value, i === 4 ? orange : green);
        });
        button(card, 'Close', 142, 266, 232, '关闭', close);
    }
}
