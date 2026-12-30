import { _decorator, Component, Graphics, UITransform, view } from 'cc';
import { EDITOR } from 'cc/env';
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
