import { Node } from 'cc';
import { classMinutes, Course, courseIds, courses, rideMinutes, tuition } from './ShopState';
import type { WarehouseAccess } from './CityWarehouse';
import { dayCard } from './ShopDayUI';
import { clockText, opening } from './ShopHours';
import { button, caption, green, ink, money, orange, paint, part } from './ShopUI';

const blue='#405788';
export function schoolBuilding(parent:Node,x:number,y:number){
    const building=part(parent,'SchoolBuilding',x,y,160,128);
    const b=paint(building), edge='#383448', stone='#ffdf9a';
    function frame(x:number,y:number,w:number,h:number,c:string){
        b(x,y,w,h,edge);b(x+3,y+3,w-6,h-6,c);
    }
    b(5,110,151,9,'#9b816b');
    frame(10,50,140,64,'#cd674b');
    for(let i=0;i<5;i++)frame(19-i*3,29+i*5,122+i*6,10,i%2?blue:'#5374a8');
    b(13,81,134,4,stone);
    for(const x of [18,38,108,128])for(const y of [61,88]){
        frame(x,y,14,19,'#7cc3d2');b(x+4,y+3,6,5,'#b8ebe4');b(x-1,y+17,16,3,stone);
    }
    frame(56,31,48,83,stone);
    for(let i=0;i<9;i++)b(77-i*3,5+i*3,6+i*6,4,edge);
    for(let i=0;i<7;i++)b(77-i*3,11+i*3,6+i*6,3,'#5573aa');
    frame(66,35,28,28,'#fff7d2');
    b(79,40,3,11,blue);b(80,48,7,3,blue);
    frame(66,79,28,35,'#625474');b(79,82,2,30,edge);
    frame(52,66,56,10,blue);
    b(53,111,54,5,edge);b(48,116,64,4,'#ece1c8');
    return building;
}

function benefit(course:Course,level:number){
    switch(course){
    case 'management':return level===1?'经营 1 家店':'可聘店长，经营 '+level+' 家店';
    case 'hr':return '全公司最多雇 '+[3,5,8][level-1]+' 人';
    case 'purchasing':return level===1?'按签约价进货':'批发和贸易每件再省 ¥'+((level-1)*.2);
    case 'marketing':return '门店客流加成 +'+(level-1)*4+'%';
    case 'logistics':return '每站固定作业 '+(7-level*2)+' 分钟';
    case 'trade':return '签约后满 '+(120-level*20)+' 件起订';
    }
}

export function showSchool(root:Node,access:WarehouseAccess){
    const {first,preview}=access;
    const list=(note='')=>{
        const {modal,card,box}=dayCard(root,'School',674,'小满市 · 培训学校');
        const close=()=>{modal.active=false;modal.destroy();};
        schoolBuilding(card,65,101).setScale(.62,.62,1);
        caption(card,'Rate',209,81,196,16,'学习速度 '+first.growth+'%',blue);
        caption(card,'XP',209,107,202,14,money(tuition)+' / 小时   ·   +'+first.classXP+' 经验');
        caption(card,'Home',209,131,202,13,first.home.name+'  ·  家具加成 +'+first.homeBonus+'%',ink);
        courseIds.forEach((course,i)=>{
            const {level,experience,next}=first.skill(course);
            const y=185+69*i, done=first.todayLesson?.course===course;
            const row=part(card,course,163,y,298,64);
            const tile=paint(row);
            tile(0,0,298,64,done?'#dce9c4':'#f3e6c3');
            tile(0,0,4,64,done?green:blue);
            caption(row,'Course',55,19,94,17,courses[course]);
            caption(row,'Level',123,19,42,14,level+' 级',blue);
            caption(row,'XP',217,19,116,14,next?experience+' / '+next:'已满级',ink);
            caption(row,'Effect',113,43,211,14,benefit(course,level),ink);
            caption(row,'Action',255,43,76,14,done?'已学习 ›':'详情 ›',done?green:blue);
            tile(5,60,293,4,'#decca2');
            tile(5,60,next?Math.round(293*experience/next):293,4,done?'#549252':'#6395ad');
            row.on(Node.EventType.TOUCH_END,()=>{close();detail(course);});
        });
        box(16,571,294,1,'#dfc694');
        const hint=preview?'预览课程，到校后才能学习':first.todayLesson?'今日已学'+courses[first.todayLesson.course]+'，明早再来':
            first.admitted?'营业中仅可查看，明早再来':clockText(first.arrival)+'   ·   每天开门前可选一门课';
        caption(card,'Hint',163,595,296,15,note||hint,note?orange:green);
        button(card,'Back',163,636,276,preview?'返回出行确认':'返回地图',close,'quiet');
    };
    function detail(course:Course){
        const {modal,card,box}=dayCard(root,'Course',494,courses[course]+'  ·  课程详情');
        const close=()=>{modal.active=false;modal.destroy();};
        const {experience,level,next}=first.skill(course);
        const issue=preview?'到校后才能上课':first.classIssue(course);
        const end=first.arrival+classMinutes, back=end+rideMinutes;
        const gain=first.classXP;
        box(15,70,296,110,'#dce9d1');
        caption(card,'Current',163,95,282,17,level+' 级   ·   '+benefit(course,level));
        caption(card,'XP',163,126,282,15,next?'经验 '+experience+' / '+next+'     还差 '+(next-experience):'已达当前最高等级',ink);
        caption(card,'Target',163,156,285,15,next?'下一级   '+benefit(course,level+1):'技能效果由首店与分店共享',blue);
        caption(card,'Base',163,208,296,16,'基础 200 × '+first.growth+'%   =   '+gain+' 经验');
        caption(card,'Bonus',163,237,296,14,'住宅 '+first.home.growth+'%    书柜与舒适度 +'+first.homeBonus+' 个百分点',ink);
        caption(card,'Rules',163,270,300,14,course==='management'?'每经营一天另得 100 经验，开分店须聘店长':
            course==='hr'?'每天有员工领薪，还可获得用工经验':course==='purchasing'?'只优惠新订单，已入库商品保留原成本':
            course==='logistics'?'只缩短停站时间，行驶时间不变':course==='marketing'?'开门前生效，仍受同区竞争影响':'仍须签约，每箱 5 件，可混合订货',ink);
        box(15,296,296,85,'#f1e1bc');
        caption(card,'Time',163,321,288,16,issue?'学费 '+money(tuition)+'   ·   每天限一节':'上课 '+clockText(first.arrival)+' — '+clockText(end)+'    学费 '+money(tuition));
        caption(card,'Return',163,354,290,14,issue?'开门前到校，每节课 60 分钟':'直接回店 '+clockText(back)+(back>opening?'，晚开门会漏单':'，来得及准时开门'),back>opening&&!issue?orange:ink);
        caption(card,'Notice',163,405,296,15,issue||(experience+gain>=next?'本节课可升到 '+(level+1)+' 级':'课后经验 '+(experience+gain)+' / '+next),issue?ink:orange);
        button(card,'Back',87,453,138,'返回课程',()=>{close();list();},'quiet');
        button(card,'Study',239,453,138,issue?'暂不可学':'上课 '+money(tuition),()=>{
            if(issue || !modal.activeInHierarchy || !first.study(course))return;
            access.changed();
            close();
            list(clockText(first.arrival)+'  '+courses[course]+' +'+gain+' 经验'+(first.skill(course).level>level?'，升到 '+(level+1)+' 级':''));
        },issue?'disabled':'accent');
    }
    list();
}
