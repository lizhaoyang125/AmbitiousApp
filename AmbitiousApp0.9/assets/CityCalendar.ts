import { Node } from 'cc';
import { agenda,calendarPage } from './CityAgenda';
import { anchors,drawItem,interior } from './CityInterior';
import { showGarage } from './CityMotors';
import { showRoom } from './CityRoom';
import type { WarehouseAccess } from './CityWarehouse';
import { dayCard } from './ShopDayUI';
import { clockText,closing,opening } from './ShopHours';
import { chainTotals,courses,weekday } from './ShopState';
import { button,caption,cream,green,ink,money,orange,paint,part } from './ShopUI';

// At home the shop clock is parked at opening or closing time. Cover its HUD.
function homeBackdrop(root:Node,evening:boolean) {
    const b=paint(root);
    b(0,0,360,780,evening?'#20344a':'#f3ba7c');
    b(0,26,360,48,evening?'#35485d':'#f9d99a');
    for(let i=0;i<14;i++){
        const x=i*27,h=13+i*23%28;
        b(x,54-h,24,h,evening?'#182e3d':'#bb805b');
        for(let j=0;j<3;j++)b(x+4+6*j,59-h,3,5,evening?'#f4c26f':'#ffdf98');
    }
    for(let i=0;i<32;i++){
        b(i*12,55,11,727,evening?'#243636':'#497261');
        b(i*12,55,11,2,'#18362f');
    }
}

export function showCalendar(root:Node,access:WarehouseAccess,back:()=>void) {
    const {first,branch}=access;
    const today=first.day;
    if(first.closed || access.time<opening)homeBackdrop(root,first.closed);
    const {card,box}=dayCard(root,'Calendar',704,'经营日历   ·   '+clockText(access.time));
    let body:Node;
    function select(day:number){
        if(body){body.active=false;body.destroy();}
        body=part(card,'Page',163,350,326,700);
        const start=calendarPage(day);
        const data=agenda(first,branch,day);
        const past=start>1, next=start<calendarPage(today)+28;
        button(body,'Previous',43,88,52,'‹',()=>{if(past)select(day-28);},past?'quiet':'disabled');
        button(body,'Next',283,88,52,'›',()=>{if(next)select(day+28);},next?'quiet':'disabled');
        caption(body,'Period',163,88,178,17,'第 '+start+' 至 '+(start+27)+' 天');
        for(let i=0;i<7;i++)caption(body,'Week'+i,37+i*42,132,40,14,weekday(i+1),i>4?orange:ink);
        for(let i=0;i<28;i++){
            const d=start+i, x=37+i%7*42, y=164+Math.floor(i/7)*41;
            const tile=part(body,'Day'+d,x,y,40,39);
            const b=paint(tile);
            const active=d===day, isToday=d===today;
            b(0,0,40,39,active?green:isToday?'#b9d29e':i%7>4?'#fae0bd':d<today?'#e7e3ce':'#f4e8c9');
            caption(tile,'Day',20,16,38,15,''+d,active?cream:i%7>4?orange:green);
            const arriving=d===today+1 && (first.delivery || branch?.delivery);
            if(isToday)b(9,32,22,3,active?'#f1c76d':green);
            else if(arriving || d%7===0 || first.marketNews(d))b(17,30,6,5,active?'#ffdb89':orange);
            tile.on(Node.EventType.TOUCH_END,()=>select(d));
        }
        const context=day===today?(data.actual?'今天已结账':'今天'):day===today+1?'明天':data.actual?'已结账':'预计';
        caption(body,'Focus',163,331,300,17,context+'   ·   第 '+day+' 天   '+weekday(day));
        const rows=[
            [data.actual?'日常费用':'日常费用预估','合计 '+money(data.fixed)],
            ['门店租金 '+money(data.shopsRent),'仓储费用 '+money(data.storage)],
            ['住宅租金 '+money(data.housing),'生活费 '+money(data.living)],
            ['员工与司机工资',money(data.wages)]
        ];
        rows.forEach((row,i)=>{
            const y=370+29*i;
            row.forEach((v,j)=>caption(body,'Fee'+i+j,88+150*j,y,146,i?14:16,v,i?ink:green));
        });
        const events:string[]=[];
        if(data.units)events.push((data.forecast?'预计到货 ':'已到货 ')+data.units+' 件  ·  '+money(data.cost));
        if(data.fares)events.push('出行车费 '+money(data.fares)+'   ·   日常费用另计');
        if(data.actual)events.push('营业已结束   ·   经营利润 '+money(data.profit));
        else events.push('06:00 起床    08:00 开店    20:00 返程');
        if(!data.actual && data.starts.length)events.push('配送计划 '+data.starts.length+' 辆   ·   首车 '+clockText(data.starts[0]));
        if(data.sunday && events.length<4)events.push(day<today?'周日 · 周报已归档':'周日 · 晚上可在周报整箱订货');
        if(data.news && events.length<4)events.push('电视   '+data.news);
        if(!data.actual && !data.sunday && !data.units && events.length<4)events.push('开门前检查货架与后仓库存');
        events.forEach((t,i)=>caption(body,'Task'+i,163,506+27*i,298,14,t,t.indexOf('电视')===0?orange:green));
        const lesson=first.lessons.find(l=>l.day===day);
        caption(body,'Info',163,621,302,13,lesson?clockText(lesson.start)+'  '+courses[lesson.course]+' +'+lesson.xp+' 经验  ·  学费 '+money(lesson.fee):data.actual?'日常费用不含进货、投资和购置支出':'按现有门店、住宅和排班估算，实际以小票为准',ink);
        button(body,'Today',88,665,142,'回到今天',()=>select(today),'quiet');
        button(body,'Back',238,665,142,'返回',back);
    }
    box(15,350,296,131,'#e2e9ce');
    box(15,353,296,33,'#cfdfb7');
    select(today);
}

