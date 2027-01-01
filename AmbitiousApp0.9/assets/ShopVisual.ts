import { drawDisplay, paintProduct } from './ShopDisplay';
import { _decorator, Component, Graphics, UITransform, view } from 'cc';
import { EDITOR } from 'cc/env';
import { format, levelCapacity, Sku } from './ShopState';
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
        const level=expanded?2:1;
        drawDisplay(box,format,sku as Sku,level,false,levelCapacity[level],quantity,124,81);
        frame(6,81,112,27,ink,cream);
    }
}

export function drawProduct(box: ReturnType<typeof paint>, sku: string, x: number, y: number) {
    paintProduct(box,format,sku,x,y);
}
