import { Canvas, EventMouse, EventTouch, Mask, Node, resources, Sprite, SpriteFrame, sys, UITransform, Vec3 } from 'cc';
import { agencyBuilding,showAdvertising,showPromotion } from './CityAdvertising';
import { factoryBuilding,showFactories,showMaterials } from './CityFactory';
import { schoolBuilding,showSchool } from './CitySchool';
import { dealershipBuilding,showDealer } from './CityMotors';
import { agencyPoint,schoolPoint,dealerPoint,citySize, CityView, District, districtAt, districts, Listing, marketAt, mapCenter, Position, Supplier, suppliers, talentPoint, warehousePoint, homePoints } from './CityView';
import { homeBuilding, homeMarker, showHomes } from './CityHomes';
import { showRoom } from './CityRoom';
import { destinationsMenu,placeName } from './CityTravel';
import { clockText } from './ShopHours';
import { talentBuilding, talentMarket } from './CityTalent';
import { warehouseBuilding, WarehouseAccess, showWarehouse, chooseFacilityShop } from './CityWarehouse';
import { supplyBuilding, supplyList, supplyMarker, supplierInfo } from './CitySupply';
import { contracted } from './ShopSave';
import { area, sizes } from './ShopLayout';
import { dailyVisitors, isWeekend } from './ShopHours';
import { adEffect,Contract, factorySites, homes, shops, skus, openingProfiles, starterSite, siteTerms } from './ShopState';
import { button, caption, cream, green, ink, money, orange, paint, part, place } from './ShopUI';
import { Facility, OpenShop, Store, destinations, storeAttraction, showListings, showRival, showVacancy, vacantBuilding } from './CityMarket';

const gold = '#ffcf71';
const border = '#193c36';

// The standalone City scene and Shop's in-game map share the same viewport and destinations.
export const cityLaunch: { next?: { slot: number; fresh: boolean; store: import('./ShopState').StoreStop; lease?: Listing; facility?: Facility } } = {};

function picture(parent: Node, name: string, x: number, y: number, w: number, h: number,
                 failed: () => void) {
    const node = part(parent, name, x, y, w, h);
    const sprite = node.addComponent(Sprite);
    sprite.sizeMode = Sprite.SizeMode.CUSTOM;
    resources.load(name + '/spriteFrame', SpriteFrame, (error, frame) => {
        if (!node.isValid) return;
        if (error) { failed(); return; }
        sprite.spriteFrame = frame;
    });
    return node;
}

function marker(parent: Node, store: Store) {
    if (store.suspended || store.rival || store.retired || store.slot<0) {
        const pin = part(parent,'MarketPin',0,0,40,26);
        const b = paint(pin);
        const color = store.pendingBy!==undefined?green:store.suspended || store.retired ? '#66594f' : store.rival ? '#76425f' : '#205d82';
        b(0,0,40,22,cream);
        b(1,1,38,20,color);
        b(15,22,10,2,cream);
        b(18,24,4,2,cream);
        caption(pin,'Kind',20,11,36,13,store.retired?'关店':store.pendingBy!==undefined?'待定':store.suspended?'歇业':store.rival?'同行':'招租',cream);
        return pin;
    }
    const pin = part(parent, 'ShopPin', 0, 0, 34, 36);
    const b = paint(pin);
    const fill = store.save ? green : orange;
    b(3, 2, 28, 27, border); b(1, 5, 32, 21, border);
    for (let i = 0; i < 4; i++) b(9+i*2, 28+i*2, 16-i*4, 2, border);
    b(5, 3, 24, 24, cream); b(3, 6, 28, 18, cream);
    for (let i = 0; i < 3; i++) b(11+i*2, 27+i*2, 12-i*4, 2, cream);
    b(8, 10, 18, 13, fill); b(10, 14, 7, 6, cream); b(19, 14, 4, 9, cream);
    for (let i = 0; i < 5; i++) b(7+4*i, 7, 4, 6, i%2 ? gold : fill);
    if(store.save?.third){
        b(18,0,19,18,green);
        caption(pin,'Number',27,9,18,13,'3',cream);
    }
    return pin;
}

