import { Node, Sprite, SpriteFrame } from 'cc';
import { HomeItem } from './ShopState';
import { green,cream,paint,part } from './ShopUI';

const outline='#433039', dark='#744434', wood='#b36c43', light='#e5a45d';
const paper='#fff0c3', sky='#92d9df', shade='#52332950';
function brushes(n:Node) {
    const b=paint(n);
    const frame=(x:number,y:number,w:number,h:number,fill:string,border=outline,t=2)=>{
        b(x,y,w,h,border);b(x+t,y+t,w-2*t,h-2*t,fill);
    };
    const plant=(x:number,y:number)=>{
        b(x+2,y+5,10,10,green);b(x-3,y+3,7,6,'#4a905b');b(x+9,y,7,9,'#72ac5a');
        b(x+3,y-4,6,12,'#88b856');b(x+4,y-4,3,5,'#c0d963');
        frame(x,y+12,14,12,'#cb6942');b(x,y+12,14,3,'#f2b569');
    };
    return {b,frame,plant};
}

// Each object is drawn in an 80 × 72 local frame, with the front edge at y=66.
export function drawItem(parent:Node,id:HomeItem,x:number,y:number,scale=1) {
    const n=part(parent,id,x,y,80,72);
    n.setScale(scale,scale,1);
    const {b,frame:f,plant}=brushes(n);
    const table=(left:number,w:number,top:number)=>{
        for(const a of [left+4,left+w-11])f(a,top+10,7,65-top-10,wood);
        f(left+4,top+10,w-8,12,wood);
        f(left,top,w,15,light);b(left+2,top+2,w-4,3,'#ffd485');
        b(left+2,top+10,w-4,3,wood);
    };
    if(id!=='ac')b(9,60,65,8,shade);
    switch(id){
    case 'desk':
        table(3,74,33);f(50,47,22,17,wood);
        for(const y of [48,55]){b(52,y,18,6,light);b(58,y+2,6,2,dark);}
        b(31,27,6,9,outline);b(26,34,16,3,outline);
        f(10,4,47,27,'#334859');b(14,8,39,18,'#6ecbce');
        b(17,10,20,13,'#e2f2dd');b(17,10,20,3,'#3f8184');
        for(let j=0;j<3;j++)b(20+j*5,19-j*2,3,3+j*2,'#398363');
        b(40,11,10,3,cream);b(40,16,8,2,cream);
        f(18,37,29,6,'#dfdad0',dark,1);b(49,38,5,4,cream);plant(60,13);
        f(18,58,21,8,wood);f(15,46,27,15,'#457f74');b(18,48,21,3,'#87bfa1');
        break;
    case 'tv':
        table(5,70,43);
        f(11,55,58,9,wood);b(38,57,4,5,dark);b(23,58,6,2,paper);b(52,58,6,2,paper);
        b(19,39,5,8,outline);b(57,39,5,8,outline);
        f(8,5,64,38,'#344756');b(12,9,56,29,sky);
        b(15,12,17,4,cream);b(19,10,7,6,cream);b(52,12,9,9,'#ffd872');
        for(let j=0;j<4;j++)b(12+j*14,24-j%2*5,14,10+j%2*5,'#488589');
        b(12,30,56,8,'#69ad54');b(12,33,56,5,'#fef4ca');b(12,33,13,5,'#ce5139');
        b(27,35,23,1,green);b(54,35,9,1,green);b(63,40,4,1,'#7bda96');
        break;
    case 'phone':
        table(14,52,33);f(21,47,38,15,light);b(36,51,8,3,dark);
        f(22,22,36,20,'#d64630');f(29,24,22,14,'#ffd88b');
        for(let j=0;j<6;j++)b(33+(j%3)*5,27+Math.floor(j/3)*4,3,3,dark);
        f(19,12,42,11,'#ee6641');f(17,16,12,11,'#c44035');f(51,16,12,11,'#c44035');
        b(24,14,31,2,'#ffb477');b(61,27,3,10,outline);b(57,36,7,3,outline);
        break;
    case 'fridge':
        f(20,2,42,64,'#6c9698');f(17,6,40,60,'#d1e8da');
        b(19,8,36,4,'#f6ffe9');b(49,12,6,52,'#9dc8c1');b(18,26,38,3,outline);
        b(23,15,4,8,'#54888a');b(23,33,4,14,'#54888a');
        b(34,34,12,14,paper);b(38,32,5,5,'#e17744');b(36,40,8,2,'#b69c74');
        b(21,60,32,3,'#74999a');break;
    case 'books':
        f(12,5,57,61,wood);f(9,2,62,8,light);
        for(let j=0;j<3;j++){
            const top=10+17*j;
            b(17,top,47,14,'#593a34');
            for(let k=0;k<7;k++){
                const x=19+k*6, h=8+(j+3*k)%7;
                b(x,top+14-h,5,h,['#df6846','#72af9a','#ffca69','#6084ac','#c48791'][(k+j)%5]);
                b(x+1,top+16-h,3,2,cream);
            }
            b(16,top+14,49,3,light);
        }
        break;
    case 'bed':
        f(10,3,60,60,wood);f(13,9,54,52,paper);
        f(18,12,21,13,'#fff8dc','#c09473',1);f(41,12,21,13,'#fff8dc','#c09473',1);
        f(11,25,58,37,'#50969c');b(13,27,54,5,'#aed7c9');
        b(14,32,5,24,'#79b7ab');b(61,32,5,24,'#377980');
        for(const x of [25,38,51]){b(x,40,5,5,'#f4d786');b(x+2,38,1,9,cream);}
        f(9,56,62,10,light);b(13,62,54,2,wood);break;
    case 'sofa':
        f(7,16,66,39,'#c55b3c');b(11,19,58,6,'#f89c5d');b(38,20,3,19,'#9d4337');
        f(7,42,66,21,'#a54c38');f(12,37,56,16,'#ef8550');
        b(14,39,52,4,'#f8ac6a');b(39,39,2,12,'#bb563b');
        for(const x of [3,64]){f(x,32,13,27,'#d76540');b(x+2,34,9,5,'#f99d5d');b(x+4,60,6,6,outline);}
        f(17,24,15,16,'#f8d47a',dark);b(22,27,4,10,paper);break;
    case 'ac':
        b(9,32,65,22,shade);f(6,21,68,27,'#e5efdb');b(9,23,62,4,'#ffffe4');
        b(9,36,62,9,'#9ebcba');b(14,39,52,5,'#395864');b(16,42,48,2,'#729da8');
        b(62,30,6,3,'#499358');b(34,29,12,2,'#78a4a7');break;
    }
    return n;
}

