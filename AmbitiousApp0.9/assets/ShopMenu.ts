import { game, instantiate, Node, Sprite, SpriteFrame, sys } from 'cc';
import type { WarehouseAccess } from './CityWarehouse';
import { cityMap } from './CityMap';
import { OpenShop, rentalStores, showListings } from './CityMarket';
import { area, sizes } from './ShopLayout';
import { Progress, ShopSave } from './ShopSave';
import { shops, skus } from './ShopState';
import { button, caption, cream, green, ink, orange, paint, part, place } from './ShopUI';

type Page = 'home' | 'start' | 'load' | 'switch' | 'awards' | 'exit';
export function shopMenu(root: Node, walk: SpriteFrame[], open: OpenShop,
                         switching: boolean, manage: () => void, resume: () => void, storage?: WarehouseAccess) {
    const modal = part(root, 'ShopMenu', 180, 390, 360, 780);
    modal.on(Node.EventType.TOUCH_END, e => e.propagationStopped = true);
    const read = (slot: number) => new ShopSave(slot).load(sys.localStorage, (p: Progress) => {
        if (!p.shop || !Array.isArray(p.shop.sales) || !Array.isArray(p.shop.reports)) throw Error('存档异常');
        return {...p.shop,suspended:p.suspended};
    });
    let page: Node;
    function show(type: Page) {
        const showSaves = type === 'load' || type === 'awards';
        const saves = showSaves ? shops.map((_,i)=>read(i)) : [];
        const legacy = showSaves ? read(-1) : null;
        const rented = showSaves ? rentalStores().filter(s=>s.save && !s.branch) : [];
        if (page) { page.active = false; page.destroy(); }
        page = part(modal, type, 180, 390, 360, 780);
        const b = paint(page);
        b(0,0,360,780,green);
        b(7,7,346,766,cream);
        const home = () => show('home');
        const back = () => button(page,'Back',180,720,278,'返回主菜单',home,'quiet');
        const title = (str:string, sub:string) => {
            b(7,7,346,127,green);
            caption(page,'Title',180,57,310,28,str,cream);
            caption(page,'Sub',180,102,310,14,sub,'#ffda91');
        };
        if (type === 'home') {
            // A small shopfront built with the same tiles and character art as the playable stores.
            b(7,7,346,321,'#94d6dd');
            for (const [x,y] of [[18,65],[253,134],[92,24]]) {
                b(x,y,74,10,'#e8f7ed'); b(x+14,y-9,42,11,'#e8f7ed'); b(x+25,y-14,20,8,'#e8f7ed');
            }
            b(7,266,346,81,'#93b976');
            b(7,333,346,53,'#d9c6a3');
            for(let x=7;x<350;x+=31) b(x,334,1,51,'#b8a285');
            b(7,365,346,4,'#b19c80');
            const tile = (name:string,x:number,y:number,k:number) => {
                const n = instantiate(root.getChildByName('Interior').getChildByName(name));
                n.active = true;
                page.addChild(n); place(n,x,y); n.setScale(n.scale.x*k,n.scale.y*k,1);
            };
            caption(page,'Shadow',182,90,326,40,'小满商店街','#ffe4a6');
            caption(page,'Logo',180,86,326,40,'小满商店街',green);
            caption(page,'Tag',180,132,284,15,'开一家自己的店',ink);
            b(48,183,264,156,ink); b(52,187,256,148,'#ebaa68');
            b(42,175,276,16,ink); b(45,178,270,9,'#ffd383');
            b(142,249,76,90,ink); b(146,253,68,82,green);
            for(const x of [150,182]) { b(x,257,28,64,'#98d7d5'); b(x+4,261,5,40,'#ddf4df'); }
            b(171,292,18,5,'#edab42');
            for(let i=0;i<12;i++){
                const x=36+i*24;
                b(x,192,24,43,i%2 ? cream : '#df6136');
                b(x+2,235,20,7,i%2 ? '#e4c596' : '#a8432c');
            }
            for(const x of [96,264]) tile('WestWindow',x,281,.96);
            tile('WestTree',39,302,1.2); tile('EastTree',321,302,1.2);
            for (const x of [78,275]) tile('SillFlowers',x,324,1.1);
            for (const [x,frame] of [[125,1],[231,13]]) {
                const sprite = part(page,'Visitor',x,335,40,50).addComponent(Sprite);
                sprite.sizeMode = Sprite.SizeMode.CUSTOM; sprite.spriteFrame = walk[frame];
            }
            b(7,384,346,6,green);
            const actions: [string,string,Page][] = [['Start','开始游戏','start'],['Load','读取存档','load'],
                ['Awards','成就','awards'],['Exit','退出游戏','exit']];
            actions.forEach(([name,label,dest],i) => button(page,name,180,454+i*66,250,label,
                () => show(dest),i===0?'accent':i===1?'primary':'quiet').setScale(1,1.18,1));
            caption(page,'Foot',180,728,320,13,'四种店面   ·   独立存档   ·   自动保存',ink);
        } else if (type === 'exit') {
            title('退出游戏',sys.isNative ? '确认退出小满商店街？' : '进度已自动保存，可以关闭此页面');
            if (sys.isNative) button(page,'ConfirmExit',180,398,230,'确认退出',()=>game.end(),'accent');
            else caption(page,'Web',180,385,300,17,'下次回来可从「读取存档」继续',ink);
            back();
        } else if (type === 'awards') {
            const data = [...saves,legacy,...rented.map(s=>s.save)].filter(Boolean);
            const formats = new Set(rented.map(s=>s.slot));
            saves.forEach((save,i)=>{if(save)formats.add(i);});
            const sold = data.reduce((n,d)=>n+d.reports.reduce((s,r)=>s+r.sold,0)
                + (d.reports.some(r=>r.day===d.day)?0:d.sales.length),0);
            const goals: [string,string,number,number][] = [
                ['第一笔生意','完成一次收款',sold,1],['打烊时分','完成一天营业',data.filter(d=>d.reports.length).length,1],
                ['街区探索家','体验四种店面',formats.size,4],['百单店主','累计完成 100 单',sold,100],
            ];
            title('我的成就','按本机存档统计  ·  ' + goals.filter(g=>g[2]>=g[3]).length + ' / 4');
            goals.forEach(([name,desc,n,max],i)=>{
                const y=179+i*119;
                b(25,y,310,98,'#f2e2b9');
                caption(page,'Name'+i,120,y+26,182,18,name);
                caption(page,'Goal'+i,120,y+56,182,14,desc,ink);
                caption(page,'Progress'+i,272,y+40,95,16,n>=max?'已达成':n+' / '+max,n>=max?orange:ink);
                b(40,y+77,280,6,'#d4bf93');
                if(n) b(40,y+77,280*Math.min(1,n/max),6,green);
            });
            back();
        } else if (type === 'start' || type === 'switch') {
            cityMap(page,open,home,type==='switch'?manage:undefined,type==='switch'?resume:undefined,undefined,type==='switch'?storage:undefined);
        } else {
            title('读取存档','选择一家店继续营业');
            shops.forEach(({title,color,catalog},i)=>{
                const y=156+i*119, save=saves[i], disabled=!save;
                const row=part(page,'Shop'+i,180,y+53,312,106);
                const box=paint(row);
                box(0,0,312,106,disabled?'#aa9f88':color);
                box(3,3,306,100,'#fff9e7');
                box(3,3,82,100,disabled?'#aa9f88':color);
                caption(row,'Size',44,34,76,15,sizes[i].name,cream);
                caption(row,'Area',44,67,76,18,area(i)+'㎡',cream);
                caption(row,'Name',150,24,120,19,title,color);
                caption(row,'Status',249,24,96,13,save?'第 '+save.day+' 天':disabled?'暂无存档':'新店',ink);
                caption(row,'Goods',196,54,211,13,skus.map(k=>catalog[k].name).join(' · '),ink);
                caption(row,'Go',196,81,204,14,disabled?'尚未开始':save.suspended?'歇业中 · 复业并进店  ›':'继续经营  ›',color);
                if(!disabled) row.on(Node.EventType.TOUCH_END,()=>open(i,false));
            });
            if(legacy) button(page,'Legacy',rented.length?104:180,655,rented.length?144:278,'原有存档 · 第 '+legacy.day+' 天',()=>open(-1,false));
            if(rented.length) button(page,'Leased',legacy?256:180,655,legacy?144:278,'租赁门店 · '+rented.length+' 家',
                ()=>showListings(page,rented,s=>open(s.slot,false,'first',s.lease),true));
            back();
        }
    }
    show(switching?'switch':'home');
    return modal;
}
