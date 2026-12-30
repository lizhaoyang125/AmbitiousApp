import { _decorator, Component, game, Game, Label, Node, Sprite, SpriteFrame, sys, UITransform } from 'cc';
import { products, requestFor, ShopState, skus, Sku, sportsDay, weekday } from './ShopState';
import { deliveryCard, weekReport, wholesaleForm } from './ShopWeekUI';
import { branchDialog, chainDialog } from './ShopChainUI';
import { drawProduct, ShopVisual } from './ShopVisual';
import { button, caption, cream, green, ink, money, orange, paint, part, place } from './ShopUI';
import { openPanel, Panel } from './ShopPanels';
import { clockText, closing, opening, ShopHours } from './ShopHours';
import { investmentDialog, settlement, shelfDialog, skipDialog } from './ShopDayUI';
import { checkVisit, Facing, Progress, ShopSave, Visit } from './ShopSave';
import { maxShoppers, positionY, ShopFloor } from './ShopFloor';

const { ccclass, property } = _decorator;

interface ShopperView {
    node: Node;
    character: Sprite;
    held: Node;
    bubble: Node;
    speech: Label;
    visit?: Visit;
    frame: number;
}

@ccclass('ShopGame')
export class ShopGame extends Component {
    // Super Retro World #01, #02, #05, #17 in blocks of 12, columns step/idle/step, rows down/left/right/up.
    @property([SpriteFrame])
    walk: SpriteFrame[] = [];
    @property(SpriteFrame)
    pauseIcon: SpriteFrame = null;
    @property(SpriteFrame)
    playIcon: SpriteFrame = null;

    private floor: ShopFloor;
    private shoppers: ShopperView[] = [];
    state = new ShopState();
    private other?: ShopState;
    private saves = new ShopSave();
    private saveWarning: Label;
    private checkpointTime = 0;
    private ticketTitle: Label;
    private ticketLine: Label;
    private ticketValue: Label;
    private summary: Label;
    private pause: Node;
    private hours = new ShopHours();
    private clock: Label;
    private dayLabel: Label;
    private jump: Node;
    private layoutButton: Node;
    private adjustButton: Node;
    private investButton: Node;
    private clerk: Node;
    private clerkSprite: Sprite;
    private parcel: Node;
    private taskLabel: Label;
    private transfers: { sku: Sku; count: number; slot: Sku }[] = [];
    private walkTime = 0;
    private skipping = false;
    private preparing = false;
    private modal: Node | null = null;
    private paused = false;
    private refill: { sku: Sku; shown: number; time: number } | null = null;

