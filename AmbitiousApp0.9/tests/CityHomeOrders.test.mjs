import test from 'node:test';
import assert from 'node:assert/strict';
import {ShopState} from '../assets/ShopState.ts';
import {reserveFromSupplier,signSupplier} from '../assets/ShopSave.ts';

const copy=s=>JSON.parse(JSON.stringify(s.snapshot()));
const reload=s=>ShopState.restore(copy(s));
function city(){
    const values=new Map();
    return {getItem:key=>values.get(key)??null,setItem:(key,v)=>values.set(key,v)};
}
function home(cash=20000){
    const s=new ShopState(cash);
    assert.ok(s.moveHome(3,'rent'));
    assert.ok(s.arrange('desk',0));
    assert.ok(s.arrange('phone',1));
    return s;
}
function advance(s,day){
    while(s.day<day){
        for(const shop of s.stores)assert.ok(shop.closeDay());
        for(const shop of s.stores)assert.ok(shop.nextDay());
    }
    return s;
}

test('phone reservations require a placed phone and contract, and respect bulk rules',()=>{
    const s=home(),store=city();
    const book=()=>reserveFromSupplier(store,s,'wholesale',{cola:5});
    assert.equal(book(),false);
    assert.ok(signSupplier(store,'wholesale'));
    assert.ok(s.arrange('phone',-1));
    assert.equal(book(),false);
    s.arrange('phone',1);
    assert.equal(s.bookSupply({cola:1},'wholesale'),false);
    assert.equal(s.bookSupply({cola:5},'trade'),false);
    assert.equal(s.bookSupply({cola:5},'wholesale',true),false);
    assert.equal(s.bookSupply({cola:55},'wholesale'),false);
    assert.ok(book());
    assert.equal(book(),false);
    assert.ok(s.cancelBooking());
    advance(s,8);
    assert.equal(s.purchases.length,0);
});

test('advance order survives reload, becomes one Sunday order and arrives once on Monday',()=>{
    let s=home();
    const cash=s.cash,stock=s.stock.cola.backroom,cart={cola:5};
    assert.ok(s.bookSupply(cart,'wholesale'));
    cart.cola=50;
    assert.equal(s.cash,cash);
    assert.equal(s.supplyBooking.arrival,8);
    assert.equal(s.supplyBooking.order.total,12);
    advance(s,4);
    s=reload(s);
    assert.equal(s.supplyBooking.order.units,5);
    advance(s,7);
    assert.equal(s.delivery,null);
    const receipt=s.closeDay();
    assert.equal(s.delivery.units,5);
    assert.equal(s.supplyBooking,undefined);
    assert.equal(s.stock.cola.backroom,stock);
    assert.equal(s.cash,receipt.closingCash);
    assert.equal(s.placeWholesale({cola:5}),false);
    s=reload(s);
    advance(s,8);
    s=reload(s);
    assert.equal(s.stock.cola.backroom,stock+5);
    assert.equal(s.cash,receipt.closingCash-12);
    assert.equal(s.spending,12);
    advance(s,9);
    assert.equal(s.stock.cola.backroom,stock+5);
    assert.equal(s.spending,0);
});

test('Sunday rechecks free space after immediate purchases and permits replacement orders',()=>{
    let s=home();
    assert.ok(s.bookSupply({chips:10},'wholesale'));
    assert.ok(s.purchase({cola:45}));
    assert.equal(s.spending,135);
    advance(s,7);
    s.closeDay();
    s=reload(s);
    assert.equal(s.delivery,null);
    assert.ok(s.supplyBooking.failed);
    assert.match(s.supplyBooking.error,/仓位/);
    assert.ok(s.placeWholesale({chips:5}));
    assert.equal(s.supplyBooking,undefined);
    advance(s,8);
    assert.equal(s.spending,16);
});

test('insufficient funds at settlement do not create debt or prevent sleep',()=>{
    let s=advance(home(999),7);
    assert.ok(s.bookSupply({chips:10},'wholesale'));
    const close=s.closeDay();
    s=reload(s);
    assert.match(s.supplyBooking.error,/现金/);
    assert.ok(s.canStartTomorrow);
    advance(s,8);
    assert.equal(s.cash,close.closingCash);
    assert.equal(s.purchases.length,0);
    assert.equal(s.supplyBooking,undefined);
});

test('warehouse trade reservation only claims volume on Sunday and can be revoked',()=>{
    let s=home();
    assert.ok(s.acquireWarehouse(0,'rent'));
    assert.ok(s.bookSupply({chips:100},'trade',true));
    assert.equal(s.warehouseReserved,0);
    assert.equal(s.releaseWarehouse(),false);
    advance(s,7);
    s.closeDay();
    assert.equal(s.warehouseReserved,200);
    s=reload(s);
    assert.ok(s.cancelWholesale());
    assert.equal(s.warehouseReserved,0);
    assert.ok(s.bookSupply({chips:100},'trade',true));
    assert.equal(s.warehouseReserved,200);
    advance(s,8);
    assert.equal(s.warehouseReserved,0);
    assert.equal(reload(s).warehouseUsed,200);
    assert.equal(s.spending,240);
});

test('branch telephone and computer purchases use only the chosen shop funds and inventory',()=>{
    const first=advance(home(),8);
    first.setManager(true);
    const branch=first.openBranch({size:0,mode:'buy'});
    const cash=first.cash;
    assert.ok(branch.purchase({water:2}));
    assert.ok(branch.bookSupply({cola:5},'wholesale'));
    assert.equal(first.cash,cash);
    const {state,other}=ShopState.restorePair(copy(branch),copy(first));
    assert.equal(state.supplyBooking.arrival,15);
    assert.equal(other.supplyBooking,undefined);
    assert.equal(state.stock.water.backroom,other.stock.water.backroom+2);
    advance(other,14);
    for(const shop of other.stores)shop.closeDay();
    assert.equal(other.delivery,null);
    assert.equal(state.delivery?.units,5);
    const pair=ShopState.restorePair(copy(state),copy(other));
    advance(pair.other,15);
    assert.equal(pair.state.spending,12);
    assert.equal(pair.other.spending,0);
    assert.equal(pair.state.stock.cola.backroom,pair.other.stock.cola.backroom+5);
});

test('malformed or stale reservations are rejected on load',()=>{
    const s=home();
    s.bookSupply({cola:5},'wholesale');
    for(const invalid of [{day:2},{cart:{chips:1}},{cart:{tea:5}},{channel:'none'},{toWarehouse:true}]){
        const data=copy(s);
        Object.assign(data.booking,invalid);
        assert.throws(()=>ShopState.restore(data));
    }
});
