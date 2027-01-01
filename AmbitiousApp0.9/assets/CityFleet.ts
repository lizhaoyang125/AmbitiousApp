import { Node } from 'cc';
import type { WarehouseAccess } from './CityWarehouse';
import { vehicleTypes, driverWage, skus, products, VehiclePlan, Vehicle } from './ShopState';
import { clockText } from './ShopHours';
import { dayCard } from './ShopDayUI';
import { storeNames } from './ShopState';
import { button,caption,green,orange,ink,money,paint,part } from './ShopUI';

const routeName=(route:number[])=>route.map(i=>storeNames[i]).join(' → ');
export function truck(row:Node,model:number) {
    const b=paint(part(row,'Truck',38,32,64,40));
    const x=13-model*5, y=10-model*3, color=['#e98938','#409486','#5283ae'][model];
    b(3,34,59,3,'#cdb88d');
    b(x,y,41-x,31-y,'#303947');
    b(x+2,y+2,37-x,26-y,color);
    b(x+2,y+2,37-x,3,'#ffe4a4');
    for(let i=x+6;i<38;i+=6)b(i,y+7,2,18-y,'#ffedbc60');
    b(40,11,13,20,'#303947'); b(51,16,6,15,'#303947'); b(55,22,5,9,'#303947');
    b(42,13,9,15,color); b(50,18,5,10,color); b(44,14,7,6,'#d6f4ed');
    b(51,18,3,2,'#d6f4ed'); b(55,24,4,3,'#ffd580');
    for(const a of model===2?[7,18,45]:[x+3,45]) {
        b(a,26,10,10,'#303947');b(a+3,29,4,4,'#c7d5c7');
    }
}

