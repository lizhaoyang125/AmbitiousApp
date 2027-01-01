import type { Sku } from './ShopState';

type Box = (x:number,y:number,w:number,h:number,color:string)=>void;

// A display follows the current catalog and merchandise, never the original fixture ID.
export function displayName(slot:number,sku:Sku){
    if(slot===1)return sku==='cola' || sku==='water'?'挂衣架':'叠装台';
    if(slot===2)return '玻璃展柜';
    if(slot===3)return sku==='chips'?'蔬果架':'普通货架';
    return '木货架';
}

export function paintProduct(box:Box,format:number,sku: string, x: number, y: number) {
    const cream = "#fff5d8";
    const pixel = (dx:number, dy:number, w:number, h:number, c:string) => box(x+dx,y+dy,w,h,c);
    const navy = '#23384c', blue = '#63cfe3', pink = '#f091ac';
    if (format === 1) {
        if (sku === 'cola') {
            pixel(0,7,20,7,cream); pixel(4,5,12,20,cream); pixel(8,5,4,3,'#dfa751');
            pixel(5,16,10,3,'#df6157');
        } else if (sku === 'chips') {
            pixel(3,4,14,9,'#5285b7'); pixel(3,12,6,14,'#5182b0'); pixel(11,12,6,14,'#436892');
            pixel(3,5,14,2,navy); pixel(9,5,2,2,cream);
        } else if (sku === 'water') {
            pixel(5,4,10,11,pink); pixel(8,4,4,4,cream);
            for(let i=0;i<4;i++) pixel(4-i,13+i*3,12+i*2,3,pink);
            pixel(5,12,10,2,'#b53558');
        } else {
            pixel(3,9,12,11,'#eb7f43'); pixel(5,7,8,3,'#ffd089'); pixel(2,18,18,4,'#ffc458'); pixel(9,11,4,4,cream);
        }
        return;
    }
    if (format === 2) {
        if (sku === 'chips') {
            pixel(3,5,14,3,cream); pixel(1,8,3,11,cream); pixel(16,8,3,11,cream);
            for (const a of [1,14]) { pixel(a,15,5,9,navy); pixel(a,16,4,6,blue); }
        } else if (sku === 'bread') {
            pixel(0,10,20,14,navy); pixel(4,6,9,5,navy); pixel(1,11,18,4,'#bdcbd6');
            pixel(6,12,10,10,navy); pixel(8,14,6,6,blue); pixel(9,15,2,2,cream);
        } else {
            const a = sku === 'cola' ? 4 : 0;
            pixel(a,3,20-a*2,23,navy); pixel(a+2,5,16-a*2,17,blue);
            pixel(a+2,15,16-a*2,7,'#6082db'); pixel(a+3,6,3,6,cream); pixel(9,23,3,2,cream);
        }
        return;
    }
    if (format === 3 && sku !== 'bread') {
        if (sku === 'chips') {
            pixel(2,12,16,10,'#d94436'); pixel(4,10,12,15,'#f15533');
            pixel(9,6,2,6,navy); pixel(11,5,6,4,'#85bf4a'); pixel(5,13,3,4,cream);
        } else if (sku === 'water') {
            pixel(4,6,12,9,'#69c9ad'); pixel(2,13,16,13,'#60c9ac');
            pixel(10,3,6,4,'#fdab38'); pixel(6,8,4,5,navy); pixel(5,16,10,7,cream);
        } else {
            pixel(4,7,13,19,cream); pixel(5,4,10,4,'#7bbde8'); pixel(4,14,13,8,'#578bce'); pixel(8,15,5,5,cream);
        }
        return;
    }
    if(sku==='chips'){
        box(x,y+3,21,24,'#f09c25');
        box(x-1,y+2,23,3,'#ffd464');box(x-1,y+24,23,3,'#fbd05a');
        box(x+2,y+8,17,11,'#bc4426');box(x+7,y+10,8,7,cream);
    }else if(sku==='bread'){
        box(x-2,y+12,25,15,'#ad5a29');box(x+1,y+8,19,17,'#e79547');
        box(x+3,y+7,15,6,'#f5c16b');
        for(let j=0;j<3;j++)box(x+3+j*6,y+11,3,6,cream);
    }else{
        const water=sku==='water';
        const accent=water?'#297cac':'#d94930';
        box(x+6,y+2,8,8,water?'#bcf2ed':'#462a21');
        box(x+5,y+1,10,4,accent);
        box(x+2,y+8,16,19,water?'#8bccdf':'#412620');
        box(x+2,y+13,16,9,accent);box(x+6,y+16,8,3,cream);
        box(x+4,y+9,3,4,'#fff4c6');
    }
}

