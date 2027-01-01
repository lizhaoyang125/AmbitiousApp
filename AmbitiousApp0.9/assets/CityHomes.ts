import { Node } from 'cc';
import { districtAt,homePoints } from './CityView';
import type { WarehouseAccess } from './CityWarehouse';
import { homes, MoveMode, furnishings, roomEffects } from './ShopState';
import { dayCard } from './ShopDayUI';
import { button,caption,cream,green,ink,orange,money,paint,part } from './ShopUI';

const shades=['#876247','#a94a30','#367552','#2e738b','#435c96','#7a4281'];
const district=(i:number)=>districtAt(homePoints[i]).name;

export function homeMarker(parent:Node,i:number) {
    const pin=part(parent,'HomePin'+i,0,0,56,26);
    const b=paint(pin);
    b(0,0,56,22,cream);b(1,1,54,20,shades[i]);b(24,22,8,3,cream);
    caption(pin,'Title',28,11,53,12,homes[i].name,cream);
    const mark=part(pin,'Current',28,-10,44,20);
    const tag=paint(mark);
    tag(0,0,44,20,green);tag(2,2,40,16,'#ffcf71');
    caption(mark,'Text',22,10,40,12,'我家',green);
    return {pin,mark};
}

// A 160 x 128 city lot, also used in the property details.
export function homeBuilding(parent:Node,x:number,y:number,i:number) {
    const n=part(parent,'Residence'+i,x,y,160,128);
    const b=paint(n), line='#46383b', roof=shades[i];
    const frame=(x:number,y:number,w:number,h:number,c:string)=>{
        b(x,y,w,h,line);b(x+3,y+3,w-6,h-6,c);
    };
    const window=(x:number,y:number,w=14,h=18)=>{
        frame(x,y,w,h,'#5e969e');b(x+3,y+3,w-6,4,'#bce6dd');b(x-1,y+h-2,w+2,3,'#faf0cd');
    };
    const tree=(x:number,y:number)=>{
        b(x-3,y-20,6,21,'#77513d');b(x-9,y-31,18,21,green);b(x-6,y-36,12,25,green);
        b(x-6,y-29,12,15,'#5d994c');b(x-4,y-33,8,10,'#a0c957');
    };
    const gable=(x:number,y:number,w:number,color:string)=>{
        for(let j=0;j<9;j++){
            const d=Math.round(w*j/18);
            b(x-d-4,y+j*3,2*d+8,6,line);b(x-d-1,y+j*3,2*d+2,3,color);
        }
    };
    const door=(x:number,y:number)=>{
        frame(x,y,20,30,'#a15e40');b(x+5,y+5,10,8,'#ffdc8a');b(x+13,y+17,3,3,cream);
    };
    b(10,110,140,8,'#ab9578');
    if(i===0){
        for(const [x,y,w,c] of [[10,61,61,'#bd8e60'],[82,49,65,'#b8a681'],[49,71,50,'#e3b474']] as const){
            frame(x,y,w,114-y,c);
            for(let a=x+7;a<x+w-4;a+=10)b(a,y+4,2,104-y,'#8c654d');
            frame(x-5,y-10,w+10,16,'#798183');
            for(let a=x;a<x+w;a+=7)b(a,y-7,3,10,'#c3c6b8');
            window(x+w-20,y+10);door(x+6,83);
        }
        b(18,46,16,4,'#8b5140');b(27,36,3,21,line);b(110,26,7,14,line);
    } else if(i<4){
        const apt=i===3, old=i===1, top=old?40:apt?14:26;
        const x=apt?34:19, w=160-x*2;
        frame(x,top,w,113-top,old?'#dfa373':apt?'#bed7d5':'#f8e4ad');
        frame(x-5,top-10,w+10,15,roof);b(x,top-7,w,3,'#ffffff77');
        for(let y=top+10;y<84;y+=24){
            for(let a=x+9;a<x+w-15;a+=apt?19:22)window(a,y,apt?16:14,16);
            if(!old)b(x+3,y+16,w-6,4,roof);
        }
        if(apt){
            frame(14,48,26,65,'#f8ead2');frame(120,48,26,65,'#f8ead2');
            for(const a of [20,126])for(const t of [54,79])window(a,t,14,19);
        }
        frame(61,78,38,9,roof);door(70,85);
        if(old){b(32,16,3,15,line);b(25,19,17,3,line);b(99,23,22,6,'#9f5841');}
        tree(13,114);tree(147,114);
    } else {
        b(6,90,148,25,'#91b455');
        frame(15,62,130,46,'#efc782');frame(11,52,138,14,roof);
        frame(44,32,72,79,'#fff0c6');
        if(i===5){
            gable(80,6,86,roof);
            for(const a of [17,116]){frame(a,45,30,64,'#f4d5ac');gable(a+15,19,42,roof);window(a+7,52,16);}
            for(const a of [49,61,94,106])frame(a,73,8,35,cream);
            b(44,65,72,9,line);b(47,67,66,4,'#ecaa59');
        }else{
            frame(39,22,82,16,roof);frame(14,71,36,36,'#847364');
            for(let y=76;y<104;y+=6)b(17,y,30,3,'#e8dcc4');
            window(120,75,18,20);b(51,64,58,5,roof);
        }
        for(const a of [54,73,92])window(a,41,14,19);
        door(70,81);b(61,111,38,6,'#d3b88d');
        tree(12,112);tree(147,112);
    }
    return n;
}

