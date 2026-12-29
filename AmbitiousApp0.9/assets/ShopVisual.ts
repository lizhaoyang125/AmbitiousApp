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

    draw(quantity = this.quantity) {
        this.quantity = quantity;
        if (!this.getComponent(UITransform)) return;
        const box = paint(this.node);
        const green = '#28493a', pine = '#397158', cream = '#fff5d8';
        const ink = '#603d2e', wood = '#b97645', light = '#f0b971';
        const frame = (x:number,y:number,w:number,h:number,edge:string,fill:string,b=2) => {
            box(x,y,w,h,edge);
            box(x+b,y+b,w-2*b,h-2*b,fill);
        };
        const plant = (x:number,y:number) => {
            box(x+2,y+23,24,4,'#caa066');
            box(x+4,y+11,20,14,ink);
            box(x+6,y+13,16,10,'#ce6341');
            box(x+3,y+11,22,4,'#f59763');
            box(x,y+2,28,7,green);
            box(x+4,y-6,20,11,pine);
            box(x+9,y-11,9,20,'#559453');
            box(x+2,y-4,7,7,'#8db65d');
            box(x+17,y+1,8,7,'#afd477');
        };
        if (this.part==='room') {
            box(0,0,360,780,green);
            box(6,151,348,623,cream);
            for(let row=0;row<16;row++) for(let col=0;col<10;col++) {
                box(10+col*34,222+row*34,33,33,(row+col)%2?'#efdbac':'#f7e6bd');
            }
            box(10,222,340,7,'#d7af74');
            box(10,765,340,9,wood);
            for (const x of [10,250]) {
                frame(x,160,100,63,ink,light);
                frame(x+5,165,90,51,ink,'#a6d6cf');
                for(let i=0;i<3;i++)box(x+14+i*6,186-i*6,6,7,'#e1f5d9');
                box(x+48,166,4,49,ink);
                box(x+5,198,90,3,ink);
            }
            frame(110,160,140,63,ink,'#e5a864');
            frame(119,174,122,37,green,pine);
            plant(16,219); plant(315,219);
            // Shop sign and scalloped awning.
            frame(6,83,348,51,ink,cream,3);
            box(9,128,342,5,'#e1bf81');
            for(let i=0;i<12;i++){
                const x=6+i*29;
                box(x,134,29,26,i%2?cream:'#e16a40');
                box(x+2,160,25,5,i%2?'#e9cca1':'#ae4729');
                box(x+5,165,19,3,i%2?'#e9cca1':'#ae4729');
            }
            for(const x of [26,290]){
                box(x,104,44,3,'#c38954');box(x+7,110,30,2,'#c38954');
            }
            box(105,17,1,48,'#5e8168');box(197,17,1,48,'#5e8168');
            frame(297,17,44,45,'#91ac84',pine);
            box(310,31,6,17,cream);box(322,31,6,17,cream);
            return;
        }
        if(this.part==='entry'){
            frame(0,0,110,52,ink,'#ce623b');
            frame(4,4,102,44,cream,'#ce623b',1);
            for(let i=0;i<3;i++)box(50+i*3,10-i*3,11-i*6,3,cream);
            box(52,13,6,5,cream);
            frame(0,52,110,13,ink,wood);
            box(6,55,98,3,light);
            return;
        }
        if(this.part==='counter'){
            box(4,40,120,53,'#c59c65');
            frame(2,37,120,51,ink,wood,3);
            frame(10,55,104,25,ink,light);
            frame(0,31,124,20,ink,'#f9d18d',3);
            frame(67,23,43,18,green,'#81a993');
            frame(70,2,37,26,green,'#cae5c5',3);
            box(76,8,25,10,pine);box(90,11,8,3,cream);
            for(let i=0;i<4;i++)box(72+i*9,31,6,4,cream);
            plant(9,13);
            return;
        }
        const sku=this.part;
        if(['cola','chips','water','bread'].indexOf(sku)<0)return;
        box(5,8,122,110,'#c99c64');
        frame(0,0,124,113,ink,wood,3);
        frame(6,5,112,75,ink,'#75472d');
        for(let row=0;row<2;row++){
            const y=9+row*35;
            box(3,y+27,118,6,light);
            box(3,y+33,118,2,ink);
            for(let i=0;i<3;i++){
                if (row * 3 + i >= quantity) break;
                const x=17+i*35;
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
        }
        frame(6,81,112,27,ink,cream);
    }
}
