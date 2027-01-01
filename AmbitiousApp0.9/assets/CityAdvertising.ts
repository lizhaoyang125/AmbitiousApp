import { Node } from 'cc';
import type { Store } from './CityMarket';
import type { WarehouseAccess } from './CityWarehouse';
import { districtAt, marketAt } from './CityView';
import { dayCard } from './ShopDayUI';
import { dailyVisitors, isWeekend } from './ShopHours';
import { discounts,products,sellingPrice,skus,promotionBonus,adBudgets, adChannels, storeNames } from './ShopState';
import { button, caption, cream, green, ink, money, orange, paint, part } from './ShopUI';

export function agencyBuilding(world:Node,viewport:Node,x:number,y:number){
    const b=paint(part(world,'AdAgency',x,y,160,128));
    const edge='#3b354d',purple='#624579',gold='#ffcc60';
    function frame(x:number,y:number,w:number,h:number,color:string){
        b(x,y,w,h,edge);b(x+3,y+3,w-6,h-6,color);
    }
    b(8,110,149,11,'#9b816b');
    frame(14,48,132,68,'#f0af7c');
    frame(9,54,142,17,purple);
    for(const i of [21,45,95,119]){
        frame(i,78,20,29,'#74b2bd');b(i+3,81,14,6,'#c6f3df');
        b(i,108,20,4,edge);
    }
    frame(68,77,24,39,'#296074');b(73,81,14,20,'#a1d9dc');
    frame(24,5,112,58,purple);
    for(const i of [30,127])for(let j=0;j<5;j++)b(i,12+j*10,4,4,gold);
    // Megaphone and rays on the roof sign.
    b(58,36,10,15,'#eb7856');b(49,24,19,16,gold);
    for(let i=0;i<6;i++)b(65+5*i,24-2*i,5,16+4*i,'#fff2c8');
    b(91,12,6,40,'#ed7353');
    b(104,30,13,5,gold);b(104,19,7,5,gold);b(104,42,7,5,gold);
    const pin=part(viewport,'AgencyPin',0,0,56,26),p=paint(pin);
    p(0,0,56,22,cream);p(1,1,54,20,purple);p(24,22,8,3,cream);
    caption(pin,'Name',28,11,54,12,'广告公司',cream);
    return pin;
}

function marketingStores(access:WarehouseAccess,city:Store[]){
    const shops=access.first.stores;
    const targets=shops.map((_,i)=>city.find(s=>s.save && (s.lease?.id??s.slot)===access.saveId &&
        (s.save.third?2:s.branch?1:0)===i));
    return {shops,targets};
}