    start() {
        const saved = this.saves.load(sys.localStorage, (p: Progress) => {
            const visits = checkVisit(p, maxShoppers);
            const { state, other } = ShopState.restorePair(p.shop, p.other);
            // Pre-weekend saves still finish the current day with 50 visitors.
            const hours = ShopHours.restore(p.minutes, state.admitted, p.weekend || p.preparing ? state.day : 1,
                'arrivals' in p ? p.arrivals : undefined);
            if ((state.closed && (!hours.ended || visits.length))
                || (p.preparing && (state.admitted || p.minutes !== opening))
                || (!p.preparing && !state.admitted)) throw Error('营业进度不完整');
            return { state, other, hours, p, visits };
        });
        if (saved) {
            this.state = saved.state;
            this.other = saved.other;
            this.hours = saved.hours;
            this.preparing = saved.p.preparing;
            this.paused = saved.p.paused;
        }
        for (const slot of skus) {
            const shelf = this.node.getChildByName('Shelf_' + slot);
            shelf.on(Node.EventType.TOUCH_END, () => this.details(this.state.shelfProduct(slot)), this);
            const empty = part(shelf, 'Empty', 62, 53, 100, 34);
            paint(empty)(0, 0, 100, 34, orange);
            caption(empty, 'Hint', 50, 17, 94, 14, '', cream);
            this.refreshShelf(slot);
        }
        const backroom = this.node.getChildByName('Backroom');
        backroom.getComponent(Label).string = '后仓 · 进货  ›';
        backroom.getComponent(UITransform).setContentSize(360, 126);
        backroom.on(Node.EventType.TOUCH_END, () => this.details('backroom'), this);
        this.node.getChildByName('Checkout').on(Node.EventType.TOUCH_END, () => this.details(), this);
        this.node.getChildByName('ArtInfo').on(Node.EventType.TOUCH_END, () => this.details('credits'), this);
        this.pause = this.node.getChildByName('Pause');
        this.pause.on(Node.EventType.TOUCH_END, this.togglePause, this);
        const hud = this.node.getChildByName('HUD');
        this.clock = hud.getChildByName('Clock').getComponent(Label);
        this.dayLabel = hud.getChildByName('ClockTitle').getComponent(Label);
        this.jump = button(this.node, 'Wave', 263, 677, 126, '', () => this.requestJump());
        this.jump.setScale(1, 0.88, 1);
        this.layoutButton = button(this.node, 'Layout', 180, 239, 272, '', () => this.requestLayout(), 'accent');
        this.adjustButton = button(this.node, 'Adjust', 105, 239, 158, '调整货架 ›', () => this.requestLayout(), 'quiet');
        this.investButton = button(this.node, 'Invest', 263, 239, 142, '', () => this.requestInvestment(), 'accent');
        this.createClerk();
        button(this.node, 'Stores', 42, 108, 68, '门店 ›', () => this.showChain(), 'quiet').setScale(1, 0.82, 1);
        this.bindShop(saved?.visits);
        this.refreshClock();
        this.createTicket();
        for (let i = 0; i < maxShoppers; i++) this.shoppers.push(this.createShopper(i));
        this.saveWarning = caption(this.node, 'SaveWarning', 180, 108, 218, 13, '', cream);
        this.showWarning();
        this.refreshMoney();
        this.introductions = this.state.day === 1 ? this.introductions.filter(sku => !this.state.demand[sku]) : [];
        this.pause.getComponent(Sprite).spriteFrame = this.paused || this.preparing ? this.playIcon : this.pauseIcon;
        if (!saved) this.begin();
        this.renderFloor();
        if (!saved) this.checkpoint();
        if (this.state.closed) {
            if (this.other) this.showChain();
            else this.showSettlement();
        }
        game.on(Game.EVENT_HIDE, this.checkpoint, this);
    }

    onDestroy() {
        game.off(Game.EVENT_HIDE, this.checkpoint, this);
    }

    private get storeName() { return this.other ? (this.state.branch ? '分店' : '首店') : ''; }

    private bindShop(visits?: Visit[]) {
        this.floor = new ShopFloor(this.state, sku => this.targetShelf(sku), visits);
        if (this.other) this.node.getChildByName('Sign').getComponent(Label).string = '小满 · ' + this.storeName;
        this.state.onAutoFill = (sku, count) => {
            this.refreshProduct(sku);
            if (!this.skipping) {
                const slot = sku === 'water' && this.state.stock.water.shelf > this.state.slotCapacity ? 'cola' : sku;
                this.transfers.push({ sku, count, slot });
            }
        };
    }

    private swapStores() {
        this.finishVisits(this.state.admitted);
        this.state.onAutoFill = undefined;
        [this.state, this.other] = [this.other, this.state];
        this.bindShop();
        for (const slot of skus) this.refreshShelf(slot);
        this.refreshClock();
        this.refreshMoney();
        this.renderFloor();
        this.checkpoint();
    }

    private showChain() {
        if (this.modal || this.refill) return;
        this.modal = chainDialog(this.node, this.state, this.other, action => {
            if (action === 'next') return this.nextMorning();
            this.dismiss();
            if (action === 'back') return;
            if (action === 'switch' || action === 'otherReceipt') this.swapStores();
            if (action === 'receipt' || action === 'otherReceipt') this.showSettlement();
            if (action === 'manage') {
                if (this.state.setManager(!this.state.managed)) {
                    this.refreshClock();
                    this.refreshMoney();
                    this.idleTicket();
                    this.checkpoint();
                }
                this.showChain();
            }
            if (action === 'fund') this.modal = branchDialog(this.node, this.state, choice => {
                this.dismiss();
                const branch = choice === 'open' && this.state.openBranch();
                if (!branch) return this.showChain();
                this.other = branch;
                this.swapStores();
            });
        });
    }

