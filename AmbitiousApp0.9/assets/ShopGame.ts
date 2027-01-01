import { _decorator, Component, EventTouch, game, Game, Label, Node, Sprite, SpriteFrame, sys, UITransform } from 'cc';
import { showAssets } from './ShopAssets';
import { marketBulletin } from './CityRoom';
import { dailyHome,homeBackdrop,showCalendar } from './CityCalendar';
import { advanceFleet } from './ShopFleet';
import { Listing, storePoint, districtShares, rivals, neighborhood, warehousePoint } from './CityView';
import { destinations, Facility } from './CityMarket';
import { confirmTaxi,placeName } from './CityTravel';
import { showSchool } from './CitySchool';
import { showDealer } from './CityMotors';
import { talentMarket } from './CityTalent';
import { showWarehouse, WarehouseAccess, MapFocus } from './CityWarehouse';
import { cityLaunch, shopSuppliers } from './CityMap';
import { shopMenu } from './ShopMenu';
import { Destination, isStoreStop, StoreStop, storeStops, taxiFare, format, selectCatalog, shops, starterSite, products, volume, vehicleTypes, ShopState, Sku, skus, sportsDay, weekday } from './ShopState';
import { deliveryCard, weekReport, wholesaleForm } from './ShopWeekUI';
import { siteDialog, chainDialog } from './ShopChainUI';
import { drawProduct } from './ShopVisual';
import { Furnishings, targetRack } from './ShopFurnishings';
import { defaultLayout, starterLayout, isRack, Layout, migrateVisits, plan, Point, Routes } from './ShopLayout';
import { ShopViewport } from './ShopViewport';
import { editLayout } from './ShopEditor';
import { button, caption, cream, green, ink, money, orange, paint, part, place } from './ShopUI';
import { openPanel, Panel } from './ShopPanels';
import { clockText, closing, dailyVisitors, isWeekend, opening, wakeUp, ShopHours } from './ShopHours';
import { dayCard, investmentDialog, settlement, shelfDialog } from './ShopDayUI';
import { checkVisit, orderFromSupplier, Progress, ShopSave, Visit } from './ShopSave';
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
    private viewport: ShopViewport;
    private showLayout: (layout: Layout) => void;
    private choosing = false;
    private shoppers: ShopperView[] = [];
    state = new ShopState();
    private get background(){return this.state.stores.filter(s=>s!==this.state);}
    private get hasBranches(){return this.state.storeCount>1;}
    private saves = new ShopSave();
    private lease?: Listing;
    private saveId = -1;
    private saveWarning: Label;
    private checkpointTime = 0;
    private ticketTitle: Label;
    private ticketLine: Label;
    private ticketValue: Label;
    private summary: Label;
    private pause: Node;
    private speedButton: Node;
    private speed = 1;
    private clocks:ShopHours[]=[new ShopHours()];
    private get hours(){return this.clocks[this.state.storeIndex];}
    private get sharedClock(){return this.clocks.length===2 && this.clocks[0]===this.clocks[1];}
    private clock: Label;
    private dayLabel: Label;
    private jump: Node;
    private layoutButton: Node;
    private refillButton: Node;
    private investButton: Node;
    private clerk: Node;
    private clerkSprite: Sprite;
    private parcel: Node;
    private taskLabel: Label;
    private transfers: { sku: Sku; count: number; path: Point[] }[] = [];
    private walkTime = 0;
    private skipping = false;
    private preparing = true;
    private waking = false;
    private riding=false;
    private get owner(){return this.state.stores[0];}
    private get storefront():Destination {return storeStops[this.state.storeIndex];}
    private get playerTime(){
        if(this.state.closed)return this.owner.report(this.state.day).returnedAt??closing;
        if(this.waking)return wakeUp;
        return this.preparing?this.owner.arrival:this.hours.exactTime;
    }

    private go(to:Destination,focus?:MapFocus,manage=false) {
        if(this.riding || this.state.closed)return;
        const first=this.owner, depart=this.playerTime;
        const arrive=()=>{
            if(this.modal)this.dismiss();
            this.choosing=false;
            this.waking=false;
            const shop=isStoreStop(to);
            if(shop && to!==this.storefront)this.swapStores(storeStops.indexOf(to));
            this.refreshMoney();
            this.refreshClock();
            this.renderFloor();
            this.checkpoint();
            if(manage)return this.showChain();
            if(focus==='map')return this.menu(true);
            if(typeof focus==='object' && ('factory' in focus || 'rival' in focus || 'ads' in focus))return this.menu(true,focus);
            if(!shop)this.menu(true,focus ?? (typeof to==='number'?{home:to}:to==='talent'?'list':to));
        };
        if(first.location===to)return arrive();
        this.riding=true;
        confirmTaxi(this.node,first,to,depart,ok=>{
            this.riding=false;
            if(!ok || !first.ride(to,depart))return;
            if(!this.preparing){
                this.keepTrading(first.arrival);
                if(this.hours.ended)return this.closeAway();
            }
            arrive();
        },to==='warehouse' || to==='talent' || to==='school' || to==='dealer'?root=>{
            const access={...this.storageAccess(),preview:true};
            if(to==='school')showSchool(root,access);
            else if(to==='dealer')showDealer(root,access,undefined,focus==='trucks');
            else if(to==='warehouse')showWarehouse(root,access);
            else talentMarket(root,access);
        }:undefined);
    }
    private keepTrading(until:number){
        const count=this.hours.follow(until,this.state.admitted);
        this.finishVisits(count,false,until);
        this.advanceTrucks(until);
        this.furnishings.draw(this.layout,this.state);
    }

    private closeAway(){
        if(this.modal)this.dismiss();
        this.choosing=false;
        this.renderFloor();
        this.closeShop();
    }

    private waitForClose(){
        const {modal,card}=dayCard(this.node,'WaitForClose',292,'等到 20:00 打烊？');
        const home=this.owner.location===this.owner.homeIndex;
        caption(card,'Location',163,86,292,16,'当前 '+clockText(this.playerTime)+'   ·   '+placeName(this.owner.location));
        caption(card,'Trade',163,130,294,15,'门店继续接客，按当前排班和库存经营',ink);
        caption(card,'Return',163,173,296,15,home?'已在家，打烊后无需再付车费':this.owner.driving?'20:00 自动自驾回家，免车费':'20:00 自动打车回家，车费 '+money(taxiFare),orange);
        button(card,'Cancel',87,245,140,'取消',()=>{modal.active=false;modal.destroy();},'quiet');
        button(card,'Close',239,245,140,'确认等待',()=>{
            if(!modal.active || this.state.closed)return;
            modal.active=false;modal.destroy();
            this.keepTrading(closing);
            this.closeAway();
        },'accent');
    }

    private modal: Node | null = null;
    private paused = false;
    private refill: { sku: Sku; shown: number; time: number } | null = null;

    start() {
        const interior = this.node.getChildByName('Interior');
        this.viewport = new ShopViewport(this.node, this.node);
        const tap = (i: number, event: EventTouch) => {
            if (this.preparing && this.furnishings.hitsChange(i, event)) return this.changeRack(i);
            const kind = this.layout.fixtures[i].kind;
            if (kind === 'counter') this.details();
            else if (isRack(kind)) this.details(this.state.shelfProduct(kind));
        };
        this.showLayout = this.viewport.gameplay(tap);
        for (const name of ['Shelf_cola', 'Shelf_chips', 'Shelf_water', 'Shelf_bread', 'Checkout']) {
            this.node.getChildByName(name).setParent(this.viewport.world);
        }
        this.furnishings = new Furnishings(this.viewport.world, interior, tap);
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
        const date=part(this.node,'CalendarButton',53,41,104,80);
        caption(date,'Open',52,69,94,12,'游戏日历 ›','#e5cd98');
        date.on(Node.EventType.TOUCH_END,()=>this.calendar());
        const assets=part(this.node,'AssetsButton',154,41,96,80);
        caption(assets,'Open',48,69,94,12,'资产统计 ›','#e5cd98');
        assets.on(Node.EventType.TOUCH_END,()=>{
            if(this.modal || this.refill || this.riding)return;
            this.modal=showAssets(this.node,this.owner,()=>this.dismiss());
        });
        this.jump = button(this.node, 'Wave', 281, 742, 134, '', () => this.requestJump(), 'accent');
        this.speedButton = button(this.node, 'Speed', 70, 680, 110, '', () => {
            if (this.modal || this.preparing) return;
            this.speed = this.speed % 3 + 1;
            this.refreshClock();
            this.checkpoint();
        });
        this.layoutButton = button(this.node, 'Layout', 70, 680, 110, '装修布局', () => this.decorate(), 'accent');
        this.refillButton = button(this.node,'RefillAll',290,680,110,'后仓补架',()=>{
            if(!this.preparing || this.modal || this.refill || !this.state.restockAll())return;
            this.furnishings.draw(this.layout,this.state);
            this.refreshRefill();
            this.checkpoint();
        },'accent');
        this.investButton = button(this.node, 'Invest', 54, 195, 86, '投资', () => this.requestInvestment(), 'quiet');
        this.createClerk();
        button(this.node, 'Stores', 42, 108, 68, '地图 ›', () => this.menu(true), 'quiet').setScale(1, 0.82, 1);
        this.createTicket();
        this.saveWarning = caption(this.node, 'SaveWarning', 180, 108, 218, 13, '', cream);
        const launch = cityLaunch.next;
        cityLaunch.next = undefined;
        if (launch) this.enterShop(launch.slot, launch.fresh, launch.store, launch.lease, launch.facility);
        else this.menu();
        game.on(Game.EVENT_HIDE, this.checkpoint, this);
    }

    private menu(switching = false,focus?:MapFocus) {
        if (this.modal || this.refill) return;
        if (switching) this.checkpoint();
        this.choosing = true;
        this.modal = shopMenu(this.node, this.walk, (slot, fresh, store, lease, facility) => {
            if(switching && !fresh && (lease?.id??slot)===this.saveId){
                if(facility)return this.visitFacility(facility);
                return this.go(store??'first');
            }
            this.dismiss();
            this.enterShop(slot, fresh, store, lease, facility);
        }, switching, () => this.go(this.storefront,undefined,true),
        () => this.go(this.storefront),switching ? this.storageAccess(focus) : undefined);
    }

    private storageAccess(focus?:MapFocus): WarehouseAccess {
        return {saveId:this.saveId,waitForClose:!this.preparing && !this.state.closed && this.owner.location!==this.storefront?()=>this.waitForClose():undefined,
            travel:(to,where)=>this.go(to,where),resident:this.walk[1],time:this.playerTime,first:this.owner, branch:this.state.stores[1],
            name:(this.lease?this.lease.name+' · ':'')+shops[format].title,focus,recruit:job=>this.go('talent',job),
            changed:(market=false)=>{
                this.refreshMoney();
                if(this.preparing){
                    if(market || (this.owner.location==='school' && this.owner.todayLesson?.course==='marketing'))this.prepareHours();
                    this.refreshClock();this.idleTicket();
                }
                this.saveProgress();
            }};
    }

    private enterShop(slot: number, fresh: boolean, store?:StoreStop, lease?: Listing, facility?:Facility) {
        selectCatalog(Math.max(0, slot));
        this.lease = lease;
        this.saveId = lease?.id ?? slot;
        this.saves = new ShopSave(this.saveId);
        this.state.onAutoFill = undefined;
        this.transfers.length = this.walkTime = this.checkpointTime = 0;
        this.clerk.active = false;
        this.paused = false;
        this.preparing = true;
        this.speed = 1;
        const saved = this.saves.load(sys.localStorage, (p: Progress) => {
            if (lease && p.catalog !== slot) throw Error('铺位店型不匹配');
            const { state, other } = ShopState.restorePair(p.shop, p.other, p.extra);
            for(const d of state.acquisitions){
                if(!rivals.some(r=>r.slot===slot && r.name===d.name && r.size===d.size && r.rate===d.rate && r.pedestrians===d.pedestrians))
                    throw Error('收购档案与地图不匹配');
            }
            const routes = plan(state.layout ?? defaultLayout(state.expanded, state.site.size), true);
            const visits = checkVisit(p, routes.desks.reduce((sum,d) => sum + d.spots.length, 0));
            if (!p.shop.site && state.site.size) migrateVisits(state.site.size, visits);
            for(const s of state.stores)if(s!==state && s.layout)plan(s.layout,true);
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
                'arrivals' in p ? p.arrivals : undefined, !p.continuous, state.attraction, p.marketShares?.[state.storeIndex]??p.marketShare);
            const clocks=state.stores.map(s=>{
                if(s===state || (!p.extra && !s.acquiredName && !state.acquiredName && !p.otherArrivals && s.attraction===state.attraction))return hours;
                const saved=s===other?p.otherArrivals:p.extraArrivals;
                return ShopHours.restore(p.minutes,s.admitted,s.day,saved,false,s.attraction,p.marketShares?.[s.storeIndex]??p.marketShare);
            });
            if ((state.closed && (!hours.ended || visits.length))
                || (p.preparing && (state.admitted || p.minutes !== opening))
                || (!p.preparing && !state.admitted)) throw Error('营业进度不完整');
            const owner=state.stores[0];
            if(owner.location!==undefined && ((p.waking && (owner.trips.length || owner.location!==owner.homeIndex))
                || (!state.closed && !p.preparing && owner.arrival>p.minutes)))throw Error('出行进度与时钟不一致');
            return { state, clocks, p, visits };
        });
        if (lease && saved) fresh = false;
        this.waking=fresh || !saved || !!saved.p.waking;
        if (saved && !fresh) {
            this.state = saved.state;
            this.clocks=saved.clocks;
            this.preparing = saved.p.preparing;
            this.paused = saved.p.paused;
            this.speed = saved.p.speed === 2 || saved.p.speed === 3 ? saved.p.speed : 1;
        } else {
            const size = lease?.size ?? Math.max(0, slot);
            const layout=size ? starterLayout(size) : undefined;
            if(layout)plan(layout);
            this.state=ShopState.open(lease
                ? {size, mode:'rent', dailyRate:lease.rate, attraction:neighborhood(lease,format).attraction}
                : starterSite(size),layout);
        }
        this.owner.startRoute(this.waking?this.owner.homeIndex:this.storefront);
        // Honor the saved timetable once the doors have opened, including old saves.
        if (this.preparing) this.prepareHours();
        this.choosing = false;
        this.bindShop(fresh ? undefined : saved?.visits);
        this.refreshClock();
        this.showWarning();
        this.refreshMoney();
        this.introductions = this.state.day === 1 ? skus.filter(sku => sku !== 'cola' && !this.state.demand[sku]) : [];
        this.pause.getComponent(Sprite).spriteFrame = this.paused || this.preparing ? this.playIcon : this.pauseIcon;
        this.renderFloor();
        if (fresh || saved?.p.suspended) this.checkpoint();
        if (this.state.closed || this.waking) {
            if(this.waking && store && this.state.stores[storeStops.indexOf(store)] && store!==this.storefront)this.swapStores(storeStops.indexOf(store));
            this.atHome(facility);
        }else{
            if(this.owner.location!==this.storefront)this.menu(true);
            if(facility)this.visitFacility(facility);
            else if(store && store!==this.storefront)this.go(store);
        }
    }

    private visitFacility(facility?:Facility) {
        if(typeof facility==='object')this.go('home' in facility?facility.home:this.owner.location,facility);
        else if(facility)this.go(facility);
        else this.go(this.storefront);
    }

    private calendar(back?:()=>void) {
        if(this.modal || this.refill)return;
        this.modal=part(this.node,'Agenda',180,390,360,780);
        showCalendar(this.modal,this.storageAccess(),()=>{this.dismiss();back?.();});
    }

    private atHome(facility?:Facility) {
        if(this.modal)this.dismiss();
        if(this.owner.gameOver){
            const {modal,card}=dayCard(this.node,'GameOver',348,'GAME OVER  ·  个人破产');
            this.modal=modal;
            caption(card,'Day',163,94,290,20,'第 '+this.owner.day+' 天   ·   信用 '+this.owner.credit);
            caption(card,'Reason',163,144,290,16,'贷款逾期，已无自有住宅可变现',orange);
            caption(card,'Debt',163,186,290,16,'本期应还 '+money(this.owner.loan.total)+'   ·   首店现金 '+money(this.owner.cash),ink);
            caption(card,'End',163,229,290,14,'本局已结束，可回主菜单重新开始',ink);
            button(card,'Menu',163,292,270,'返回主菜单',()=>{this.dismiss();this.menu();});
            return;
        }
        this.modal=part(this.node,'Home',180,390,360,780);
        const leave=facility==='warehouse'?'前往仓库':facility==='talent'?'前往人才市场':
            typeof facility==='object'?('ads' in facility?(facility.promo?'门店促销':'广告投放'):'rival' in facility?'查看收购':'factory' in facility?'查看厂房':'前往办理住房'):facility?'前往'+placeName(facility):'去'+(this.storeName || '门店')+'备货';
        dailyHome(this.modal,this.storageAccess(),leave+' ›',()=>{
            if(this.state.closed)return this.nextMorning();
            this.visitFacility(facility);
        },()=>{
            this.dismiss();
            if(!this.state.closed)return this.reviewArrivals(facility);
            if(this.hasBranches)this.showChain();
            else this.showSettlement();
        },()=>{
            this.dismiss();
            this.calendar(()=>this.atHome(facility));
        });
    }

    private reviewArrivals(facility?:Facility) {
        const queue=this.state.stores.filter(s=>s.purchases.some(p=>p.wholesale));
        const show=()=>{
            const shop=queue.shift();
            if(!shop)return this.atHome(facility);
            this.modal=deliveryCard(this.node,shop.purchases.find(p=>p.wholesale),()=>{
                this.dismiss();
                show();
            },undefined,this.hasBranches?shop.storeName:'',!!queue.length,shop);
        };
        show();
    }

    onDestroy() {
        game.off(Game.EVENT_HIDE, this.checkpoint, this);
    }

    private get storeName() { return this.hasBranches ? this.state.storeName : ''; }

    private bindShop(visits?: Visit[]) {
        this.layout = this.state.layout ?? defaultLayout(this.state.expanded, this.state.site.size);
        this.showLayout(this.layout);
        this.furnishings.setPreparing(this.preparing);
        this.routes = plan(this.layout, true);
        this.floor = new ShopFloor(this.state, sku => this.targetShelf(sku), visits, this.routes);
        this.furnishings.draw(this.layout, this.state);
        this.node.getChildByName('Sign').getComponent(Label).string = (this.lease ? this.lease.name+' · ' : '小满') + shops[format].title + (this.hasBranches ? ' · ' + this.storeName : '');
        this.state.onAutoFill = (sku, count) => {
            if (!this.skipping) {
                this.transfers.push({ sku, count, path: this.routes.path(this.routes.backroom, this.targetShelf(sku)) });
            }
        };
    }

    private shopPoints(){
        return this.state.stores.map(s=>storePoint(format,this.lease,s.storeIndex,s.acquiredName));
    }

    private shares(extra=false){
        const points=this.shopPoints();
        if(extra)points.push(storePoint(format,this.lease,points.length));
        if(this.saveId<0)return points.map(()=>1);
        // A signed transaction may not yet have been written to the city map.
        const taken=this.owner.acquisitions.filter(d=>d.status!=='pending');
        const city=destinations().filter(s=>!s.rival || !taken.some(d=>d.name===s.rival.name));
        return districtShares(city,format,this.saveId,points);
    }

    private prepareHours(shares=this.shares()){
        const stores=this.state.stores;
        this.clocks=stores.map((s,i)=>new ShopHours(s.day,Math.random,s.attraction,shares[i]));
        if(stores.length===2 && !stores[1].acquiredName && stores[0].attraction===stores[1].attraction)
            this.clocks[1]=this.clocks[0];
    }

    private branchForecast() {
        const shares=this.shares(true);
        const weekend=isWeekend(this.state.day);
        const before=this.clocks.reduce((n,c)=>n+c.arrivals.length,0);
        const current=this.state.stores.reduce((n,s,i)=>n+dailyVisitors(weekend,s.attraction,shares[i]),0);
        return '原店合计 '+before+' → '+current+' 人，新增门店 '+dailyVisitors(weekend,this.state.forecastAttraction(this.state.day,this.state.marketing),shares[shares.length-1])+' 人';
    }

    private swapStores(index:number) {
        this.finishVisits(this.state.admitted);
        this.state.onAutoFill = undefined;
        this.state=this.state.stores[index];
        this.bindShop();
        this.refreshClock();
        this.refreshMoney();
        this.renderFloor();
        this.checkpoint();
    }

    private showChain() {
        if (this.modal || this.refill) return;
        this.modal = chainDialog(this.node, this.state, (action,index) => {
            if (action === 'next') return this.atHome();
            if (action === 'switch')return this.go(storeStops[index]);
            if (action === 'school')return this.go('school');
            if (action === 'talent')return this.go('talent');
            this.dismiss();
            if (action === 'back') return;
            if (action === 'receipt'){
                if(this.state.storeIndex!==index)this.swapStores(index);
                return this.showSettlement();
            }
            if (action === 'manage') {
                if(!this.state.managed) return this.go('talent',{role:'manager'});
                if (this.state.setManager(false)) {
                    this.refreshClock();
                    this.refreshMoney();
                    this.idleTicket();
                    this.checkpoint();
                }
                this.showChain();
            }
            if (action === 'fund') this.modal = siteDialog(this.node, this.owner, site => {
                this.dismiss();
                const branch = site && this.owner.openBranch(site);
                if (!branch) return this.showChain();
                this.prepareHours();
                this.checkpoint();
                this.go(storeStops[branch.storeIndex]);
            }, this.branchForecast());
        });
    }

    private checkpoint() {
        if (this.choosing) return;
        this.saveProgress();
    }

    private saveProgress() {
        const [other,extra]=this.background;
        this.saves.write(sys.localStorage, {
            catalog: format, marketShare: this.hours.share,marketShares:this.clocks.map(c=>c.share),
            otherArrivals:other && !this.sharedClock?this.clocks[other.storeIndex].arrivals:undefined,other:other?.snapshot(),
            extra:extra?.snapshot(),extraArrivals:extra?this.clocks[extra.storeIndex].arrivals:undefined,speed: this.speed, continuous: true,
            shop: this.state.snapshot(), minutes: this.hours.exactTime, weekend: this.hours.weekend, paused: this.paused,
            preparing: this.preparing, waking:this.waking, visits: this.floor.visits, arrivals: this.hours.arrivals,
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
        const node = part(this.viewport.world, index ? 'Shopper' + (index + 1) : 'Shopper', 180, 720, 40, 50);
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

    private refreshRefill(){
        const count=this.preparing ? this.state.refillable : 0;
        this.refillButton.active=count>0;
        if(count)this.refillButton.getChildByName('Title').getComponent(Label).string='补架 '+count+' 件';
    }

    private refreshMoney() {
        this.refreshRefill();
        this.summary.string = '成交 ' + this.state.ledger.length + '   漏单 ' + this.state.missed;
        const hud = this.node.getChildByName('HUD');
        hud.getChildByName('Cash').getComponent(Label).string = money(this.state.cash);
        hud.getChildByName('Gross').getComponent(Label).string = money(this.state.gross);
    }

    private refreshClock() {
        this.refreshRefill();
        this.layoutButton.active = this.preparing;
        this.speedButton.active = !this.preparing;
        this.speedButton.getChildByName('Title').getComponent(Label).string = '倍速  ' + this.speed + '×';
        this.investButton.active = this.preparing && this.state.day >= 3 && !this.state.expanded && !this.state.managed;
        this.investButton.getChildByName('Title').getComponent(Label).string =
            this.state.wages || this.state.layout ? '今日排班' : '投资排班';
        this.dayLabel.string = '第' + this.state.day + '天 · ' + weekday(this.state.day);
        this.clock.string = clockText(this.playerTime);
        const end = this.hours.wave.end;
        this.jump.getChildByName('Title').getComponent(Label).string = this.preparing ? (this.routes.needsEdit ? '调整通道' : this.playerTime<opening?'08:00 开门':'开门营业')
            : this.hours.ended ? '等待离店' : (end === closing ? '快进至打烊' : '快进至 ' + clockText(end));
    }

    private requestInvestment() {
        if (!this.preparing || this.modal || this.refill) return;
        this.modal = investmentDialog(this.node, this.state, this.walk[37], option => {
            this.dismiss();
            if (!option || !this.preparing) return;
            if(option==='clerk') return this.go('talent',{role:'clerk',store:this.state.storeIndex});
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
        this.clerk = part(this.viewport.world, 'Clerk', 180, 233, 34, 42);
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

    private changeRack(index: number) {
        if (!this.preparing || this.modal || this.refill) return;
        this.modal = shelfDialog(this.node, this.state, this.layout, index, sku => {
            this.dismiss();
            if (!sku || !this.preparing || !this.state.changeRack(this.layout, index, sku)) return;
            this.layout = this.state.layout;
            this.furnishings.draw(this.layout, this.state);
            this.refreshMoney();
            this.checkpoint();
        });
    }

    private requestJump() {
        if (this.modal || this.refill || this.hours.ended) return;
        if (this.preparing) {
            if (this.routes.needsEdit) return this.decorate();
            const shares=this.shares();
            if(shares.some((share,i)=>share!==this.clocks[i].share))this.prepareHours(shares);
            const start=Math.max(opening,this.playerTime);
            this.preparing = false;
            this.furnishings.setPreparing(false);
            this.pause.getComponent(Sprite).spriteFrame = this.pauseIcon;
            if(start>opening){
                const late=(shop:ShopState,hours:ShopHours,intro:Sku[])=>{
                    hours.follow(start,0);
                    while(hours.nextTime(shop.admitted)<start)
                        shop.missBeforeOpening(shop.request(shop.admitted,intro));
                };
                late(this.state,this.hours,this.introductions);
                for(const s of this.background)late(s,this.clocks[s.storeIndex],[]);
            }
            this.refreshClock();
            this.advanceTrucks(start);
            if(this.hours.ready(this.state.admitted))this.begin();
            this.serveBackground();
            this.furnishings.draw(this.layout, this.state);
            this.refreshMoney();
            this.renderFloor();
            this.checkpoint();
            return;
        }
        this.finishVisits(this.hours.waveEndCount,true);
        new Set(this.clocks).forEach(clock=>clock.skip());
        this.renderFloor();
        this.refreshClock();
        if (this.hours.ended) this.closeShop();
        else this.checkpoint();
    }

    private dismiss() {
        this.modal.active = false;
        this.modal.destroy();
        this.modal = null;
    }

    private closeShop() {
        const report = this.state.closeDay();
        if (!report || this.background.some(s=>!s.closeDay())) throw new Error('仍有顾客未结算');
        this.refreshClock();
        this.refreshMoney();
        this.checkpoint();
        this.atHome();
    }

    private finishReceipt() {
        if (!this.hasBranches) return this.atHome();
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
            order: () => shopSuppliers(this.modal, channel => {
                this.dismiss();
                this.modal = wholesaleForm(this.node, this.state, () => this.showWeek(day, false), (cart,toWarehouse) => {
                    if (!orderFromSupplier(sys.localStorage,this.state,channel,cart,toWarehouse)) return false;
                    this.checkpoint();
                    this.dismiss();
                    this.showDelivery();
                    return true;
                },channel);
            },this.storageAccess()),
        }, this.storeName);
    }

    private showDelivery() {
        this.modal = deliveryCard(this.node, this.state.delivery, () => this.finishReceipt(), () => {
            if (!this.state.cancelWholesale()) return;
            this.checkpoint();
            this.showWeek(this.state.day, false);
        }, this.storeName,false,this.state);
    }

    private nextMorning() {
        if(this.state.stores.some(s=>!s.canStartTomorrow))return;
        if (this.state.stores.some(s=>!s.nextDay())) throw Error('门店未完成结账');
        this.dismiss();
        const bulletin=this.owner.startMarketWeek() && this.owner.television;
        this.prepareHours();
        this.preparing = true;
        this.waking = true;
        this.owner.startRoute(this.owner.homeIndex);
        this.furnishings.setPreparing(true);
        this.furnishings.draw(this.layout, this.state);
        this.paused = false;
        this.pause.getComponent(Sprite).spriteFrame = this.playIcon;
        this.idleTicket();
        this.refreshClock();
        this.refreshMoney();
        this.checkpoint();
        if(bulletin){
            this.modal=part(this.node,'MondayNews',180,390,360,780);
            homeBackdrop(this.modal,false);
            marketBulletin(this.modal,this.owner,this.owner.day,'起床，开始新的一周',()=>this.atHome());
        }else this.atHome();
    }

    private idleTicket() {
        const next = this.hours.nextTime(this.state.admitted);
        this.ticketTitle.string = this.preparing ? ((!this.state.television ? '预计' : this.hours.weekend ? '周末' : sportsDay(this.state.day) ? '校运会' : '预计') + ' · ' + this.hours.arrivals.length + ' 人') : this.hours.wave.name + ' · 营业中';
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
        const attraction = this.state.attraction;
        this.modal = editLayout(this.node, this.state, this.viewport.isOverview ? { x: 0, y: 0 } : this.viewport.position, savedView => {
            this.dismiss();
            if (!savedView) return;
            if (attraction !== this.state.attraction) this.prepareHours();
            this.bindShop();
            this.refreshMoney();
            this.refreshClock();
            this.idleTicket();
            this.checkpoint();
        }, this.hours.share);
    }

    // Introduce each shelf once, then draw demand independently of availability.
    private introductions: Sku[] = skus.filter(sku => sku !== 'cola');

    private begin() {
        const index = this.state.admitted;
        const sku = this.state.request(index, this.introductions);
        if (this.sharedClock) this.background[0].serve(this.background[0].request(index, []));
        if (this.skipping) this.state.serve(sku);
        else this.floor.enter(sku);
    }

    private advanceTrucks(time:number) {
        if (!this.state.vehicles.length) return false;
        const shops=this.state.stores;
        return advanceFleet({shops,depot:warehousePoint,models:vehicleTypes,volume,
            sites:this.shopPoints()},time);
    }

    // Dispatches and customers from all shops share a single event timeline.
    private processArrivals(activeEnd:number,skipWave:boolean,until?:number) {
        const targets=this.state.stores.map((shop,i)=>{
            const clock=this.clocks[i];
            const end=shop===this.state?activeEnd:this.sharedClock?0:skipWave?clock.waveEndCount:
                until===undefined?0:clock.follow(until,shop.admitted);
            return {shop,clock,end};
        });
        let moved=false;
        for(;;){
            let next:ShopState, time=Infinity;
            for(const {shop,clock,end} of targets){
                if(shop.admitted>=end)continue;
                const at=clock.nextTime(shop.admitted);
                if(at<time){next=shop;time=at;}
            }
            if(!next)break;
            if(this.advanceTrucks(time))moved=true;
            if(next===this.state)this.begin();
            else next.serve(next.request(next.admitted,[]));
        }
        return moved;
    }
    private serveBackground() {
        if(this.clocks.length===1 || this.sharedClock)return false;
        return this.processArrivals(this.state.admitted,false,this.hours.exactTime);
    }

    private step(dt: number) {
        let changed = this.floor.tick(dt);
        const previous=this.hours.time;
        this.hours.tick(dt, this.state.admitted);
        const backgroundMove=this.serveBackground();
        const fleetMove=previous!==this.hours.time && this.advanceTrucks(this.hours.time);
        if(backgroundMove || fleetMove) {
            changed=true;
            this.floor.restocked();
        }
        if (this.floor.visits.length < this.floor.capacity && this.hours.ready(this.state.admitted)) {
            this.begin();
            return true;
        }
        return changed;
    }

    private finishVisits(endCount: number, skipWave=false, until?:number) {
        this.transfers.length = this.walkTime = 0;
        this.clerk.active = false;
        this.skipping = true;
        try {
            this.floor.settleAll();
            this.processArrivals(endCount,skipWave,until);
            if(skipWave) this.advanceTrucks(this.hours.wave.end);
        } finally {
            this.skipping = false;
        }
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
            if (v.stage === 'pay') this.say(view, '+' + money(this.state.unitPrice(v.sku)));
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
        if (v.stage === 'pick' || v.stage === 'carry' || v.stage === 'queue') this.ticketValue.string = '待付 ' + money(this.state.unitPrice(v.sku));
        if (v.stage === 'checkout') this.ticketValue.string = '结账中 ' + money(this.state.unitPrice(v.sku));
        if (v.stage === 'miss' || v.stage === 'pay' || v.stage === 'exit') {
            const sale = this.state.ledger.find(s => s.id === v.id);
            if (sale) {
                this.ticketLine.string = '实收 ' + money(sale.price);
                this.ticketValue.string = '毛利 ' + money(sale.price - sale.cost);
            } else this.ticketValue.string = '漏单 · 未收款';
        }
    }

    update(dt: number) {
        // A manual transfer finishes visually even while customers are paused.
        if (this.refill) {
            const fill = this.refill;
            fill.time -= dt * this.speed;
            if (fill.time <= 0) {
                fill.time += 0.085;
                if (++fill.shown >= this.state.stock[fill.sku].shelf) {
                    this.refill = null;
                }
                this.refreshProduct(fill.sku, fill.shown);
            }
            return;
        }
        if (this.riding || this.paused || this.modal || this.preparing) return;
        this.checkpointTime += dt;
        if (this.checkpointTime >= 2) this.checkpoint();
        const minute = this.hours.time;
        let changed = false;
        // Keep individual simulation steps small enough for aisle spacing and checkout transitions.
        const elapsed = Math.min(dt, 0.25) * this.speed;
        const steps = Math.max(this.speed, Math.ceil(elapsed / 0.05));
        for (let i = 0; i < steps; i++) {
            this.animateClerk(elapsed / steps);
            if (this.step(elapsed / steps)) changed = true;
        }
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
            const scale = this.viewport.isOverview ? 0.8 + this.layout.size * 0.07 : 0.8;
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
            onWarehouse: () => this.go('warehouse'),access:this.storageAccess(),
            onHistory: () => this.showHistory(this.state.day - 1),
            navigate: (next, sku) => this.details(next, sku),
            onPurchase: () => {
                this.refreshMoney();
                this.furnishings.draw(this.layout, this.state);
                this.redirectAfterRefill();
                this.checkpoint();
            },
            onRestock: (sku, count) => {
                this.refreshRefill();
                const before = this.state.stock[sku].shelf - count;
                this.redirectAfterRefill();
                this.refill = { sku, shown: before, time: 0.12 };
                this.checkpoint();
            },
        }, focus);
    }
}
