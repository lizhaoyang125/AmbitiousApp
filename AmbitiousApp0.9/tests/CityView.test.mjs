import test from 'node:test';
import assert from 'node:assert/strict';
import { CityView, citySize, defaultZoom, districtAt, districts, maxZoom, minZoom, mapCenter, lot } from '../assets/CityView.ts';
import { shops } from '../assets/ShopState.ts';

test('all store and branch footprints are reachable on the first screen', () => {
    const view = new CityView();
    const sites = shops.flatMap((_,slot)=>[lot(slot,false),lot(slot,true)]);
    for (const site of sites) {
        const center = view.screen(site);
        const pin = { x:center.x, y:center.y - 56*view.zoom - 11 };
        assert.ok(pin.y > 77 && center.y + 56*view.zoom < 709);
        assert.ok(center.x > 44 && center.x < 316);
        for (const p of [center,pin]) assert.deepEqual(sites.filter(s=>view.hits(p,s)),[site]);
    }
    assert.ok(sites.every(s=>!view.hits(mapCenter,s)));
});

test('pan and zoom preserve the picked store under the pointer and reset to downtown', () => {
    const view = new CityView();
    const site = lot(2,false);
    const next = {x:236,y:268};
    view.transform(view.screen(site), next, 1.6);
    assert.ok(view.hits(next,site));
    assert.ok(Math.abs(view.screen(site).x-next.x)<1e-6);
    assert.ok(Math.abs(view.screen(site).y-next.y)<1e-6);
    assert.ok(!view.hits({x:10,y:550},site));
    view.reset();
    assert.equal(view.zoom,defaultZoom);
    assert.deepEqual(view.offset,{x:0,y:0});
});

test('the camera never pans or zooms beyond the city edges', () => {
    const view = new CityView();
    for (const [factor,limit] of [[0.01,minZoom],[100,maxZoom]]) {
        view.transform(mapCenter,mapCenter,factor);
        assert.equal(view.zoom,limit);
        for (const dx of [-10000,10000]) for (const dy of [-10000,10000]) {
            view.move(dx,dy);
            const edge=citySize*limit/2;
            assert.ok(edge-Math.abs(view.offset.x)>=mapCenter.x);
            assert.ok(edge-Math.abs(view.offset.y)>=mapCenter.y);
        }
    }
});

test('avenues and the canal partition every tile into seven districts', () => {
    assert.equal(districts.length,7);
    const seen = new Set();
    for(let x=-1016;x<1024;x+=16) for(let y=-1016;y<1024;y+=16) {
        const matches=districts.filter(d=>d.left<=x && x<d.right && d.north===(y<0));
        assert.equal(matches.length,1);
        const district=districtAt({x,y});
        assert.equal(district,matches[0]);
        seen.add(district.name);
    }
    assert.equal(seen.size,7);
    for (const branch of [true,false]) {
        assert.deepEqual(shops.map((_,slot)=>districtAt(lot(slot,branch)).name),
            ['老城区','普通居民区','商业中心','商业中心']);
    }
    assert.equal(districtAt({x:480,y:0}).name,'港口区');
    assert.equal(districtAt({x:-481,y:-1}).name,'贫民区');
    assert.equal(districtAt({x:-480,y:1}).name,'商业中心');
});

test('district inspection reverses pan and zoom and can focus each bank', () => {
    const view=new CityView();
    for(const district of districts) {
        assert.ok(district.population>0 && district.rent && district.spending && district.traffic);
        view.focus(district);
        assert.equal(districtAt(view.world(mapCenter)),district);
        const point={x:district.left+155,y:district.north?-688:630};
        view.transform(mapCenter,{x:210,y:300},1.2);
        const hit=view.world(view.screen(point));
        assert.ok(Math.hypot(hit.x-point.x,hit.y-point.y)<1e-6);
        assert.equal(districtAt(hit),district);
    }
});
