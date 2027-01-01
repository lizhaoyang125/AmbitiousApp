import { Label, Node, SpriteFrame } from 'cc';
import type { Facility, OpenShop, Store } from './CityMarket';
import { Destination, ShopState, shops, factorySites, homes, Warehouse, warehouseTypes, skus, products, volume } from './ShopState';
import { button, caption, cream, green, ink, money, paint, part, styleButton } from './ShopUI';
import { showFleet } from './CityFleet';
import { dayCard } from './ShopDayUI';

export type Job = { role:'clerk'|'manager'|'driver'; store?:number; bay?:number };
export type MapFocus=Job|{ads:true;promo?:boolean}|{rival:string}|'school'|'dealer'|'trucks'|'map'|'list'|{home:number}|{factory:number}|'room'|'warehouse'|'community'|'wholesale'|'trade';
export type WarehouseAccess = { saveId?:number; waitForClose?:()=>void; preview?:boolean; travel:(to:Destination,focus?:MapFocus)=>void; resident:SpriteFrame; name:string; recruit:(job:Job)=>void; focus?:MapFocus; time:number; first: ShopState; branch?: ShopState; changed: (market?:boolean) => void };

export function warehouseBuilding(parent:Node,x:number,y:number) {
    const b=paint(part(parent,'WarehouseBuilding',x,y,160,128));
    const frame=(x:number,y:number,w:number,h:number,c:string)=>{
        b(x,y,w,h,'#423d4a'); b(x+2,y+2,w-4,h-4,c);
    };
    b(9,108,143,10,'#ac9b89');
    frame(12,38,136,74,'#ddc195');
    for(let j=0;j<10;j++) {
        b(68-j*7,7+4*j,24+j*14,6,'#3b4350');
        b(70-j*7,9+4*j,20+j*14,4,j%2?'#428481':'#559d95');
    }
    frame(5,45,150,10,'#276668');
    frame(62,19,36,29,'#fff0ce');
    frame(70,25,20,17,'#dd8b42'); b(78,27,4,7,'#ffda7e');
    for(const a of [18,62,106]) {
        frame(a,61,36,50,'#483d42');
        for(let j=0;j<(a===62?10:5);j++) b(a+2,63+j*4,32,3,'#97b5b8');
        for(let j=0;j<4;j++) b(a+1+j*9,109,6,4,'#f8bf4c');
    }
    for(const [a,t] of [[9,96],[27,96],[18,80],[113,96],[130,96],[124,80]]) {
        frame(a,t,18,17,'#cd733d');b(a+2,t+2,14,3,'#ffbc65');b(a+7,t+2,4,7,'#ffe0a2');
    }
}

// A visit from the title map has no active ledger yet.
export function chooseFacilityShop(root:Node,stores:Store[],open:OpenShop,facility:Exclude<Facility,{rival:string}>='warehouse') {
    const talent=facility==='talent', housing=typeof facility==='object' && 'home' in facility;
    const ads=typeof facility==='object' && 'ads' in facility;
    const factory=typeof facility==='object' && 'factory' in facility;
    const source=facility==='wholesale' || facility==='trade' || facility==='community';
    const dealer=facility==='dealer', school=facility==='school';
    const promo=ads && facility.promo;
    const title=promo?'门店促销':ads?'广告公司':factory?factorySites[facility.factory].name:school?'培训学校':dealer?'汽车销售中心':source?'供货点':housing?homes[facility.home].name:talent?'人才市场':'城市仓库';
    const choices=stores.filter(s=>!s.retired && !s.rival && !s.branch && s.slot>=0);
    const height=188+choices.length*46;
    const {modal,card}=dayCard(root,'Warehouse',height,title+' · 选择门店');
    const close=()=>{modal.active=false;modal.destroy();};
    caption(card,'Guide',163,80,302,14,promo?'选择经营存档，再指定促销门店和商品':ads?'选择经营存档，再指定要宣传的门店':factory?'每座工厂占 1 个企业名额，费用由首店支付':school?'每个存档内，首店和分店共享技能':dealer?'首店支付车款，首店与分店共用车辆':source?'选择出行存档，车费由首店支付':housing?'选择经营存档，房款和房租由首店支付':talent?'选择要招聘的门店，首店和分店共用名额':'从首店账户支付，分店共用同一座仓库',ink);
    caption(card,'Timing',163,104,300,13,promo?'开门前当日生效，营业中预约次日生效':ads?'广告费从宣传门店扣除，每家店独立投放':factory?'选择存档后查看剩余名额，再确认开办':school?'每天开门前可上课一小时':dealer?'私家车停住宅车库，配送车停仓库':source?'可到现场签约，也可通过家用电话办理':housing?'开门前可租买住宅或搬家':talent?'可聘理货员、店长和配送司机':'开门备货时可租买仓库和调拨库存',ink);
    choices.forEach((s,i)=>{
        const name=(s.lease?s.lease.name+' · ':'小满')+shops[s.slot].title;
        const status=s.lockedShare!==undefined && !ads?'已开门':s.suspended?'复业并进入':!s.save?'开新店':promo?'安排促销':ads?'投放广告':factory?'查看厂房':school?'前往学校':dealer?'前往车行':source?'前往供货点':housing?'办理住房':talent?'招聘员工':s.save.warehouse?'管理仓库':'租买仓库';
        button(card,'Shop'+i,163,140+46*i,290,name+'    '+status,()=>{
            if(s.lockedShare!==undefined && !ads)return;
            close();
            open(s.slot,!s.save,'first',s.lease,facility);
        },s.lockedShare!==undefined && !ads?'disabled':s.save?'primary':'quiet');
    });
    button(card,'Back',ads||factory||talent||housing||source||dealer||school?163:82,height-33,ads||factory||talent||housing||source||dealer||school?280:136,'返回地图',close,'quiet');
    if(!ads && !factory && !talent && !housing && !source && !dealer && !school)button(card,'Browse',237,height-33,144,'先看仓型',()=>{
        close();showWarehouse(root,undefined,()=>chooseFacilityShop(root,stores,open));
    });
}