export const anchors=[
    [57,114],[149,114],[241,114],[57,189],[241,189],[57,264],[149,264],[241,264],
    [55,39],[243,39],
];

export function interior(card:Node,tier:number,resident:SpriteFrame,lightMode:'morning'|'day'|'night'='day') {
    const room=part(card,'Interior',163,255,298,310);
    const {b,frame:f,plant}=brushes(room);
    const wall=['#ae9173','#efd397','#dce2b6','#b9d3ca','#d8dfd5','#e0c89e'][tier];
    const trim=['#795746','#944830','#47755e','#3b7d84','#3a5b7c','#654363'][tier];
    const plank=['#ad7e57','#d69a63','#dfac70','#ce905e','#dca168','#cf9265'][tier];
    f(0,0,298,310,wall,outline,4);
    for(let x=8;x<294;x+=13)b(x,6,3,90,'#fff5ce39');
    b(5,5,288,7,trim);b(5,12,288,3,'#78423254');
    b(5,83,288,17,trim);b(5,82,288,4,light);
    f(4,96,290,210,plank,dark,2);
    for(let j=0;j<13;j++){
        const y=98+16*j;
        b(6,y,286,2,'#87503b72');b(6,y+2,286,2,'#fff3c445');
        for(let a=14+j%3*27;a<290;a+=78){
            b(a,y,2,16,'#8a503d7c');
            if(a<249){b(a+6,y+7,17,2,'#77463426');b(a+23,y+10,13,2,'#fff1c734');}
        }
    }
    b(6,98,286,8,'#74443450');b(6,106,6,198,'#74443430');
    const w=tier===0?58:tier<3?90:116, left=149-w/2;
    const night=lightMode==='night', dawn=lightMode==='morning';
    f(left,18,w,59,night?'#283656':dawn?'#f2ac80':sky,dark,4);
    if(night){
        for(let j=0;j<5;j++)b(left+7+j*(w-16)/5,25+j*7%13,2,2,cream);
        b(left+w-24,25,11,12,'#ffe5a0');b(left+w-20,23,9,10,'#283656');
    }else{
        b(left+8,27,26,6,cream);b(left+16,24,9,4,cream);
        b(left+w-25,dawn?33:24,12,12,'#ffdb7c');
    }
    for(let j=0;j<7;j++){
        const x=left+4+j*(w-8)/7, h=11+((j*11+tier*7)%21);
        b(x,73-h,(w-8)/7,h,night?'#485478':['#58828b','#aca98c','#668e8c'][j%3]);
        for(let k=0;k<2;k++)b(x+2,77-h+k*6,3,3,night?'#ffc969':paper);
    }
    b(left+4,64,w-8,8,'#749c50');b(left+4,44,w-8,4,paper);b(147,22,4,51,paper);
    f(left-6,73,w+12,8,light,dark,2);
    if(tier){
        b(left-12,16,w+24,4,dark);
        for(const x of [left-8,left+w-8]){
            b(x,19,16,53,trim);b(x+3,20,4,50,'#fffacc5c');b(x-1,53,18,5,light);
        }
        const rw=tier<3?106:174, x=149-rw/2;
        f(x,145,rw,86,trim,dark,2);f(x+5,150,rw-10,76,trim,'#f3d398',3);
        for(let j=0;j<rw-16;j+=12){b(x+9+j,158,5,4,paper);b(x+9+j,215,5,4,paper);}
        for(let j=0;j<10;j++){b(x-3,148+8*j,3,4,paper);b(x+rw,148+8*j,3,4,paper);}
        plant(left+12,49);
        if(tier>2)plant(left+w-28,49);
        if(tier>3)for(const a of [17,271]){b(a+2,48,6,24,dark);f(a-1,57,12,13,'#ffe687');}
    }else{
        for(let a=14;a<270;a+=62){b(a,28,34,4,'#79503840');b(a+17,32,4,10,'#79503840');}
        for(let j=0;j<10;j++)b(119+j*5,23+j*4,13,6,wood);
        b(30,230,30,3,dark);b(43,233,3,10,dark);b(43,241,20,3,dark);
    }
    if(night){
        b(4,4,290,302,'#20204b42');
        for(let i=0;i<6;i++)b(33+i*12,118+i*10,232-i*24,153-i*18,'#ffbc520b');
    }else for(let j=0;j<(dawn?24:11);j++)b(Math.max(6,left+10-j*3),106+j*4,w-18,4,dawn?'#ffe49364':'#ffefae45');
    b(126,207,46,6,shade);
    const hero=part(room,'Resident',149,185,43,54).addComponent(Sprite);
    hero.sizeMode=Sprite.SizeMode.CUSTOM;hero.spriteFrame=resident;
    return room;
}