export function showHomes(root:Node,access:WarehouseAccess|undefined,index:number|undefined,
                          locate:(i?:number)=>void,choose:(i:number)=>void) {
    const first=access?.first;
    const ready=first && !first.admitted && !first.closed;
    let page:Node;
    function close(){page.active=false;page.destroy();}
    function view(height:number,title:string) {
        if(page?.isValid)close();
        const ui=dayCard(root,'Homes',height,title);
        page=ui.modal;
        return ui;
    }
    function status(i:number) {
        if(!first)return '';
        if(first.loan?.collateral===i)return '抵押中';
        if(first.homeIndex===i)return first.ownsHome(i)?'自住':first.homeRent?'在租':'借住';
        return first.ownsHome(i)?'自有':'';
    }
    function list(){
        const {card}=view(622,'小满市 · 找房');
        if(first)button(card,'Enter',163,81,286,'回家 · '+first.home.name+'    成长 '+first.growth+'% ›',()=>access.travel(first.homeIndex,'room'));
        else caption(card,'Current',163,81,294,15,'六个城区，选择住宅查看位置和费用');
        ['住宅 / 城区','日租','买价','成长'].forEach((s,j)=>caption(card,'Column'+j,[87,170,231,284][j],116,j?55:130,13,s,ink));
        homes.forEach((h,i)=>{
            const row=part(card,'Home'+i,163,161+65*i,296,60);
            const b=paint(row);
            b(0,0,296,60,first?.homeIndex===i?'#dce9cb':i%2?'#f7ebd0':'#f1e2bf');
            b(0,0,5,60,shades[i]);
            caption(row,'Name',73,18,127,15,h.name+(status(i)?' · '+status(i):''));
            caption(row,'Area',73,42,127,13,district(i)+'  '+h.area+'㎡',ink);
            [money(h.rent),money(h.price),h.growth+'%'].forEach((v,j)=>caption(row,'Price'+j,[155,216,269][j],30,[48,62,48][j],14,v,j===2?shades[i]:ink));
            row.on(Node.EventType.TOUCH_END,()=>detail(i));
        });
        caption(card,'Rule',163,545,300,14,'点住宅查看详情，房租按打烊时的住处结算',ink);
        button(card,'Back',163,584,284,'返回地图',close,'quiet');
    }
    function detail(i:number,message=''){
        const h=homes[i], owned=first?.ownsHome(i), current=first?.homeIndex===i;
        locate(i);
        const {card,box}=view(534,district(i)+' · '+h.name);
        homeBuilding(card,86,131,i).setScale(.86,.86,1);
        caption(card,'Growth',231,99,145,19,'成长 '+h.growth+'%',shades[i]);
        caption(card,'Size',231,133,146,15,'建筑面积 '+h.area+' ㎡');
        caption(card,'Garage',231,163,146,14,h.garage?'住宅车位 '+(current?Math.min(first.personalCars.length,h.garage)+' / ':'')+h.garage+' 个':'无车库',ink);
        box(14,203,298,65,'#e0e8cb');
        caption(card,'Cost',163,222,290,16,'日租 '+money(h.rent)+'     买价 '+money(h.price));
        caption(card,'Space',163,248,290,14,h.space?(current?'家具占用 '+first.usedArea+' / ':'可摆家具 ')+h.space+' ㎡':'贫民窟不能摆放家具',ink);
        const who=first?access.name+' · 首店现金 '+money(first.cash):'选择经营存档后可办理租买';
        caption(card,'Account',163,295,298,15,who);
        caption(card,'Current',163,325,296,14,first?'现居 '+first.home.name+' · '+status(first.homeIndex)+'    每日房租 '+money(first.homeRent):'住宅决定人力资源经验增长速度',ink);
        const tip=caption(card,'Tip',163,360,298,14,message || (ready && first.location!==i && !current?'办理前需到现场，点下方操作查看行程':!first?'开门备货时可办理':!ready?'营业期间仅可查看':owned?'自有住宅可免费搬回':current && !first.homeRent?'初始借住免租和生活费，搬离后优惠结束':'搬家时原租约自动结束，已购房产保留'),message?green:orange);
        function action(mode:MoveMode){
            const issue=first.homeIssue(i,mode);
            if(issue){tip.string=issue;return;}
            if(first.location!==i)return access.travel(i,{home:i});
            confirm(i,mode);
        }
        if(!first)button(card,'Select',163,409,286,'选择门店办理 ›',()=>{close();choose(i);});
        else if(current){
            const buy=ready && !owned;
            button(card,'Enter',buy?88:163,409,buy?140:286,'进入家中 ›',()=>access.travel(i,'room'));
            if(buy)button(card,'Buy',238,409,140,'购买',()=>action('buy'),'accent');
        }else if(ready && !owned){
            button(card,'Rent',88,409,140,'租住',()=>action('rent'));
            button(card,'Buy',238,409,140,'购买',()=>action('buy'),'accent');
        }else if(ready && !current)button(card,'Move',163,409,286,'免费搬回',()=>action('return'));
        else caption(card,'Location',163,409,284,16,current?'这里是你现在的家':status(i) || '开门前可搬家');
        box(16,450,294,1,'#d3b991');
        button(card,'List',88,491,140,'比较六区',list,'quiet');
        button(card,'Back',238,491,140,'返回地图',close,'quiet');
    }
    function confirm(i:number,mode:MoveMode) {
        const h=homes[i], price=mode==='buy'?h.price:0,rent=mode==='rent'?h.rent:0;
        const cars=first.personalCars.length, offset=cars?30:0;
        const {card,box}=view(426+offset,mode==='buy'?'确认购房':mode==='rent'?'确认租住':'确认搬回');
        caption(card,'Where',163,88,298,18,first.homeIndex===i?h.name+' · 转为自有':first.home.name+' → '+h.name);
        const layout=first.moveLayout(i);
        const stored=layout.filter(p=>p.spot<0 && first.hasPlaced(p.id)).map(p=>furnishings[p.id].name);
        const {bonus,living:daily}=roomEffects(layout);
        caption(card,'Growth',163,119,290,15,'成长速度 '+first.growth+'% → '+(h.growth+bonus)+'%',ink);
        box(15,149,296,130,'#e0e8cb');
        caption(card,'Due',163,173,284,16,'现在支付 '+money(price)+'    每日房租 '+money(rent));
        caption(card,'Cash',163,212,290,16,'首店现金 '+money(first.cash)+' → '+money(first.cash-price));
        caption(card,'Total',163,252,294,14,'打烊扣除房租和生活费 '+money(daily)+'，合计 '+money(rent+daily),ink);
        caption(card,'Keep',163,299,298,14,first.homeRent?(rent?'原租约结束，今天只收新房租':'原租约结束，今天不再收取房租'):first.ownsHome(first.homeIndex)?'原住宅仍归你所有，可免费搬回':'初始借住优惠结束，搬回时按挂牌价办理',ink);
        if(stored.length){
            caption(card,'Stored',163,325,300,14,'将寄存 '+stored.slice(0,4).join('、'),orange);
            caption(card,'More',163,346,300,14,stored.length>4?stored.slice(4).join('、'):'寄存期间效果暂停，可免费重新摆放',orange);
        }else caption(card,'Profit',163,337,290,14,'家具摆放不变，生活开销不计入门店利润',ink);
        if(cars)caption(card,'CarMove',163,376,296,14,h.garage?'车位 '+h.garage+' 个，寄存 '+Math.max(0,cars-h.garage)+' 辆，保留日常座驾':'私家车全部寄存，出行改为打车',h.garage?green:orange);
        button(card,'Cancel',88,389+offset,140,'取消',()=>detail(i),'quiet');
        button(card,'Confirm',238,389+offset,140,mode==='buy'?'确认购买':'确认入住',()=>{
            if(!page.active || !first.moveHome(i,mode))return;
            access.changed();
            detail(i,'已入住 '+district(i)+' · '+h.name);
        },'accent');
    }
    if(index===undefined)list();else detail(index);
}