    private checkpoint() {
        this.saves.write(sys.localStorage, {
            other: this.other?.snapshot(),
            shop: this.state.snapshot(), minutes: this.hours.exactTime, weekend: this.hours.weekend, paused: this.paused,
            preparing: this.preparing, visits: this.floor.visits, arrivals: this.hours.arrivals,
        });
        this.checkpointTime = 0;
        this.showWarning();
    }

    private showWarning() {
        this.saveWarning.node.active = !!this.saves.warning;
        this.node.getChildByName('Sign').active = !this.saves.warning;
        if (this.saves.warning) {
            this.saveWarning.string = this.saves.warning;
            this.saveWarning.color = this.ticketValue.color;
        }
    }

    private createShopper(index: number): ShopperView {
        const node = part(this.node, index ? 'Shopper' + (index + 1) : 'Shopper', 180, 720, 40, 50);
        node.setScale(0.8, 0.8, 1);
        const shadow = paint(node);
        shadow(4, 46, 32, 4, '#642f2655');
        shadow(8, 44, 24, 2, '#642f2655');
        const character = part(node, 'Customer', 20, 23, 40, 50).addComponent(Sprite);
        character.sizeMode = Sprite.SizeMode.CUSTOM;
        const held = part(node, 'Held', 31, 36, 30, 30);
        held.setScale(0.56, 0.56, 1);
        const bubble = part(node, 'Bubble', 20, -21, 120, 32);
        const speech = caption(bubble, 'Text', 60, 15, 114, 14, '', orange);
        return { node, character, held, bubble, speech, frame: -1 };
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
        const summary = part(this.node, 'Daily', 92, 664, 124, 28);
        paint(summary)(0, 0, 124, 28, green);
        this.summary = caption(summary, 'Totals', 62, 14, 118, 12, '', cream);
        summary.on(Node.EventType.TOUCH_END, () => this.details(), this);
    }

    private refreshMoney() {
        this.summary.string = '成交 ' + this.state.ledger.length + '   漏单 ' + this.state.missed;
        const hud = this.node.getChildByName('HUD');
        hud.getChildByName('Cash').getComponent(Label).string = money(this.state.cash);
        hud.getChildByName('Gross').getComponent(Label).string = money(this.state.gross);
    }

    private refreshClock() {
        const choice = this.state.day >= 3 && !this.state.expanded && !this.state.managed;
        this.layoutButton.active = this.preparing && !choice;
        this.adjustButton.active = this.investButton.active = this.preparing && choice;
        if (this.preparing) {
            this.investButton.getChildByName('Title').getComponent(Label).string = this.state.wages ? '今日排班 ›' : '第一笔投资 ›';
            this.layoutButton.getChildByName('Title').getComponent(Label).string =
                (this.state.expanded ? '已扩容 · 每架 ' + this.state.slotCapacity + ' 件'
                    : sportsDay(this.state.day) ? '校运会 · 矿泉水热销' : '今日客流正常') + '    调整货架 ›';
        }
        this.dayLabel.string = '第' + this.state.day + '天 · ' + weekday(this.state.day);
        this.clock.string = clockText(this.hours.time);
        const end = this.hours.wave.end;
        this.jump.getChildByName('Title').getComponent(Label).string = this.preparing ? '开门营业'
            : this.hours.ended ? '等待离店' : clockText(end) + (end === closing ? ' 打烊 ›' : ' 下一波 ›');
    }

    private requestInvestment() {
        if (!this.preparing || this.modal || this.refill) return;
        this.modal = investmentDialog(this.node, this.state, this.walk[37], option => {
            this.dismiss();
            if (!option || !this.preparing) return;
            const changed = option === 'cancel' ? this.state.cancelClerk() : this.state.invest(option);
            if (!changed) return;
            for (const slot of skus) this.refreshShelf(slot);
            this.refreshMoney();
            this.refreshClock();
            this.idleTicket();
            this.checkpoint();
        });
    }

