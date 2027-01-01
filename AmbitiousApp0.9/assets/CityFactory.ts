import { Node } from 'cc';
import type { WarehouseAccess } from './CityWarehouse';
import { batchSize, factorySites, products, skus, Sku } from './ShopState';
import { dayCard } from './ShopDayUI';
import { button, caption, cream, green, ink, money, orange, paint, part, place } from './ShopUI';

export function factoryBuilding(world:Node,viewport:Node,x:number,y:number,index:number){
    const b=paint(part(world,'Factory'+index,x,y,160,128));
    const edge='#383c46',roof=['#28787c','#b24d34','#4c638e'][index];
    function block(x:number,y:number,w:number,h:number,color:string){
        b(x,y,w,h,edge);b(x+3,y+3,w-6,h-6,color);
    }
    b(7,112,150,9,'#947e69');
    for(const x of [106,129]){
        block(x,10,16,68,'#c35739');
        for(const y of [21,39])b(x+3,y,10,7,'#f6dbb0');
        block(x-2,5,20,10,'#796054');
    }
    block(8,57,144,58,'#e8ad60');
    for(let i=0;i<3;i++){
        const x=8+48*i;
        for(let j=0;j<8;j++)block(x+42-6*j,27+4*j,6+6*j,10,roof);
        b(x+4,57,40,6,roof);
        block(x+7,68,34,17,'#77b5bf');
        b(x+11,71,26,4,'#bde6dd');
        b(x+22,70,4,12,edge);
    }
    block(51,88,58,27,'#536576');
    for(const y of [93,100,107])b(55,y,50,3,'#95a5a3');
    for(const x of [15,119]){block(x,91,25,23,'#ac6a39');b(x+3,99,19,4,'#efc377');}
    const pin=part(viewport,'FactoryPin'+index,0,0,74,26);
    const label=caption(pin,'Name',37,11,70,12,'',cream);
    let owned:boolean;
    return {pin,refresh(active:boolean){
        if(owned===active)return;
        owned=active;
        const box=paint(pin);
        box(0,0,74,22,cream);box(1,1,72,20,active?green:'#8a492a');box(33,22,8,4,cream);
        label.string=active?'自营 · '+factorySites[index].name.replace('厂房','厂'):factorySites[index].name;
    }};
}

export function showFactories(root:Node,access:WarehouseAccess|undefined,index:number|undefined,
                              locate:(i:number)=>void,chooseSave:(i:number)=>void){
    const first=access?.first;
    let current:Node;
    function close(){
        if(current){current.active=false;current.destroy();current=undefined;}
    }
    function view(title:string,height:number){
        close();
        const panel=dayCard(root,'Factories',height,title);
        current=panel.modal;
        return panel;
    }
    function list(){
        const {card}=view('工业区  ·  选择厂房',410);
        const q=first?.enterprises;
        caption(card,'Quota',163,86,300,16,q?'企业管理 '+q.level+' 级    剩余名额 '+q.remaining+' / '+q.limit:'选择厂房后可指定经营存档');
        caption(card,'Rule',163,119,300,14,'每家商店和每座工厂各占 1 个企业名额',ink);
        factorySites.forEach((f,i)=>{
            const owned=first?.factories.some(p=>p.site===i);
            button(card,'Lot'+i,163,171+i*57,290,f.name+'     '+(owned?'已开办':'开办费 '+money(f.cost))+'   ›',()=>detail(i),owned?'primary':'quiet');
        });
        caption(card,'Guide',163,331,300,14,'点选查看位置和开办费用，确认后才扣款',ink);
        button(card,'Back',163,373,290,'返回地图',close,'quiet');
    }
    function detail(i:number,success=false){
        locate(i);
        const site=factorySites[i],owned=first?.factories.find(f=>f.site===i);
        const {card,modal,box}=view('工业区  ·  '+site.name,402);
        place(card,180,495);
        const q=first?.enterprises,issue=first?.factoryIssue(i);
        box(14,68,298,98,'#e1ebd2');
        caption(card,'Fee',163,96,284,21,(owned?'厂房资产 ':'开办费 ')+money(site.cost));
        caption(card,'Balance',163,137,286,15,!first?'由首店一次支付，等额计入工厂资产':
            owned?'第 '+owned.day+' 天开办   ·   已计入资产':'首店现金 '+money(first.cash)+' → '+money(first.cash-site.cost),ink);
        caption(card,'Capacity',163,200,298,17,q?'企业名额剩余 '+q.remaining+' / '+q.limit+(!owned && q.remaining?'   →   开办后余 '+(q.remaining-1):''):'开办需要 1 个企业管理名额');
        caption(card,'Breakdown',163,235,296,15,q?'门店 '+q.stores+' 家   ·   工厂 '+q.factories+' 座   ·   企业管理 '+q.level+' 级':'每家商店与每座工厂各占 1 个名额',ink);
        caption(card,'Message',163,278,300,15,owned?success?'开办成功，已计入资产统计':'自营工厂  ·  已开办':issue || (first?'确认后扣款并占用名额，厂址固定':'请先选择经营存档查看剩余名额'),!owned && issue?orange:green);
        caption(card,'Production',163,311,298,14,'原料由批发市场直送本厂，按缺口采购',ink);
        if(owned){
            button(card,'Back',60,360,90,'返回地图',close,'quiet');
            button(card,'List',154,360,86,'其他厂房',list,'quiet');
            button(card,'Recipe',258,360,110,'配方与采购 ›',()=>{
                close();
                showMaterials(root,access,i,()=>detail(i));
            },'accent');
            return;
        }
        button(card,'List',77,360,124,'其他厂房',list,'quiet');
        button(card,'Confirm',228,360,162,issue?'返回地图':first?'确认开办 '+money(site.cost):'选择经营存档 ›',()=>{
            if(!modal.activeInHierarchy)return;
            if(issue)return close();
            if(!first){close();return chooseSave(i);}
            const ok=first.openFactory(i);
            if(ok)access.changed();
            detail(i,ok);
        },issue?'primary':'accent');
    }
    if(index===undefined)list();else detail(index);
}

