import { Node } from 'cc';
import { assetStatement, homes, ShopState, tenureNames } from './ShopState';
import { dayCard } from './ShopDayUI';
import { button, caption, cream, green, ink, money, orange, paint, part } from './ShopUI';

type Line=[string,string,number];
type Category={title:string; hint:string; value:number; details:Line[]; note:string};

export function showAssets(root:Node,first:ShopState,close:()=>void){
    const a=assetStatement(first), loan=a.loan;
    const {modal,card,box}=dayCard(root,'Assets',704,'资产统计  ·  第 '+first.day+' 天');
    const pledged=a.residences.find(h=>h.mortgaged);
    const transit=a.locations.reduce((n,s)=>n+s.transit,0);
    const owned=a.locations.filter(s=>s.value).length;
    const warehouse=first.warehouseType?.name;
    const trucks=a.trucks.reduce((n,t)=>n+t.assigned+t.parked,0);
    const housing:Line[]=a.residences.map(h=>[h.name,(h.index===first.homeIndex?'自住':'自有')+(h.mortgaged?' · 抵押中':''),h.price]);
    if(!first.ownsHome(first.homeIndex))housing.push([first.home.name,first.homeRent?'租住':'借住',0]);
    const vehicles:Line[]=a.cars.map(c=>[c.name,c.garaged?'住宅车库':'闲置',c.price]);
    for(const t of a.trucks)vehicles.push([t.name,'在仓 '+t.assigned+' · 闲置 '+t.parked,t.price*(t.assigned+t.parked)]);
    const categories:Category[]=[
        {title:'现金',hint:a.locations.length+' 家门店',value:a.cash,
            details:a.locations.map(s=>[s.name,'可用现金',s.cash]),note:'合并所有门店的当前余额，包含贷款到账款。'},
        {title:'商品库存',hint:transit?'含在途 '+money(transit):'按进价',value:a.inventory,
            details:[...a.locations.map((s):Line=>[s.name,'货架与后仓',s.stock]),
                ['共享仓库','在库',a.warehouseStock],['配送车辆','在途',transit],['工厂原料','在厂',a.materials]],
            note:'按实际进货成本计价，未到货的预订单不计入。'},
        {title:'住宅',hint:pledged?pledged.name+' · 抵押中':a.residences.length+' 套自有',value:a.housing,
            details:housing,note:'抵押住宅仍按购入价计入，变现后移出资产。'},
        {title:'商铺',hint:owned+' 自有 · '+(a.locations.length-owned)+' 租用',value:a.sites,
            details:a.locations.map(s=>[s.name,tenureNames[s.mode],s.value]),note:'购买与新建按投入金额计价，租用商铺不计入。'},
        {title:'工厂',hint:a.factories.length?a.factories.length+' 座':'暂无',value:a.plants,
            details:a.factories.map(f=>[f.name,'第 '+f.day+' 天开办',f.cost]),note:'在城市地图选择厂房，按开办费计入资产。'},
        {title:'仓库',hint:warehouse?(a.warehouse?'自有':'租用'):'暂无',value:a.warehouse,
            details:warehouse?[[warehouse,a.warehouse?'自有':'租用',a.warehouse]]:[],note:'只计买断价，仓内商品归入商品库存。'},
        {title:'车辆',hint:'私家 '+a.cars.length+' · 货车 '+trucks,value:a.vehicles,
            details:vehicles,note:'私家车与货车按购入价计价，包含闲置车辆。'},
        {title:'银行负债',hint:loan?(first.inArrears?'逾期':pledged?'抵押贷':'信用贷'):'无贷款',value:a.debt,
            details:loan?[
                ['未还本金','剩余 '+loan.remaining+' 期',a.debt],
                ['剩余利息','单列',loan.interest*loan.remaining],
                ['下期应还','第 '+loan.due+' 天',loan.total],
                ...(pledged?[[homes[pledged.index].name,'抵押中',pledged.price] as Line]:[]),
            ]:[],note:'净资产只扣未还本金，利息在还款时从现金支付。'},
    ];
    box(14,67,298,96,'#e0ebd1');
    caption(card,'NetLabel',72,97,105,17,'净资产');
    caption(card,'Net',210,97,186,26,money(a.net),a.net<0?orange:green);
    caption(card,'Formula',163,139,286,15,'总资产 '+money(a.total)+'  −  负债 '+money(a.debt),ink);

    let page:Node;
    function render(selected?:Category){
        if(page){page.active=false;page.destroy();}
        page=part(card,'Page',163,427,326,510);
        const bg=paint(page);
        bg(14,6,298,33,green);
        caption(page,'Heading',78,22,120,15,selected?selected.title+'明细':'资产与负债',cream);
        caption(page,'Value',245,22,126,15,selected?money(selected.value):'金额（元）',cream);
        const rows:Line[]=selected?selected.details:categories.map(c=>[c.title,c.hint,c.value]);
        if(!rows.length)caption(page,'Empty',163,205,282,18,'暂无'+selected.title,ink);
        rows.forEach(([title,hint,value],i)=>{
            const row=part(page,'Entry'+i,163,65+45*i,298,44);
            const warn=hint.includes('抵押中') || hint==='逾期' || title==='银行负债' && value>0;
            paint(row)(0,0,298,44,warn?'#fae2bf':i%2?'#f3e8ce':'#faf2dd');
            caption(row,'Name',45,22,84,15,title,ink);
            caption(row,'Status',137,22,104,13,hint,warn?orange:green);
            caption(row,'Amount',234,22,86,16,money(value),warn || value<0?orange:green);
            if(!selected){
                caption(row,'Arrow',286,22,18,20,'›',ink);
                row.on(Node.EventType.TOUCH_END,()=>render(categories[i]));
            }
        });
        caption(page,'Note',163,427,298,14,selected?selected.note:'点任一行查看明细与计价方式',ink);
        button(page,'Back',163,483,298,selected?'返回资产总览':'关闭',()=>selected?render():close(),'quiet');
    }
    render();
    return modal;
}
