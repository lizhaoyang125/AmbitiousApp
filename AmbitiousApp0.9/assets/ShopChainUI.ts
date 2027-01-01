import { Label, Node } from 'cc';
import { branchCash, branchFunding, chainTotals, initialCash, initialStockCost, managerWage,
    setupFee, ShopState, Site, siteTerms, Tenure, tenureNames, weekday } from './ShopState';
import { area, sizes } from './ShopLayout';
import { dayCard } from './ShopDayUI';
import { button, caption, cream, green, ink, money, orange, paint, part, styleButton } from './ShopUI';

type Action = 'back' | 'manage' | 'fund' | 'switch' | 'receipt' | 'next' | 'school' | 'talent';
type Choose = (action: Action,index?:number) => void;

function description(shop: ShopState) {
    return tenureNames[shop.site.mode] + ' ' + area(shop.site.size) + '㎡';
}

export function siteDialog(root: Node, first: ShopState | undefined, choose: (site?: Site) => void, forecast?: string) {
    const { modal, card, box } = dayCard(root, 'ChooseSite', 676, first ? '开设第 '+(first.storeCount+1)+' 家店  ·  选择店面' : '小满便利店  ·  选择首店');
    let mode: Tenure = 'rent';
    let size = 0;
    const cash = first ? first.cash : initialCash;
    const modes: Tenure[] = ['rent', 'build', 'buy'];
    const tabs = modes.map((m, i) => button(card, 'Mode_' + m, 65 + 98*i, 88, 92, tenureNames[m],
        () => { mode = m; render(); }));
    const terms = caption(card, 'Terms', 163, 128, 300, 14, '', ink);
    const rows = sizes.map((s, i) => {
        const row = part(card, 'Size' + i, 163, 179 + i*70, 296, 64);
        const mark = caption(row, 'Mark', 15, 32, 22, 16, '');
        caption(row, 'Size', 82, 19, 116, 17, s.name + '  ' + area(i) + '㎡');
        caption(row, 'Capacity', 99, 45, 154, 13, '最多 ' + s.racks + ' 货架 / ' + s.counters + ' 收银台', ink);
        const fee = caption(row, 'Fee', 232, 20, 116, 16, '');
        const note = caption(row, 'Note', 232, 45, 116, 13, '', ink);
        row.on(Node.EventType.TOUCH_END, () => { size = i; render(); });
        return { row, mark, fee, note };
    });
    caption(card, 'Area', 163, 442, 300, 14, forecast ?? '每 4 格为 1㎡   ·   中型及以上可滑动查看', ink);
    box(15, 465, 296, 91, '#f4e5bf');
    caption(card, 'Cash', 163, 483, 288, 15, (first ? '首店现金  ' : '启动资金  ') + money(cash));
    const costs = caption(card, 'Costs', 163, 510, 288, 13, '', ink);
    const after = caption(card, 'After', 163, 537, 288, 16, '', orange);
    caption(card, 'Lock', 163, 579, 302, 14, first ? '企业名额剩 '+first.enterprises.remaining+' → '+(first.enterprises.remaining-1)+' 个   ·   首店持续托管' : '确认后面积固定，装修时可自由摆放设施', ink);
    if (first) button(card, 'Cancel', 79, 626, 124, '返回', () => choose(), 'quiet');
    const due = () => (first ? branchFunding : 0) + siteTerms({ size, mode }).upfront;
    const gap = () => due() + (first?.fixedFees ?? 0) - cash;
    const confirm = button(card, 'Confirm', first ? 229 : 163, 626, first ? 158 : 294, '', () => {
        if (modal.activeInHierarchy && gap()<=0 && !first?.branchIssue({size,mode}))choose({ size, mode });
    });
    function render() {
        tabs.forEach((tab, i) => styleButton(tab, modes[i] === mode ? 'primary' : 'quiet'));
        terms.string = mode === 'rent' ? '确认时无需付款，每天打烊时收取租金' : mode === 'build' ? '先付建造费，每天打烊时收取地租' : '一次付清房款，免每日租金';
        rows.forEach(({ row, mark, fee, note }, i) => {
            const rect = paint(row);
            rect(0, 0, 296, 64, i === size ? green : '#d6bd92');
            rect(2, 2, 292, 60, i === size ? '#dcebcf' : '#fff6de');
            mark.string = i === size ? '›' : '';
            const t = siteTerms({ size: i, mode });
            fee.string = t.upfront ? money(t.upfront) : money(t.rent) + ' / 天';
            note.string = mode === 'build' ? '地租 ' + money(t.rent) + ' / 天' : mode === 'rent' ? '无需首付' : '免租金';
        });
        const t = siteTerms({ size, mode });
        costs.string = first ? '开店 ' + money(setupFee) + '  进货 ' + money(initialStockCost) + '  转入分店 ' + money(branchCash)
            : sizes[size].width + '×' + sizes[size].height + ' 格  ·  ' + tenureNames[mode] + ' ' + sizes[size].name + '店  ·  每日租金 ' + money(t.rent);
        after.string = (first ? '共拨款 ' : '当场支付 ') + money(due()) + (first ? '   首店剩余 ' : '   剩余现金 ') + money(cash-due());
        confirm.getChildByName('Title').getComponent(Label).string = gap() > 0 ? '还差 ' + money(gap())
            : first ? '确认开设分店' : '确认选择  ·  ' + area(size) + '㎡';
        styleButton(confirm, gap() > 0 ? 'disabled' : 'accent');
    }
    render();
    return modal;
}