    private createClerk() {
        this.clerk = part(this.node, 'Clerk', 180, 233, 34, 42);
        this.clerkSprite = part(this.clerk, 'Worker', 17, 21, 34, 42).addComponent(Sprite);
        this.clerkSprite.sizeMode = Sprite.SizeMode.CUSTOM;
        this.parcel = part(this.clerk, 'Parcel', 28, 30, 30, 30);
        this.parcel.setScale(0.6, 0.6, 1);
        const badge = part(this.clerk, 'Badge', 17, -14, 96, 24);
        paint(badge)(0, 0, 96, 24, green);
        this.taskLabel = caption(badge, 'Task', 48, 12, 92, 13, '', cream);
        this.clerk.active = false;
    }

    // Transfers are already booked. Only their walking animation is skipped on fast-forward.
    private animateClerk(dt: number) {
        const task = this.transfers[0];
        if (!task) return;
        if (!this.walkTime) {
            this.clerk.active = true;
            this.taskLabel.string = '补' + products[task.sku].name + ' +' + task.count;
            drawProduct(paint(this.parcel), task.sku, 4, 0);
        }
        this.walkTime += dt;
        const shelf = this.node.getChildByName('Shelf_' + task.slot);
        const dest = 390 - shelf.position.y / 3;
        const travel = (dest - 227) / 200;
        const returning = this.walkTime > travel + 0.35;
        const progress = Math.min(1, (returning ? 2 * travel + 0.35 - this.walkTime : this.walkTime) / travel);
        const left = shelf.position.x < 0;
        place(this.clerk, 180 + (left ? -17 : 17) * progress, 227 + (dest - 227) * progress);
        const row = returning ? 3 : progress === 1 ? (left ? 1 : 2) : 0;
        this.clerkSprite.spriteFrame = this.walk[36 + row * 3 + [1, 0, 1, 2][Math.floor(this.walkTime * 10) % 4]];
        this.parcel.active = !returning;
        this.taskLabel.node.parent.active = !returning;
        if (progress <= 0) {
            this.walkTime = 0;
            this.transfers.shift();
            this.clerk.active = false;
        }
    }

    private requestLayout() {
        if (!this.preparing || this.modal || this.refill) return;
        this.modal = shelfDialog(this.node, this.state, confirmed => {
            this.dismiss();
            if (!confirmed || !this.preparing || !this.state.changeShelf()) return;
            this.refreshShelf('cola');
            this.refreshShelf('water');
            this.checkpoint();
            this.details(this.state.shelfProduct('cola'));
        });
    }

    private requestJump() {
        if (this.modal || this.refill || this.hours.ended) return;
        if (this.preparing) {
            this.preparing = false;
            for (const slot of skus) this.refreshShelf(slot);
            this.pause.getComponent(Sprite).spriteFrame = this.pauseIcon;
            this.refreshClock();
            this.begin();
            this.refreshMoney();
            this.renderFloor();
            this.checkpoint();
            return;
        }
        this.modal = skipDialog(this.node, this.hours, this.state, confirmed => {
            this.dismiss();
            if (!confirmed) return;
            this.finishVisits(this.hours.waveEndCount);
            this.hours.skip();
            this.renderFloor();
            this.refreshClock();
            if (this.hours.ended) this.closeShop();
            else this.checkpoint();
        });
    }

    private dismiss() {
        this.modal.active = false;
        this.modal.destroy();
        this.modal = null;
    }

    private closeShop() {
        const report = this.state.closeDay();
        if (!report || (this.other && !this.other.closeDay())) throw new Error('仍有顾客未结算');
        this.refreshClock();
        this.refreshMoney();
        this.checkpoint();
        if (this.other) this.showChain();
        else this.showSettlement();
    }

    private finishReceipt() {
        if (!this.other) return this.nextMorning();
        this.dismiss();
        this.showChain();
    }

    private showSettlement() {
        if (this.state.delivery) {
            this.showDelivery();
            return;
        }
        const report = this.state.report(this.state.day);
        this.modal = settlement(this.node, report, this.state.report(report.day - 1), () => {
            if (report.day % 7 === 0) this.showWeek(report.day, false);
            else this.finishReceipt();
        }, undefined, this.storeName);
    }