function showDistrict(root: Node, initial: District, go: (district: District) => void) {
    const layer = part(root, 'DistrictInfo', 180, 390, 360, 780);
    const close = () => { layer.active = false; layer.destroy(); };
    paint(layer)(0,0,360,780,'#142b2988');
    layer.on(Node.EventType.TOUCH_END, close);
    const panel = part(layer, 'Atlas', 180, 390, 332, 474);
    panel.on(Node.EventType.TOUCH_END, e => e.propagationStopped = true);
    const b = paint(panel);
    b(4,5,332,474,'#162e2b70');
    b(0,0,332,474,border);
    b(3,3,326,468,cream);
    b(3,3,326,48,green);
    caption(panel,'Title',166,26,290,20,'小满市  ·  区域一览',cream);
    caption(panel,'Guide',166,71,304,14,'点击色块，比较两岸七个区域',ink);
    // Scaled to the actual boundaries so the overview doubles as a locator.
    b(14,91,304,148,border);
    b(16,154,300,22,'#91d4de');
    for (let x=25; x<310; x+=24) {
        b(x,160,12,2,'#e5ffff');
        b(x+6,168,9,2,'#59a7b5');
    }
    const title = caption(panel,'Name',166,265,302,21,'');
    const description = caption(panel,'Description',166,294,310,14,'',ink);
    b(13,317,306,78,'#efe5c5');
    const values = ['常住人口','人流量','消费能力','租金水平'].map((label,i)=>{
        if (i) b(96+(i-1)*74,330,1,52,'#c9b88f');
        const x = i ? 59+i*74 : 55;
        caption(panel,'Key'+i,x,339,72,13,label,ink);
        return caption(panel,'Value'+i,x,369,72,17,'');
    });
    let selected = initial;
    const tiles = districts.map(d=>{
        const x = 16 + Math.round((d.left+citySize/2)*300/citySize);
        const w = 16 + Math.round((d.right+citySize/2)*300/citySize) - x;
        const cell = part(panel,d.name,x+w/2,d.north?124:206,w,60);
        caption(cell,'Title',w/2,30,w-12,d.name.length>4 ? 12 : 14,d.name,cream);
        cell.on(Node.EventType.TOUCH_END,()=>select(d));
        return { cell,w,d };
    });
    function select(district: District) {
        selected = district;
        tiles.forEach(({cell,w,d})=>{
            const draw = paint(cell);
            draw(1,0,w-2,60,d.color);
            if (d===selected) {
                draw(2,1,w-4,58,gold);
                draw(5,4,w-10,52,d.color);
                draw(w/2-9,47,18,3,gold);
            }
        });
        const i=homePoints.findIndex(p=>districtAt(p)===district);
        title.string = district.name+(i<0?'':' · '+homes[i].name);
        description.string = district.description;
        const data = [String(district.population),district.traffic,district.spending,district.rent];
        values.forEach((value,i)=>value.string=data[i]);
    }
    select(initial);
    button(panel,'Back',87,433,138,'返回地图',close,'quiet');
    button(panel,'Locate',245,433,138,'定位到此区',()=>{close();go(selected);},'accent');
}