export function chainDialog(root:Node,current:ShopState,choose:Choose){
    const stores=current.stores,first=stores[0],closed=first.closed;
    const {modal,card,box}=dayCard(root,'Chain',708,
        '第 '+first.day+' 天  ·  '+weekday(first.day)+(closed?'  ·  打烊总览':'  ·  企业管理'));
    const company=first.enterprises,hr=first.workforce;
    const meter=(x:number,title:string,q:typeof company|typeof hr)=>{
        const free=q.remaining>0;
        box(x,67,145,105,free?'#e0ebcf':'#f4e4bf');
        caption(card,title,x+72,85,140,15,title+'   '+q.count+' / '+q.limit);
        caption(card,title+'Left',x+72,110,140,14,q.level+' 级   ·   余 '+q.remaining+(title==='企业'?' 家':' 人'),free?green:orange);
        box(x+10,129,125,5,'#cbbd9c');
        box(x+10,129,q.next?Math.round(125*q.experience/q.next):125,5,free?'#488768':'#d38436');
        caption(card,title+'XP',x+72,151,139,13,q.next?q.experience+' / '+q.next+' 经验':'已达最高等级',ink);
    };
    meter(15,'企业',company);
    meter(166,'员工',hr);
    const drivers=first.vehicles.filter(v=>v?.driver).length;
    caption(card,'Breakdown',163,193,305,14,'门店 '+stores.length+' 家  ·  工厂 '+company.factories+' 座  ·  店员及店长 '+(hr.count-drivers)+' 人  ·  司机 '+drivers+' 人',ink);
    if(stores.length===1){
        box(14,216,298,78,'#f3e8ce');
        caption(card,'Status',163,239,281,17,'首店  ·  '+description(first)+'  ·  '+(first.managed?'店长托管':first.wages?'理货员在岗':'自主经营'));
        caption(card,'Cash',163,270,290,15,'现金 '+money(first.cash)+'   ·   今日工资 '+money(first.payroll),ink);
        caption(card,'Manager',163,326,294,17,'店长托管   ·   日薪 '+money(managerWage));
        caption(card,'Work',163,354,298,14,'接替理货员，自动进货补架，扩店后持续托管',ink);
        const issue=first.managed?'':first.hiringIssue('manager');
        button(card,'ManagerAction',163,399,286,issue || (first.managed?'解除托管':'到人才市场聘店长 ›'),
            ()=>{if(!issue)choose('manage');},issue?'disabled':first.managed?'quiet':'primary');
        caption(card,'Branch',163,458,296,17,'开第二家店    最低拨款 '+money(branchFunding));
        caption(card,'Cost',163,487,296,14,'含开店费、首批库存和 '+money(branchCash)+' 分店现金',ink);
        caption(card,'Rule',163,518,300,14,'首店预留 '+money(first.fixedFees)+'   ·   每家门店占 1 个企业名额',ink);
    }else{
        const values=[...stores.map(s=>chainTotals(s)),chainTotals(...stores)];
        const width=240/values.length;
        const x=(i:number)=>73+width*(i+.5);
        const rows:[string,keyof typeof values[0]][]=[
            ['现金','cash'],['货值','inventory'],['成交','sold'],['漏单','missed'],['收入','revenue'],
            ['进货','spending'],['毛利','gross'],['工资','wages'],['场地费','rent'],[closed?'利润':'预估利润','profit'],
        ];
        box(13,213,300,29,green);
        caption(card,'Head',43,227,58,14,'今日',cream);
        [...stores.map(s=>s.storeName),'合计'].forEach((name,i)=>
            caption(card,'Store'+i,x(i),227,width,14,name+(stores[i]===current && !closed?' •':''),cream));
        rows.forEach(([name,key],i)=>{
            const y=255+i*23;
            if(i%2===0 || key==='profit')box(13,y-11,300,23,key==='profit'?'#e0e8cb':'#f6e9c6');
            caption(card,'Row'+i,43,y,56,13,name,ink);
            values.forEach((v,j)=>{
                const n=v[key];
                caption(card,key+j,x(j),y,width-2,14,key==='sold'||key==='missed'?String(n):money(n),
                    n<0 || (key==='missed'&&n>0)?orange:green);
            });
        });
        caption(card,'Funds',163,495,301,14,'拨款 '+money(first.branchPayment)+'   净投资 '+money(values[stores.length].investment)+'   广告 '+money(values[stores.length].advertising),ink);
        caption(card,'Staff',163,522,300,14,stores.map(s=>s.storeName+(s.managed?'托管':s.wages?'理货':'手动')).join('   /   '));
        const step=300/stores.length;
        stores.forEach((s,i)=>{
            const here=s===current;
            button(card,'Shop'+i,13+(i+.5)*step,568,step-7,closed?s.storeName+(s.delivery?'已订':'小票'):here?'在'+s.storeName:'去'+s.storeName+' ›',()=>{
                if(closed)choose('receipt',i);
                else if(!here)choose('switch',i);
            },closed?'quiet':here?'disabled':'primary');
        });
        if(closed){
            caption(card,'Hint',163,617,302,14,first.day%7===0?'分别查看各店小票和周报，睡觉后收货':'已全部结账，可分别查看各店小票',ink);
            button(card,'Next',163,666,292,'返回家中',()=>choose('next'));
            return modal;
        }
    }
    const reason=first.branchIssue();
    if(stores.length===1)caption(card,'FundNote',163,560,296,14,company.next?'企业管理升到 '+(company.level+1)+' 级还差 '+(company.next-company.experience)+' 经验':'企业管理已满级',ink);
    button(card,'Fund',163,617,292,reason || '开第 '+(stores.length+1)+' 家店   ·   选择面积 ›',
        ()=>{if(!reason)choose('fund');},reason?'disabled':'accent');
    button(card,'Back',63,666,93,'返回',()=>choose('back'),'quiet');
    button(card,'School',163,666,93,'培训学校',()=>choose('school'),'quiet');
    button(card,'Talent',263,666,93,'人才市场',()=>choose('talent'),'quiet');
    return modal;
}
