import { Node } from 'cc';
import { button,caption,cream,green,ink,orange,money,paint,part } from './ShopUI';
import { dayCard } from './ShopDayUI';
import { dailyWage,managerWage,driverWage,vehicleTypes } from './ShopState';
import { clockText } from './ShopHours';
import { Job, WarehouseAccess } from './CityWarehouse';

export function talentBuilding(parent:Node,x:number,y:number) {
    const b=paint(part(parent,'TalentBuilding',x,y,160,128));
    const frame=(a:number,t:number,w:number,h:number,color:string)=>{
        b(a,t,w,h,'#443343');b(a+3,t+3,w-6,h-6,color);
    };
    b(9,110,143,8,'#b89479');
    frame(17,27,126,85,'#fad695');
    frame(11,19,138,17,'#a54639');
    b(15,22,130,5,'#ef8657');
    for(const a of [26,50,92,116]) {
        frame(a,40,18,27,'#559096');b(a+4,44,10,6,'#bee0ce');
        frame(a,78,18,26,'#50848c');b(a+4,82,10,5,'#bee0ce');
    }
    frame(52,29,56,85,'#ffebc2');
    frame(62,73,36,41,'#327377');b(78,76,4,35,'#3e3a45');
    frame(47,62,66,14,'#bd4b3b');b(51,65,58,4,'#ff965b');
    frame(55,109,50,9,'#d29469');
    frame(56,6,48,52,'#88453e');
    b(60,10,40,44,'#ffe9a4');
    for(const a of [66,85]){b(a,22,9,10,'#864238');b(a-3,34,15,11,'#864238');}
    b(74,17,12,13,green);b(71,32,18,16,green);b(78,33,4,9,cream);
}

const roles={clerk:'理货员',manager:'店长',driver:'司机'};
const pay={clerk:dailyWage,manager:managerWage,driver:driverWage};
function portrait(parent:Node,x:number,y:number,role:Job['role']) {
    const b=paint(part(parent,'Portrait',x,y,48,48));
    const coat={clerk:'#40785b',manager:'#2f556b',driver:'#c35830'}[role];
    b(0,0,48,48,'#fff4d5');
    b(11,8,26,20,ink);b(15,4,18,6,ink);
    b(13,15,22,16,'#f1b278');b(16,29,16,6,'#ec995f');
    for(const a of [17,28])b(a,19,3,4,ink);
    b(21,27,7,2,ink);
    b(10,34,28,14,coat);b(6,39,36,9,coat);b(20,34,8,4,cream);
    if(role==='manager'){
        for(const a of [14,25]){b(a,17,10,8,green);b(a+2,19,6,4,'#c0e4db');}
        b(22,38,4,8,'#eaa842');
    } else {
        b(11,7,26,8,coat);b(9,13,31,3,green);b(22,8,5,4,cream);
        if(role==='driver')b(9,41,30,3,'#ffd462');
    }
}

