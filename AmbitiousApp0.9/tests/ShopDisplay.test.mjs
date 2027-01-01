import test from 'node:test';
import assert from 'node:assert/strict';
import {displayName, drawDisplay} from '../assets/ShopDisplay.ts';
import {ShopState, stockAt, selectCatalog, skus, levelCapacity} from '../assets/ShopState.ts';
import {defaultLayout, footprint, grid, fixture, plan} from '../assets/ShopLayout.ts';

test('fixture styles follow the catalog and current SKU',()=>{
    const names=slot=>skus.map(k=>displayName(slot,k));
    assert.deepEqual(names(0),Array(4).fill('木货架'));
    assert.deepEqual(names(1),['挂衣架','叠装台','挂衣架','叠装台']);
    assert.deepEqual(names(2),Array(4).fill('玻璃展柜'));
    assert.deepEqual(names(3),['普通货架','蔬果架','普通货架','普通货架']);
});

test('every quantity changes the display, with all pixels inside rotated and upgraded fixtures',()=>{
    const cell=grid(defaultLayout()).cell;
    for(let slot=0;slot<4;slot++)for(const sku of skus)for(const level of [1,2,3])for(const rotated of [false,true]){
        const size=footprint({...fixture(sku),level,rotated});
        const w=cell*size.w*(level===1?0.87:0.97)-3,h=cell*size.h*.97-4-(w<90?34:23);
        let last=0;
        const max=levelCapacity[level];
        for(let count=0;count<=max;count++){
            let pixels=0;
            drawDisplay((x,y,width,height,color)=>{
                assert.ok(width>0 && height>0 && x>=0 && y>=0 && x+width<=w+1e-6 && y+height<=h+1e-6,
                    [slot,sku,level,rotated,count,x,y,width,height,w,h].join('/'));
                assert.match(color,/^#[0-9a-f]{6}([0-9a-f]{2})?$/i);
                pixels++;
            },slot,sku,level,rotated,max,count,w,h);
            assert.ok(pixels>last);
            last=pixels;
        }
    }
});

test('apple bins show each sale, empty, refill, return to packaged goods and survive reload',()=>{
    selectCatalog(3);
    try{
        let s=new ShopState();
        const layout=defaultLayout();
        const q=s.rackChange(layout,3,'chips');
        assert.equal(q.after,6);
        assert.equal(layout.fixtures[3].kind,'bread');
        assert.ok(s.changeRack(layout,3,'chips'));
        assert.deepEqual(s.layout,q.next);
        const count=()=>stockAt(s.layout,3,s.stock.chips.shelf);
        for(let i=6;i>0;i--){
            assert.equal(count(),i);
            s.serve('chips');
        }
        assert.equal(count(),0);
        assert.equal(stockAt(s.layout,1,s.stock.chips.shelf),6);
        assert.ok(s.restock('chips',3));
        assert.equal(count(),3);
        s=ShopState.restore(JSON.parse(JSON.stringify(s.snapshot())));
        assert.equal(count(),3);
        s.closeDay();s.nextDay();
        const back=s.rackChange(s.layout,3,'bread');
        assert.equal(back.before,3);
        assert.equal(back.returning,3);
        assert.ok(s.changeRack(s.layout,3,'bread'));
        assert.equal(displayName(3,s.layout.fixtures[3].kind),'普通货架');
        plan(s.layout);
    }finally{selectCatalog(0);}
});

test('switching hanging to folded preserves shape, price paid, orientation and shared inventory',()=>{
    selectCatalog(1);
    try{
        const s=new ShopState();
        const layout=defaultLayout();
        const f=layout.fixtures[0];
        f.level=2;f.rotated=true;
        layout.fixtures[2].y=4;
        plan(layout);
        assert.ok(s.applyLayout(layout,30));
        const cash=s.cash;
        const q=s.rackChange(s.layout,0,'chips');
        assert.equal(q.after,8);
        assert.ok(s.changeRack(s.layout,0,'chips'));
        const saved=ShopState.restore(JSON.parse(JSON.stringify(s.snapshot())));
        assert.deepEqual(saved.layout.fixtures[0],{...f,kind:'chips'});
        assert.equal(saved.cash,cash);
        assert.equal(saved.stock.chips.shelf,14);
        assert.equal(stockAt(saved.layout,0,14),q.after);
        assert.equal(stockAt(saved.layout,1,14),6);
        assert.equal(displayName(1,saved.layout.fixtures[0].kind),'叠装台');
    }finally{selectCatalog(0);}
});
