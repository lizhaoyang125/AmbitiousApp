import test from 'node:test';
import assert from 'node:assert/strict';
import { ShopState, skus, volume, vehicleTypes, chainTotals, selectCatalog, products, wholesaleCost } from '../assets/ShopState.ts';
import { advanceFleet } from '../assets/ShopFleet.ts';
import { warehousePoint, lot } from '../assets/CityView.ts';

const copy=s=>JSON.parse(JSON.stringify(s.snapshot()));
const van={model:0,start:480,route:[0]};
function context(...shops) {
    return {shops,models:vehicleTypes,depot:warehousePoint,sites:[lot(0,false),lot(0,true)],volume};
}
function chain(size=1) {
    const first=new ShopState(20000);
    while(first.day<8){first.closeDay();assert.ok(first.nextDay());}
    assert.ok(first.setManager(true));
    const branch=first.openBranch();
    assert.ok(branch && first.acquireWarehouse(size,'rent'));
    return [first,branch];
}

function deploy(shop,bay,plan) {
    return shop.assignVehicle(bay,plan.model) && shop.configureVehicle(bay,plan,true);
}

test('purchase is a one-time investment, hiring is separate and only a staffed vehicle can dispatch',()=>{
    const s=new ShopState(1000);
    assert.equal(s.assignVehicle(0,0),false);
    assert.ok(s.acquireWarehouse(0,'rent'));
    assert.equal(s.configureVehicle(0,van,true),false);
    assert.equal(s.assignVehicle(0,2),false);
    assert.equal(s.assignVehicle(1,0),false);
    assert.ok(s.assignVehicle(0,0));
    assert.equal(s.assignVehicle(0,0),false);
    assert.equal(s.cash,700);
    assert.equal(s.investment,300);
    assert.equal(s.rent,92);
    assert.equal(s.releaseWarehouse(),false);
    for(const change of [{start:400},{start:470},{start:1170},{model:-1},{model:1},{route:[0,0]},{route:[1]},{route:[]}])
        assert.equal(s.configureVehicle(0,{...van,...change},true),false);
    assert.equal(s.setTargets([0,1,2,101]),false);
    assert.ok(s.transfer('cola',5,true));
    assert.ok(s.configureVehicle(0,van,false));
    assert.equal(advanceFleet(context(s),1200),false);
    assert.equal(s.warehouseUsed,5);
    assert.ok(s.configureVehicle(0,van,true));
    assert.equal(s.parkVehicle(0),false);
    assert.equal(s.cash,688);
    assert.equal(s.wages,0);
    assert.equal(s.payroll,12);
    assert.equal(s.nextWage,12);
    assert.equal(chainTotals(s).wages,12);
    assert.ok(s.configureVehicle(0,{...van,start:510},true));
    assert.equal(s.cash,688);
    const resumed=ShopState.restore(copy(s));
    assert.equal(resumed.cash,688);
    advanceFleet(context(resumed),1200);
    assert.equal(resumed.warehouseUsed,0);
    assert.equal(resumed.configureVehicle(0,van,false),false);
    const bill=resumed.closeDay();
    assert.equal(bill.rent,92);
    assert.equal(bill.driverWages,12);
    assert.equal(bill.vehiclePayment,300);
    assert.equal(bill.profit,-104);
    assert.equal(bill.closingCash,596);
    const morning=ShopState.restore(copy(resumed));
    assert.ok(morning.nextDay());
    assert.equal(morning.investment,0);
    assert.equal(morning.cash,584);
    assert.ok(morning.configureVehicle(0,van,false));
    assert.equal(morning.cash,596);
    assert.equal(morning.vehicles[0].model,0);
    assert.equal(morning.vehicles[0].driver,false);
    assert.equal(advanceFleet(context(morning),1200),false);
});

test('idle vehicles survive relocation without any refund, second charge or free driver',()=>{
    const s=new ShopState(1000);
    s.acquireWarehouse(0,'rent');
    s.assignVehicle(0,0);
    assert.ok(s.parkVehicle(0));
    assert.ok(s.releaseWarehouse());
    assert.equal(s.cash,700);
    const other=ShopState.restore(copy(s));
    assert.equal(other.parkedCount(0),1);
    assert.ok(other.acquireWarehouse(1,'rent'));
    assert.ok(other.assignVehicle(2,0));
    assert.equal(other.parkedCount(0),0);
    assert.equal(other.cash,700);
    assert.equal(other.driverWages,0);
    assert.equal(other.closeDay().vehiclePayment,300);
});

