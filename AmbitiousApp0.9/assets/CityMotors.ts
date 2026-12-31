import { Node } from 'cc';
import type { WarehouseAccess } from './CityWarehouse';
import { personalModels,vehicleTypes,driverWage } from './ShopState';
import { dayCard } from './ShopDayUI';
import { truck } from './CityFleet';
import { part,paint,caption,green,cream,ink,orange,button,money } from './ShopUI';

const line='#303541', glass='#39607a', shine='#afe1ef';
export function drawCar(root:Node,model:number,x:number,y:number,scale=1) {
    const n=part(root,'Auto',x,y,136,72);
    n.setScale(scale,scale,1);
    const b=paint(n), color=personalModels[model].color;
    const suv=model===2, sport=model===3, small=model===0;
    const left=small?14:3, right=small?123:133, top=suv?7:sport?23:13, hood=sport?42:35;
    const rear=small?21:suv?12:sport?30:26, front=small?88:suv?95:89;
    b(left+3,62,right-left-7,5,'#17212a50');
    b(rear,top,front-rear,hood-top,line);
    b(rear+3,top+3,front-rear-6,hood-top,color);
    for(let i=0;i<4;i++){
        const sy=top+6+i*4;
        if(sy>=hood)break;
        const a=rear-(suv || small?1:4)*(i+1), end=front+(i+1)*(sport?6:4);
        b(a,sy,end-a,hood-sy,line);b(a+3,sy+2,end-a-6,hood-sy,color);
        b(a+7,sy+2,end-a-15,hood-sy-3,glass);
        b(end-14,sy+2,5,3,shine);
    }
    b(rear+5,top+6,front-rear-10,hood-top-7,line);
    b(rear+7,top+8,front-rear-14,hood-top-9,glass);
    b(rear+8,top+8,front-rear-22,3,shine);
    b(56,top+4,5,hood-top-4,line);
    if(suv){b(14,2,75,4,line);b(30,17,4,17,line);}
    b(left+4,hood-3,right-left-11,22,line);b(left,hood+3,right-left,57-hood,line);
    b(left+7,hood,right-left-17,13,color);b(left+3,hood+6,right-left-6,51-hood,color);
    b(left+7,hood,right-left-18,3,'#fff3c4aa');
    b(left+3,hood+5,9,6,'#cf3730');b(right-15,hood+4,11,6,'#ffefae');
    b(57,hood+3,2,53-hood,'#27333e77');b(63,hood+6,7,2,line);
    if(sport){b(4,33,4,10,line);b(1,32,18,4,color);b(56,54,26,3,line);}
    else b(left+2,54,right-left-4,3,'#28343d78');
    const size=suv?24:20;
    for(const mid of [left+23,right-23]){
        const a=mid-size/2, h=66-size;
        b(a,h,size,size,line);b(a-2,h+4,size+4,size-8,line);
        b(mid-6,h+size/2-6,12,12,'#d8dccd');b(mid-3,h+size/2-3,6,6,'#667784');
    }
}

export function dealershipBuilding(root:Node,x:number,y:number){
    const house=part(root,'AutoMall',x,y,160,128),b=paint(house);
    b(5,18,150,104,line);b(9,21,142,97,'#e8cd96');b(12,49,136,61,glass);
    for(let i=0;i<3;i++){
        const a=16+i*44;
        b(a,54,40,50,'#64a8bc');b(a,54,40,6,shine);b(a+3,60,5,17,shine);
    }
    b(2,10,156,38,line);b(5,13,150,32,'#b63e30');b(6,14,148,4,'#ff9461');
    b(0,44,160,9,line);b(2,44,156,5,'#ffe7a5');
    for(const a of [12,137]){b(a,23,11,13,'#fff2c2');b(a+3,26,5,7,orange);}
    caption(house,'Sign',80,31,110,18,'汽车销售中心',cream);
    b(7,106,146,10,'#68777a');b(10,106,140,3,cream);
    drawCar(house,0,47,91,.54);drawCar(house,3,115,91,.52);
    b(49,116,62,8,line);b(51,116,58,5,'#ddd3b6');
}

function displayVehicle(root:Node,freight:boolean,model:number,x:number,y:number,scale:number){
    if(!freight)return drawCar(root,model,x,y,scale);
    const n=part(root,'TruckDisplay',x,y,76,64);
    n.setScale(scale*1.92,scale*1.92,1);
    truck(n,model);
}