export function showWarehouse(root:Node,access?:WarehouseAccess, onClose?:()=>void) {
    const first=access?.first;
    const ready=first && !access.preview && !first.closed && !first.admitted;
    let shop=first, size=0, mode:Warehouse['mode']='rent', toDepot=false, selected=0, quantity=1;
    let page:Node;
    function close() { page.active=false; page.destroy(); }
    function exit() {close();onClose?.();}
    function view(h:number,title:string) {
        if(page) close();
        const ui=dayCard(root,'Warehouse',h,title);
        page=ui.modal;
        return ui;
    }
    function commit(action:()=>boolean) {
        if (!page.active || !action()) return;
        access.changed();
        quantity=1;
        if(first.warehouse) inventory(); else offers();
    }
    function offers(confirm=false) {
        const {card,box}=view(596,'商业中心 · 城市仓库');
        warehouseBuilding(card,65,112);
        card.getChildByName('WarehouseBuilding').setScale(.62,.62,1);
        caption(card,'Title2',214,94,192,16,first?'首店现金 '+money(first.cash):'选择仓库规格');
        caption(card,'Rule',214,123,190,13,'首店与分店共用，首店付费',ink);
        warehouseTypes.forEach((t,i)=>{
            const row=part(card,'Size'+i,163,206+i*75,294,68);
            const b=paint(row);
            b(0,0,294,68,i===size?green:'#ccb792');
            b(2,2,290,64,i===size?'#dce9cb':'#f7ebd0');
            caption(row,'Name',52,21,88,17,t.name);
            caption(row,'Stock',52,46,92,14,'容量 '+t.capacity,ink);
            caption(row,'Spaces',193,21,192,14,t.racks+' 组货架   ·   '+t.parking+' 个车位');
            caption(row,'Cost',193,46,192,14,'日租 '+money(t.rent)+'   /   买断 '+money(t.price),ink);
            row.on(Node.EventType.TOUCH_END,()=>{size=i;offers();});
        });
        const t=warehouseTypes[size], buying=mode==='buy';
        button(card,'Rent',88,428,140,'租用',()=>{mode='rent';offers();},buying?'quiet':'primary');
        button(card,'Buy',238,428,140,'购买',()=>{mode='buy';offers();},buying?'primary':'quiet');
        const due=buying?t.price:0, daily=buying?t.upkeep:t.rent;
        const gap=first ? due+daily+first.fixedFees-first.cash : 0;
        box(16,459,294,62,'#f1e4c5');
        caption(card,'Terms',163,477,288,15,t.name+' · '+(buying?'付 '+money(due)+'，日维护 '+money(daily):'打烊扣租 '+money(daily)+' / 天'));
        caption(card,'Status',163,503,288,13,!first?'返回选择门店后办理':access.preview?'仅供查看，到仓库后可办理':!ready?'请在开门备货时办理':
            gap>0?'预留今日费用后还差 '+money(gap):confirm?'再次确认后合同生效':'需预留今日场地费、房租和仓库费用',ink);
        const canSign=ready && gap<=0;
        button(card,'Back',canSign?86:163,554,canSign?136:288,confirm?'取消':'返回',()=>confirm?offers():exit(),'quiet');
        if(canSign) button(card,'Sign',237,554,144,confirm?(buying?'确认购买':'确认租用'):'核对合同 ›',()=>{
            if(!confirm) offers(true);
            else commit(()=>first.acquireWarehouse(size,mode));
        },'accent');
    }
    function inventory(message='') {
        const {card,box}=view(666,first.warehouseType.name+' · 库存调拨');
        const w=first.warehouse, t=first.warehouseType;
        const rented=w.mode==='rent';
        caption(card,'Contract',163,77,300,14,(rented?'日租 ':'日维护 ')+money(first.warehouseFee)+'   ·   '+t.racks+' 组货架   ·   '+t.parking+' 个车位',ink);
        box(14,98,298,68,'#e0e8cb');
        caption(card,'Capacity',163,118,292,17,'已用容量 '+first.warehouseUsed+' / '+t.capacity+'    可用 '+first.warehouseFree);
        caption(card,'Reserved',163,146,290,14,'在途预留 '+first.warehouseReserved+'   ·   库存成本 '+money(skus.reduce((n,k)=>n+first.warehouseValue(k),0)),ink);
        if (access.branch) {
            const width=300/first.storeCount;
            first.stores.forEach((s,i)=>button(card,'Store'+i,13+width*(i+.5),195,width-6,s.storeName+' '+s.occupied+'/'+s.capacity,()=>{
                shop=s;quantity=1;inventory();
            },s===shop?'primary':'quiet'));
        } else caption(card,'Backroom',163,194,300,15,'门店后仓 '+shop.occupied+' / '+shop.capacity+' 件');
        const xs=[63,136,204,269];
        ['商品','每件占用','仓库件数','后仓件数'].forEach((label,i)=>caption(card,'Heading'+i,xs[i],236,73,13,label,ink));
        skus.forEach((k,i)=>{
            const row=part(card,'Product'+i,163,270+i*40,296,38);
            paint(row)(0,0,296,38,i===selected?green:'#f3e7c7');
            [products[k].name,volume(k),w.stock[k].length,shop.stock[k].backroom].forEach((v,j)=>
                caption(row,'Value'+j,xs[j]-15,19,79,15,String(v),i===selected?cream:ink));
            row.on(Node.EventType.TOUCH_END,()=>{selected=i;quantity=1;inventory();});
        });
        button(card,'Out',88,444,142,'仓库 → 后仓',()=>{toDepot=false;quantity=1;inventory();},toDepot?'quiet':'primary');
        button(card,'In',238,444,142,'后仓 → 仓库',()=>{toDepot=true;quantity=1;inventory();},toDepot?'primary':'quiet');
        const sku=skus[selected], max=ready?shop.transferLimit(sku,toDepot):0;
        const count=caption(card,'Count',120,495,90,18,'');
        const hint=caption(card,'Hint',163,535,304,14,'',ink);
        function set(n:number,tip='') {
            quantity=Math.min(max,Math.max(1,n));
            count.string=quantity+' 件';
            hint.string=tip || (access.preview?'仅供查看，到仓库后可调拨':!ready?'开门前可调拨或退租':max?products[sku].name+' · 最多 '+max+' 件，本次'+(toDepot?'占用 ':'释放 ')+quantity*volume(sku)+' 容量':
                !(toDepot?shop.stock[sku].backroom:w.stock[sku].length)?'调出方没有该商品，请换商品或方向':'接收方容量不足');
        }
        button(card,'Less',45,495,56,'−',()=>set(quantity-1),'quiet');
        button(card,'More',191,495,52,'＋',()=>set(quantity+1),'quiet');
        button(card,'Max',267,495,84,'最大',()=>set(max),'quiet');
        set(quantity,message);
        button(card,'Back',86,579,134,'返回',exit,'quiet');
        button(card,'Move',236,579,146,'确认调拨',()=>{
            if(!max)return;
            const moved=quantity;
            if(shop.transfer(sku,moved,toDepot)){
                access.changed(); quantity=1;
                inventory('已调拨 '+products[sku].name+' '+moved+' 件');
            }
        },max?'accent':'disabled');
        button(card,'Fleet',86,628,134,'车队 · '+first.vehicles.filter(Boolean).length+'/'+t.parking,()=>{
            close();showFleet(root,access,()=>inventory());
        });
        if(rented && ready) {
            const leave=button(card,'Release',236,628,146,'退租仓库',()=>{
                if(first.vehicles.some(Boolean)) {
                    hint.string='请先解聘司机并将车辆移出车位';
                    return;
                }
                const booking=first.stores.find(s=>s.supplyBooking?.order.toWarehouse);
                if(booking){
                    hint.string='请先取消'+booking.storeName+'的仓库送货预约';
                    return;
                }
                if(first.warehouseUsed || first.warehouseReserved) {
                    hint.string='退租前请清空库存并处理待收订单';
                    return;
                }
                if (!confirmed) {
                    confirmed=true;
                    leave.getChildByName('Title').getComponent(Label).string='确认退租空仓';
                    styleButton(leave,'accent');
                } else commit(()=>first.releaseWarehouse());
            },'quiet');
            let confirmed=false;
        } else caption(card,'Hint2',236,628,148,14,'配送在途 '+shop.incoming+' 件',ink);
    }
    if (first?.warehouse) inventory(); else offers();
}