    private showWeek(day: number, archive: boolean) {
        this.dismiss();
        this.modal = weekReport(this.node, this.state, day, () => {
            this.dismiss();
            if (archive) this.showHistory(day);
            else this.showSettlement();
        }, archive ? undefined : {
            skip: () => this.finishReceipt(),
            order: () => {
                this.dismiss();
                this.modal = wholesaleForm(this.node, this.state, () => this.showWeek(day, false), cart => {
                    if (!this.state.placeWholesale(cart)) return;
                    this.checkpoint();
                    this.dismiss();
                    this.showDelivery();
                });
            },
        }, this.storeName);
    }

    private showDelivery() {
        this.modal = deliveryCard(this.node, this.state.delivery, () => this.finishReceipt(), () => {
            if (!this.state.cancelWholesale()) return;
            this.checkpoint();
            this.showWeek(this.state.day, false);
        }, this.storeName);
    }

    private nextMorning() {
        const arrivals = [this.state, this.other].filter(shop => shop?.delivery);
        if (!this.state.nextDay() || (this.other && !this.other.nextDay())) throw Error('门店未完成结账');
        this.dismiss();
        this.hours = new ShopHours(this.state.day);
        this.preparing = true;
        for (const slot of skus) this.refreshShelf(slot);
        this.paused = false;
        this.pause.getComponent(Sprite).spriteFrame = this.playIcon;
        this.idleTicket();
        this.refreshClock();
        this.refreshMoney();
        this.checkpoint();
        const showArrival = () => {
            const shop = arrivals.shift();
            if (shop) this.modal = deliveryCard(this.node, shop.purchases[0], () => {
                this.dismiss();
                showArrival();
            }, undefined, this.other ? (shop.branch ? '分店' : '首店') : '', !!arrivals.length);
        };
        showArrival();
    }

    private idleTicket() {
        const next = this.hours.nextTime(this.state.admitted);
        this.ticketTitle.string = this.preparing ? (this.hours.weekend ? '周末 · 60 人' : '开门前备货') : this.hours.wave.name + ' · 休息中';
        this.ticketLine.string = this.preparing ? '点击后仓进货' : next === closing ? '打烊时间' : '下一位顾客';
        this.ticketValue.string = this.preparing ? (this.state.managed ? '店长自动备货' : this.state.wages ? '开门自动理货' : '点击货架补货') : clockText(next);
    }

    private refreshShelf(slot: Sku, total?: number) {
        const sku = this.state.shelfProduct(slot);
        const shelf = this.node.getChildByName('Shelf_' + slot);
        const count = this.state.onShelf(slot, total);
        const visual = shelf.getComponent(ShopVisual);
        visual.part = sku;
        visual.draw(count, this.state.expanded);
        shelf.getChildByName('Product').getComponent(Label).string = products[sku].name;
        const empty = shelf.getChildByName('Empty');
        empty.active = count === 0;
        empty.getChildByName('Hint').getComponent(Label).string =
            (this.preparing || this.state.stock[sku].shelf ? '空架' : '售罄')
            + (this.state.stock[sku].backroom ? ' · 点补货' : ' · 去进货');
        shelf.getChildByName('Quantity').getComponent(Label).string = this.state.expanded
            ? count + '/' + this.state.slotCapacity : count + ' 件';
    }

    private refreshProduct(sku: Sku, total?: number) {
        for (const slot of skus) {
            if (this.state.shelfProduct(slot) === sku) this.refreshShelf(slot, total);
        }
    }

    private targetShelf(sku: Sku): { y: number; facing: Facing } {
        const upper = sku === 'water' && this.state.stock.water.shelf > this.state.slotCapacity;
        const shelf = this.node.getChildByName('Shelf_' + (upper ? 'cola' : sku));
        return { y: 395 - shelf.position.y / 3, facing: shelf.position.x < 0 ? 'left' : 'right' };
    }

    // Introduce each shelf once, then draw demand independently of availability.
    private introductions = skus.filter(sku => sku !== 'cola');

