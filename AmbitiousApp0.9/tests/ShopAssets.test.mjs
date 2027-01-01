import test from 'node:test';
import assert from 'node:assert/strict';
import { ShopState, assetStatement, homes, siteTerms, vehicleTypes, personalModels, warehouseTypes, volume, amount, skus } from '../assets/ShopState.ts';
import { advanceFleet } from '../assets/ShopFleet.ts';
import { lot, warehousePoint } from '../assets/CityView.ts';

const snapshot=s=>JSON.parse(JSON.stringify(s.snapshot()));
function until(s,day){
    while(s.day<day){assert.ok(s.closeDay());assert.ok(s.nextDay());}
}

test('loan proceeds offset principal, interest reduces net worth only after payment',()=>{
    const s=new ShopState(5000);
    const initial=assetStatement(s);
    assert.ok(s.moveHome(2,'buy'));
    assert.ok(s.borrow(2));
    assert.ok(s.moveHome(1,'rent'));
    const a=assetStatement(s);
    assert.equal(a.housing,homes[2].price);
    assert.equal(a.residences.length,1);
    assert.equal(a.residences[0].mortgaged,true);
    assert.equal(a.total,initial.total+s.loan.amount);
    assert.equal(a.net,initial.net);
    assert.equal(a.debt,s.loan.amount);
    assert.deepEqual(assetStatement(ShopState.restore(snapshot(s))),a);
    until(s,2);
    const before=assetStatement(s);
    assert.ok(s.repay());
    assert.equal(assetStatement(s).debt,s.loan.principal);
    assert.equal(assetStatement(s).net,before.net-s.loan.interest);
    until(s,3);
    assert.ok(s.repay());
    assert.equal(assetStatement(s).residences[0].mortgaged,false);
    assert.equal(assetStatement(s).debt,0);
});

test('foreclosure removes the full home and credits only half its value',()=>{
    const s=new ShopState(1300);
    assert.ok(s.moveHome(2,'buy'));
    assert.ok(s.borrow(2));
    until(s,8);
    s.closeDay();
    const before=assetStatement(s);
    assert.ok(s.nextDay());
    const after=assetStatement(s);
    assert.equal(after.housing,0);
    assert.equal(after.cash,before.cash+homes[2].price/2-before.loan.total);
    assert.equal(after.net,before.net-homes[2].price/2-before.loan.interest);
    assert.deepEqual(assetStatement(ShopState.restore(snapshot(s))),after);
});

test('three stores share one warehouse, including when loaded from the third store',()=>{
    const first=new ShopState(30000,1,{mode:'build',size:0});
    until(first,22);
    assert.ok(first.setManager(true));
    const branch=first.openBranch({mode:'buy',size:1});
    const third=first.openBranch();
    assert.ok(first.acquireWarehouse(1,'buy'));
    assert.ok(branch.transfer('cola',5,true));
    const a=assetStatement(third);
    assert.equal(a.cash,first.cash+branch.cash+third.cash);
    assert.equal(a.sites,siteTerms(first.site).upfront+siteTerms(branch.site).upfront);
    assert.equal(a.warehouse,warehouseTypes[1].price);
    assert.equal(a.plants,0);
    assert.equal(a.total,amount(a.cash+a.sites+a.warehouse+a.inventory));
    assert.equal(a.inventory,amount(a.locations.reduce((n,s)=>n+s.stock,a.warehouseStock)));
    assert.deepEqual(assetStatement(first),a);
    const restored=ShopState.restorePair(snapshot(third),snapshot(first),snapshot(branch));
    assert.deepEqual(assetStatement(restored.state),a);
    assert.equal(first.openFactory(0),false);
    assert.equal(assetStatement(first).plants,0);
});

test('rented sites are excluded while idle and deployed vehicles retain purchase value',()=>{
    const s=new ShopState(10000);
    s.startRoute('dealer');
    assert.ok(s.acquireWarehouse(0,'rent'));
    assert.ok(s.buyVehicle('truck',0));
    assert.ok(s.buyVehicle('truck',1));
    assert.ok(s.buyVehicle('personal',1));
    const a=assetStatement(s);
    assert.equal(a.warehouse,0);
    assert.equal(a.sites,0);
    assert.equal(a.vehicles,vehicleTypes[0].price+vehicleTypes[1].price+personalModels[1].price);
    assert.equal(a.cars[0].garaged,false);
    assert.equal(a.trucks[0].assigned,1);
    assert.equal(a.trucks[1].parked,1);
    assert.ok(s.parkVehicle(0));
    assert.ok(s.releaseWarehouse());
    assert.equal(assetStatement(s).net,a.net);
    assert.equal(assetStatement(ShopState.restore(snapshot(s))).vehicles,a.vehicles);
});

test('discounted inventory remains at cost on the truck, in storage and after unloading',()=>{
    const s=new ShopState(5000);
    assert.ok(s.acquireWarehouse(0,'rent'));
    assert.ok(s.assignVehicle(0,0));
    assert.ok(s.configureVehicle(0,{model:0,start:480,route:[0]},true));
    until(s,7);
    s.closeDay();
    const initial=assetStatement(s);
    assert.ok(s.placeWholesale({cola:5},'wholesale',true));
    assert.equal(assetStatement(s).inventory,initial.inventory);
    const cost=s.delivery.total;
    assert.ok(s.nextDay());
    const expected=amount(initial.inventory+cost);
    assert.equal(assetStatement(s).inventory,expected);
    const fleet={shops:[s],models:vehicleTypes,depot:warehousePoint,sites:[lot(0,false)],volume};
    advanceFleet(fleet,480);
    const moving=assetStatement(s);
    assert.equal(moving.locations[0].transit,cost);
    assert.equal(moving.warehouseStock,0);
    assert.equal(moving.inventory,expected);
    advanceFleet(fleet,1200);
    assert.equal(assetStatement(s).locations[0].transit,0);
    assert.equal(assetStatement(s).inventory,expected);
    assert.equal(expected,amount(skus.reduce((n,k)=>n+s.stockValue(k),0)));
});
