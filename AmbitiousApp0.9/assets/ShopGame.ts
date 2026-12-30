import { _decorator, Component, game, Game, Label, Node, Sprite, SpriteFrame, sys, UITransform } from 'cc';
import { products, requestFor, ShopState, Sku, skus, sportsDay, weekday } from './ShopState';
import { deliveryCard, weekReport, wholesaleForm } from './ShopWeekUI';
import { branchDialog, chainDialog } from './ShopChainUI';
import { drawProduct } from './ShopVisual';
import { Furnishings, targetRack } from './ShopFurnishings';
import { defaultLayout, isRack, Layout, plan, Point, Routes } from './ShopLayout';
import { editLayout } from './ShopEditor';
import { button, caption, cream, green, ink, money, orange, paint, part, place } from './ShopUI';
import { openPanel, Panel } from './ShopPanels';
import { clockText, closing, opening, ShopHours } from './ShopHours';
import { investmentDialog, settlement, shelfDialog, skipDialog } from './ShopDayUI';
import { checkVisit, Progress, ShopSave, Visit } from './ShopSave';
import { pose, ShopFloor } from './ShopFloor';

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
    private layout: Layout;
    private routes: Routes;
    private furnishings: Furnishings;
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
    private transfers: { sku: Sku; count: number; path: Point[] }[] = [];
    private walkTime = 0;
    private skipping = false;
    private preparing = true;
    private modal: Node | null = null;
    private paused = false;
    private refill: { sku: Sku; shown: number; time: number } | null = null;

    start() {
        const saved = this.saves.load(sys.localStorage, (p: Progress) => {
            const { state, other } = ShopState.restorePair(p.shop, p.other);
            const routes = plan(state.layout ?? defaultLayout(state.expanded), true);
            const visits = checkVisit(p, routes.desks.reduce((sum,d) => sum + d.spots.length, 0));
            if (other?.layout) plan(other.layout, true);
            for (const d of routes.desks) {
                if (visits.filter(v => v.desk === d.id && v.stage !== 'exit').length > d.spots.length)
                    throw Error('队伍人数超出过道容量');
            }
            for (const v of visits) {
                if (v.desk !== undefined && !routes.desks.some(d => d.id === v.desk)) throw Error('收银台不存在');
                if (v.x !== undefined) {
                    routes.path({ x: v.x, y: v.fromY }, routes.entrance);
                    if (v.path) for (const pt of v.path) routes.path(pt, routes.entrance);
                }
            }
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
        const interior = this.node.getChildByName('Interior');
        this.furnishings = new Furnishings(this.node, interior, i => {
            const kind = this.layout.fixtures[i].kind;
            if (kind === 'counter') this.details();
            else if (isRack(kind)) this.details(this.state.shelfProduct(kind));
        });
        const entry = this.node.getChildByName('Entrance');
        place(entry, 180, 680);
        entry.setScale(0.75, 0.75, 1);
        const mat = interior.getChildByName('EntryMat');
        place(mat, 180, 678);
        mat.setScale(0.75, 0.75, 1);
        for (const tree of ['EntryTree', 'EntryFern']) interior.getChildByName(tree).active = false;
        const backroom = this.node.getChildByName('Backroom');
        backroom.getComponent(Label).string = '后仓 · 进货  ›';
        backroom.getComponent(Label).fontSize = 48;
        backroom.getComponent(Label).lineHeight = 54;
        backroom.getComponent(UITransform).setContentSize(354, 120);
        backroom.on(Node.EventType.TOUCH_END, () => this.details('backroom'), this);
        this.node.getChildByName('ArtInfo').on(Node.EventType.TOUCH_END, () => this.details('credits'), this);
        this.pause = this.node.getChildByName('Pause');
        this.pause.on(Node.EventType.TOUCH_END, this.togglePause, this);
        const hud = this.node.getChildByName('HUD');
        this.clock = hud.getChildByName('Clock').getComponent(Label);
        this.dayLabel = hud.getChildByName('ClockTitle').getComponent(Label);
        this.jump = button(this.node, 'Wave', 281, 742, 134, '', () => this.requestJump(), 'accent');
        this.layoutButton = button(this.node, 'Layout', 70, 680, 110, '装修布局', () => this.decorate(), 'accent');
        this.adjustButton = button(this.node, 'Adjust', 291, 680, 108, '饮料换架', () => this.requestLayout(), 'quiet');
        this.investButton = button(this.node, 'Invest', 54, 195, 86, '投资', () => this.requestInvestment(), 'quiet');
        this.createClerk();
        button(this.node, 'Stores', 42, 108, 68, '门店 ›', () => this.showChain(), 'quiet').setScale(1, 0.82, 1);
        this.bindShop(saved?.visits);
        this.refreshClock();
        this.createTicket();
        this.saveWarning = caption(this.node, 'SaveWarning', 180, 108, 218, 13, '', cream);
        this.showWarning();
        this.refreshMoney();
        this.introductions = this.state.day === 1 ? this.introductions.filter(sku => !this.state.demand[sku]) : [];
        this.pause.getComponent(Sprite).spriteFrame = this.paused || this.preparing ? this.playIcon : this.pauseIcon;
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
        this.layout = this.state.layout ?? defaultLayout(this.state.expanded);
        this.routes = plan(this.layout, true);
        this.floor = new ShopFloor(this.state, sku => this.targetShelf(sku), visits, this.routes);
        this.furnishings.draw(this.layout, this.state);
        if (this.other) this.node.getChildByName('Sign').getComponent(Label).string = '小满 · ' + this.storeName;
        this.state.onAutoFill = (sku, count) => {
            if (!this.skipping) {
                this.transfers.push({ sku, count, path: this.routes.path(this.routes.backroom, this.targetShelf(sku)) });
            }
        };
    }

    private swapStores() {
        this.finishVisits(this.state.admitted);
        this.state.onAutoFill = undefined;
        [this.state, this.other] = [this.other, this.state];
        this.bindShop();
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
        const strip = part(this.node, 'OrderBar', 180, 742, 344, 62);
        paint(strip)(0, 0, 344, 62, green);
        strip.setSiblingIndex(this.jump.getSiblingIndex());
        const ticket = part(strip, 'Ticket', 101, 31, 194, 54);
        const box = paint(ticket);
        box(0, 0, 194, 54, '#fffbe8');
        box(0, 0, 194, 25, '#f4dfb4');
        this.ticketTitle = caption(ticket, 'Order', 57, 12, 109, 12, '', ink);
        this.ticketLine = caption(ticket, 'Item', 47, 39, 88, 13, '', ink);
        this.ticketValue = caption(ticket, 'Status', 144, 39, 96, 13, '');
        ticket.on(Node.EventType.TOUCH_END, () => this.details(), this);
        this.summary = caption(ticket, 'Totals', 152, 12, 80, 11, '', green);
    }

    private refreshMoney() {
        this.summary.string = '成交 ' + this.state.ledger.length + '   漏单 ' + this.state.missed;
        const hud = this.node.getChildByName('HUD');
        hud.getChildByName('Cash').getComponent(Label).string = money(this.state.cash);
        hud.getChildByName('Gross').getComponent(Label).string = money(this.state.gross);
    }

    private refreshClock() {
        this.layoutButton.active = this.preparing;
        this.adjustButton.active = this.preparing && this.state.day > 1 && this.state.slots.cola > 0;
        this.investButton.active = this.preparing && this.state.day >= 3 && !this.state.expanded && !this.state.managed;
        this.investButton.getChildByName('Title').getComponent(Label).string =
            this.state.wages || this.state.layout ? '今日排班' : '投资排班';
        this.dayLabel.string = '第' + this.state.day + '天 · ' + weekday(this.state.day);
        this.clock.string = clockText(this.hours.time);
        const end = this.hours.wave.end;
        this.jump.getChildByName('Title').getComponent(Label).string = this.preparing ? (this.routes.needsEdit ? '调整通道' : '开门营业')
            : this.hours.ended ? '等待离店' : clockText(end) + (end === closing ? ' 打烊 ›' : ' 下一波 ›');
    }

    private requestInvestment() {
        if (!this.preparing || this.modal || this.refill) return;
        this.modal = investmentDialog(this.node, this.state, this.walk[37], option => {
            this.dismiss();
            if (!option || !this.preparing) return;
            const changed = option === 'cancel' ? this.state.cancelClerk() : this.state.invest(option);
            if (!changed) return;
            this.bindShop();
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
        const legs = task.path.length - 1;
        const travel = Math.max(0.1, legs * this.routes.cell / 195);
        const returning = this.walkTime > travel + 0.35;
        const progress = Math.max(0, Math.min(1, (returning ? 2 * travel + 0.35 - this.walkTime : this.walkTime) / travel));
        const distance = progress * legs;
        const i = Math.max(0, Math.min(legs - 1, Math.floor(distance)));
        const a = task.path[i], b = task.path[i + 1] ?? a;
        place(this.clerk, a.x + (b.x - a.x) * (distance - i), a.y + (b.y - a.y) * (distance - i));
        const row = a.x === b.x ? ((a.y < b.y) !== returning ? 0 : 3) : ((a.x < b.x) !== returning ? 2 : 1);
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
            this.furnishings.draw(this.layout, this.state);
            this.checkpoint();
            this.details(this.state.shelfProduct('cola'));
        });
    }

    private requestJump() {
        if (this.modal || this.refill || this.hours.ended) return;
        if (this.preparing) {
            if (this.routes.needsEdit) return this.decorate();
            this.preparing = false;
            this.pause.getComponent(Sprite).spriteFrame = this.pauseIcon;
            this.refreshClock();
            this.begin();
            this.furnishings.draw(this.layout, this.state);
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
        this.furnishings.draw(this.layout, this.state);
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
        this.ticketTitle.string = this.preparing ? (this.hours.weekend ? '周末 · 60 人' : sportsDay(this.state.day) ? '校运会 · 水热销' : '开门前备货') : this.hours.wave.name + ' · 休息中';
        this.ticketLine.string = this.preparing ? '点击后仓进货' : next === closing ? '打烊时间' : '下一位顾客';
        this.ticketValue.string = this.preparing ? (this.state.managed ? '店长自动备货' : this.state.wages ? '开门自动理货' : '点击货架补货') : clockText(next);
    }

    private refreshProduct(sku: Sku, shown?: number) {
        this.furnishings.draw(this.layout, this.state, shown === undefined ? undefined : { sku, shown });
    }

    private targetShelf(sku: Sku) {
        const index = targetRack(this.layout, this.state, sku);
        return this.routes.stops.get(index) ?? { ...this.routes.entrance, facing: 'up' as const };
    }

    private decorate() {
        if (!this.preparing || this.modal || this.refill) return;
        this.modal = editLayout(this.node, this.state, saved => {
            this.dismiss();
            if (!saved) return;
            this.bindShop();
            this.refreshMoney();
            this.refreshClock();
            this.idleTicket();
            this.checkpoint();
        });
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
        if (this.floor.visits.length < this.floor.capacity && this.hours.ready(this.state.admitted)) {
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
        this.furnishings.draw(this.layout, this.state);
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
        while (this.shoppers.length < visits.length) this.shoppers.push(this.createShopper(this.shoppers.length));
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
            const pos = pose(v);
            const bubbleX = v.stage === 'pay' ? (pos.x > 180 ? -36 : 76)
                : Math.max(-34, Math.min(74, 20 + Math.max(0, 54 - pos.x) - Math.max(0, pos.x - 306)));
            place(view.bubble, bubbleX, -21);
            if (v.stage === 'enter') this.say(view, '想买' + item.name);
            if (v.stage === 'wait') this.say(view, '还有' + item.name + '吗？');
            if (v.stage === 'pick') this.say(view, item.name + ' −1');
            if (v.stage === 'miss') this.say(view, this.state.shelfCapacity(v.sku) ? '下次再来' : '没卖' + item.name + '了');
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
        const waiting = line.filter(other => other.desk === v.desk).length - 1;
        this.ticketTitle.string = '顾客 ' + v.id + (waiting > 0 ? ' · 排队 ' + waiting + ' 人' : '');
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
            this.furnishings.draw(this.layout, this.state);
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
            const { x, y, facing } = pose(v);
            place(view.node, x, y);
            const scale = Math.min(0.8, this.routes.cell / 48);
            view.node.setScale(scale, scale, 1);
            if (v.stage === 'enter' && v.elapsed > 0.65) view.bubble.active = false;
            const moving = v.path && v.path.length > 1 && v.elapsed < v.seconds;
            const frame = moving ? Math.floor(v.elapsed * 10) % 4 : 0;
            const row = { down: 0, left: 1, right: 2, up: 3 }[facing];
            const appearance = (v.id - 1) % (this.walk.length / 12 - (this.state.wages ? 1 : 0));
            const sprite = appearance * 12 + row * 3 + [1, 0, 1, 2][frame];
            if (view.frame === sprite) continue;
            view.frame = sprite;
            view.character.spriteFrame = this.walk[sprite];
            place(view.held, facing === 'left' ? 7 : 33, frame % 2 ? 36 : 34);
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
                this.furnishings.draw(this.layout, this.state);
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