    private begin() {
        const index = this.state.admitted;
        const sku = requestFor(this.state.day, index, this.introductions);
        if (this.other) this.other.serve(requestFor(this.other.day, index, []));
        this.floor.enter(sku);
    }

    private step(dt: number) {
        const changed = this.floor.tick(dt);
        this.hours.tick(dt, this.state.admitted);
        if (this.floor.visits.length < maxShoppers && this.hours.ready(this.state.admitted)) {
            this.begin();
            return true;
        }
        return changed;
    }

    private finishVisits(endCount: number) {
        this.transfers.length = this.walkTime = 0;
        this.clerk.active = false;
        this.skipping = true;
        while (this.state.admitted < endCount) this.step(0.1);
        while (this.floor.visits.length) this.floor.tick(0.1);
        this.skipping = false;
        for (const slot of skus) this.refreshShelf(slot);
        this.refreshMoney();
    }

    private say(view: ShopperView, text: string) {
        view.bubble.active = true;
        const box = paint(view.bubble);
        const w = Math.min(120, 18 + 14 * text.length);
        box(60 - w / 2, 0, w, 30, green);
        box(62 - w / 2, 2, w - 4, 26, cream);
        box(55, 30, 10, 3, green);
        box(58, 33, 4, 3, green);
        view.speech.string = text;
    }

    private renderFloor() {
        const { visits } = this.floor;
        for (const view of this.shoppers) {
            view.node.active = !!view.visit && visits.indexOf(view.visit) >= 0;
        }
        for (const v of visits) {
            let view = this.shoppers.find(s => s.visit === v);
            if (!view) {
                view = this.shoppers.find(s => !s.node.active);
                view.visit = v;
                view.node.active = true;
                drawProduct(paint(view.held), v.sku, 4, 0);
            }
            const item = products[v.sku];
            view.held.active = ['pick', 'carry', 'queue', 'checkout'].indexOf(v.stage) >= 0;
            view.bubble.active = false;
            place(view.bubble, v.stage === 'pay' ? 76 : 20, -21);
            if (v.stage === 'enter') this.say(view, '想买' + item.name);
            if (v.stage === 'wait') this.say(view, '还有' + item.name + '吗？');
            if (v.stage === 'pick') this.say(view, item.name + ' −1');
            if (v.stage === 'miss') this.say(view, this.state.shelfCapacity(v.sku) ? '下次再来' : '没卖可乐了');
            if (v.stage === 'pay') this.say(view, '+' + money(item.price));
        }
        this.animateShoppers();
        this.refreshTicket();
    }

    private refreshTicket() {
        const { visits, line } = this.floor;
        const v = line[0] || visits.find(v => v.stage === 'wait') || visits[0];
        if (!v) return this.idleTicket();
        const item = products[v.sku];
        this.ticketTitle.string = '顾客 ' + v.id + (line.length > 1 ? ' · 排队 ' + (line.length - 1) + ' 人' : '');
        this.ticketLine.string = item.name + ' × 1';
        this.ticketValue.string = '挑选中';
        if (v.stage === 'wait') this.ticketValue.string = this.state.stock[v.sku].backroom
            ? '等补货 ' + Math.ceil(v.seconds - v.elapsed) + ' 秒' : '后仓无货';
        if (v.stage === 'pick' || v.stage === 'carry' || v.stage === 'queue') this.ticketValue.string = '待付 ' + money(item.price);
        if (v.stage === 'checkout') this.ticketValue.string = '结账中 ' + money(item.price);
        if (v.stage === 'miss' || v.stage === 'pay' || v.stage === 'exit') {
            const sale = this.state.ledger.find(s => s.id === v.id);
            if (sale) {
                this.ticketLine.string = '实收 ' + money(sale.price);
                this.ticketValue.string = '毛利 +' + money(sale.price - sale.cost);
            } else this.ticketValue.string = '漏单 · 未收款';
        }
    }

