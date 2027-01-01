import { drawCar } from './CityMotors';
import { Node } from 'cc';
import { dayCard } from './ShopDayUI';
import { clockText,opening,closing } from './ShopHours';
import { Destination,homes,personalModels,ShopState,taxiFare,rideMinutes } from './ShopState';
import { button,caption,green,ink,money,orange,paint,part } from './ShopUI';

const names={school:'培训学校',dealer:'汽车销售中心',first:'首店',branch:'分店',third:'三店',warehouse:'城市仓库',talent:'人才市场',community:'社区供货站',wholesale:'批发市场',trade:'进出口贸易公司'};
export const placeName=(p:Destination)=>typeof p==='number'?homes[p].name:names[p];

function cab(parent:Node,car?:number) {
    const b=paint(part(parent,'Taxi',163,119,286,100));
    b(0,0,286,100,'#9bd7da');
    b(162,8,28,28,'#ffe596');
    for(let i=0;i<13;i++){
        const h=15+(i*27)%38, x=i*22;
        b(x,66-h,22,h,i%2?'#6faaa5':'#88bab1');
        for(let j=0;j<3;j++)b(x+4+j*6,70-h,3,5,'#d4e2ba');
    }
    b(0,61,286,5,'#477563');b(0,66,286,6,'#e3c899');b(0,72,286,28,'#626667');
    for(let i=0;i<9;i++)b(6+i*32,90,20,3,'#dfd8b9');
    if(car!==undefined){drawCar(parent,car,163,122,1.05);return;}
    b(84,81,120,5,'#363e42');
    const line='#453638', gold='#ffbd33';
    b(133,17,23,12,line);b(136,20,17,7,'#fff1a2');
    b(109,26,65,26,line);b(105,33,74,18,line);b(101,42,84,10,line);
    b(112,29,59,19,gold);b(108,36,68,13,gold);b(104,45,78,5,gold);
    for(const x of [114,144]){
        b(x,32,25,16,line);b(x+3,35,19,13,'#56899a');b(x+3,35,12,4,'#c5ede3');
    }
    b(83,49,115,28,line);b(78,55,126,20,line);b(86,52,109,21,gold);b(81,58,120,13,gold);
    b(85,53,107,3,'#ffec76');b(81,58,10,7,orange);b(190,58,11,7,'#fff2ac');
    for(let i=0;i<10;i++)b(120+i*5,58+(i%2)*5,5,5,line);
    for(const x of [96,174]){
        b(x,66,17,18,line);b(x-2,69,21,12,line);b(x+4,70,9,10,'#bdc6b7');b(x+6,72,5,6,'#596267');
    }
}

export function confirmTaxi(root:Node,first:ShopState,to:Destination,depart:number,done:(go:boolean)=>void,preview?:(root:Node)=>void){
    const q=first.taxiQuote(to,depart);
    const drive=first.driving;
    const {modal,card,box}=dayCard(root,'TaxiQuote',474,drive?'自驾 · '+personalModels[first.dailyCar].name:'打车出行');
    cab(card,first.dailyCar);
    caption(card,'Route',163,197,288,18,placeName(first.location)+'   →   '+placeName(to));
    caption(card,'Time',163,230,290,16,clockText(depart)+' 出发     '+clockText(q.arrive)+' 到达',ink);
    box(15,253,296,79,'#dfe9cf');
    caption(card,'Fee',163,275,280,17,(drive?'自驾免车费':'车费 '+money(q.fare))+'    ·    '+rideMinutes+' 分钟');
    caption(card,'Balance',163,310,286,15,'首店现金 '+money(first.cash)+' → '+money(q.cashAfter),ink);
    const late=!first.admitted && q.arrive>opening;
    const hint=first.admitted?'途中门店继续营业，配送按计划执行':late?'超过 08:00，开门前到店的顾客会离开':
        preview?'查看详情免费，确认出发后到现场办理':'08:00 起可开门，提前到店可以备货';
    caption(card,'Hint',163,357,299,14,q.issue || hint,q.issue || late?orange:ink);
    caption(card,'Home',163,386,299,13,!drive && q.cashAfter<0 && !q.issue?'余额不足，必要行程允许暂时欠费':
        drive?'自驾往返不收车费，不影响仓库配送':to===first.homeIndex && first.admitted?'在家等到打烊，无需另付返程车费':clockText(closing)+' 自动返家，在外另付 '+money(taxiFare)+' 车费',ink);
    function finish(go:boolean) {
        if(!modal.activeInHierarchy || (go && q.issue))return;
        modal.active=false; modal.destroy();
        done(go);
    }
    button(card,'Cancel',preview?58:88,432,preview?84:140,'取消',()=>finish(false),'quiet');
    if(preview)button(card,'Peek',151,432,90,'查看详情',()=>preview(modal),'quiet');
    button(card,'Go',preview?257:238,432,preview?106:140,drive?'确认自驾':'确认打车',()=>finish(true),q.issue?'disabled':'accent');
}

export function destinationsMenu(root:Node,first:ShopState,branch:boolean,time:number,go:(to:Destination)=>void) {
    const places:Destination[]=['first',...(branch?['branch' as const]:[]),...(first.storeCount===3?['third' as const]:[]),first.homeIndex,'warehouse','talent','dealer','community','wholesale','trade','school'];
    const {card,modal}=dayCard(root,'Destinations',673,'选择目的地');
    caption(card,'Now',163,84,296,15,clockText(time)+'   ·   '+placeName(first.location)+'    '+money(first.cash));
    function close(){modal.active=false;modal.destroy();}
    places.forEach((to,i)=>{
        const here=first.location===to;
        button(card,'Go'+i,163,122+i*(places.length>10?43:47),284,(to===first.homeIndex?'我家 · ':'')+placeName(to)+(here?'   ·   所在地':'  ›'),()=>{
            close();go(to);
        },here?'primary':'quiet');
    });
    caption(card,'Fee',163,590,296,14,(first.driving?'自驾免车费':'异地打车 '+money(taxiFare)+' / 趟')+'，耗时 '+rideMinutes+' 分钟',green);
    button(card,'Back',163,632,284,'返回地图',close,'quiet');
}

