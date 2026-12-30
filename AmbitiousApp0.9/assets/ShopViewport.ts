import { Canvas, EventTouch, instantiate, Label, Mask, Node, UITransform, Vec3 } from 'cc';
import { format, shops } from './ShopState';
import { area, sizes, Fixture, footprint, grid, Layout, panLimit, Point } from './ShopLayout';
import { button, caption, green, paint, part, place } from './ShopUI';

export function contains(f: Fixture, p: Point) {
    const { w, h } = footprint(f);
    return !f.stored && p.x >= f.x && p.x < f.x + w && p.y >= f.y && p.y < f.y + h;
}

// Panning moves only the floor. Routing, saves and fixture positions stay in shop coordinates.
export class ShopViewport {
    readonly world: Node;
    readonly touch: Node;
    private mask: Mask;
    private bars: Node;
    private limit: Point;
    private offset = { x: 0, y: 0 };
    private root: Node;

    constructor(root: Node, parent: Node) {
        this.root = root;
        const frame = part(parent, 'FloorViewport', 180, 445, 336, 418);
        this.mask = frame.addComponent(Mask);
        this.world = part(frame, 'World', 168, 154, 360, 780);
        this.bars = part(parent, 'Scrollbars', 180, 445, 336, 418);
        this.touch = part(parent, 'Move', 180, 445, 336, 418);
    }

    configure(size: number) {
        this.limit = panLimit(size);
        this.mask.enabled = this.bars.active = size > 0;
        this.center();
    }

    get position() { return { ...this.offset }; }
    center() { this.move(0, 0); }
    pan(dx: number, dy: number) { this.move(this.offset.x + dx, this.offset.y + dy); }

    private move(x: number, y: number) {
        const { x: mx, y: my } = this.limit;
        x = Math.round(Math.max(-mx, Math.min(mx, x)));
        y = Math.round(Math.max(-my, Math.min(my, y)));
        this.offset = { x, y };
        place(this.world, 168 + x, 154 + y);
        if (!mx && !my) return;
        const box = paint(this.bars);
        const w = 328 + mx * 2, h = 410 + my * 2;
        box(4, 414, 328, 4, '#fff5d8');
        box(332, 4, 4, 410, '#fff5d8');
        box(4 + (mx-x)*328/w, 414, 328*328/w, 4, green);
        box(332, 4 + (my-y)*410/h, 4, 410*410/h, green);
    }

    local(event: EventTouch) {
        const p = event.getLocation();
        const camera = this.root.parent.getComponent(Canvas).cameraComponent;
        const world = camera.screenToWorld(new Vec3(p.x, p.y, 0));
        const v = this.root.getComponent(UITransform).convertToNodeSpaceAR(world);
        return { x: v.x / 3 + 180, y: 390 - v.y / 3 };
    }

    tile(layout: Layout, p: Point) {
        return grid(layout).point({ x: p.x - this.offset.x, y: p.y - this.offset.y });
    }

    focus(layout: Layout, f: Fixture) {
        const { w, h } = footprint(f);
        const p = grid(layout).center(f.x + (w-1)/2, f.y + (h-1)/2);
        this.move(180 - p.x, 445 - p.y);
    }

    private overview = false;
    get isOverview() { return this.overview; }

    // Shared between the decoration preview and the live store, below all fixtures.
    flooring(editor = false) {
        const surface = part(this.world, 'Finish', 180, 390, 360, 780);
        const maple = instantiate(this.root.getChildByName('Interior').getChildByName('MapleFloor'));
        this.world.addChild(maple);
        place(maple, 180, 445);
        let previous = '';
        return (layout: Layout) => {
            const level = layout.flooring ?? 0;
            const key = [format, layout.size, level, this.overview].join('/');
            if (previous === key) return;
            previous = key;
            const { left, top, width, height, cell } = grid(layout);
            const box = paint(surface);
            const w = width * cell, h = height * cell;
            maple.active = level === 1;
            if (maple.active) {
                box(left, top, w, h, '#ffedc8');
                maple.getComponent(UITransform).setContentSize(w*3/maple.scale.x, h*3/maple.scale.y);
                return;
            }
            const pad = editor || this.overview ? 0 : 5;
            const tiled = level === 2;
            const cool = format === 2;
            box(left-pad, top-pad, w+pad*2, h+pad*2, tiled ? (cool ? '#98b9c6' : '#c0bda1') : '#c5c1b6');
            for (let x = 0; x < width; x++) for (let y = 0; y < height; y++) {
                const a = left + cell*x, b = top + cell*y;
                if (tiled) {
                    const even = (x+y)%2 === 0;
                    box(a,b,cell-1,cell-1,cool ? even ? '#dcecf0' : '#cfe3eb' : even ? '#fff2d7' : '#e6edcf');
                    box(a,b,cell-1,1,'#ffffff');
                } else {
                    // Stable flecks in poured concrete; no grout or planks.
                    const seed = (x*179 + y*313 + x*y*73) % 997;
                    box(a+3+seed%32,b+4+(seed*13)%30,3,2,'#aba89f');
                    box(a+4+(seed*7)%32,b+5+(seed*29)%32,2,2,'#dedbd1');
                }
            }
        };
    }