export function dailyHome(root:Node,access:WarehouseAccess,leave:string,
                          proceed:()=>void,review:()=>void,calendar:()=>void){
    const {first,branch}=access;
    const evening=first.closed;
    homeBackdrop(root,evening);
    const shops=branch?[first,branch]:[first];
    const day=first.day, sunday=day%7===0;
    const stamp='第 '+day+' 天  ·  '+weekday(day)+'     '+clockText(access.time);
    function show(){
        const today=agenda(first,branch,day);
        const totals=chainTotals(...shops);
        const scheduled=shops.reduce((n,s)=>n+(s.delivery?.units??0),0);
        const {modal,card,box}=dayCard(root,'DailyHome',698,stamp+(evening?'  到家':'  起床'));
        if(first.home.garage || first.personalCars.length){
            const garage=button(card,'Garage',89,77,148,first.home.name+' · 车库 '+Math.min(first.home.garage,first.personalCars.length)+'/'+first.home.garage+' ›',()=>{
                modal.active=false;modal.destroy();showGarage(root,access,show);
            },'quiet');
            garage.setScale(1,.85,1);
        }else caption(card,'Home',88,77,150,15,'我家 · '+first.home.name);
        caption(card,'Balance',232,77,145,15,(branch?'首店现金 ':'现金 ')+money(first.cash));
        const floor=interior(card,first.homeIndex,access.resident,evening?'night':'morning');
        for(const item of first.homeItems){
            if(item.spot>=0)drawItem(floor,item.id,anchors[item.spot][0],anchors[item.spot][1]);
        }
        function openRoom(){
            modal.active=false;modal.destroy();
            showRoom(root,access,show,true);
        }
        floor.on(Node.EventType.TOUCH_END,openRoom);
        box(15,419,296,85,evening?'#e7dabc':'#dfe9cf');
        const headline=evening?(branch?'两店':'今日')+'售出 '+totals.sold+' 件   ·   利润 '+money(totals.profit)
            :today.units?'已收货 '+today.units+' 件   ·   货款 '+money(today.cost):'早安！今天是第 '+Math.ceil(day/7)+' 周的'+weekday(day);
        const tomorrow=first.marketNews(day+1);
        const hint=evening?scheduled?'明早到货 '+scheduled+' 件，睡前可检查订单':sunday?'今晚可在周报订货，睡觉后截止':tomorrow?'明天 · '+tomorrow:'今日已结账，睡觉后进入明天'
            :today.news || (sunday?'今晚打烊后可以整箱订货':clockText(opening)+' 开门营业   ·   '+clockText(closing)+' 自动返程');
        caption(card,'Headline',163,443,286,17,headline);
        caption(card,'Hint',163,478,286,14,hint,ink);
        const info=evening?'居家 '+money(first.homeRent+first.livingCost+first.homePayment+first.furnishingCost+first.carPayment)+'   ·   '+(first.trips.length>first.taxiTrips?'自驾 '+(first.trips.length-first.taxiTrips)+' 趟  ':'')+(first.taxiTrips?'打车 '+first.taxiTrips+' 趟 '+money(first.fares):'车费 ¥0')
            :'今日租金、仓储、生活费和工资共 '+money(today.fixed);
        caption(card,'Fees',163,530,304,14,info,ink);
        const showReview=evening || !!today.units;
        button(card,'Calendar',showReview?62:88,578,showReview?94:140,'游戏日历',calendar,'quiet');
        button(card,'Room',showReview?162:238,578,showReview?94:140,evening || !first.home.space?'查看家中':'布置家中',openRoom,'quiet');
        if(showReview)button(card,'Review',263,578,96,evening?(sunday?'周报订货':branch?'两店小票':'打烊小票'):'到货单',review);
        const canSleep=shops.every(s=>s.canStartTomorrow);
        if(!evening)button(card,'Map',67,651,102,'城市地图',()=>access.travel(first.homeIndex,'map'),'quiet');
        button(card,'Proceed',evening?163:217,651,evening?294:188,evening?(canSleep?'睡觉   ·   明早 06:00 起床':'请先检查周报订单'):(first.driving?'自驾 · ':'打车 · ')+leave,()=>{
            if(!modal.activeInHierarchy)return;
            if(evening && !canSleep)return review();
            proceed();
        },'accent');
    }
    show();
}