function showStore(root: Node, store: Store, stores: Store[], open: OpenShop, canRestart: boolean, redraw: () => void) {
    const { slot, branch, save, lease } = store;
    const { title, catalog, color } = shops[slot];
    const site = save?.site ?? (save ? { size: save.layout?.size ?? slot, mode: 'rent' as const } : starterSite(slot));
    const rent = save?.legacyRent ? siteTerms({size: 0, mode:'rent'}).rent : siteTerms(site).rent;
    const day = save?.day ?? 1;
    const pedestrians = store.acquired?store.acquired.pedestrians:lease
        ? lease.pedestrians
        : (branch ? [440,760,1180,1300] : [510,870,1160,1240])[slot];
    const market = marketAt(stores,store.point,slot);
    const added = store.suspended ? stores.filter(s=>s.suspended && districtAt(s.point)===market.zone && (s.lease?.id ?? s.slot)===(lease?.id ?? slot)).length
        : save ? 0 : 1;
    const share = store.lockedShare ?? market.share(added);
    const visitors = dailyVisitors(isWeekend(day),storeAttraction(store),share);
    const lost = dailyVisitors(isWeekend(day),storeAttraction(store)) - visitors;
    const layer = part(root, 'ShopInfo', 180, 390, 360, 780);
    const close = () => { layer.active = false; layer.destroy(); };
    paint(layer)(0, 0, 360, 780, '#142b2966');
    layer.on(Node.EventType.TOUCH_END, close);
    const panel = part(layer, 'Details', 180, 390, 316, 408);
    panel.on(Node.EventType.TOUCH_END, e => e.propagationStopped = true);
    const b = paint(panel);
    b(4,6,316,408,'#162e2b80'); b(0,0,316,408,border); b(3,3,310,402,cream);
    b(3,3,310,56,color);
    caption(panel,'Name',158,30,298,21,(store.acquired?store.acquired.name+' · ':(lease ? lease.name+' · ' : '小满') + title) + (save?.third?' · 三店':branch ? ' · 分店' : ''),cream);
    caption(panel,'Status',158,81,292,15,districtAt(store.point).name + ' · ' + sizes[site.size].name + '店面 · ' +
        (save ? '第 ' + day + ' 天' : '新店') + (save?.managed ? '   ·   店长托管' : ''),ink);
    b(13,102,290,72,'#efe5c5');
    const info = [['每日租金',money(rent)],['街道人流',pedestrians+' 人/日'],['店面面积',area(site.size)+' ㎡']];
    info.forEach(([label,value],i)=>{
        if (i) b(13+i*97,113,1,50,'#c9b88f');
        caption(panel,'Metric'+i,61+i*97,121,90,13,label,ink);
        caption(panel,'Value'+i,61+i*97,151,91,17,value);
    });
    const when = store.suspended ? '复业预计' : store.lockedShare !== undefined ? '今日排期' : '预计进店';
    caption(panel,'Forecast',158,199,290,17,when+' '+visitors+' 人  ·  '+(lost?'分流 −'+lost+' 人':'无分流'),lost?orange:green);
    caption(panel,'Market',158,228,296,14,'同区'+title+' '+(market.count+added)+' 家（含本店） · 同行 '+market.rivals+' 家',ink);
    caption(panel,'Demand',158,254,296,13,!save && openingProfiles[slot].units ? '开店每款 '+openingProfiles[slot].units+' 件 · 售后记得进货'
        : store.lockedShare !== undefined ? '今日客流已固定，商圈变化次日生效'
        : '商圈基础需求 '+market.demand+' 人 / 工作日',ink);
    const ad=adEffect(save?.campaigns,day);
    const pending=save?.campaigns?.some(c=>c.start>day);
    const status=pending?'已预约':ad.active?'投放中':'已结束';
    const promo=save?.promotions?.find(p=>p.start+p.days>day);
    const promoText=promo?(promo.start>day?'明日':'')+catalog[promo.sku].name+' '+promo.discount+'折':'';
    const adText=pending || ad.awareness?'广告'+status+' · 知名度 '+ad.awareness+(promo?'':' · 客流 +'+ad.bonus+'%'):'';
    caption(panel,'Products',158,282,294,14,[promoText,adText].filter(Boolean).join(' · ') ||
        skus.map(k=>catalog[k].name).join(' · '),ink);
    button(panel,'Back',78,326,124,'返回地图',close,'quiet');
    button(panel,'Enter',222,326,144,store.suspended?'复业并进店':save?'继续经营':'进入商店',()=>open(slot,!save,save?.third?'third':branch?'branch':'first',lease),'accent');
    const canSuspend = canRestart && store.suspend && !store.suspended;
    const reset = save && canRestart && !branch && !lease;
    function confirmation(name: string) {
        const cover = part(panel,name,158,232,310,346);
        paint(cover)(0,0,310,346,cream);
        cover.on(Node.EventType.TOUCH_END,e=>e.propagationStopped=true);
        const confirm = part(cover,'Actions',155,147,310,236);
        button(confirm,'Cancel',80,178,126,'取消',()=>{cover.active=false;cover.destroy();},'quiet');
        return confirm;
    }
    if (canSuspend) {
        const pause = part(panel,'Suspend',reset ? 78 : 158,375,134,40);
        caption(pause,'Label',67,20,132,14,'暂停营业…',ink);
        pause.on(Node.EventType.TOUCH_END,()=>{
            const confirm = confirmation('ConfirmPause');
            caption(confirm,'Title',155,48,292,18,'确定暂停营业？',orange);
            const msg = caption(confirm,'Info',155,89,292,14,'保留存档，歇业期间不参与客流分配',ink);
            caption(confirm,'Resume',155,120,292,14,stores.some(s=>s.branch && (s.lease?.id ?? s.slot)===(lease?.id ?? slot))
                ? '首店和分店一起歇业，读档时一起复业' : '再次进入这家店即可复业',ink);
            button(confirm,'Pause',229,178,136,'确认歇业',()=>{
                const error=store.suspend();
                if (error) {msg.string=error;return;}
                close();
                redraw();
            },'accent');
        });
    }
    if (reset) {
        const restart = part(panel,'Restart',canSuspend?228:158,375,146,40);
        caption(restart,'Label',73,20,144,13,'重新开始此店…',ink);
        restart.on(Node.EventType.TOUCH_END,()=>{
            const confirm = confirmation('ConfirmReset');
            caption(confirm,'Warning',155,68,290,18,'确定重新开始这家店？',orange);
            caption(confirm,'Detail',155,107,294,14,'会覆盖此店及其分店的存档，无法撤销。',ink);
            button(confirm,'Confirm',229,177,136,'确认重新开始',()=>open(slot,true),'accent');
        });
    } else if (!canSuspend) caption(panel,'Hint',158,375,284,13,store.suspended?'进入存档时自动复业':'经营进度自动保存',ink);
}