export function talentMarket(root:Node,access:WarehouseAccess,focus?:Job) {
    const {first,branch}=access;
    const ready=!access.preview && !first.closed && !first.admitted;
    const target=(job:Job)=>first.stores[job.store??0];
    const carFor=(job:Job)=>first.vehicles[job.bay];
    const title=(job:Job)=>job.role==='driver'?(job.bay+1)+' 号车 · '+vehicleTypes[carFor(job).model].name:
        target(job).storeName+' · '+roles[job.role];
    const active=(job:Job)=>job.role==='driver'?carFor(job).driver:job.role==='manager'?first.managed:
        !target(job).managed && !!target(job).wages;
    const details=(job:Job)=>{
        if(job.role==='driver'){
            const car=carFor(job);
            return clockText(car.start)+'  '+car.route.map(i=>first.stores[i].storeName).join(' → ');
        }
        if(job.role==='manager') return first.managed && branch?'已有分店，首店持续托管':'自动进货、补架，接替理货员';
        return '架上剩 2 件及以下时自动补货';
    };
    function reason(job:Job) {
        if(access.preview)return '前往人才市场后办理';
        if(!ready)return '营业中仅可查看';
        if(active(job))return job.role==='manager' && branch?'分店营业期间须保留店长':'';
        return target(job).hiringIssue(job.role,job.bay);
    }
    let page:Node;
    function close(){page.active=false;page.destroy();}
    function view(h:number,label:string) {
        if(page)close();
        const ui=dayCard(root,'Talent',h,label);
        page=ui.modal;
        return ui;
    }
    function list(drivers:boolean,note='') {
        const jobs:Job[]=drivers?[]:[{role:'clerk'},{role:'manager'}];
        if(drivers) first.vehicles.forEach((v,bay)=>{if(v?.bought)jobs.push({role:'driver',bay});});
        else first.stores.slice(1).forEach(s=>jobs.push({role:'clerk',store:s.storeIndex}));
        const {card,box}=view(648,'人才市场 · '+access.name);
        const hr=first.workforce;
        box(14,68,298,93,'#dce9cb');
        caption(card,'Level',163,87,286,16,'人力资源 '+hr.level+' 级     员工 '+hr.count+' / '+hr.limit+' 人');
        caption(card,'Cost',163,115,286,14,'剩余名额 '+hr.remaining+' 人     每日工资 '+money(first.stores.reduce((n,s)=>n+s.payroll,0)),ink);
        caption(card,'Progress',163,141,288,13,hr.next?'经验 '+hr.experience+' / '+hr.next+' · 每用工一天 +'+first.growth:'已达最高等级 · 累计用工 '+hr.days+' 天',ink);
        button(card,'Stores',88,193,142,'门店员工',()=>list(false),drivers?'quiet':'primary');
        button(card,'Drivers',238,193,142,'配送司机',()=>list(true),drivers?'primary':'quiet');
        if(!jobs.length){
            talentBuilding(card,163,318);
            caption(card,'Empty',163,406,295,16,'暂无可指派的配送车');
            caption(card,'Guide',163,435,292,14,'请到车行购车，或在仓库调入闲置车',ink);
            if(ready)button(card,'Warehouse',163,483,194,'前往仓库 ›',()=>{
                access.travel('warehouse');
            });
        }
        const compact=jobs.length>3;
        const step=compact?Math.floor(312/jobs.length):98;
        jobs.forEach((job,i)=>{
            const y=226+step*(i+.5);
            const row=part(card,'Job'+i,163,y,296,step-5);
            const staffed=active(job), issue=reason(job);
            const b=paint(row), mid=(step-5)/2;
            b(0,0,296,step-5,staffed?'#dce9cb':'#f4e6c5');
            if(!compact)portrait(row,33,mid,job.role);
            const x=compact?94:134;
            caption(row,'Name',x,mid-(compact?10:25),compact?177:150,15,title(job));
            caption(row,'Status',x,mid+(compact?11:0),compact?177:148,13,
                compact?details(job):(staffed?'在岗  ·  ':'')+money(pay[job.role])+' / 天',ink);
            if(!compact)caption(row,'Rule',x,mid+25,150,12,drivers?details(job):issue || details(job),ink);
            const locked=!hr.remaining && issue==='员工名额已满'?'名额满':access.preview?'查看中':!ready?'已开门':job.role==='clerk' && target(job).managed?'已兼任':'暂不可聘';
            button(row,'Select',compact?240:251,mid,compact?100:80,
                staffed?(issue?'在岗':'解聘'):issue?locked:compact?'聘用 '+money(driverWage):'聘用',
                ()=>{if(issue)list(drivers,issue);else confirm(job);},issue?'disabled':staffed?'quiet':'primary');
        });
        if(!drivers && !branch)caption(card,'Branch',163,480,290,14,'开设分店后可为分店单独聘用理货员',ink);
        caption(card,'Hint',163,551,300,14,note || (access.preview?'预览岗位，前往现场后可办理':!ready?'营业中可查看，次日开门前可调整':drivers?'每车一名司机，工资由首店预扣':'理货员和店长由各自门店支付工资'),note?orange:green);
        caption(card,'Rule',163,577,298,13,'各店和车队共用名额，每个用工日只计一次',ink);
        button(card,'Back',163,613,284,access.preview?'返回行程':'返回地图',close,'quiet');
    }
    function confirm(job:Job) {
        const staff=active(job), shop=target(job), drivers=job.role==='driver';
        const replacing=!staff && job.role==='manager' && !!shop.wages;
        const difference=staff?-pay[job.role]:pay[job.role]-(replacing?shop.wages:0);
        const {card,box}=view(438,staff?'人才市场 · 确认解聘':'人才市场 · 确认聘用');
        portrait(card,64,114,job.role);
        caption(card,'Job',199,98,202,18,title(job));
        caption(card,'Wage',199,131,196,15,roles[job.role]+'日薪 '+money(pay[job.role]),ink);
        const hr=first.workforce;
        caption(card,'Quota',163,157,286,13,'在岗 '+hr.count+' / '+hr.limit+' 人    '+(replacing?'替岗不增加人数':'剩余名额 '+hr.remaining+' 人'),ink);
        box(14,175,298,108,'#dce9cb');
        caption(card,'Store',163,193,284,15,target(job).storeName+'可用现金 '+money(shop.cash));
        caption(card,'Difference',163,225,288,15,(staff?'退回今日工资 ':replacing?'接替理货员，补付差额 ':'预扣今日工资 ')+money(Math.abs(difference)),ink);
        caption(card,'Balance',163,257,284,17,'确认后余额 '+money(shop.cash-difference));
        caption(card,'Guide',163,315,296,15,details(job));
        caption(card,'Policy',163,348,296,14,staff?(drivers?'车辆保留，停止自动配送':'解聘后由玩家接手工作'):
            drivers?'未出车也计薪，开门前可解聘':job.role==='manager'?'开分店后首店将持续托管':'次日余额充足时自动续排',ink);
        button(card,'Cancel',88,399,140,'取消',()=>list(drivers),'quiet');
        button(card,'Confirm',238,399,140,staff?'确认解聘':'确认聘用',()=>{
            if(!page.active || reason(job) || active(job)!==staff)return;
            const ok=drivers?first.configureVehicle(job.bay,carFor(job),!staff):
                job.role==='manager'?first.setManager(!staff):staff?shop.cancelClerk():shop.invest('clerk');
            if(ok)access.changed();
            list(drivers,ok?title(job)+(staff?' · 已解聘':' · 已到岗'):'岗位状态已更改，请重新选择');
        },'accent');
    }
    if(focus && !reason(focus) && !active(focus))confirm(focus);
    else list(focus?.role==='driver',focus?reason(focus):'');
}
