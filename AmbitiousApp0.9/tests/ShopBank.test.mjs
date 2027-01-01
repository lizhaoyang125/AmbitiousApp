import test from 'node:test';
import assert from 'node:assert/strict';
import {ShopState,homes} from '../assets/ShopState.ts';

const snapshot=s=>JSON.parse(JSON.stringify(s.snapshot()));
const reload=s=>ShopState.restore(snapshot(s));
function advance(s,day){
    while(s.day<day){
        assert.ok(s.closeDay());
        assert.equal(reload(s).cash,s.cash);
        assert.ok(s.nextDay());
        s=reload(s);
    }
    return s;
}

test('credit loan, early installment, automatic settlement and improved terms survive reload',()=>{
    let s=new ShopState(4000);
    const offer=s.loanQuote();
    assert.ok(s.borrow());
    assert.equal(s.cash,4000+offer.amount);
    assert.equal(s.borrow(),false);
    assert.equal(s.paymentOn(8),offer.principal+offer.interest);
    assert.equal(s.paymentOn(15),offer.total);
    s=advance(s,2);
    const cash=s.cash;
    assert.ok(s.repay());
    assert.equal(s.cash,cash-offer.total);
    assert.equal(s.repay(),false);
    assert.equal(s.paymentOn(8),0);
    s=advance(s,16);
    assert.equal(s.credit,70);
    assert.equal(s.loan,undefined);
    assert.equal(s.bankPayment,offer.total);
    assert.ok(s.loanQuote().rate<offer.rate);
    assert.ok(s.loanQuote().amount>offer.amount);
});

test('only owned homes qualify, and repayment releases the mortgage',()=>{
    let s=new ShopState(5000);
    assert.ok(s.moveHome(2,'rent'));
    assert.equal(s.borrow(2),false);
    assert.ok(s.moveHome(2,'buy'));
    assert.ok(s.borrow(2));
    assert.ok(s.moveHome(1,'rent'));
    s=advance(s,2);
    assert.equal(s.loan.collateral,2);
    assert.ok(s.repay());
    s=advance(s,3);
    assert.ok(s.repay());
    assert.equal(reload(s).loan,undefined);
    assert.ok(s.ownsHome(2));
});

test('the pledged home is sold first at half price and surplus remains available',()=>{
    let s=new ShopState(1100);
    assert.ok(s.moveHome(0,'buy'));
    assert.ok(s.moveHome(2,'buy'));
    s.startRoute(2);
    assert.ok(s.borrow(2));
    s=advance(s,8);
    const after=s.cash-s.fixedFees+homes[2].price/2-s.loan.total;
    s=advance(s,9);
    assert.equal(s.cash,after);
    assert.equal(s.foreclosure,2);
    assert.equal(s.credit,40);
    assert.equal(s.loan.collateral,undefined);
    assert.equal(s.homeIndex,0);
    assert.equal(s.location,0);
    assert.ok(s.ownsHome(0));
    assert.ok(!s.ownsHome(2));
    assert.ok(!s.gameOver);
    s=advance(s,16);
    assert.equal(s.foreclosure,0);
    assert.equal(advance(s,17).gameOver,true);
});

test('unsecured default sells the last home and allows one more day',()=>{
    let s=new ShopState(500);
    assert.ok(s.moveHome(1,'buy'));
    assert.ok(s.borrow());
    s=advance(s,9);
    assert.equal(s.foreclosure,1);
    assert.equal(s.homeRent,homes[0].rent);
    assert.equal(s.paymentOn(9),s.loan.total);
    assert.equal(s.gameOver,false);
    s=advance(s,10);
    assert.ok(s.gameOver);
    assert.equal(s.nextDay(),false);
    assert.equal(s.borrow(),false);
    assert.equal(s.repay(),false);
});

test('renting gives no protection from default, and corrupt loan data fails validation',()=>{
    let s=new ShopState(120);
    assert.ok(s.moveHome(1,'rent'));
    assert.ok(s.borrow());
    const bad=snapshot(s);
    bad.bank.issued.amount+=100;
    assert.throws(()=>ShopState.restore(bad));
    s=advance(s,9);
    assert.ok(s.gameOver);
    assert.equal(s.foreclosure,undefined);
});

test('sales after losing the last house can cure arrears without an on-time credit bonus',()=>{
    let s=new ShopState(589);
    assert.ok(s.moveHome(1,'buy'));
    assert.ok(s.borrow());
    s=advance(s,9);
    assert.ok(s.inArrears);
    assert.equal(s.loan.total-s.cash,1);
    for(const sku of Object.keys(s.stock)){
        const units=s.stock[sku].shelf;
        for(let i=0;i<units;i++)s.serve(sku);
    }
    s=advance(s,10);
    assert.equal(s.gameOver,false);
    assert.equal(s.inArrears,false);
    assert.equal(s.credit,40);
    assert.equal(s.loan.remaining,1);
});