// Visit the actual supplier lot without leaving a draft purchase or a Sunday report.
export function shopSuppliers(root: Node, order?: (channel: Contract)=>void, storage?: WarehouseAccess) {
    supplyList(root,s=>{
        if (order && s.id!=='community' && contracted(sys.localStorage,s.id)) {
            order(s.id);
            return;
        }
        const map = part(root,'SupplierVisit',180,390,360,780);
        const back = ()=>{
            map.active=false;
            map.destroy();
            shopSuppliers(root,order,storage);
        };
        cityMap(map,()=>{},back,undefined,undefined,s,storage);
    },order?'week':'shop',storage?.first);
}

export function cityMap(root: Node, open: OpenShop, back: () => void, manage?: () => void,
                        resume?: () => void, visit?: Supplier, storage?: WarehouseAccess) {
    const viewport = part(root,'CityViewport',180,390,360,780);
    viewport.addComponent(Mask);
    const camera = new CityView();
    const hint = caption(root,'MapGuide',72,57,140,13,'蓝招租 · 紫同行 · 绿自营',cream);
    if(storage){
        const refreshMode=()=>{
            hint.string=clockText(storage.time)+'  ·  '+placeName(storage.first.location)+(storage.first.driving?'   |   自驾 ›':'   |   打车 ›');
        };
        const changed=storage.changed;
        storage={...storage,changed:(market=false)=>{changed(market);storage.branch=storage.first.stores[1];storage.time=Math.max(storage.time,storage.first.arrival);refreshMode();}};
        refreshMode();
        const rides=part(root,'Travel',72,57,140,30);
        rides.on(Node.EventType.TOUCH_END,()=>destinationsMenu(root,storage.first,!!storage.branch,storage.time,storage.travel));
    }
    const failure = () => { if (hint.isValid) hint.string = '地图加载失败，请返回后重试'; };
    const world = picture(viewport,'SmallCity',180,390,citySize,citySize,failure);
    const stores = destinations();
    if(stores.some(s=>s.point.y < -900)){
        camera.northMargin=108;
        paint(part(viewport,'NorthPark',180,54,360,108))(0,0,360,108,'#6b9365');
        world.setSiblingIndex(1);
    }
    if(storage?.first.location==='third' && !visit){
        const current=stores.find(s=>s.save?.third && (s.lease?.id??s.slot)===storage.saveId);
        if(current){
            camera.zoom=.68;
            camera.move(-current.point.x*camera.zoom,-current.point.y*camera.zoom);
        }
    }
    const pins = stores.map(store=>{
        const {slot,point,branch,lease,rival}=store;
        const x=citySize/2+point.x, y=citySize/2+point.y;
        if (branch || lease || rival || store.retired) picture(world,'CityLot',x,y,186,148,failure);
        if (slot<0) vacantBuilding(world,x,y);
        else picture(world,'CityShop'+slot,x,y,160,128,failure);
        return marker(viewport,store);
    });
    const factoryPins=factorySites.map(({point},i)=>{
        const x=citySize/2+point.x,y=citySize/2+point.y;
        picture(world,'CityLot',x,y,186,148,failure);
        return factoryBuilding(world,viewport,x,y,i);
    });
    const ax=citySize/2+agencyPoint.x,ay=citySize/2+agencyPoint.y;
    picture(world,'CityLot',ax,ay,186,148,failure);
    const agencyPin=agencyBuilding(world,viewport,ax,ay);
    const lots = [...stores, ...suppliers,...factorySites,{point:agencyPoint}, {point:warehousePoint},{point:schoolPoint},{point:dealerPoint},{point:talentPoint},...homePoints.map(point=>({point}))];
    const residences=homePoints.map((point,i)=>{
        const x=citySize/2+point.x,y=citySize/2+point.y;
        picture(world,'CityLot',x,y,186,148,failure);
        homeBuilding(world,x,y,i);
        return homeMarker(viewport,i);
    });
    const sx=citySize/2+schoolPoint.x,sy=citySize/2+schoolPoint.y;
    picture(world,'CityLot',sx,sy,186,148,failure);
    schoolBuilding(world,sx,sy);
    const schoolPin=part(viewport,'SchoolPin',0,0,56,26);
    const sp=paint(schoolPin);
    sp(0,0,56,22,cream);sp(1,1,54,20,'#415788');sp(24,22,8,3,cream);
    caption(schoolPin,'Name',28,11,54,12,'培训学校',cream);
    const dx=citySize/2+dealerPoint.x,dy=citySize/2+dealerPoint.y;
    picture(world,'CityLot',dx,dy,186,148,failure);
    dealershipBuilding(world,dx,dy);
    const dealerPin=part(viewport,'DealerPin',0,0,54,26);
    const dp=paint(dealerPin);
    dp(0,0,54,22,cream);dp(1,1,52,20,'#ad392d');dp(23,22,8,3,cream);
    caption(dealerPin,'Name',27,11,52,13,'车行',cream);
    const tx=citySize/2+talentPoint.x, ty=citySize/2+talentPoint.y;
    picture(world,'CityLot',tx,ty,186,148,failure);
    talentBuilding(world,tx,ty);
    const talentPin=part(viewport,'TalentPin',0,0,54,26);
    const tp=paint(talentPin);
    tp(0,0,54,22,cream);tp(1,1,52,20,'#984a38');tp(23,22,8,3,cream);
    caption(talentPin,'Name',27,11,52,12,'人才市场',cream);
    const warehouseX=citySize/2+warehousePoint.x, warehouseY=citySize/2+warehousePoint.y;
    picture(world,'CityLot',warehouseX,warehouseY,186,148,failure);
    warehouseBuilding(world,warehouseX,warehouseY);
    const warehousePin=part(viewport,'WarehousePin',0,0,46,26);
    const pinBox=paint(warehousePin);
    pinBox(0,0,46,22,cream);pinBox(1,1,44,20,'#176e69');pinBox(19,22,8,3,cream);
    caption(warehousePin,'Name',23,11,42,14,'仓库',cream);
    const supplyPins = suppliers.map(s=>{
        const x=citySize/2+s.point.x, y=citySize/2+s.point.y;
        picture(world,'CityLot',x,y,186,148,failure);
        supplyBuilding(world,x,y,s);
        return supplyMarker(viewport,s);
    });
    const signs = districts.map(d=>{
        const width = 20 + 13*d.name.length;
        const node = part(viewport,d.name,0,0,width,24);
        const box = paint(node);
        box(1,2,width,24,'#142b2966');
        box(0,0,width,24,cream);
        box(1,1,width-2,22,d.color);
        caption(node,'DistrictName',width/2,12,width-6,13,d.name,cream);
        return {d,width,node};
    });
    const touch = part(viewport,'Navigation',180,390,360,780);
    const hud = part(root,'MapHud',180,390,360,780);
    const b=paint(hud);
    b(0,0,360,77,border); b(0,0,360,72,green); b(0,72,360,3,gold);
    b(0,709,360,71,border); b(0,711,360,69,cream); b(0,711,360,3,gold);
    caption(hud,'Title',119,27,76,21,'小满市',cream);

    hint.node.setSiblingIndex(root.children.length-1);
    if(storage)root.getChildByName('Travel').setSiblingIndex(root.children.length-1);
    const zoom=caption(hud,'Zoom',181,27,43,12,'',gold);
    const draw = () => {
        const z = camera.zoom;
        world.setScale(z,z,1);
        place(world,180+camera.offset.x,390+camera.offset.y);
        pins.forEach((pin,i)=>{
            const p=camera.screen(stores[i].point);
            place(pin,p.x,p.y-56*z-11);
        });
        residences.forEach(({pin,mark},i)=>{
            const p=camera.screen(homePoints[i]);
            mark.active=storage?.first.homeIndex===i;
            place(pin,p.x,p.y-56*z-11);
        });
        const owned=storage?.first.factories;
        factoryPins.forEach(({pin,refresh},i)=>{
            const p=camera.screen(factorySites[i].point);
            place(pin,p.x,p.y-56*z-11);
            refresh(!!owned?.some(f=>f.site===i));
        });
        const agency=camera.screen(agencyPoint);
        place(agencyPin,agency.x,agency.y-56*z-11);
        const school=camera.screen(schoolPoint);
        place(schoolPin,school.x,school.y-56*z-11);
        const dealer=camera.screen(dealerPoint);
        place(dealerPin,dealer.x,dealer.y-56*z-11);
        const talent=camera.screen(talentPoint);
        place(talentPin,talent.x,talent.y-56*z-11);
        const depot=camera.screen(warehousePoint);
        place(warehousePin,depot.x,depot.y-56*z-11);
        supplyPins.forEach((pin,i)=>{
            const p=camera.screen(suppliers[i].point);
            place(pin,p.x,p.y-56*z-11);
        });
        // Pin labels inside the visible part of each district. Never cover a shop or its pin.
        for (const {d,width,node} of signs) {
            const left = Math.max(0,camera.screen({x:d.left,y:0}).x);
            const right = Math.min(360,camera.screen({x:d.right,y:0}).x);
            const x = (left+right)/2;
            const river = camera.screen({x:0,y:0}).y;
            const top = d.north ? 100 : Math.max(100,river+18);
            const bottom = d.north ? Math.min(684,river-18) : 684;
            node.active = false;
            if (right-left < width+8 || bottom < top) continue;
            const bank = river + (d.north ? -1 : 1)*74*z;
            for (const y of [Math.max(top,Math.min(bottom,bank)),(top+bottom)/2,top,bottom]) {
                if (lots.some(({point})=>{
                    const shop = camera.screen(point);
                    return Math.abs(x-shop.x) < width/2+74*z && y>shop.y-56*z-46 && y<shop.y+56*z+15;
                })) continue;
                node.active = true;
                place(node,x,y);
                break;
            }
        }
        zoom.string=Math.round(z*100)+'%';
    };
    const housing=(index?:number)=>showHomes(root,storage,index,i=>{
        if(i!==undefined){
            const p=homePoints[i];
            camera.zoom=.8;
            camera.move(-p.x*camera.zoom,-p.y*camera.zoom-212);
        }
        draw();
    },i=>chooseFacilityShop(root,stores,open,{home:i}));
    const advertise=()=>{
        camera.zoom=.85;
        camera.move(-agencyPoint.x*camera.zoom,-agencyPoint.y*camera.zoom);
        draw();
        if(!storage)return chooseFacilityShop(root,stores,open,{ads:true});
        showAdvertising(root,storage,stores);
    };
    const promote=()=>storage?showPromotion(root,storage,stores):chooseFacilityShop(root,stores,open,{ads:true,promo:true});
    function shortcut(name:string,x:number,title:string,action:()=>void,accent=false){
        const node=button(hud,name,x,58,59,title,action,accent?'accent':'quiet');
        node.setScale(.86,.62,1);
        node.getChildByName('Title').setScale(1.05,1.34,1);
    }
    shortcut('Advertise',166,'广告',advertise,true);
    shortcut('Promote',220,'促销',promote,true);
    shortcut('Homes',274,'找房',()=>housing());
    const factories=(index?:number)=>showFactories(root,storage,index,i=>{
        camera.focusFactory(factorySites[i].point);
        draw();
    },i=>chooseFacilityShop(root,stores,open,{factory:i}));
    shortcut('FactoriesButton',328,'厂房',()=>factories());
    const locateSupplier = (s:Supplier)=>{
        camera.zoom=.82;
        camera.move(-s.point.x*camera.zoom,-s.point.y*camera.zoom-210);
        draw();
        const remote=visit && storage?.first.closed;
        supplierInfo(root,s,visit?back:undefined, !storage?()=>chooseFacilityShop(root,stores,open,s.id):
            remote || storage.first.location===s.id?undefined:()=>storage.travel(s.id),remote && !storage.first.hasPlaced('phone'),storage?.first,
            visit?undefined:()=>{
                if(!storage?.first.factories.length)return factories();
                showMaterials(root,storage,undefined,()=>locateSupplier(s));
            });
    };
    button(hud,'Sources',242,28,66,'货源',()=>supplyList(root,locateSupplier,'map',storage?.first),'accent').setScale(.94,.78,1);
    const inspect = (d: District) => showDistrict(root,d,selected=>{camera.focus(selected);draw();});
    button(hud,'Districts',318,28,70,'分区',()=>inspect(districtAt(camera.world(mapCenter))),'quiet').setScale(.94,.78,1);
    const focus = () => { camera.reset(); draw(); };
    button(hud,'Home',42,28,70,'主菜单',back,'quiet').setScale(.94,.78,1);
    button(hud,'ZoomOut',28,746,42,'−',()=>{camera.transform(mapCenter,mapCenter,.8);draw();},'quiet');
    button(hud,'ZoomIn',76,746,42,'＋',()=>{camera.transform(mapCenter,mapCenter,1.25);draw();},'quiet');
    button(hud,'Center',manage?127:139,746,manage?54:74,manage?'居中':'回中心',focus,'quiet');
    if (manage) button(hud,'Manage',251,746,66,storage?.waitForClose?'等打烊':'管理',storage?.waitForClose??manage);
    if (resume) button(hud,'Resume',321,746,64,'回店',resume,'accent');
    const details = (store:Store) => {
        if (store.rival || store.retired) showRival(root,store,stores,open,storage,()=>{
            const i=stores.findIndex(s=>s.point.x===store.point.x && s.point.y===store.point.y);
            const updated=destinations().find(s=>s.point.x===store.point.x && s.point.y===store.point.y);
            if(!updated || i<0)return;
            stores[i]=updated;
            pins[i].destroy();
            pins[i]=marker(viewport,updated);
            pins[i].setSiblingIndex(touch.getSiblingIndex());
            draw();
        });
        else if (store.slot<0) showVacancy(root,store.lease,stores,open);
        else showStore(root,store,stores,open,!manage,()=>{
            stores.forEach((s,i)=>{
                if (!s.suspended) return;
                pins[i].destroy();
                pins[i]=marker(viewport,s);
                pins[i].setSiblingIndex(touch.getSiblingIndex());
            });
            draw();
        });
    };
    const listings = () => showListings(root,stores,store=>{
        camera.zoom=0.75;
        camera.move(-store.point.x*camera.zoom,-store.point.y*camera.zoom);
        draw();
        details(store);
    });
    if (manage) button(hud,'Find',186,746,55,'找铺',listings,'quiet');
    else button(hud,'Find',267,746,164,'找铺位  ·  '+stores.filter(s=>s.slot<0).length+' 间可租',listings,'primary');
    if (visit) {
        locateSupplier(visit);
        return;
    }
    draw();
    if(storage?.focus) {
        const f=storage.focus;
        if(typeof f==='object' && 'ads' in f){if(f.promo)promote();else advertise();}
        else if(typeof f==='object' && 'rival' in f){
            const selected=stores.find(s=>s.rival?.name===f.rival);
            if(selected){
                camera.zoom=.75;
                camera.move(-selected.point.x*camera.zoom,-selected.point.y*camera.zoom);
                draw();details(selected);
            }
        }else if(typeof f==='object' && 'factory' in f)factories(f.factory);
        else if(typeof f==='object' && 'home' in f)housing(f.home);
        else if(f==='school')showSchool(root,storage);
        else if(f==='dealer' || f==='trucks')showDealer(root,storage,undefined,f==='trucks');
        else if(f==='warehouse')showWarehouse(root,storage);
        else if(f==='room')showRoom(root,storage,()=>housing(storage.first.homeIndex));
        else if(f==='community' || f==='wholesale' || f==='trade')locateSupplier(suppliers.find(s=>s.id===f));
        else if(f!=='map')talentMarket(root,storage,f==='list'?undefined:f);
        storage.focus=undefined;
    }

    const canvas = root.scene.getComponentInChildren(Canvas);
    const ui = viewport.getComponent(UITransform);
    function local(event: EventMouse | EventTouch): Position {
        const p=event.getLocation();
        const w=canvas.cameraComponent.screenToWorld(new Vec3(p.x,p.y,0));
        const v=ui.convertToNodeSpaceAR(w);
        return {x:180+v.x/3,y:390-v.y/3};
    }
    const panelOpen = () => ['Promotion','Advertising','Materials','Factories','ShopInfo','DistrictInfo','Leases','Rival','Vacancy','Suppliers','SupplyInfo','Warehouse','Fleet','Talent','Homes','Room','Destinations','Dealer','Garage']
        .some(name=>root.getChildByName(name)?.active);
    touch.on(Node.EventType.MOUSE_WHEEL,(event:EventMouse)=>{
        const p=local(event);
        if (panelOpen()) return;
        if (p.y<77 || p.y>709 || !event.getScrollY()) return;
        camera.transform(p,p,event.getScrollY()>0?1.15:1/1.15);
        draw();
    });
    const points = new Map<number,Position>();
    const dist=(a:Position,b:Position)=>Math.hypot(a.x-b.x,a.y-b.y);
    const mid=(a:Position,b:Position)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
    let origin:Position;
    let dragging=false;
    touch.on(Node.EventType.TOUCH_START,(event:EventTouch)=>{
        const p=local(event);
        if (p.y<77 || p.y>709) return;
        if (!points.size) {origin=p;dragging=false;}
        else dragging=true;
        points.set(event.getID(),p);
    });
    touch.on(Node.EventType.TOUCH_MOVE,(event:EventTouch)=>{
        const id=event.getID(), last=points.get(id);
        if (!last) return;
        const p=local(event);
        if (!dragging && dist(origin,p)<5) return;
        dragging=true;
        const other=Array.from(points.keys()).find(k=>k!==id);
        if (other!==undefined) {
            const q=points.get(other);
            camera.transform(mid(last,q),mid(p,q),Math.max(1,dist(p,q))/Math.max(1,dist(last,q)));
        } else camera.transform(last,p,1);
        points.set(id,p);
        draw();
    });
    touch.on(Node.EventType.TOUCH_CANCEL,(event:EventTouch)=>{points.delete(event.getID());dragging=true;});
    touch.on(Node.EventType.TOUCH_END,(event:EventTouch)=>{
        if (!points.delete(event.getID()) || dragging || points.size) return;
        const p=local(event);
        if (dist(origin,p)>=5 || panelOpen()) return;
        if(camera.hitsHome(p,agencyPoint,false))return advertise();
        const factory=factorySites.findIndex(f=>{
            const center=camera.screen(f.point);
            return camera.hits(p,f.point) || (Math.abs(p.x-center.x)<=37 && Math.abs(p.y-center.y+56*camera.zoom+11)<=13);
        });
        if(factory>=0)return factories(factory);
        const residence=homePoints.findIndex((h,i)=>camera.hitsHome(p,h,storage?.first.homeIndex===i));
        if(residence>=0)return housing(residence);
        if (camera.hits(p,schoolPoint)) {
            if(storage)storage.travel('school');
            else chooseFacilityShop(root,stores,open,'school');
            return;
        }
        if (camera.hits(p,dealerPoint)) {
            showDealer(root,storage,()=>chooseFacilityShop(root,stores,open,'dealer'));
            return;
        }
        if (camera.hits(p,talentPoint)) {
            if(storage) storage.travel('talent');
            else chooseFacilityShop(root,stores,open,'talent');
            return;
        }
        if (camera.hits(p,warehousePoint)) {
            if (storage) storage.travel('warehouse');
            else chooseFacilityShop(root,stores,open);
            return;
        }
        const supplier=suppliers.find(s=>camera.hits(p,s.point));
        if (supplier) return locateSupplier(supplier);
        const store=stores.find(s=>camera.hits(p,s.point));
        if (store) details(store);
        else inspect(districtAt(camera.world(p)));
    });
}