    update(dt: number) {
        // A manual transfer finishes visually even while customers are paused.
        if (this.refill) {
            const fill = this.refill;
            fill.time -= dt;
            if (fill.time <= 0) {
                fill.time += 0.085;
                if (++fill.shown >= this.state.stock[fill.sku].shelf) {
                    this.refill = null;
                }
                this.refreshProduct(fill.sku, fill.shown);
            }
            return;
        }
        if (this.paused || this.modal || this.preparing) return;
        this.animateClerk(dt);
        this.checkpointTime += dt;
        if (this.checkpointTime >= 2) this.checkpoint();
        const minute = this.hours.time;
        const changed = this.step(Math.min(dt, 0.25));
        if (minute !== this.hours.time) this.refreshClock();
        if (changed) {
            for (const slot of skus) this.refreshShelf(slot);
            this.refreshMoney();
            this.renderFloor();
            this.checkpoint();
        } else {
            this.animateShoppers();
            if (this.floor.visits.some(v => v.stage === 'wait')) this.refreshTicket();
        }
        if (this.hours.ended && !this.floor.visits.length) this.closeShop();
    }

    private animateShoppers() {
        for (const view of this.shoppers) {
            if (!view.node.active) continue;
            const v = view.visit;
            const y = positionY(v);
            const entering = v.stage === 'enter';
            const left = 168, right = 192;
            let x = v.facing === 'left' ? left : right;
            if (entering) {
                const target = this.targetShelf(v.sku).facing === 'left' ? left : right;
                x = left + (target - left) * Math.max(0, 1 - Math.abs(y - v.toY) / 42);
            } else if (v.stage === 'carry' || v.stage === 'exit') {
                const start = v.stage === 'exit' && v.fromY === 611 ? right
                    : this.targetShelf(v.sku).facing === 'left' ? left : right;
                const end = v.stage === 'exit' ? 180 : right;
                x = start + (end - start) * Math.min(1, (y - v.fromY) / 42);
            }
            place(view.node, x, y);
            if (entering && y < 610) view.bubble.active = false;
            const moving = v.fromY !== v.toY && v.elapsed < v.seconds;
            const frame = moving ? Math.floor(v.elapsed * 10) % 4 : 0;
            const row = { down: 0, left: 1, right: 2, up: 3 }[v.facing];
            const appearance = (v.id - 1) % (this.walk.length / 12 - (this.state.wages ? 1 : 0));
            const sprite = appearance * 12 + row * 3 + [1, 0, 1, 2][frame];
            if (view.frame === sprite) continue;
            view.frame = sprite;
            view.character.spriteFrame = this.walk[sprite];
            place(view.held, v.facing === 'left' ? 7 : 33, frame % 2 ? 36 : 34);
        }
    }

    private togglePause() {
        if (this.preparing) {
            this.requestJump();
            return;
        }
        this.paused = !this.paused;
        this.pause.getComponent(Sprite).spriteFrame = this.paused ? this.playIcon : this.pauseIcon;
        this.checkpoint();
    }

    private showHistory(day: number) {
        this.modal = settlement(this.node, this.state.report(day), this.state.report(day - 1), () => {
            this.dismiss();
            this.details('ledger');
        }, {
            first: this.state.firstDay, count: this.state.firstDay + this.state.history.length - 1,
            week: () => this.showWeek(day, true),
            show: target => {
                this.dismiss();
                this.showHistory(target);
            },
        }, this.storeName);
    }

    private redirectAfterRefill() {
        this.floor.restocked();
        this.renderFloor();
    }

    private details(target: Panel = 'ledger', focus?: Sku) {
        if (this.modal) return;
        if (this.refill) {
            this.refreshProduct(this.refill.sku);
            this.refill = null;
        }
        this.modal = openPanel(this.node, this.state, target, {
            onClose: () => this.modal = null,
            onHistory: () => this.showHistory(this.state.day - 1),
            navigate: (next, sku) => this.details(next, sku),
            onPurchase: () => {
                this.refreshMoney();
                for (const sku of skus) this.refreshShelf(sku);
                this.redirectAfterRefill();
                this.checkpoint();
            },
            onRestock: (sku, count) => {
                const before = this.state.stock[sku].shelf - count;
                this.redirectAfterRefill();
                this.refill = { sku, shown: before, time: 0.12 };
                this.checkpoint();
            },
        }, focus);
    }
}