test('purchase may leave insufficient funds to hire, and an idle vehicle has no expense',()=>{
    const s=new ShopState(392);
    s.acquireWarehouse(0,'rent');
    assert.ok(s.assignVehicle(0,0));
    assert.equal(s.configureVehicle(0,van,true),false);
    assert.equal(s.driverWages,0);
    assert.equal(s.closeDay().closingCash,0);
});

test('multiple trucks reserve both targets and physical space, even after reloading from the branch',()=>{
    const [s,b]=chain();
    assert.ok(s.setTargets([26,0,0,0]));
    assert.ok(b.setTargets([30,0,0,0]));
    const cost=wholesaleCost('cola','trade');
    s.warehouse.stock.cola=Array(40).fill(cost);
    const plan={...van,route:[1,0]};
    assert.ok(deploy(s,0,plan));
    assert.ok(deploy(s,1,plan));
    assert.equal(b.configureVehicle(0,plan,true),false);
    const before=chainTotals(s,b);
    const ctx=context(s,b);
    assert.equal(advanceFleet(ctx,479),false);
    assert.equal(advanceFleet(ctx,480),true);
    assert.deepEqual(s.vehicles[0].run.stops.map(d=>[d.store,d.units]),[[1,12],[0,8]]);
    assert.equal(s.vehicles[1].run.trips,0);
    assert.equal(s.warehouse.stock.cola.length,20);
    assert.deepEqual(chainTotals(s,b),before);
    assert.equal(b.incoming,12);
    assert.equal(b.freeBackroom,40);
    assert.equal(b.purchase({water:41}),false);
    assert.equal(b.closeDay(),null);
    const {state:branch,other:first}=ShopState.restorePair(copy(b),copy(s));
    const resumed=context(first,branch);
    const [one,two]=first.vehicles[0].run.stops;
    assert.equal(advanceFleet(resumed,one.eta-1),false);
    assert.equal(advanceFleet(resumed,one.eta),true);
    assert.equal(branch.stock.cola.backroom,24);
    assert.equal(first.incoming,8);
    assert.equal(advanceFleet(resumed,two.eta),true);
    assert.equal(advanceFleet(resumed,1200),false);
    assert.equal(first.stock.cola.backroom,20);
    assert.deepEqual(first.snapshot().costs.cola.slice(-8),Array(8).fill(cost));
    assert.deepEqual(chainTotals(first,branch),before);
    const report=first.closeDay();
    assert.equal(report.driverWages,24);
    assert.equal(branch.closeDay().driverWages,0);
    assert.match(report.transport,/送达 20 件/);
    const pair=ShopState.restorePair(copy(first),copy(branch));
    assert.deepEqual(pair.state.closeDay(),report);
    assert.ok(pair.state.nextDay() && pair.other.nextDay());
    assert.ok(pair.other.setTargets([34,0,0,0]));
    advanceFleet(context(pair.state,pair.other),1200);
    assert.equal(pair.other.stock.cola.backroom,28);
    assert.equal(pair.state.vehicles[0].run.day,9);
    assert.equal(pair.state.warehouse.stock.cola.length,16);
});

test('real volumes split a van load over two trips while larger trucks can finish in one',()=>{
    selectCatalog(3);
    try {
        for(const model of [0,1,2]){
            const [s,b]=chain(2);
            for(const shop of [s,b]){
                for(const k of skus)shop.stock[k].backroom=0;
                shop.setTargets([0,0,100,0]);
            }
            s.warehouse.stock.water=Array(188).fill(products.water.cost);
            assert.ok(deploy(s,0,{...van,model,route:[0,1]}));
            const {state,other}=ShopState.restorePair(copy(s),copy(b));
            const normal=context(s,b);
            for(let minute=420;minute<=1200;minute++)advanceFleet(normal,minute);
            advanceFleet(context(state,other),1200);
            assert.deepEqual(copy(state),copy(s));
            assert.deepEqual(copy(other),copy(b));
            const run=s.vehicles[0].run;
            assert.equal(run.trips,model===0?2:1);
            assert.deepEqual(run.stops.map(d=>d.units),model===0?[94,6,88]:[94,94]);
            assert.equal(s.warehouseUsed,0);
            assert.equal(s.stock.water.backroom,94);
            assert.equal(b.stock.water.backroom,94);
        }
    } finally {selectCatalog(0);}
});

