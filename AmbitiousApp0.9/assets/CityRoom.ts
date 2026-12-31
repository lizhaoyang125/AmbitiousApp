import { Node,sys } from 'cc';
import { showGarage } from './CityMotors';
import { dayCard } from './ShopDayUI';
import { button,caption,cream,green,ink,money,orange,paint,part } from './ShopUI';
import { furnishings,HomeItem,homeSpots,itemIds,skus,products,sportsDay,weekday } from './ShopState';
import { WarehouseAccess,showWarehouse } from './CityWarehouse';
import { anchors,drawItem,interior } from './CityInterior';
import { suppliers } from './CityView';
import { supplierInfo } from './CitySupply';
import { contracted } from './ShopSave';

export function showRoom(root:Node,access:WarehouseAccess,back:()=>void,daily=false) {
    const {first,branch}=access;
    const find=(id:HomeItem)=>first.homeItems.find(p=>p.id===id);
    const stores=()=>first.homeItems.filter(p=>p.spot<0).length;
    let page:Node;
    function close(){page.active=false;page.destroy();}
    function view(h:number,title:string) {
        if(page?.isValid)close();
        const ui=dayCard(root,'Room',h,title);
        page=ui.modal;
        return ui;
    }
    function catalog(message=''){
        const {card}=view(674,'家具商城 · 我的家具');
        caption(card,'Budget',163,79,300,15,'现金 '+money(first.cash)+'     可用面积 '+(first.home.space-first.usedArea)+' / '+first.home.space+' ㎡');
        itemIds.forEach((id,i)=>{
            const item=furnishings[id], own=find(id), active=first.hasPlaced(id);
            const row=part(card,'Pick'+id,163,129+63*i,298,59);
            const b=paint(row);
            const issue=first.placementIssue(id);
            b(0,0,298,59,active?'#dfe9ce':i%2?'#f4e6c7':'#f9edcf');
            b(0,0,4,59,active?green:own?'#d48d3e':'#d3b788');
            drawItem(row,id,36,28,.7);
            caption(row,'Name',143,17,154,15,item.name+' · '+item.space+' ㎡');
            caption(row,'Use',149,41,165,12,item.benefit,ink);
            caption(row,'Price',264,17,63,14,active?'已摆放':own?'寄存中':money(item.price),active?green:orange);
            caption(row,'Action',264,41,64,12,active?'查看 ›':issue?(issue.indexOf('面积')===0?'放不下':'暂不可用'):own?'摆放 ›':'选位置 ›',ink);
            row.on(Node.EventType.TOUCH_END,()=>{
                if(active)room(id);
                else if(issue)catalog(issue);
                else room(id,true);
            });
        });
        caption(card,'Note',163,604,302,14,message || '每样限一件，选好位置并确认后再付款',message?orange:ink);
        button(card,'Back',163,641,286,'返回家中',()=>room(),'quiet');
    }
    function room(id?:HomeItem,placing=false,spot?:number,message='') {
        const {card,box}=view(688,'我家 · '+first.home.name);
        const selected=find(id), item=furnishings[id];
        const active=first.hasPlaced(id), ready=first.canDecorate;
        const own=!!selected;
        const spaces=placing?homeSpots(id):[];
        const moved=placing && spot!==undefined;
        const at=(n:number)=>first.homeItems.find(p=>p.spot===n);
        const swap=moved && at(spot);
        const used=first.usedArea+(placing && !active?item.space:0);
        caption(card,'Cash',86,76,142,15,'现金 '+money(first.cash));
        caption(card,'Area',233,76,151,15,(placing?'摆后 ':'占用 ')+used+' / '+first.home.space+' ㎡',placing?orange:green);
        const floor=interior(card,first.homeIndex,access.resident,first.closed?'night':daily?'morning':'day');
        for(const p of first.homeItems){
            if(p.spot<0 || (moved && p.id===id))continue;
            const pos=swap && swap.id===p.id?selected.spot:p.spot;
            const [x,y]=anchors[pos];
            if(!placing && p.id===id)paint(part(floor,'Selected',x,y,82,70))(0,0,82,70,'#ffef9177');
            drawItem(floor,p.id,x,y);
        }
        if(moved)drawItem(floor,id,anchors[spot][0],anchors[spot][1]);
        anchors.forEach(([x,y],n)=>{
            const existing=at(n);
            if(placing) {
                if(spaces.indexOf(n)<0 || first.placementIssue(id,n))return;
                const tile=part(floor,'Spot'+n,x,y,82,n>=8?44:70);
                if(spot===n){
                    const ring=paint(tile), height=n>=8?44:70;
                    for(const a of [0,1])for(const b of [0,1]){
                        ring(a*68,b*(height-3),14,3,orange);
                        ring(a*79,b*(height-14),3,14,orange);
                    }
                    return;
                }
                const chip=part(tile,'Choice',41,n>=8?22:35,32,30);
                const b=paint(chip);
                b(0,0,32,30,cream);b(2,2,28,26,green);
                caption(chip,'Action',16,15,28,existing?14:21,existing?'换':'＋',cream);
                tile.on(Node.EventType.TOUCH_END,()=>room(id,true,n));
            }else if(existing){
                part(floor,'Tap'+n,x,y,83,n>=8?44:72).on(Node.EventType.TOUCH_END,()=>room(existing.id));
            }
        });
        box(14,417,298,57,'#e0e9cf');
        const stats=['成长 '+first.growth+'%','舒适度 '+first.comfort,'生活费 '+money(first.livingCost)];
        stats.forEach((s,i)=>caption(card,'Metric'+i,64+99*i,436,98,14,s));
        caption(card,'Formula',163,459,292,13,'住宅 '+first.home.growth+'%   ·   书柜 +'+(first.hasPlaced('books')?10:0)+'   ·   舒适度 +'+first.comfort,ink);
        if(placing) {
            const due=own?0:item.price;
            caption(card,'Name',163,501,300,16,item.name+' · '+item.space+' ㎡    '+(own?'自有家具':money(due)),orange);
            caption(card,'Where',163,532,304,14,moved?(swap?'与'+furnishings[swap.id].name+'交换位置':'位置已选，可点其他位置调整'):
                id==='ac'?'点墙上的 ＋ 选择空调位置':active?'点 ＋ 移动，点「换」交换位置':'点地面上的 ＋ 预览摆放效果',ink);
            caption(card,'Price',163,565,300,15,own?'移动和重新摆放免费':'购买后余额 '+money(first.cash-due)+'    剩余 '+(first.home.space-used)+' ㎡');
            caption(card,'Effect',163,598,300,14,item.benefit,ink);
            button(card,'Back',88,647,140,'取消',()=>active?room(id):catalog(),'quiet');
            button(card,'Place',238,647,140,own?'确认摆放':'购买并摆放',()=>{
                if(!moved || !page.active || !first.arrange(id,spot))return;
                access.changed();room(id,false,undefined,'已摆好 '+item.name);
            },moved?'accent':'disabled');
            return;
        }
        if(active) {
            const use=id==='desk'?()=>computer():id==='phone'?contacts:id==='tv'?news:undefined;
            caption(card,'Name',163,498,295,16,item.name+' · '+item.space+' ㎡'+(message?'    已摆好':''));
            caption(card,'Benefit',163,525,300,14,item.benefit,ink);
            if(ready){
                button(card,'Move',use?61:88,572,use?88:140,'换位置',()=>room(id,true),'quiet');
                button(card,'Store',use?158:238,572,use?88:140,'收起',()=>{
                    if(!page.active || !first.arrange(id,-1))return;
                    access.changed();room(undefined,false,undefined,item.name+'已寄存，效果暂停');
                },'quiet');
            }
            if(use)button(card,'Use',ready?260:163,572,ready?96:240,id==='desk'?'管理门店':id==='phone'?'打电话':'看新闻',use,'accent');
        }else{
            caption(card,'Guide',163,502,300,16,message || (first.closed?'已打烊，明早可布置':!first.home.space?'简朴的住处':!first.usedArea?'点下方「家具 / 寄存」布置新家':ready?'点家具使用或调整位置':'营业中可查看，开门前可布置'));
            caption(card,'Hint',163,535,298,14,!first.home.space?'贫民窟不能添置家具，搬家时保留寄存物品':
                '寄存 '+stores()+' 件 · 只有摆在家中的家具生效',ink);
            caption(card,'Hint2',163,572,292,14,!first.home.space?'搬到老旧小区后可开始布置':'每天有员工在岗可获得 '+first.growth+' 点人力资源经验',ink);
        }
        box(14,609,298,1,'#c7ad83');
        const garage=first.home.garage || first.personalCars.length;
        if(garage)button(card,'Garage',157,648,78,'车库',()=>{close();showGarage(root,access,()=>room());},'quiet');
        button(card,'Return',garage?64:86,648,garage?94:138,daily?(first.closed?'返回晚间':'返回早晨'):'返回住宅',()=>{close();back();},'quiet');
        button(card,'Catalog',garage?256:237,648,garage?110:144,'家具 / 寄存 '+stores(),()=>catalog());
    }

    function computer(index=0){
        const {card,box}=view(592,'家用电脑 · 门店管理');
        const shop=index?branch:first;
        const tabs=branch?[first,branch]:[first];
        tabs.forEach((s,j)=>button(card,'Store'+j,branch?88+j*150:163,92,branch?140:288,j?'分店':'首店',()=>computer(j),index===j?'primary':'quiet'));
        caption(card,'Account',163,145,297,15,'现金 '+money(shop.cash)+'    售出 '+shop.ledger.length+' 件    毛利 '+money(shop.gross));
        caption(card,'Depot',163,177,296,14,'后仓 '+shop.occupied+' / '+shop.capacity+'     配送在途 '+shop.incoming+' 件',ink);
        const xs=[65,143,209,272];
        ['商品','架上','后仓','目标'].forEach((v,j)=>caption(card,'Head'+j,xs[j],218,72,14,v,ink));
        skus.forEach((k,i)=>{
            const y=254+i*35;
            if(i%2===0)box(15,y-16,296,32,'#e0e9cf');
            [products[k].name,shop.stock[k].shelf,shop.stock[k].backroom,shop.targets[i]].forEach((v,j)=>
                caption(card,'Sku'+i+j,xs[j],y,76,15,''+v));
        });
        caption(card,'Orders',163,407,298,14,'今日进货 '+shop.purchases.length+' 单    支出 '+money(shop.spending),ink);
        caption(card,'Fleet',163,438,300,14,first.warehouse?'仓库 '+first.warehouseUsed+' / '+first.warehouseType.capacity+'     司机在岗 '+first.vehicles.filter(v=>v?.driver).length+' 人':'尚未租买仓库',ink);
        button(card,'Warehouse',163,494,284,'库存调拨与车队调度 ›',()=>{close();showWarehouse(root,access,()=>computer(index));});
        button(card,'Back',163,550,284,'返回家中',()=>room('desk'),'quiet');
    }
    function contacts(){
        const {card}=view(430,'家用电话 · 供应商');
        caption(card,'Guide',163,84,295,14,'联系供货点，查询或签订供货协议',ink);
        suppliers.forEach((s,i)=>{
            const label=s.id==='community'?'免签约':contracted(sys.localStorage,s.id)?'已签约':'未签约';
            button(card,s.id,163,145+i*74,286,s.name+'     '+label+' ›',()=>{
                close();supplierInfo(root,s,contacts,undefined,false,first);
            },i===0?'quiet':'primary');
        });
        button(card,'Back',163,385,284,'返回家中',()=>room('phone'),'quiet');
    }
    function news(){
        const {card,box}=view(410,'小满电视台 · 市场快讯');
        caption(card,'Date',163,87,290,16,'第 '+first.day+' 天 · '+weekday(first.day));
        [first.day,first.day+1].forEach((day,i)=>{
            const y=115+i*108;
            box(15,y,296,95,i?'#f2e4c7':'#dce9ce');
            const sports=sportsDay(day), weekend=day%7===0 || day%7===6;
            caption(card,'Day'+i,163,y+28,290,16,(i?'明天':'今天')+' · '+(sports?'校运会':weekend?'周末客流高峰':'工作日'));
            caption(card,'Outlook'+i,163,y+64,284,14,sports?'矿泉水需求上升，可提前调整陈列':weekend?'预计客流比平日多，建议提前补货':'市场平稳，按日常需求备货',ink);
        });
        button(card,'Back',163,366,280,'返回家中',()=>room('tv'),'quiet');
    }
    room();
}