export function showAdvertising(root:Node,access:WarehouseAccess,city:Store[]){
    const {shops,targets}=marketingStores(access,city);
    let index=0,channel=0,budget=10,days=3,current:Node;
    function close(){
        if(current){current.active=false;current.destroy();current=undefined;}
    }
    function render(confirm=false,success=false){
        close();
        const s=shops[index],target=targets[index];
        const {modal,card,box}=dayCard(root,'Advertising',690,confirm?'确认广告投放':'小满广告公司');
        current=modal;
        const booked=s.campaign;
        const q=s.adQuote(channel,budget,days,target?.lockedShare!==undefined);
        const plan=booked??q.ad;
        const end=plan.start+plan.days-1;
        const method=adChannels[plan.channel];
        const share=target?marketAt(city,target.point,target.slot).share():1;
        const visitors=(day:number,bonus:number)=>dailyVisitors(isWeekend(day),s.forecastAttraction(day,s.baseAttraction+promotionBonus(s.promotion(day))+bonus),day===s.day?(target?.lockedShare??share):share);
        const today=s.publicity();
        const start=booked?Math.max(plan.start,s.day):plan.start;
        const first=booked?s.publicity(start):q.first;
        const last=booked?s.publicity(end):q.last;
        const name=s.acquiredName??storeNames[index];
        const where=target?districtAt(target.point).name+' · ':'';
        const width=298/shops.length;
        shops.forEach((shop,i)=>{
            const title=(shop.acquiredName??storeNames[i])+(shop.campaign?' · 已订':'');
            button(card,'Store'+i,14+(i+.5)*width,90,width-4,title,()=>{
                if(confirm || i===index)return;
                index=i;render();
            },index===i?'primary':confirm?'disabled':'quiet');
        });
        caption(card,'Shop',163,137,296,15,where+name+'   ·   现金 '+money(s.cash),ink);
        box(14,158,298,56,'#e0ebd1');
        caption(card,'Awareness',163,177,280,16,'知名度 '+today.awareness+' / 100     当前广告客流 +'+today.bonus+'%');
        box(27,194,272,7,'#c6d2b5');
        if(today.awareness)box(27,194,272*today.awareness/100,7,'#37815e');

        if(booked || confirm){
            const status=confirm?'待确认':success?'投放已确认':s.day<plan.start?'已预约':'投放中';
            caption(card,'Status',163,250,296,19,method.name+'   ·   '+status);
            caption(card,'Terms',163,294,292,17,'每天 '+money(plan.budget)+'   ×   '+plan.days+' 天',ink);
            caption(card,'Paid',163,338,286,22,(confirm?'本次支付 ':'已支付 ')+money(plan.budget*plan.days));
            caption(card,'Period',163,382,288,17,'第 '+plan.start+' 天 至 第 '+end+' 天');
            caption(card,'Balance',163,421,292,15,confirm?'付款后本店余额 '+money(q.balance):'剩余 '+(end-start+1)+' 个投放日，不再重复扣费',ink);
        }else{
            adChannels.forEach((m,i)=>button(card,'Channel'+i,63+100*i,249,95,m.name,()=>{
                channel=i;render();
            },i===channel?'primary':'quiet'));
            caption(card,'Tip',163,292,294,14,method.tip,ink);
            caption(card,'BudgetLabel',163,329,298,15,'每日预算（元）');
            adBudgets.forEach((v,i)=>button(card,'Budget'+v,43+i*60,366,54,String(v),()=>{
                budget=v;render();
            },budget===v?'primary':'quiet'));
            for(const step of [-7,-1,1,7]){
                const next=Math.max(1,Math.min(30,days+step));
                button(card,'Adjust'+step,step===-7?36:step===-1?87:step===1?239:290,425,44,
                    (step>0?'+':'')+step,()=>{if(days!==next){days=next;render();}},next===days?'disabled':'quiet');
            }
            caption(card,'Days',163,425,98,17,'投放 '+days+' 天');
        }
        box(14,460,298,100,'#f3e3c0');
        caption(card,'Dates',163,479,292,14,'第 '+start+' 天至第 '+end+' 天   ·   知名度 '+today.awareness+' → '+last.awareness,ink);
        const initial=visitors(start,booked?0:q.before.bonus);
        caption(card,'Traffic',163,512,288,18,'第 '+start+' 天预计进店 '+initial+' → '+visitors(start,first.bonus)+' 人');
        caption(card,'Final',163,542,288,14,'结束日预计 '+visitors(end,last.bonus)+' 人   ·   已考虑周末和同区竞争',ink);
        caption(card,'Rule',163,585,300,14,booked?'投放结束后，知名度每天回落 3 点':q.issue || '由本店一次付清，计入今天的经营支出',!booked && q.issue?orange:ink);
        button(card,'Back',booked?163:78,641,booked?290:120,confirm?'取消':'返回地图',()=>{
            if(confirm)render();else close();
        },'quiet');
        if(!booked)button(card,'Buy',226,641,170,(confirm?'确认支付 ':'投放广告 ')+money(q.total),()=>{
            if(!modal.activeInHierarchy || q.issue)return;
            if(!confirm)return render(true);
            const ok=s.advertise(channel,budget,days,target?.lockedShare!==undefined);
            if(ok){
                access.changed(true);
                if(target)target.save=s.snapshot();
            }
            render(false,ok);
        },q.issue?'disabled':'accent');
    }
    render();
}