    gameplay(tap: (i: number) => void) {
        const interior = this.root.getChildByName('Interior');
        const street = part(this.root, 'Street', 180, 390, 360, 780);
        street.setSiblingIndex(interior.getSiblingIndex() + 1);
        const drawStreet = streetscape(street, interior);
        const drawFloor = this.flooring();
        const markers = ['后仓', '入口'].map((name, i) => {
            const n = part(this.world, 'Door' + i, 0, 0, 39, 25);
            paint(n)(0, 0, 39, 25, '#f8e3b8');
            caption(n, 'Label', 19.5, 12, 37, 12, name);
            return n;
        });
        let layout: Layout;
        const toggle = button(this.root, 'Zoom', 301, 194, 90, '看细节', () => show(!this.overview), 'quiet');
        const show = (overview: boolean) => {
            this.overview = overview;
            const { width, height, cell, center } = grid(layout);
            drawFloor(layout);
            interior.getChildByName('MapleFloor').active = layout.flooring === 1;
            const scale = overview ? [236, 266, 293, 330][layout.size] / (cell * width) : 1;
            toggle.getChildByName('Title').getComponent(Label).string = overview ? '看细节' : '回全景';
            this.configure(layout.size);
            this.world.setScale(scale, scale, 1);
            street.active = overview;
            this.bars.active = this.mask.enabled = this.touch.active = !overview && layout.size > 0;
            this.root.getChildByName('Entrance').active = !overview;
            interior.getChildByName('EntryMat').active = !overview;
            if (overview) {
                const w = width*cell*scale, h = height*cell*scale;
                const top = 260;
                drawStreet(layout.size, w, h, top);
                place(this.world, 168, top + h/2 - 236 - 55*scale);
            }
            markers.forEach((n, i) => {
                n.active = !overview && layout.size > 0;
                const p = center(width/2 - 1, i ? height - 1 : 0);
                place(n, p.x, p.y);
            });
        };
        let start: Point, last: Point, moved = false;
        this.touch.on(Node.EventType.TOUCH_START, (event: EventTouch) => {
            start = last = this.local(event);
            moved = false;
        });
        this.touch.on(Node.EventType.TOUCH_MOVE, (event: EventTouch) => {
            const p = this.local(event);
            if (!moved && Math.hypot(p.x-start.x, p.y-start.y) < 6) return;
            moved = true;
            this.pan(p.x-last.x, p.y-last.y);
            last = p;
        });
        this.touch.on(Node.EventType.TOUCH_END, (event: EventTouch) => {
            const p = this.local(event);
            if (moved || Math.hypot(p.x-start.x, p.y-start.y) >= 6) return;
            const tile = this.tile(layout, p);
            const i = layout.fixtures.findIndex(f => contains(f, tile));
            if (i >= 0) tap(i);
        });
        return (next: Layout) => {
            layout = next;
            show(true);
        };
    }
}

