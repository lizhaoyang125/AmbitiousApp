import { _decorator, Component, Graphics, UITransform, view } from 'cc';
import { EDITOR } from 'cc/env';
import { format } from './ShopState';
import { paint } from './ShopUI';
const { ccclass, property, executeInEditMode, requireComponent } = _decorator;

// Each fixture is an independent node. Geometry uses a
// top-left 360 x 780 grid, with three design units per pixel.
@ccclass('ShopVisual')
@executeInEditMode
@requireComponent(Graphics)
export class ShopVisual extends Component {
    @property
    part = '';
    private quantity = 6;
    private expanded = false;

    onEnable() {
        this.draw();
        if (this.part === 'room' && !EDITOR) {
            this.fitRoom();
            view.on('canvas-resize', this.fitRoom, this);
        }
    }

    onDisable() {
        if (this.part === 'room' && !EDITOR) {
            view.off('canvas-resize', this.fitRoom, this);
        }
    }

    private fitRoom() {
        const size = view.getVisibleSize();
        const room = this.getComponent(UITransform);
        const scale = Math.min(size.width / room.width, size.height / room.height);
        if (scale > 0) this.node.setScale(scale, scale, 1);
    }

    draw(quantity = this.quantity, expanded = this.expanded) {
        this.quantity = quantity;
        this.expanded = expanded;
        if (!this.getComponent(UITransform)) return;
        const box = paint(this.node);
        const green = '#28493a', pine = '#397158', cream = '#fff5d8';
        const ink = '#603d2e', wood = '#b97645', light = '#f0b971';
        const frame = (x:number,y:number,w:number,h:number,edge:string,fill:string,b=2) => {
            box(x,y,w,h,edge);
            box(x+b,y+b,w-2*b,h-2*b,fill);
        };
        if (this.part==='room') {
            box(0,0,360,780,green);
            box(6,151,348,623,cream);
            box(10,222,340,543,'#fff1cc');
            box(10,765,340,9,wood);
            frame(110,160,140,63,ink,'#e5a864');
            frame(119,174,122,37,green,pine);
            // Shop sign and scalloped awning.
            frame(6,83,348,51,ink,cream,3);
            box(9,128,342,5,'#e1bf81');
            for(let i=0;i<12;i++){
                const x=6+i*29;
                box(x,134,29,26,i%2?cream:'#e16a40');
                box(x+2,160,25,5,i%2?'#e9cca1':'#ae4729');
                box(x+5,165,19,3,i%2?'#e9cca1':'#ae4729');
            }
            box(26,104,44,3,'#c38954');box(33,110,30,2,'#c38954');
            frame(290,95,44,26,'#c38954','#f7dfad',1);
            box(105,17,1,48,'#5e8168');box(197,17,1,48,'#5e8168');
            return;
        }
        if(this.part==='entry'){
            box(17,17,76,31,'#a84228');
            frame(0,52,110,13,ink,wood);
            box(6,55,98,3,light);
            return;
        }
        if(this.part==='counter'){
            frame(17,55,90,26,ink,cream);
            frame(67,23,43,18,green,'#81a993');
            frame(70,2,37,26,green,'#cae5c5',3);
            box(76,8,25,10,pine);box(90,11,8,3,cream);
            for(let i=0;i<4;i++)box(72+i*9,31,6,4,cream);
            return;
        }
        const sku=this.part;
        if(['cola','chips','water','bread'].indexOf(sku)<0)return;
        box(4,6,122,111,'#71382e59');
        frame(0,0,124,113,ink,expanded ? '#659589' : wood,3);
        box(3,3,118,3,'#ffd792');
        frame(6,5,112,75,ink,'#75472d');
        box(8,7,108,4,'#58342c');
        const columns = expanded ? 4 : 3;
        for (let i=0;i<columns;i++) box(expanded ? 20+i*27 : 31+i*32,11,2,66,'#653a2f');
        for(let row=0;row<2;row++){
            const y=9+row*35;
            box(3,y+27,118,6,light);
            box(3,y+27,118,2,'#ffe2aa');
            box(3,y+33,118,2,ink);
            for(let i=0;i<columns;i++){
                if (row * columns + i >= quantity) break;
                const x=expanded ? 11+i*27 : 17+i*35;
                drawProduct(box,sku,x,y);
            }
        }
        frame(6,81,112,27,ink,cream);
    }
}

export function drawProduct(box: ReturnType<typeof paint>, sku: string, x: number, y: number) {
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
