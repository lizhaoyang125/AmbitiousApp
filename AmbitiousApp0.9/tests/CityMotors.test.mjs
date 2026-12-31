import test from 'node:test';
import assert from 'node:assert/strict';
import {ShopState,personalModels,vehicleTypes,homes,shops} from '../assets/ShopState.ts';
import {CityView,dealerPoint,homePoints,warehousePoint,talentPoint,districtAt,listings,rivals,suppliers,lot} from '../assets/CityView.ts';

const copy=s=>JSON.parse(JSON.stringify(s.snapshot()));
const restore=s=>ShopState.restore(copy(s));
function arrive(tier=3,budget=20000){
    const s=new ShopState(budget);
    if(tier)assert.ok(s.moveHome(tier,'rent'));
    s.startRoute(s.homeIndex);
    assert.ok(s.ride('dealer',360));
    return s;
}

test('the dealership is in the commercial district and has its own hit target',()=>{
    assert.equal(districtAt(dealerPoint).name,'商业中心');
    const others=[...homePoints,warehousePoint,talentPoint,...suppliers.map(s=>s.point),...rivals.map(s=>s.point),
        ...listings.flatMap(l=>[l.point,l.branch]),...shops.flatMap((_,i)=>[lot(i,false),lot(i,true)])];
    for(const zoom of [.39,.42,.8,1.85]){
        const v=new CityView();v.zoom=zoom;
        const p=v.screen(dealerPoint);
        for(const q of [p,{x:p.x,y:p.y-56*zoom-11}]){
            assert.ok(v.hits(q,dealerPoint));
            assert.ok(!others.some(o=>v.hits(q,o)));
        }
    }
});

test('all personal models cost once and never retroactively turn taxi trips into drives',()=>{
    for(const [model,item] of personalModels.entries()){
        const s=arrive();
        const before=s.cash;
        assert.ok(s.buyVehicle('personal',model));
        assert.equal(s.buyVehicle('personal',model),false);
        assert.equal(s.dailyCar,model);
        assert.equal(s.cash,before-item.price);
        assert.equal(s.investment,0);
        assert.equal(s.taxiQuote('first',390).fare,0);
        assert.ok(s.ride('first',390));
        assert.equal(s.arrival,420);
        assert.equal(s.fares,10);
        const r=s.closeDay();
        assert.equal(r.carPayment,item.price);
        assert.equal(r.vehiclePayment,0);
        assert.equal(r.fares,10);
        assert.equal(r.returnedAt,1230);
        assert.deepEqual(s.trips.map(t=>t.car),[undefined,model,model]);
        assert.equal(r.profit,-80);
        const b=restore(s);
        assert.equal(b.cash,before-item.price-80-18-6);
        assert.ok(b.nextDay());
        assert.equal(b.cash,r.closingCash);
        assert.equal(b.carPayment,0);
        assert.equal(b.dailyCar,model);
    }
});

test('rented and owned garages follow the current home and preserve the chosen car when downsizing',()=>{
    assert.deepEqual(homes.map(h=>h.garage),[0,0,0,1,2,4]);
    const s=arrive(5);
    for(let m=0;m<4;m++)assert.ok(s.buyVehicle('personal',m));
    assert.equal(s.selectDailyCar(3),false);
    assert.ok(s.ride(5,390));
    const balance=s.cash;
    assert.ok(s.selectDailyCar(3));
    assert.equal(s.cash,balance);
    const a=restore(s);
    assert.equal(a.dailyCar,3);
    for(const tier of [4,3,2,1,0,5]){
        assert.ok(a.ride(tier,a.arrival));
        assert.ok(a.moveHome(tier,'rent'));
        assert.equal(a.personalCars.length,4);
        assert.equal(a.dailyCar,tier>=3?3:undefined);
        assert.equal(a.taxiQuote('first',a.arrival).fare,tier>=3?0:10);
    }
    assert.ok(a.ride(3,a.arrival));
    assert.ok(a.moveHome(3,'buy'));
    assert.ok(a.selectDailyCar(1));
    assert.deepEqual(restore(a).personalCars.map(c=>c.model),[1,3,0,2]);
});

test('a car kept in storage offers no driving benefit until a garage is available',()=>{
    const s=arrive(0);
    assert.ok(s.buyVehicle('personal',0));
    assert.ok(s.ride(0,390));
    assert.equal(s.selectDailyCar(0),false);
    assert.equal(s.fares,20);
    assert.ok(s.ride(3,420));
    assert.ok(s.moveHome(3,'rent'));
    assert.equal(s.fares,30);
    assert.ok(s.ride('first',450));
    assert.equal(restore(s).fares,30);
    assert.equal(s.dailyCar,0);
});

test('a truck can be bought without a warehouse and assigned later without buying or hiring twice',()=>{
    for(const [m,item] of vehicleTypes.entries()){
        const s=arrive(0);
        assert.ok(s.buyVehicle('truck',m));
        assert.equal(s.parkedCount(m),1);
        assert.equal(s.driving,false);
        assert.equal(s.vehiclePayment,item.price);
        assert.equal(s.personalCars.length,0);
        const a=restore(s);
        assert.ok(a.ride('warehouse',390));
        assert.ok(a.acquireWarehouse(0,'rent'));
        const cash=a.cash;
        assert.ok(a.assignVehicle(0,m));
        assert.equal(a.cash,cash);
        assert.equal(a.driverWages,0);
        assert.equal(a.vehicles[0].driver,false);
        assert.equal(a.parkedCount(m),0);
        assert.ok(a.ride('dealer',420));
        assert.ok(a.buyVehicle('truck',m));
        assert.equal(a.parkedCount(m),1);
        assert.equal(a.closeDay().vehiclePayment,item.price*2);
        assert.equal(restore(a).vehicles[0].model,m);
    }
});

test('empty warehouse bays accept delivery in order and stay separate from the home garage',()=>{
    const s=arrive(3);
    s.acquireWarehouse(1,'rent');
    for(let m=0;m<3;m++)assert.ok(s.buyVehicle('truck',m));
    assert.deepEqual(s.vehicles.map(v=>v.model),[0,1,2]);
    assert.equal(s.emptyBay,-1);
    assert.ok(s.buyVehicle('personal',1));
    assert.equal(s.dailyCar,1);
    assert.equal(s.vehiclePayment,3000);
    assert.equal(s.carPayment,780);
    assert.equal(s.driverWages,0);
    assert.ok(s.ride('first',390));
    assert.equal(s.buyVehicle('truck',0),false);
    assert.equal(s.buyVehicle('personal',2),false);
});

test('insufficient funds and invalid purchases leave no change and damaged saves are rejected',()=>{
    const s=arrive(0,539);
    const start=copy(s);
    for(const args of [['personal',0],['truck',2],['personal',4],['truck',-1],['unknown',0]])
        assert.equal(s.buyVehicle(...args),false);
    assert.deepEqual(start,copy(s));
    const a=arrive();
    a.buyVehicle('personal',1);a.ride('first',390);a.closeDay();
    for(const edit of [v=>v.personal.push(v.personal[0]),v=>v.personal[0].model=8,v=>v.personal[0].bought=2,
        v=>v.travel.trips[1].car=3,v=>v.reports[0].carPayment=0]){
        const save=copy(a);edit(save);assert.throws(()=>ShopState.restore(save));
    }
    const old=new ShopState(900);old.closeDay();
    const legacy=copy(old);delete legacy.personal;delete legacy.reports[0].carPayment;
    assert.equal(ShopState.restore(legacy).driving,false);
});