const dark='#583927',birch='#f9cc91',metal='#28465e',ice='#efffff';
const dyes=['#fff3ce','#e66d62','#73bdaf','#f2ad4a','#b299d1','#ef879d'];

// Draw a single saleable unit in its bay. The folded jeans are a single pair.
function merchandise(b:Box,slot:number,sku:Sku,i:number){
    if(slot===1 && sku==='chips'){
        const denim=['#345583','#4e89b1','#324367'][i%3];
        b(0,6,20,18,'#233751');b(1,6,18,15,denim);
        b(1,7,18,2,'#94c7da');b(13,7,5,4,'#e9ad67');
        b(4,11,7,6,'#203c6355');b(5,16,5,1,'#9cc4d9');
        b(1,21,18,2,'#7096b9');b(2,24,16,2,denim);
        return;
    }
    if(slot===1){
        const color=dyes[(i+(sku==='water'?5:sku==='bread'?3:0))%dyes.length];
        const accent=['#bf5434','#ffde96','#28514e','#a74733','#633861','#a63756'][i%dyes.length];
        if(sku==='bread'){
            b(2,11,14,10,color);b(5,8,9,4,color);b(7,7,4,2,accent);
            b(4,12,2,6,'#ffffff88');b(9,12,4,4,accent);
            b(1,19,19,4,accent);b(13,21,7,2,color);
        }else if(sku==='cola'){
            b(0,7,20,8,color);b(3,5,14,6,color);b(4,10,12,15,color);
            b(7,5,6,3,accent);b(5,16,10,3,accent);b(4,23,12,2,'#77342445');
        }else{
            b(4,5,12,9,color);b(8,5,4,3,'#633653');
            for(let j=0;j<4;j++)b(4-j,13+j*3,12+j*2,3,color);
            b(4,12,12,2,accent);b(2,23,16,2,accent);
        }
        return;
    }
    if(slot===2 && sku==='chips'){
        b(3,3,14,4,metal);b(1,6,4,13,metal);b(15,6,4,13,metal);
        for(const x of [0,13]){
            b(x,14,7,11,metal);b(x+2,15,3,7,'#41b3c4');
        }
        return;
    }
    paintProduct(b,slot,sku,0,0);
}

