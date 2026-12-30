import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ShopState } from '../assets/ShopState.ts';
import { copyLayout, starterLayout, quote, commitLayout, area, resetLayout } from '../assets/ShopLayout.ts';
import { ShopHours, closing } from '../assets/ShopHours.ts';

test('floor previews are free, upgrading in stages costs the same as direct purchase', () => {
    for (let size=0;size<4;size++) {
        const shop=new ShopState(1000,1,{size,mode:'rent'});
        const layout=starterLayout(size);
        assert.ok(shop.applyLayout(layout,0));
        assert.equal(shop.attraction,0);
        const draft=copyLayout(shop.layout);
        draft.flooring=2;
        assert.equal(quote(shop,draft).cost,area(size)*8);
        assert.equal(shop.cash,1000);
        draft.flooring=1;
        commitLayout(shop,draft);
        assert.equal(shop.attraction,10);
        assert.equal(shop.cash,1000-area(size)*4);
        draft.flooring=2;
        assert.equal(quote(shop,draft).cost,area(size)*4);
        commitLayout(shop,draft);
        assert.equal(shop.attraction,20);
        assert.equal(shop.cash,1000-area(size)*8);
        assert.equal(quote(shop,draft).cost,0);
        resetLayout(draft);
        assert.equal(draft.flooring,2);
        const restored=ShopState.restore(structuredClone(shop.snapshot()));
        assert.equal(restored.attraction,20);
        assert.equal(restored.closeDay().investment,area(size)*8);
        restored.nextDay();
        assert.equal(restored.investment,0);
        assert.equal(restored.attraction,20);
        draft.flooring=0;
        assert.throws(()=>commitLayout(shop,draft),/升级/);
    }
});

test('an invalid or unaffordable finish cannot be saved',()=>{
    const shop=new ShopState(50);
    const layout=starterLayout(0);
    layout.flooring=1;
    assert.throws(()=>commitLayout(shop,layout),/现金/);
    assert.equal(shop.cash,50);
    layout.flooring=3;
    assert.throws(()=>commitLayout(shop,layout));
    assert.throws(()=>ShopState.restore({...shop.snapshot(),layout}));
});

test('weekday and weekend bonuses survive saves and skip all the way to closing',()=>{
    for (const day of [1,6]) for (const bonus of [0,10,20]) {
        let hours = new ShopHours(day,Math.random,bonus);
        const count = (day===1?50:60)*(100+bonus)/100;
        assert.equal(hours.arrivals.length,count);
        let arrived=0;
        for(let j=0;j<4;j++) {
            arrived=hours.waveEndCount;
            hours.skip();
            hours=ShopHours.restore(hours.exactTime,arrived,day,hours.arrivals,false,bonus);
        }
        assert.equal(arrived,count);
        assert.equal(hours.time,closing);
    }
});

test('a branch follows the same clock but draws traffic from its own flooring',()=>{
    const first=new ShopHours(1,null,0);
    const branch=new ShopHours(1,null,20);
    let a=0,b=0;
    while(!first.ended){
        if(first.ready(a))a++;
        first.tick(0.5,a);
        b=branch.follow(first.exactTime,b);
    }
    assert.deepEqual([a,b],[50,60]);
});