export function showPromotion(root:Node,access:WarehouseAccess,city:Store[]){
    const {shops,targets}=marketingStores(access,city);
    let index=0,sku=skus[0],discount=8,days=3,current:Node;
    function close(){
        if(current){current.active=false;current.destroy();current=undefined;}
    }
    function render(confirm=false){
        close();
        const s=shops[index],target=targets[index],booked=s.plannedPromotion;
        const trading=target?.lockedShare!==undefined;
        const plan=booked??{sku,discount,days,start:s.promotionStart(trading)};
        const locked=confirm || !!booked;
        const item=products[plan.sku],price=sellingPrice(plan.sku,plan);
        const stock=s.stock[plan.sku],margin=price-s.nextCost(plan.sku);
        const start=Math.max(s.day,plan.start),end=plan.start+plan.days-1;
        const share=target?marketAt(city,target.point,target.slot).share():1;
        const guests=(bonus:number)=>dailyVisitors(isWeekend(start),s.forecastAttraction(start,s.baseAttraction+s.publicity(start).bonus+bonus),
            start===s.day?(target?.lockedShare??share):share);
        const {modal,card,box}=dayCard(root,'Promotion',690,confirm?'确认促销方案':'门店促销');
        current=modal;
        const width=298/shops.length;
        shops.forEach((shop,i)=>{
            const title=shop.acquiredName??storeNames[i];
            button(card,'Store'+i,14+(i+.5)*width,88,width-4,title,()=>{
                if(confirm || i===index)return;
                index=i;render();
            },index===i?'primary':confirm?'disabled':'quiet');
        });
        const label=(id:string,y:number,t:string,size=15,color=ink)=>caption(card,id,163,y,296,size,t,color);
        label('Location',132,(target?districtAt(target.point).name+'  ·  ':'')+s.storeName+'  ·  '+
            (booked?(plan.start>s.day?'已预约':'促销中'):(plan.start>s.day?'明天开始':'今天开始')),15,green);
        if(!locked){
            skus.forEach((k,i)=>button(card,'Product'+i,88+150*(i%2),179+48*Math.floor(i/2),144,
                products[k].name+'  '+money(products[k].price),()=>{sku=k;render();},sku===k?'primary':'quiet'));
            label('Discount',274,'折扣力度',15);
            discounts.forEach((v,i)=>button(card,'Discount'+v,43+i*60,315,55,v+'折',()=>{
                discount=v;render();
            },discount===v?'primary':'quiet'));
            for(const step of [-7,-1,1,7]){
                const next=Math.max(1,Math.min(30,days+step));
                button(card,'Adjust'+step,step===-7?36:step===-1?87:step===1?239:290,374,44,
                    (step>0?'+':'')+step,()=>{if(days!==next){days=next;render();}},next===days?'disabled':'quiet');
            }
            label('Days',374,'活动 '+days+' 天',16);
        }else{
            box(14,159,298,228,'#f2e3bc');
            label('Product',201,item.name+'   ·   '+plan.discount+' 折',23,green);
            label('Period',253,'第 '+plan.start+' 天至第 '+end+' 天   ·   共 '+plan.days+' 天',17);
            label('Remaining',300,booked?'还剩 '+(end-start+1)+' 个促销日':'确认后活动期间不能更换方案');
            label('Reset',345,'第 '+(end+1)+' 天自动恢复原价 '+money(item.price),16);
        }
        box(14,412,298,144,'#e0ebd1');
        label('Price',440,item.name+'   '+money(item.price)+'  →  '+money(price),20,green);
        label('Stock',479,'货架 '+stock.shelf+' 件   ·   后仓 '+stock.backroom+' 件   ·   单件毛利 '+money(margin),14,margin<0?orange:ink);
        label('Traffic',521,'第 '+start+' 天预计进店 '+guests(0)+' → '+guests(promotionBonus(plan))+' 人',17,green);
        const warning=!s.shelfCapacity(plan.sku)?'尚未陈列，换货上架后才能销售':!stock.shelf?'货架已空，记得补货':margin<0?'折后价低于下一件进价，请留意亏损':'';
        label('Hint',578,warning || '顾客更容易选购'+item.name,14,warning?orange:green);
        label('Timing',603,locked?'每家门店同时只能安排一项促销':'第 '+plan.start+' 至 '+end+' 天促销，第 '+(end+1)+' 天恢复原价',14);
        button(card,'Back',booked?163:78,650,booked?290:120,confirm?'取消':'返回地图',()=>{
            if(confirm)render();else close();
        },'quiet');
        if(!booked)button(card,'Apply',226,650,170,confirm?'确认活动':'安排促销',()=>{
            if(!modal.activeInHierarchy || s.closed || access.first.gameOver)return;
            if(!confirm)return render(true);
            if(s.promote(sku,discount,days,trading)){
                access.changed(true);
                if(target)target.save=s.snapshot();
            }
            render();
        },s.closed || access.first.gameOver?'disabled':'accent');
    }
    render();
}