// The street is painted outside the scaled floor so the pavement and trees keep a stable size.
function streetscape(scene: Node, interior: Node) {
    const copy = (name: string, scale: number) => {
        const node = instantiate(interior.getChildByName(name));
        scene.addChild(node);
        node.active = true;
        node.setScale(node.scale.x * scale, node.scale.y * scale, 1);
        return node;
    };
    const trees = [copy('WestTree', .88), copy('EastTree', .88)];
    const flowers = [copy('SillFlowers', .85), copy('SillFlowers', .85)];
    const pots = [copy('EntryFern', .55), copy('EntryFern', .55)];
    const windows = [copy('WestWindow', .62), copy('EastWindow', .62)];
    const sign = caption(scene, 'Size', 180, 239, 112, 14, '', '#fff5d8');
    const entry = caption(scene, 'Entry', 180, 0, 60, 12, '入 口', '#fff5d8');
    return (size: number, w: number, h: number, top: number) => {
        const b = paint(scene);
        const left = 180-w/2, right = 180+w/2, end = top+h;
        const door = 180 - w/sizes[size].width/2;
        const theme = shops[format].color;
        const ink = format === 2 ? '#263f57' : '#613e32';
        const trim = format ? theme : '#ae623e', sun = format === 2 ? '#adf1fe' : '#ffd28b';
        const frame = (x: number, y: number, width: number, height: number, edge: string, fill: string) => {
            b(x,y,width,height,edge);
            b(x+2,y+2,width-4,height-4,fill);
        };
        if (format) for (let i=0;i<12;i+=2) {
            const x=6+i*29;
            b(x,134,29,26,theme);
            b(x+2,160,25,5,ink);
            b(x+5,165,19,3,ink);
        }
        b(6,168,348,544,'#a79780');
        for (let j=0; j<20; j++) for (let i=0; i<12; i++) {
            const x = 6 + i*29, y = 168+j*24;
            b(x,y,28,23,(i+3*j)%5 ? '#e3d3ae' : '#d9c7a7');
            b(x,y,28,2,'#f5e8c8');
        }
        b(6,168,348,47,'#b8a48a');
        b(6,168,348,5,'#967861');
        frame(110,171,140,42,ink,'#397158');
        b(114,174,132,2,'#7bad73');
        // Raised brick perimeter and inset wooden floor.
        b(left-4,top-30,w+17,h+74,'#644a4060');
        frame(left-8,top-38,w+16,h+73,ink,trim);
        b(left-5,top-35,w+10,6,sun);
        b(left-5,top-28,w+10,23,['#d38753','#dd9daf','#6aa4c1','#e89b50'][format]);
        for(let x=left+8;x<right-8;x+=19) b(x,top-26,2,19,trim);
        b(left-5,top-4,w+10,h+8,ink);
        b(left,top,w,h,'#ffedc8');
        b(left-6,top-3,3,h+6,sun);
        b(right+3,top-3,3,h+6,sun);
        frame(118,top-34,124,28,ink,theme);
        sign.string = sizes[size].name + '店  ·  ' + area(size) + '㎡';
        for (let i=0;i<2;i++) {
            const x = i ? right : left;
            const dir = i ? -1 : 1;
            place(windows[i], x+dir*30, top-19);
            const a = i ? door+33 : left-5, z = i ? right+5 : door-33;
            frame(a,end+3,z-a,29,ink,'#76b9be');
            b(a+2,end+6,z-a-4,5,'#b1e0d8');
            b(a+2,end+25,z-a-4,5,sun);
            for(let k=a+17;k<z-6;k+=22) {
                b(k,end+5,3,20,ink);
                b(k-5,end+12,3,5,'#dff4e2');
                b(k-8,end+17,3,4,'#dff4e2');
            }
            place(flowers[i], x+dir*18,end+24);
            place(pots[i], door+dir*45,end+23);
            trees[i].active = size < 2;
            if (size < 2) {
                const tx = i ? 360-left/2 : left/2;
                const ty = 356;
                const scale = size ? .75 : 1;
                trees[i].setScale(.88*scale,.88*scale,1);
                frame(tx-16,ty+16,32,19,'#948370','#71894d');
                place(trees[i],tx,ty);
            }
        }
        frame(door-33,end,66,35,ink,format ? theme : '#d15b36');
        b(door-29,end+4,58,2,sun);
        b(door-29,end+29,58,2,sun);
        place(entry.node,door,end+17);
        // Curb, asphalt and a zebra crossing opposite the entrance.
        b(6,643,348,68,'#4c5861');
        b(6,646,348,5,'#37434c');
        for(let x=6;x<354;x+=29) b(x,637,28,7,'#fff0ca');
        for(let x=9;x<340;x+=38) b(x,653,22,3,'#efbb64');
        for(let y=660;y<709;y+=10) b(door-30,y,60,6,'#e5e3cd');
        for(const x of [93,247]) {
            frame(x,632,19,8,'#796b5e','#514f48');
            for(let i=0;i<4;i++) b(x+3+i*4,634,1,4,'#b3a58b');
        }
    };
}