export function showFleet(root:Node,access:WarehouseAccess,back:()=>void) {
    const {first,branch,time}=access;
    const ready=!access.preview && !first.closed && !first.admitted;
    const bays=first.warehouseType.parking;
    let page:Node;
    function close() { page.active=false;page.destroy(); }
    function view(h:number,title:string) {
        if(page) close();
        const ui=dayCard(root,'Fleet',h,title);
        page=ui.modal;
        return ui;
    }
    function status(car:Vehicle) {
        if(car.bought && !car.driver) return '缺司机';
        const run=car.run;
        if(!run || run.day!==first.day) return '待发车';
        const next=run.stops.find(s=>s.cargo);
        if(next) return clockText(next.eta)+' 到'+storeNames[next.store];
        if(time<run.back)return '返仓中';
        return run.trips?'已送 '+run.stops.reduce((n,s)=>n+s.units,0)+' 件':'未出车';
    }
    function list(note='') {
        const h=236+bays*70;
        const {card,box}=view(h,first.warehouseType.name+' · 配送车队');
        caption(card,'Fees',163,81,300,16,'车位 '+first.vehicles.filter(Boolean).length+' / '+bays+'    司机日薪合计 '+money(first.driverWages));
        for(let i=0;i<bays;i++) {
            const car=first.vehicles[i], y=139+70*i;
            const row=part(card,'Bay'+i,163,y,298,64);
            const b=paint(row);
            b(0,0,298,64,car?'#dce9cb':'#f3e7c7');
            if(car) {
                truck(row,car.model);
                caption(row,'Car',145,19,152,15,(i+1)+' 号 · '+vehicleTypes[car.model].name);
                caption(row,'Route',145,44,152,13,clockText(car.start)+'  '+routeName(car.route),ink);
                caption(row,'State',256,19,80,12,status(car),orange);
                caption(row,'Edit',256,44,80,14,ready?(car.driver?'调整 ›':'聘司机 ›'):'记录 ›');
                row.on(Node.EventType.TOUCH_END,()=>ready?edit(i,car):record(i,car));
            } else {
                caption(row,'Space',87,32,155,16,(i+1)+' 号车位 · 空闲',ink);
                if(ready)button(row,'Buy',224,32,126,'调入 / 购车',()=>choose(i));
            }
        }
        box(14,h-118,298,52,'#f3e7c7');
        caption(card,'Rule',163,h-103,288,14,note || (ready?'购车后请为每辆车聘用一名司机':'点车辆查看送达时间与未送原因'));
        caption(card,'Hint',163,h-80,288,13,ready?'无司机不发车，已聘司机按天计薪':'下一次开门备货时可以调整计划',ink);
        button(card,'Back',87,h-35,140,'返回仓库',()=>{close();back();},'quiet');
        button(card,'Targets',239,h-35,140,'目标库存',()=>targets(0));
    }
    function record(i:number,car:Vehicle) {
        const r=car.run?.day===first.day?car.run:undefined;
        const h=320+Math.max(1,r?.stops.length ?? 0)*68;
        const {card,box}=view(h,(i+1)+' 号车 · 今日配送');
        caption(card,'Route',163,84,300,16,clockText(car.start)+' 出发    '+routeName(car.route));
        caption(card,'Info',163,112,300,14,r?.trips?r.trips+' 趟    '+clockText(r.back)+(time<r.back?' 预计返仓':' 已返仓'):status(car),ink);
        if(!r?.stops.length)caption(card,'Empty',163,167,290,16,r?'本次没有装货':car.driver?'尚未到发车时间':'未聘用司机，今日停驶');
        r?.stops.forEach((s,j)=>{
            const y=136+j*68;
            box(14,y,298,62,s.cargo?'#f3e7c7':'#e0e8cb');
            caption(card,'Stop'+j,163,y+18,288,16,
                clockText(s.eta)+'    '+storeNames[s.store]+'    '+s.units+' 件    '+(s.cargo?'在途':'已送达'),s.cargo?orange:green);
            const lines=skus.map((k,n)=>s.counts[n]?products[k].name+' × '+s.counts[n]:'').filter(Boolean);
            caption(card,'Manifest'+j,163,y+44,284,14,lines.join('   '),ink);
        });
        caption(card,'Reason',163,h-145,298,14,r?.reasons.join('、') || '按门店缺口自动装车',ink);
        caption(card,'Hint',163,h-112,296,14,'在途商品已预留后仓空间',ink);
        caption(card,'Rule',163,h-87,296,13,'货到后按原批次入库，不再扣款',ink);
        button(card,'Back',163,h-39,286,'返回车队',()=>list(),'quiet');
    }
    function choose(bay:number,model=0) {
        const {card,box}=view(500,(bay+1)+' 号车位 · 调入配送车');
        caption(card,'Cash',163,81,291,16,'首店可用现金 '+money(first.cash)+'    预留费用 '+money(first.fixedFees),ink);
        vehicleTypes.forEach((t,i)=>{
            const row=part(card,'Type'+i,163,143+i*76,296,68);
            const b=paint(row), selected=i===model, count=first.parkedCount(i);
            b(0,0,296,68,selected?green:'#d3bb94');
            b(2,2,292,64,selected?'#dce9cb':'#f7ebd0');
            truck(row,i);
            caption(row,'Model',139,22,134,16,t.name);
            caption(row,'Capacity',139,46,134,14,'载货容量 '+t.capacity,ink);
            caption(row,'Price',246,22,92,16,count?'闲置 '+count+' 辆':money(t.price),selected?orange:ink);
            caption(row,'Action',246,46,92,13,count?'免费调入':'车行在售',ink);
            row.on(Node.EventType.TOUCH_END,()=>choose(bay,i));
        });
        const reuse=first.parkedCount(model)>0;
        box(15,346,296,88,'#f3e7c7');
        caption(card,'Cost',163,366,286,15,reuse?'免费调入自有车辆':'没有闲置车辆，可前往汽车销售中心');
        caption(card,'Terms',163,393,284,14,'司机另聘，日薪 '+money(driverWage)+' / 人',ink);
        caption(card,'Note',163,416,284,13,'闲置车辆可以调入其他车位，暂不支持出售',ink);
        button(card,'Cancel',87,465,140,'取消',()=>list(),'quiet');
        button(card,'Confirm',239,465,140,reuse?'调入车辆':'前往车行',()=>{
            if(!reuse)return access.travel('dealer','trucks');
            if(!first.assignVehicle(bay,model)) return;
            access.changed();
            edit(bay,first.vehicles[bay]);
        },'accent');
    }
    function edit(bay:number,plan:VehiclePlan) {
        const {card,box}=view(640,(bay+1)+' 号车位 · 配送计划');
        const car=first.vehicles[bay], model=vehicleTypes[car.model];
        const row=part(card,'Owned',163,104,296,72);
        paint(row)(0,0,296,72,'#dce9cb');
        truck(row,car.model);
        caption(row,'Name',176,23,210,17,model.name+' · 自有');
        caption(row,'Capacity',176,49,210,14,'载货容量 '+model.capacity+'    第 '+car.bought+' 天购入',ink);
        const gap=first.fixedFees+driverWage-first.cash;
        box(15,151,296,115,'#f3e7c7');
        caption(card,'Driver',163,174,286,17,(car.driver?'司机在岗':'未聘司机')+'    日薪 '+money(driverWage),car.driver?green:orange);
        caption(card,'Policy',163,201,286,13,car.driver?'每日预扣工资，未出车也计薪':'聘用后每天自动出车，开门前可解聘',ink);
        button(card,'Staff',163,236,254,car.driver?'解聘司机':'保存计划，去人才市场聘司机 ›',()=>{
            if(!car.driver) {
                if(first.configureVehicle(bay,plan,false)){
                    access.changed();
                    access.recruit({role:'driver',bay});
                }
                return;
            }
            if(first.configureVehicle(bay,plan,false)){
                access.changed();
                list('已解聘司机，车辆保留');
            }
        },car.driver?'quiet':'accent');
        caption(card,'Time',163,294,295,14,'每日发车    07:00 至 19:00',ink);
        button(card,'Earlier',60,334,84,'− 30 分',()=>edit(bay,{...plan,start:Math.max(420,plan.start-30)}),'quiet');
        caption(card,'Depart',163,334,108,22,clockText(plan.start));
        button(card,'Later',266,334,84,'＋ 30 分',()=>edit(bay,{...plan,start:Math.min(1140,plan.start+30)}),'quiet');
        box(16,371,294,1,'#cbb28a');
        caption(card,'Where',163,395,298,15,'配送顺序 · 优先装前一站的货');
        if(first.storeCount===3){
            first.stores.forEach((s,i)=>{
                const order=plan.route.indexOf(i);
                button(card,'Route'+i,63+100*i,438,93,(order<0?'＋ ':order+1+' · ')+s.storeName,()=>{
                    if(order>=0 && plan.route.length===1)return;
                    const route=order<0?[...plan.route,i]:plan.route.filter(n=>n!==i);
                    edit(bay,{...plan,route});
                },order<0?'quiet':'primary');
            });
            caption(card,'RouteOrder',163,479,290,15,routeName(plan.route));
            caption(card,'RouteHelp',163,503,294,13,'按顺序选门店，再点可移除，至少保留一站',ink);
        }else (branch?[[0],[1],[0,1],[1,0]]:[[0]]).forEach((route,i)=>{
            button(card,'Route'+i,branch?88+i%2*150:163,438+Math.floor(i/2)*48,branch?140:288,routeName(route),
                ()=>edit(bay,{...plan,route}),routeName(plan.route)===routeName(route)?'primary':'quiet');
        });
        if(!branch)caption(card,'Branch',163,483,290,14,'开设分店后可指定多站路线',ink);
        caption(card,'Hours',163,530,300,14,'装卸、行车和返仓共限 8 小时，最晚 20:00 返仓',ink);
        const short=!car.driver && gap>0;
        caption(card,'Cost',163,558,296,15,short?'聘用司机还差 '+money(gap):car.driver?'已预扣今日工资，解聘后退回':'只保存计划不会聘用司机',short?orange:green);
        button(card,'Back',car.driver?88:58,603,car.driver?140:84,'返回',()=>list(),'quiet');
        if(!car.driver)button(card,'Park',149,603,84,'移出车位',()=>{
            if(first.parkVehicle(bay)){access.changed();list('已移至闲置车辆，可免费调入');}
        },'quiet');
        button(card,'Save',car.driver?238:255,603,car.driver?140:108,'保存计划',()=>{
            if(first.configureVehicle(bay,plan,car.driver)){
                access.changed();
                list(car.driver?'每天 '+clockText(plan.start)+' 发车 · '+routeName(plan.route):'计划已保存，聘用司机后生效');
            }
        });
    }
    const stores=first.stores;
    const draft=stores.map(s=>s.targets.slice());
    function targets(index:number) {
        const shop=stores[index], row=draft[index];
        const {card,box}=view(614,'配送车队 · 目标库存');
        stores.forEach((s,i)=>button(card,'Store'+i,13+(i+.5)*300/stores.length,91,300/stores.length-8,
            s.storeName+' '+s.occupied+'/'+s.capacity,()=>targets(i),i===index?'primary':'quiet'));
        caption(card,'Rule',163,136,302,14,'按架上、后仓和在途合计补足，设为 0 停送',ink);
        const inbound=shop.inbound;
        skus.forEach((k,i)=>{
            const y=158+88*i;
            box(14,y,298,82,i%2?'#f3e7c7':'#e0e8cb');
            const pending=inbound.reduce((n,d)=>n+(d.cargo[k]?.length??0),0);
            const total=shop.stock[k].shelf+shop.stock[k].backroom+pending;
            caption(card,'Stock'+i,163,y+18,288,15,products[k].name+'    门店 '+(total-pending)+'    在途 '+pending+'    仓库 '+first.warehouse.stock[k].length,ink);
            const quantity=caption(card,'Goal'+i,163,y+54,86,18,row[i]+' 件');
            if(ready) [-10,-1,1,10].forEach((delta,j)=>button(card,'Adjust'+i+j,[42,99,227,284][j],y+54,50,
                (delta>0?'＋':'−')+Math.abs(delta),()=>{
                    row[i]=Math.min(100,Math.max(0,row[i]+delta));quantity.string=row[i]+' 件';
                },'quiet'));
        });
        caption(card,'Hint',163,531,296,14,'按上方顺序装货，每种商品目标上限 100 件',ink);
        button(card,'Cancel',ready?88:163,574,ready?140:288,ready?'取消':'返回车队',()=>list(),'quiet');
        if(ready)button(card,'Save',238,574,140,'保存目标',()=>{
            if(stores.every((s,i)=>s.setTargets(draft[i]))) {access.changed();list('已保存门店目标库存');}
        },'accent');
    }
    list();
}