export function showDealer(root:Node,access?:WarehouseAccess,choose?:()=>void,freight=false){
    const first=access?.first;
    const here=first?.location==='dealer' && !access?.preview;
    let page:Node;
    function close(){page.active=false;page.destroy();}
    function view(height:number,title:string){
        if(page?.isValid)close();
        const ui=dayCard(root,'Dealer',height,title);
        page=ui.modal;
        return ui;
    }
    function list(){
        const {card,box}=view(686,'小满市 · 汽车销售中心');
        const kinds=freight?vehicleTypes:personalModels;
        const space=freight?first?.warehouseType?.parking??0:first?.home.garage??0;
        const used=freight?first?.vehicles.filter(Boolean).length??0:Math.min(first?.personalCars.length??0,space);
        caption(card,'Budget',163,79,298,15,first?'首店 '+money(first.cash)+'    '+(freight?'仓库':'住宅')+'车位 '+used+' / '+space:'商业中心 · 看车免费，选好车型再出发');
        button(card,'Cars',87,126,141,'私家车  4',()=>{freight=false;list();},freight?'quiet':'primary');
        button(card,'Trucks',239,126,141,'配送车  3',()=>{freight=true;list();},freight?'primary':'quiet');
        for(let i=0;i<kinds.length;i++){
            const model=kinds[i],y=202+i*96;
            const row=part(card,'Model'+i,163,y,296,89),b=paint(row);
            const owned=freight?first?.parkedCount(i) || 0:first?.personalCars.some(c=>c.model===i);
            b(0,0,296,89,i%2?'#f2e2bc':'#f9edce');
            b(0,0,5,89,freight?['#e98938','#409486','#5283ae'][i]:personalModels[i].color);
            displayVehicle(row,freight,i,65,44,.82);
            caption(row,'Name',172,27,105,16,model.name);
            caption(row,'Price',256,27,74,15,money(model.price),orange);
            caption(row,'Style',174,60,112,13,freight?'容量 '+vehicleTypes[i].capacity:personalModels[i].style,ink);
            caption(row,'Action',256,60,72,13,owned?(freight?'闲置 '+owned:'已拥有'):'详情 ›');
            row.on(Node.EventType.TOUCH_END,()=>detail(i));
        }
        if(freight){
            box(15,459,296,76,'#e1e8cd');
            caption(card,'Dispatch',163,482,289,15,'配送需仓库车位和司机');
            caption(card,'Salary',163,511,289,14,'每车一位司机，每天 '+money(driverWage),ink);
        }
        caption(card,'Rule',163,564,296,14,freight?'有空位优先入仓，否则免费寄存':'自驾每程 30 分钟，免单次车费',ink);
        caption(card,'Hint',163,591,298,14,freight?'到仓库配置路线，到人才市场聘请司机':'无车位可先买车寄存，每款限购一辆',ink);
        button(card,'Back',163,643,284,access?.preview?'返回行程':'返回地图',close,'quiet');
    }
    function detail(i:number){
        const item=freight?vehicleTypes[i]:personalModels[i], kind=freight?'truck':'personal';
        const {card,box}=view(576,item.name+' · '+money(item.price));
        box(15,70,296,164,'#a2caca');box(15,178,296,56,'#617777');
        for(let j=0;j<7;j++){box(19+j*42,74,3,103,'#e0eece');box(21+j*42,209,24,4,'#e6d9af');}
        box(15,125,296,4,'#e0eece');
        displayVehicle(card,freight,i,163,144,1.72);
        const bay=first?.emptyBay??-1;
        const garage=first && first.personalCars.length<first.home.garage;
        const owned=!freight && first?.personalCars.some(c=>c.model===i);
        const dest=freight?(bay>=0?'送至仓库 '+(bay+1)+' 号车位':'先寄存，开门前到仓库免费调入'):
            garage?(first.personalCars.length?'送至住宅车库，原座驾不变':'交车后立即启用自驾'):'免费寄存，有住宅车位后才能自驾';
        caption(card,'Model',163,261,294,17,freight?'载货容量 '+vehicleTypes[i].capacity+'   ·   司机日薪 '+money(driverWage):personalModels[i].style+'   ·   私家车');
        caption(card,'Use',163,294,292,14,freight?'按配送计划送货，司机须另聘':'自驾与打车同样耗时，免每趟车费',ink);
        box(15,323,296,110,'#dfe9cd');
        caption(card,'Cost',163,346,285,16,'一次付清 '+money(item.price));
        caption(card,'Balance',163,378,288,15,first && !owned?'首店 '+money(first.cash)+' → '+money(first.cash-item.price):owned?'已拥有该车型':'先选择经营存档',ink);
        caption(card,'Delivery',163,409,284,14,owned?'可在住宅车库查看车辆':first?dest:freight?'无仓库时可免费寄存':'高档公寓及以上住宅有车库');
        const issue=here?first.purchaseIssue(kind,i):'';
        const preview=access?.preview;
        caption(card,'Note',163,470,296,14,issue || (here?'购车款立即扣除，不支持转卖':preview?'返回行程，确认到店后可购买':'前往汽车销售中心后可购买'),issue?orange:ink);
        button(card,'Back',88,532,138,'返回选车',list,'quiet');
        button(card,'Buy',238,532,138,preview?'返回行程':here?'确认购买':first?'前往车行':'选择门店',()=>{
            if(!page.active || issue)return;
            if(preview)return close();
            if(!here)return access?access.travel('dealer',freight?'trucks':'dealer'):choose();
            if(!first.buyVehicle(kind,i))return;
            access.changed();
            const result=view(410,'已购入 · '+item.name);
            displayVehicle(result.card,freight,i,163,138,1.58);
            caption(result.card,'Dest',163,229,300,16,dest);
            caption(result.card,'Balance',163,266,296,15,'首店余额 '+money(first.cash),ink);
            caption(result.card,'Note',163,304,300,14,freight?'请在仓库安排路线，再到人才市场聘司机':'在住宅车库可更换日常座驾',ink);
            button(result.card,'More',87,365,140,'继续看车',list,'quiet');
            button(result.card,'Done',239,365,140,'返回地图',close);
        },issue?'disabled':'accent');
    }
    list();
}