// The market and factory use the same quote so a shared ingredient is never bought twice.
export function showMaterials(root:Node,access:WarehouseAccess,site:number|undefined,back:()=>void){
    const first=access.first, factories=first.factories;
    let current:Node;
    function close(){
        if(current){current.active=false;current.destroy();current=undefined;}
    }
    function view(title:string,height:number){
        close();
        const panel=dayCard(root,'Materials',height,title);
        current=panel.modal;
        return panel;
    }
    function choose(){
        const {card}=view('批发市场  ·  选择收货工厂',314);
        caption(card,'Guide',163,89,294,14,'每座工厂单独存放原料，货款由首店支付',ink);
        factories.forEach((f,i)=>button(card,'Factory'+f.site,163,144+i*55,284,f.name+'  ›',()=>open(f.site)));
        button(card,'Back',163,271,284,'返回批发市场',()=>{close();back();},'quiet');
    }
    function open(index:number){
        const plan=first.factories.find(f=>f.site===index).plan;
        render(index,plan?.sku??skus[0],plan?.batches??1);
    }
    function render(index:number,sku:Sku,batches:number,confirm=false,paid=0){
        const q=first.recipeQuote(index,sku,batches);
        const {card,modal,box}=view(factorySites[index].name+(confirm?' · 确认采购':' · 核对配方'),690);
        function update(next:Sku,count:number){
            if(!modal.activeInHierarchy || !first.planRecipe(index,next,count))return;
            access.changed();
            render(index,next,count);
        }
        caption(card,'Source',163,81,298,15,'批发市场直送   ·   首店现金 '+money(first.cash),ink);
        if(confirm){
            caption(card,'Order',163,135,298,20,products[sku].name+'   '+batches+' 批  /  '+batches*batchSize+' 件');
            caption(card,'Guide',163,193,298,15,'仅购买下表缺少的原料，确认后立即入厂',ink);
        }else{
            skus.forEach((k,i)=>button(card,'Product'+i,52+i*74,132,69,products[k].name,()=>update(k,batches),k===sku?'primary':'quiet'));
            caption(card,'Quantity',163,181,294,15,'每批 '+batchSize+' 件    ·    计划生产 '+batches*batchSize+' 件',ink);
            for(const step of [-10,-1,1,10]){
                const count=Math.max(1,batches+step);
                button(card,'Step'+step,step===-10?39:step===-1?91:step===1?235:287,225,47,(step>0?'+':'')+step,
                    ()=>{if(count!==batches)update(sku,count);},count===batches?'disabled':'quiet');
            }
            caption(card,'Batches',163,225,90,20,batches+' 批');
        }
        const xs=[54,119,172,224,279],widths=[77,51,51,51,61];
        box(14,265,298,35,green);
        ['原料 / 包','需要','现有','缺口','单价'].forEach((s,i)=>caption(card,'Head'+i,xs[i],282,widths[i],14,s,cream));
        q.lines.forEach((l,i)=>{
            const y=321+41*i;
            box(14,y-20,298,40,i%2?'#f1e6cb':'#fff9e7');
            [l.name,String(l.need),String(l.have),String(l.missing),money(l.price)].forEach((v,j)=>
                caption(card,'Line'+i+'Col'+j,xs[j],y,widths[j],15,v,j===3 && l.missing?orange:j===0?ink:green));
        });
        const reduce=!confirm && q.available>0 && q.available<batches;
        if(reduce){
            button(card,'Reduce',163,498,290,'按现有原料减至 '+q.available+' 批  ·  无需补购',()=>update(sku,q.available),'quiet');
        }else caption(card,'Ready',163,498,298,16,'现有原料可做 '+q.available+' 批  ·  '+q.available*batchSize+' 件');
        box(14,530,298,71,'#e1ebd2');
        caption(card,'Cost',163,551,282,18,paid?'已付款 '+money(paid)+'  ·  原料已入厂':'补购合计  '+money(q.total));
        caption(card,'Hint',163,581,284,14,q.total?(q.issue || '付款后首店余额 '+money(q.balance)):'配方已齐备，尚未投产',q.total && q.issue?orange:ink);
        const picker=site===undefined && factories.length>1;
        button(card,'Back',82,643,134,confirm?'取消':picker?'更换工厂':'返回',()=>{
            if(confirm)return render(index,sku,batches);
            close();if(picker)choose();else back();
        },'quiet');
        button(card,'Pay',234,643,154,!q.total?'原料已齐备':confirm?'确认支付 '+money(q.total):'补购缺料 ›',()=>{
            if(q.issue || !modal.activeInHierarchy)return;
            if(!confirm)return render(index,sku,batches,true);
            const ok=first.buyMaterials(index,sku,batches);
            if(ok)access.changed();
            render(index,sku,batches,false,ok?q.total:0);
        },q.issue?'disabled':'accent');
    }
    if(site===undefined && factories.length>1)choose();
    else open(site??factories[0].site);
}
