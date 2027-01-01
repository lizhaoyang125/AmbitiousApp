import { Color, Label, Node, sys } from 'cc';
import { districtAt, Supplier, suppliers } from './CityView';
import { caseSize, Contract, ShopState, tradeMinimum } from './ShopState';
import { contracted, signSupplier } from './ShopSave';
import { dayCard } from './ShopDayUI';
import { button, caption, green, ink, orange, paint, part, place, styleButton } from './ShopUI';

const terms = {
    community: { price:'临时进价', batch:'1 件起', note:'随时进货，立即入仓', color:'#a14e27' },
    wholesale: { price:'八折', batch:caseSize+' 件 / 箱', note:'整箱购买，可搭配不同商品', color:'#8d452c' },
    trade: { price:'六折', batch:tradeMinimum+' 件起', note:'整箱混订，需预留足够仓容', color:'#1d576b' },
};

// Original storefronts drawn at the same pixel scale as the four shop lots.
export function supplyBuilding(parent: Node, x: number, y: number, supplier: Supplier) {
    const node = part(parent,'Building_'+supplier.id,x,y,160,128);
    const box = paint(node);
    const edge='#524453', light='#ffefbe', glass='#89d2cf';
    const frame=(a:number,b:number,w:number,h:number,c:string)=>{
        box(a,b,w,h,edge); box(a+2,b+2,w-4,h-4,c);
    };
    function crate(a:number,b:number) {
        frame(a,b,18,16,'#c87739');
        box(a+2,b+2,14,3,'#ffcb73'); box(a+8,b+2,3,7,light);
        box(a+4,b+10,5,2,'#87513e');
    }
    function window(a:number,b:number) {
        frame(a,b,18,16,'#438599'); box(a+2,b+5,14,9,glass);
        box(a+4,b+6,4,3,'#d6f5db'); box(a+8,b+2,2,12,edge);
    }
    box(12,110,138,10,'#ad9875');
    if (supplier.id==='community') {
        frame(21,42,118,72,'#ffe3a2');
        frame(30,14,100,40,'#d27a3b');
        for (let j=0;j<4;j++) {
            frame(28-j*4,14+j*7,104+j*8,10,'#e58238');
            box(32-j*4,16+j*7,96+j*8,2,'#ffbb54');
        }
        frame(29,66,50,34,'#8cd2c5');
        for (let i=0;i<3;i++) window(29+i*17,66);
        frame(91,63,34,51,'#995543'); frame(96,68,24,25,glass); box(97,98,4,4,light);
        frame(13,43,134,21,'#9b4832');
        for (let i=0;i<13;i++) {
            box(15+i*10,45,10,14,i%2?light:'#ee7133');
            box(16+i*10,59,8,6,i%2?'#e5bd88':'#af472e');
        }
        frame(61,22,38,28,'#ffe6a0'); crate(71,28);
        crate(17,97);crate(34,97);crate(26,83);crate(121,99);
        for(let i=0;i<5;i++) box(53+i*6,92-(i%2)*4,6,7,i%2?'#639648':'#db5633');
        frame(51,98,34,15,'#976444');box(53,102,30,3,'#efb964');
    } else if (supplier.id==='wholesale') {
        frame(9,33,142,79,'#e9b475');
        for (let j=0;j<3;j++) {
            const a=8+j*48;
            for(let i=0;i<10;i++){
                box(a+20-i*2,9+i*3,10+i*4,5,edge);
                box(a+22-i*2,11+i*3,6+i*4,3,i%2?'#c34b35':'#e4773e');
            }
            window(a+16,21);
            frame(a+5,56,40,56,'#664443');
            for(let i=0;i<4;i++) box(a+7,58+i*4,36,3,'#c0c6ba');
            if(j!==1){crate(a+7,94);crate(a+24,94);crate(a+13,80);}
        }
        frame(5,39,150,15,'#943b39');box(7,41,146,5,'#ffad46');
        frame(56,78,48,30,'#699255'); frame(60,82,40,14,'#82c9ca');
        box(79,84,2,11,edge);frame(53,96,54,17,'#e5af48');
        for(const a of [58,93]){box(a,99,8,5,light);box(a,111,9,6,edge);}
        box(72,100,16,6,edge);
    } else {
        frame(32,11,93,95,'#326e85');frame(26,6,105,11,'#86bdc1');
        for(let i=0;i<4;i++) for(let j=0;j<3;j++) window(38+i*22,20+j*19);
        frame(12,51,136,60,'#e4d6b2');frame(7,46,146,18,'#28688a');
        frame(58,65,44,46,'#345573');box(62,70,16,38,glass);box(82,70,16,38,glass);
        // Ocean liner sign and stacked, corrugated cargo containers.
        frame(53,25,54,35,'#235474');
        box(63,43,34,5,light);box(67,48,26,4,light);box(71,36,17,7,light);
        box(74,31,5,5,'#ee854b');box(81,31,5,5,'#ee854b');
        for(const a of [6,108]) for(let i=0;i<2;i++){
            const b=75+i*20;
            frame(a,b,46,21,i?'#c9543a':'#4784a0');
            for(let u=0;u<7;u++) box(a+4+u*6,b+3,2,15,i?'#eb9250':'#7dc8c8');
            box(a+5,b+5,10,5,light);
        }
    }
    return node;
}

export function supplyMarker(parent: Node, supplier: Supplier) {
    const pin=part(parent,'SupplyPin',0,0,48,26);
    const b=paint(pin);
    b(0,0,48,22,'#ffdd87');b(1,1,46,20,'#593d32');
    b(19,22,10,2,'#ffdd87');b(22,24,4,2,'#ffdd87');
    caption(pin,'Name',24,11,44,13,supplier.label,'#ffeaaa');
    return pin;
}