export function showGarage(root:Node,access:WarehouseAccess,back:()=>void){
    const {first}=access;
    let page:Node;
    function close(){page.active=false;page.destroy();}
    function show(note=''){
        if(page?.isValid)close();
        const {modal,card,box}=dayCard(root,'Garage',672,'我家 · 住宅车库');
        page=modal;
        const cars=first.personalCars, count=first.home.garage, active=first.dailyCar;
        caption(card,'Home',163,81,292,15,first.home.name+'   ·   车位 '+Math.min(count,cars.length)+' / '+count+'   ·   寄存 '+Math.max(0,cars.length-count));
        box(15,105,296,142,'#43545b');
        for(let j=0;j<9;j++)box(19,111+j*10,288,8,j%2?'#87a3a1':'#799290');
        box(19,198,288,44,'#62696c');
        box(108,111,110,5,'#fff0b8');
        for(const x of [30,282]){box(x,114,12,106,line);for(let j=0;j<6;j++)box(x,122+j*16,12,7,'#f2b44a');}
        if(active!==undefined)drawCar(card,active,163,168,1.55);
        else caption(card,'Empty',163,163,232,19,count?'空车位':'当前住宅没有车位',cream);
        caption(card,'Current',163,269,294,16,active===undefined?'当前打车出行':'日常座驾 · '+personalModels[active].name);
        for(let i=0;i<4;i++){
            const entry=cars[i], y=324+i*63;
            if(!entry && i>=count)break;
            const row=part(card,'Car'+i,163,y,296,58);
            paint(row)(0,0,296,58,i===0 && count?'#dce9cc':'#f3e6c8');
            const status=i<count?(i+1)+' 号车位':'寄存中';
            if(!entry){caption(row,'Empty',148,29,288,15,status+'   ·   空闲',ink);continue;}
            drawCar(row,entry.model,51,29,.61);
            caption(row,'Name',147,18,109,15,personalModels[entry.model].name);
            caption(row,'Status',147,41,110,13,status,ink);
            if(count && i>0)button(row,'Use',246,29,86,i<count?'设为座驾':'换入使用',()=>{
                if(!page.active || !first.selectDailyCar(entry.model))return;
                access.changed();show('已启用 '+personalModels[entry.model].name+'，自驾免车费');
            },'quiet');
            else caption(row,'Default',244,29,85,14,count?'使用中':'待车位',count?green:ink);
        }
        if(!cars.length && !count)caption(card,'Guide',163,365,294,15,'从高档公寓开始配备住宅车库',ink);
        caption(card,'Note',163,576,300,14,note || (!count?'无车库时自动寄存，搬入有车位的住宅后启用':
            cars.length>count?'换入寄存车时，末位车辆会自动转为寄存':'自驾每程 30 分钟，住宅车位仅停私家车'),ink);
        const travel=!first.closed;
        button(card,'Back',travel?88:163,628,travel?138:282,'返回家中',()=>{close();back();},'quiet');
        if(travel)button(card,'Dealer',238,628,138,'汽车销售中心',()=>access.travel('dealer'));
    }
    show();
}
