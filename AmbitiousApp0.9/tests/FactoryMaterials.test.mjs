import test from 'node:test';
import assert from 'node:assert/strict';
import {ShopState,assetStatement,batchSize,shops,skus,selectCatalog,chainTotals} from '../assets/ShopState.ts';

const snapshot=s=>JSON.parse(JSON.stringify(s.snapshot()));
const reload=s=>ShopState.restore(snapshot(s));
function setup(cash=50000,day=8){
    const s=new ShopState(cash);
    while(s.day<day){s.closeDay();assert.ok(s.nextDay());}
    assert.ok(s.openFactory(0));
    return s;
}

test('each catalog offers a recipe per product with integer pack costs and scalable batches',()=>{
    try{
        for(let i=0;i<shops.length;i++){
            selectCatalog(i);
            for(const sku of skus){
                const s=setup();
                const one=s.recipeQuote(0,sku,1);
                const three=s.recipeQuote(0,sku,3);
                assert.ok(one.lines.length>=2 && one.lines.length<=4);
                assert.ok(one.lines.every((l,j)=>l.need>0 && l.price>0 && l.need*3===three.lines[j].need));
                assert.ok(three.total>0 && three.total<3*batchSize*shops[i].catalog[sku].cost);
                assert.ok(s.buyMaterials(0,sku,3));
                assert.ok(reload(s).recipeQuote(0,sku,3).available>=3);
            }
        }
    }finally{selectCatalog(0);}
});

test('bread quote, reducing batches, and buying only the gap preserve unconsumed stock',()=>{
    const s=setup(),cash=s.cash;
    const before=assetStatement(s);
    assert.ok(s.planRecipe(0,'bread',2));
    assert.equal(s.cash,cash);
    assert.ok(s.buyMaterials(0,'bread',2));
    assert.equal(s.cash,cash-30);
    assert.equal(s.buyMaterials(0,'bread',2),false);
    const q=s.recipeQuote(0,'bread',3);
    assert.deepEqual(q.lines.map(l=>[l.name,l.need,l.have,l.missing]),[
        ['面粉',15,10,5],['酵母',3,2,1],['食糖',6,4,2],['包装袋',6,4,2]]);
    assert.equal(q.total,15);
    assert.equal(q.available,2);
    assert.ok(s.planRecipe(0,'bread',q.available));
    assert.equal(s.recipeQuote(0,'bread',1).total,0);
    assert.equal(s.cash,cash-30);
    assert.deepEqual(reload(s).factories[0].plan,{sku:'bread',batches:2});
    assert.ok(s.buyMaterials(0,'bread',3));
    assert.equal(s.spending,45);
    assert.equal(s.materialValue,45);
    assert.equal(assetStatement(s).inventory,before.inventory+45);
    assert.equal(assetStatement(s).net,before.net);
    assert.equal(s.stock.bread.shelf,6);
});

test('different products share packs locally, different factories keep independent stocks',()=>{
    const s=setup(10000,22);
    assert.ok(s.openFactory(1));
    assert.ok(s.buyMaterials(0,'bread',2));
    const q=s.recipeQuote(0,'chips',1);
    const pack=q.lines.find(l=>l.name==='包装袋');
    assert.equal(pack.have,4);
    assert.equal(pack.missing,0);
    assert.ok(s.buyMaterials(0,'chips',1));
    assert.equal(s.recipeQuote(0,'bread',2).total,0);
    assert.equal(s.recipeQuote(1,'bread',2).total,30);
    assert.equal(s.recipeQuote(1,'chips',1).total,q.total+2);
    assert.deepEqual(reload(s).factories,s.factories);
});

test('invalid inputs, missing plant, short cash and closing block the entire purchase',()=>{
    const s=setup(8*80+600);
    const before=snapshot(s);
    for(const [site,sku,batches] of [[1,'bread',1],[0,'unknown',1],[0,'bread',0],[0,'chips',-1],[0,'water',1.5],[0,'cola',Infinity]]){
        assert.equal(s.recipeQuote(site,sku,batches),null);
        assert.equal(s.buyMaterials(site,sku,batches),false);
        assert.equal(s.planRecipe(site,sku,batches),false);
    }
    assert.match(s.recipeQuote(0,'bread',6).issue,/还差/);
    assert.equal(s.buyMaterials(0,'bread',6),false);
    assert.deepEqual(snapshot(s),before);
    s.closeDay();
    assert.equal(s.buyMaterials(0,'water',1),false);
});

test('a branch sees inventory once, reports reconcile and next day does not charge twice',()=>{
    let s=setup(30000,22);
    assert.ok(s.setManager(true));
    const branch=s.openBranch();
    const before=chainTotals(s,branch);
    assert.ok(s.buyMaterials(0,'bread',2));
    assert.equal(branch.buyMaterials(0,'bread',1),false);
    assert.equal(assetStatement(branch).materials,30);
    assert.equal(chainTotals(s,branch).inventory,before.inventory+30);
    assert.equal(s.closeDay().materialPayment,30);
    branch.closeDay();
    const pair=ShopState.restorePair(snapshot(branch),snapshot(s));
    s=pair.other;
    const closed=s.cash;
    assert.ok(s.nextDay());
    assert.ok(pair.state.nextDay());
    assert.equal(s.cash,closed-s.payroll);
    assert.equal(s.spending,0);
    assert.equal(reload(s).recipeQuote(0,'bread',2).total,0);
});

test('old saves without raw materials load, inconsistent balances and plans do not',()=>{
    const s=setup();
    assert.equal(reload(s).materialValue,0);
    s.buyMaterials(0,'bread',1);
    for(const tamper of [d=>d.factories[0].materials.面粉++,d=>d.factories[0].materials.假货=1,
        d=>d.factories[0].plan.batches=0,d=>d.materialPayment--]){
        const d=snapshot(s);
        tamper(d);
        assert.throws(()=>ShopState.restore(d));
    }
});