function close(layer: Node) {
    layer.active=false;
    layer.destroy();
}

function offer(id:Supplier['id'],first?:ShopState) {
    const base=terms[id];
    if(!first || id==='community')return base;
    const tier=first.skill('purchasing').level-1;
    return {...base,batch:id==='trade'?first.tradeMinimum+' 件起':base.batch,
        price:base.price+(tier?' 再减 ¥'+tier*.2:'')};
}
export function supplyList(root: Node, visit: (s:Supplier)=>void, mode: 'map'|'shop'|'week',first?:ShopState) {
    const {modal,card}=dayCard(root,'Suppliers',506,mode==='week'?'选择订货渠道':'小满市 · 进货渠道');
    caption(card,'Guide',163,80,300,14,mode==='week'?'每店每周一单，周一开门前到货':
        mode==='shop'?'周日打烊后，在经营周报选择订货渠道':'点击供货点查看位置和签约条件',ink);
    suppliers.forEach((s,i)=>{
        const row=part(card,s.id,163,149+106*i,298,98);
        const box=paint(row);
        const info=offer(s.id,first);
        const signed=s.id!=='community' && contracted(sys.localStorage,s.id);
        box(0,0,298,98,signed?'#deebcc':'#f2e6c6');
        box(0,0,4,98,info.color);
        supplyBuilding(row,52,48,s).setScale(.54,.54,1);
        caption(row,'Name',165,23,138,16,s.name);
        caption(row,'Terms',191,50,190,14,info.batch+'  ·  '+info.price,ink);
        const action=s.id==='community'?(mode==='week'?'仅店内':'免签约'):signed?(mode==='week'?'订货 ›':'已签约'):'去签约 ›';
        caption(row,'Action',262,23,68,14,action,signed?green:orange);
        caption(row,'Location',191,76,202,13,mode==='map' && s.id==='wholesale'?'成品周日订 · 工厂原料随时购':districtAt(s.point).name+' · '+(s.id==='community'?'随时到货':'周日下单'),ink);
        row.on(Node.EventType.TOUCH_END,()=>{close(modal);visit(s);});
    });
    button(card,'Back',163,465,288,mode==='map'?'返回地图':mode==='week'?'返回周报':'返回后仓',()=>close(modal),'quiet');
}

export function supplierInfo(root: Node, supplier: Supplier, back?: ()=>void,visit?:()=>void,viewOnly=false,first?:ShopState,materials?:()=>void) {
    const {id,name,point}=supplier;
    const {price,batch,note,color}=offer(id,first);
    const raw=id==='wholesale' && materials;
    const {modal,card,box}=dayCard(root,'SupplyInfo',raw?458:394,name);
    place(card,180,raw?466:498);
    if(raw)button(card,'Materials',163,412,292,first?.factories.length?'工厂原料采购  ·  免签约直送 ›':'工厂原料采购  ·  先选择厂房 ›',()=>{
        close(modal);materials();
    });
    // Keep the selected building bright while dimming the surrounding blocks.
    supplyBuilding(modal,180,180,supplier).setScale(.82,.82,1);
    const local=id==='community';
    const signed=()=>!local && contracted(sys.localStorage,id);
    caption(card,'District',163,80,298,15,districtAt(point).name+'  ·  '+(local?'小批量':id==='trade'?'大批量':'中批量'),ink);
    box(14,104,298,76,'#efe5c5');box(163,115,1,54,'#c9b88f');
    caption(card,'Min',87,124,130,13,'起订条件',ink);
    caption(card,'Amount',87,154,135,18,batch,color);
    caption(card,'Cost',238,124,132,13,'相对临时进价',ink);
    caption(card,'Price',238,154,134,18,local?'原价':price,color);
    caption(card,'Note',163,205,298,15,raw?'成品批发  ·  '+note:note);
    caption(card,'Timing',163,233,298,14,local?'店内后仓或家用电脑按件进货':'电话预约或周日周报订货，周一到货扣款',ink);
    caption(card,'Scope',163,261,298,14,local?'无需签约，直接送达本店':'一次签约，本机所有门店长期可用',ink);
    const status=caption(card,'Status',163,303,300,15,'');
    const leave=()=>{close(modal);back?.();};
    button(card,'Back',local && !visit?163:84,351,local && !visit?288:128,back?'返回渠道':'返回地图',leave,'quiet');
    if(viewOnly && !local && !signed()){
        status.string='请先到现场签约，或在家摆放电话';
        return;
    }
    if(visit && !signed()){
        status.string=local?'免签约，可在店内直接进货':'到现场签约，家用电话可远程办理';
        button(card,'Visit',231,351,150,local?'前往供货站':'前往签约',visit,'accent');
        return;
    }
    if(local){status.string='免签约  ·  随时可用';return;}
    const sign=button(card,'Sign',231,351,150,'签订供货协议',()=>{
        if (!modal.active || signed()) return;
        if (!signSupplier(sys.localStorage,id)){
            status.string='协议保存失败，请检查本机存储后重试';
            status.color=new Color().fromHEX(orange);
            return;
        }
        refresh();
    },'accent');
    function refresh(){
        const active=signed();
        status.string=active?'供货协议已生效  ·  可重复订货':'免费签约  ·  按需订货';
        sign.getChildByName('Title').getComponent(Label).string=active?'已签约':'签订供货协议';
        styleButton(sign,active?'disabled':'accent');
    }
    refresh();
}