// The gameplay floor, decoration view and swap preview share this pixel drawing.
// Coordinates cover only the display; the interactive labels sit below it.
export function drawDisplay(b:Box,slot:number,sku:Sku,level:number,rotated:boolean,
                            capacity:number,count:number,w:number,h:number){
    const style=displayName(slot,sku);
    const rail=style==='挂衣架',table=style==='叠装台',glass=style==='玻璃展柜',fruit=style==='蔬果架';
    const trim=level===3?'#ffd257':level===2?'#70d6ae':glass?'#8ae4f9':birch;
    const edge=glass?metal:slot===1?'#65384b':dark;
    const cols=rail?(rotated?3:capacity===8?4:6):rotated?(capacity===12?3:2):capacity===6?3:4;
    const rows=Math.ceil(capacity/cols);
    const y0=fruit?8:table?6:5;
    const bayH=(h-y0-3)/rows;
    if(rail){
        // Open-sided brass garment stand with weighted feet and crossbars.
        for(const x of [3,w-8]){
            b(x,1,5,h-2,edge);b(x+1,2,2,h-4,trim);
            b(x-3,h-5,11,5,edge);b(x-2,h-5,9,2,trim);
        }
        b(8,h-4,w-16,3,edge);
    }else if(fruit){
        // Sloped orchard bin: the lip and each lower tier widen towards the shopper.
        b(8,4,w-16,h-4,dark);b(10,5,w-20,5,'#478055');
        for(let j=0;j<7;j++){
            const x=w/2-23+7*j;
            b(x,2+(j%2)*2,7,5,'#366139');b(x+2,j%2?3:0,5,5,j%2?'#7baa40':'#bad553');
        }
    }else{
        b(0,table?4:0,w,table?h-4:h,edge);
        const panel=glass?'#b9e5ec':table?'#cb8559':slot===3?'#49796b':'#79452a';
        b(3,y0-2,w-6,h-y0-1,panel);
        b(2,y0-4,w-4,3,trim);
        if(glass)b(5,4,w-10,2,ice);
        if(table)b(6,0,w-12,3,'#8a5240');
    }
    for(let row=0;row<rows;row++){
        const y=y0+row*bayH,bottom=y+bayH;
        const pad=fruit?Math.round(8*(rows-row-1)/rows):rail?7:4;
        const bayW=(w-2*pad)/cols;
        if(rail){
            b(1,y-3,w-2,5,edge);b(2,y-3,w-4,2,trim);
        }else if(fruit){
            b(pad,y,w-2*pad,bayH+2,dark);b(pad+3,y+1,w-2*pad-6,bayH-3,'#ac6a3d');
            for(let j=1;j<4;j++)b(pad+3,y+j*(bayH-3)/4,w-2*pad-6,1,'#7b462f');
        }else if(table){
            b(3,y,w-6,bayH-2,'#ffdfae');b(4,y+2,w-8,2,'#fff0cb');
            b(3,bottom-4,w-6,4,'#995039');
        }else if(glass){
            b(3,y+1,w-6,bayH-3,'#dff9fa');b(3,y+1,w-6,3,'#92ccdf');
        }
        for(let c=0;c<cols;c++){
            const i=row*cols+c;
            if(i>=capacity)break;
            const x=pad+c*bayW,mid=x+bayW/2;
            if(fruit){
                b(x,y,3,bayH-2,dark);b(x+1,y,2,bayH-3,birch);
                b(x+bayW*.18,bottom-9,bayW*.64,4,'#6b3829');
            }else if(rail){
                b(mid-2,y,4,5,edge);
                for(let k=0;k<3;k++)b(mid-2-k*2,y+4+k,4+4*k,2,edge);
            }else if(glass){
                b(x+3,bottom-7,bayW-6,5,'#669ab7');
                b(x+3,bottom-8,bayW-6,3,ice);
            }else if(!table && c)b(x,y,1,bayH-3,dark);
            if(i>=count)continue;
            const scaleX=Math.min(1.2,(bayW-(rail?1:3))/(slot===0 || slot===3?25:20));
            const scaleY=Math.min(1.5,(bayH-(rail?6:glass?7:4))/(fruit || table?22:26));
            const sx=Math.min(scaleX,scaleY*(glass?1.42:1.3)),sy=Math.min(scaleY,sx*(rail?1.9:1.2));
            const top=rail?y+6-5*sy:bottom-(glass?6:3)-(fruit || table?26:27)*sy;
            merchandise((a,d,u,v,color)=>b(mid+(a-10)*sx,top+d*sy,u*sx,v*sy,color),slot,sku,i);
        }
        if(rail)continue;
        b(pad,bottom-3,w-pad*2,4,edge);
        b(pad,bottom-4,w-pad*2,2,trim);
        if(slot===3 && !fruit)for(let i=0;i<cols;i++)b(pad+(i+.5)*bayW-4,bottom-4,8,3,'#ffe05e');
        if(fruit){
            b(pad+2,bottom-4,w-2*pad-4,3,'#eda75b');
            b(w/2-6,bottom-4,12,3,'#ffefc4');
        }
    }
    if(glass){
        // Translucent glass plane and two stepped glints.
        b(3,5,w-6,h-8,'#65cbee22');
        for(const x of [6,w-18])for(let j=0;j<5;j++)b(x+2*j,15-2*j,4,3,'#ffffffbc');
        b(2,5,2,h-8,'#83cbdb');b(w-4,5,2,h-8,ice);
        b(2,h-4,w-4,2,trim);
    }
}