test('missed deadlines, full backrooms and missing stock do not lose cargo',()=>{
    for(const late of [false,true]){
        const s=new ShopState(1000);
        s.acquireWarehouse(0,'rent');
        s.warehouse.stock.cola=[3,3,3];
        deploy(s,0,{...van,start:late?1140:420});
        const ctx=context(s);
        ctx.sites[0]={x:late?900:11000,y:387};
        advanceFleet(ctx,1200);
        assert.equal(s.warehouseUsed,3);
        assert.equal(s.incoming,0);
        assert.ok(s.vehicles[0].run.reasons.some(text=>text.includes('工时')));
    }
    const s=new ShopState(1000);
    s.acquireWarehouse(0,'rent');
    s.warehouse.stock.cola=[3,3,3];
    assert.ok(deploy(s,0,van));
    assert.ok(s.purchase({water:51}));
    advanceFleet(context(s),480);
    assert.equal(s.incoming,1);
    assert.equal(s.freeBackroom,0);
    assert.equal(s.purchase({bread:1}),false);
    advanceFleet(context(s),1200);
    assert.equal(s.occupied,100);
    assert.equal(s.warehouseUsed,2);
    const report=s.closeDay();
    assert.match(report.transport,/仓满/);
    assert.ok(s.nextDay());
    assert.ok(s.setTargets([0,24,0,0]));
    assert.ok(s.transfer('water',10,true));
    advanceFleet(context(s),480);
    assert.equal(s.incoming,0);
    assert.match(s.closeDay().transport,/缺货/);
});

test('invalid routes and corrupt in-transit batches are refused on restore',()=>{
    const s=new ShopState(1000);
    s.acquireWarehouse(0,'buy');
    s.transfer('chips',5,true);
    assert.ok(deploy(s,0,van));
    advanceFleet(context(s),480);
    for(const bad of [car=>car.route=[1],car=>car.run.stops[0].units++,
        car=>car.run.stops[0].cargo.chips[0]=-1,car=>car.run.back=1800]){
        const data=copy(s);
        bad(data.warehouse.vehicles[0]);
        assert.throws(()=>ShopState.restore(data));
    }
});
test('Monday trade receipt is available for a 07:00 run and the van keeps the original cost',()=>{
    const s=new ShopState(5000);
    while(s.day<7){s.closeDay();s.nextDay();}
    s.acquireWarehouse(0,'rent');
    deploy(s,0,{...van,start:420});
    advanceFleet(context(s),1200);
    s.closeDay();
    assert.ok(s.placeWholesale({cola:25,water:25,bread:25,chips:25},'trade',true));
    assert.ok(s.nextDay());
    const value=chainTotals(s);
    const ctx=context(s);
    advanceFleet(ctx,480);
    assert.equal(s.incoming,0);
    assert.equal(s.occupied,72);
    assert.equal(s.warehouseUsed,114);
    assert.deepEqual(chainTotals(s),value);
    assert.deepEqual(s.vehicles[0].run.stops[0].counts,[6,6,6,6]);
    const restored=ShopState.restore(copy(s));
    assert.equal(advanceFleet(context(restored),480),false);
    assert.equal(restored.snapshot().costs.water.at(-1),wholesaleCost('water','trade'));
    assert.equal(restored.purchases.length,1);
});

test('old fleet records never buy a vehicle silently or lose in-transit cargo',()=>{
    const s=new ShopState(1000);
    s.acquireWarehouse(0,'rent');
    s.transfer('chips',5,true);
    deploy(s,0,van);
    function legacy(){
        const data=copy(s);
        const car=data.warehouse.vehicles[0];
        delete car.driver;
        delete car.bought;
        return data;
    }
    const prep=ShopState.restore(legacy());
    assert.equal(prep.cash,1000);
    assert.equal(prep.vehicles[0],null);
    advanceFleet(context(s),480);
    const resumed=ShopState.restore(legacy());
    assert.equal(resumed.incoming,5);
    advanceFleet(context(resumed),1200);
    assert.equal(resumed.stock.chips.backroom,12);
    assert.equal(resumed.vehiclePayment,0);
    assert.equal(resumed.driverWages,0);
    assert.equal(resumed.closeDay().closingCash,908);
    assert.ok(resumed.nextDay());
    assert.equal(resumed.vehicles[0],null);
    assert.equal(s.closeDay(),null);
    advanceFleet(context(s),1200);
    s.closeDay();
    const closed=legacy(), r=closed.reports[0];
    delete r.driverWages;
    delete r.vehiclePayment;
    Object.assign(r,{investment:0,vehicleFee:8,rent:100,profit:-100,closingCash:900});
    const saved=ShopState.restore(closed);
    assert.equal(saved.cash,900);
    assert.ok(saved.nextDay());
    assert.equal(saved.rent,92);
    assert.equal(saved.cash,900);
});
