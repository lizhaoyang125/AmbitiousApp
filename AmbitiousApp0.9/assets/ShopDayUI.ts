import { Label, Node, Sprite, SpriteFrame } from 'cc';
import { bankFlow, format, levelCapacity, compareShelves, dailyWage, DayReport, expandedCapacity, expansionCost, Investment, lowStock, products, skus, Sku, ShopState, sportsDay } from './ShopState';
import { grid,Layout } from './ShopLayout';
import { drawRack,fixtureSize } from './ShopFurnishings';
import { displayName } from './ShopDisplay';
import { drawProduct } from './ShopVisual';

import { button, caption, cream, green, ink, money, orange, paint, part, styleButton } from './ShopUI';

export function dayCard(root: Node, name: string, height: number, title: string, canCompare = false) {
    const modal = part(root, name, 180, 390, 360, 780);
    paint(modal)(0, 0, 360, 780, '#162b27a8');
    // Block touches outside the card, including taps on the underlying pause control.
    modal.on(Node.EventType.TOUCH_END, event => event.propagationStopped = true);
    const card = part(modal, 'Card', 180, 390, 326, height);
    const box = paint(card);
    box(4, 6, 326, height, '#19291c66');
    box(0, 0, 326, height, green);
    box(3, 3, 320, height - 6, cream);
    box(3, 3, 320, 50, green);
    caption(card, 'Title', canCompare ? 103 : 163, 27, canCompare ? 185 : 302, canCompare ? 18 : 20, title, cream);
    return { modal, card, box };
}



export function shelfDialog(root: Node, shop: ShopState, layout: Layout, index: number,
                            finish: (sku?: Sku) => void) {
    const kind = layout.fixtures[index].kind;
    if (kind === 'counter' || kind === 'plant') return;
    const from = shop.shelfProduct(kind);
    const fixture=layout.fixtures[index];
    const { modal, card, box } = dayCard(root, 'ShelfChange', 638, '换货 · 陈列预览');
    box(14,68,298,177,'#efe3c5');
    const {width,height}=fixtureSize(fixture,grid(layout).cell);
    const before=part(card,'Before',87,157,width,height);
    const after=part(card,'After',239,157,width,height);
    caption(card,'Current',87,86,142,14,'当前 · '+displayName(format,from),ink);
    const preview=caption(card,'Next',239,86,142,14,'');
    caption(card,'Arrow',163,157,25,20,'→',orange);
    caption(card,'Guide',163,230,294,14,'Lv.'+fixture.level+'  ·  容量 '+levelCapacity[fixture.level]+' 件  ·  位置和占地不变',ink);
    const choices = skus.filter(sku => sku !== from);
    let selected = choices[0];
    const rows = choices.map((sku, i) => {
        const row = part(card, sku, 163, 288 + i * 65, 296, 58);
        caption(row, 'Name', 84, 18, 86, 16, products[sku].name);
        caption(row,'Display',84,41,86,13,displayName(format,sku),ink);
        caption(row, 'Price', 159, 27, 60, 15, money(shop.unitPrice(sku)), orange);
        caption(row, 'Stock', 240, 27, 100, 14, '后仓 ' + shop.stock[sku].backroom + ' 件', ink);
        row.on(Node.EventType.TOUCH_END, () => { selected = sku; refresh(); });
        return row;
    });
    const summary = caption(card, 'Summary', 163, 495, 300, 15, '');
    const note = caption(card, 'Note', 163, 530, 300, 14, '', orange);
    button(card, 'Cancel', 85, 588, 136, '取消', () => finish(), 'quiet');
    const confirm = button(card, 'Confirm', 240, 588, 142, '确认换货', () => {
        if (!shop.rackChange(layout, index, selected).shortage) finish(selected);
    });
    function refresh() {
        rows.forEach((row, i) => {
            const chosen = selected === choices[i];
            const draw = paint(row);
            draw(0, 0, 296, 58, chosen ? green : '#c4a97e');
            draw(2, 2, 292, 54, chosen ? '#e0e8cb' : '#f6e9c6');
            drawProduct(draw, choices[i], 13, 13);
        });
        const change=shop.rackChange(layout,index,selected);
        const { returning, loading, shortage } = change;
        preview.string='换后 · '+displayName(format,selected);
        drawRack(before,fixture,from,change.before,width,height,false);
        drawRack(after,fixture,selected,change.after,width,height,false);
        summary.string = products[from].name + '退仓 ' + returning + ' 件  ·  ' + products[selected].name + '上架 ' + loading + ' 件';
        note.string = shortage ? '后仓还差 ' + shortage + ' 个空位，请先补货腾出空间'
            : !change.after ? '换后本架暂无商品，请及时补货' : '同类货架共享库存，换货免费';
        styleButton(confirm, shortage ? 'disabled' : 'accent');
    }
    refresh();
    return modal;
}

export function investmentDialog(root: Node, shop: ShopState, portrait: SpriteFrame,
                                 finish: (option?: Investment | 'cancel') => void) {
    const active = shop.wages > 0;
    const { modal, card, box } = dayCard(root, 'Investment', 542, active || shop.customLayout ? '今日排班' : '第一笔投资  ·  二选一');
    caption(card, 'Balance', 163, 79, 300, 17, '可用现金  ' + money(shop.cash), ink);
    const options: Investment[] = ['shelves', 'clerk'];
    let selected: Investment = active || shop.customLayout || shop.cash < expansionCost ? 'clerk' : 'shelves';
    const preview = caption(card, 'Preview', 163, 423, 300, 16, '');
    const guide = caption(card, 'Guide', 163, 452, 300, 14, '', ink);
    const choices = options.map((option, i) => {
        const row = part(card, option, 163, 170 + i * 150, 298, 140);
        const shelves = option === 'shelves';
        const name = shelves ? '货架扩容' : '兼职理货员';
        caption(row, 'Title', 98, 25, 164, 18, name);
        caption(row, 'Cost', 234, 25, 110, 16, shelves ? shop.customLayout ? '独立升级' : money(expansionCost) + ' 一次' : money(dailyWage) + ' / 天', orange);
        const icon = part(row, 'Icon', 44, 83, 60, 74);
        if (shelves) {
            const draw = paint(icon);
            draw(0, 7, 60, 60, ink);
            draw(2, 9, 56, 56, '#659589');
            for (let j = 0; j < 8; j++) {
                const bottle = part(icon, 'Water' + j, 10 + j % 4 * 13, 25 + Math.floor(j / 4) * 25, 24, 30);
                drawProduct(paint(bottle), 'water', 2, 0);
                bottle.setScale(0.53, 0.6, 1);
            }
            draw(1, 36, 58, 3, cream);
        } else {
            const sprite = icon.addComponent(Sprite);
            sprite.sizeMode = Sprite.SizeMode.CUSTOM;
            sprite.spriteFrame = portrait;
        }
        const lines = shelves && shop.customLayout ? ['已启用自定义布局', '请在「装修布局」中', '选择单个货架升级']
            : shelves ? ['每架 6 件增至 ' + expandedCapacity + ' 件', '永久生效，仍需手动补货', '整店扩容后不能再雇理货员']
            : ['架上剩 ' + lowStock + ' 件及以下就补货', '只搬后仓现货，快进也有效', '次日自动续排，开门前可取消'];
        lines.forEach((line, j) => caption(row, 'Rule' + j, 181, 56 + j * 28, 214, 14, line, ink));
        row.on(Node.EventType.TOUCH_END, () => {
            if (active || (shop.customLayout && shelves)) return;
            selected = option;
            refresh();
        });
        return row;
    });
    button(card, 'Back', 83, 500, 126, active ? '保留排班' : '暂不投资', () => finish(), 'quiet');
    const confirm = button(card, 'Confirm', 235, 500, 148, '', () => {
        if (active) finish('cancel');
        else if (shop.cash >= cost()) finish(selected);
    }, 'accent');
    function cost() { return selected === 'shelves' ? expansionCost : dailyWage; }
    function refresh() {
        choices.forEach((row, i) => {
            const chosen = options[i] === selected;
            const draw = paint(row);
            draw(0, 0, 298, 140, chosen ? green : '#c4a97e');
            draw(3, 3, 292, 134, chosen ? '#e0e8cb' : '#f6e9c6');
            draw(13, 18, 14, 14, chosen ? green : '#c4a97e');
            draw(16, 21, 8, 8, chosen ? cream : '#f6e9c6');
            if (chosen) draw(18, 23, 4, 4, green);
        });
        const remaining = shop.cash - cost();
        preview.string = active ? '今日已预扣工资 ' + money(shop.wages) : remaining < 0
            ? '现金不足，还差 ' + money(-remaining) : '确认后剩余  ' + money(remaining);
        guide.string = active ? '取消后退还今日工资，之后不再续排' : selected === 'shelves'
            ? '仅扣现金，不影响当天经营利润' : '当天工资计入费用，余额不足时不续排';
        confirm.getChildByName('Title').getComponent(Label).string = active ? '取消排班并退款'
            : remaining < 0 ? '现金不足' : selected === 'shelves' ? '确认扩容' : '前往人才市场 ›';
        styleButton(confirm, !active && remaining < 0 ? 'disabled' : 'accent');
    }
    refresh();
    return modal;
}

function comparisonPage(root: Node, report: DayReport, back: () => void, full = false) {
    const replay = compareShelves(report, 'replay');
    const trial = full || !replay;
    const { standard, extra } = trial ? compareShelves(report, 'full') : replay;
    const { modal, card, box } = dayCard(root, 'Comparison', 646, '第 ' + report.day + ' 天  ·  换架对比');
    function leave() {
        modal.active = false;
        modal.destroy();
    }
    if (replay) {
        ['当天复盘', '满架试算'].forEach((text, i) => {
            const active = trial === (i === 1);
            button(card, 'Mode' + i, 87 + 152 * i, 87, 144, text, () => {
                if (active) return;
                leave();
                comparisonPage(root, report, back, !trial);
            }, active ? 'primary' : 'quiet');
        });
    } else {
        const shortage = report.comparison?.shortage;
        caption(card, 'Unavailable', 163, 87, 304, 14, shortage
            ? '另一摆法缺 ' + shortage + ' 个仓位，仅展示满架试算'
            : '这张小票没有操作记录，仅展示满架试算', orange);
    }
    const customers = report.sold + report.missed;
    caption(card, 'Basis', 163, 129, 300, 14, '同一批 ' + customers + ' 位顾客  ·  '
        + (trial ? '开门时货架全满，全天不补货' : '可乐区按原数量换货，缺货少摆'), ink);
    caption(card, 'Rules', 163, 152, 302, 13, trial ? '假设备货充足，统一按临时进价试算'
        : report.wages ? '两种摆法均按同一批进货自动补货' : '按当天进货和补货顺序推算，受库存和架位限制', ink);

    const columns = [60, 160, 261];
    const actual = report.comparison?.doubleWater;
    const heading = (name: string, double: boolean) => name + (trial ? '' : double === actual ? '·实际' : '·推算');
    ['项目', heading('可乐架', false), heading('双水架', true)].forEach((text, i) =>
        caption(card, 'Head' + i, columns[i], 190, 99, 14, text, i && !trial && actual === (i === 2) ? orange : green));
    const rows: [string, number, number][] = [
        ['矿泉水售出', standard.water, extra.water],
        ['可乐售出', standard.cola, extra.cola],
        ['总销量', standard.sold, extra.sold],
        ['总漏单', standard.missed, extra.missed],
        ['销售毛利', standard.gross, extra.gross],
    ];
    rows.forEach(([label, a, b], i) => {
        const y = 225 + i * 36;
        const gross = i === rows.length - 1;
        if (i % 2 === 0) box(13, y - 17, 300, 34, gross ? '#e0e8cb' : '#f6e9c6');
        caption(card, 'Key' + i, columns[0], y, 91, 15, label, ink);
        [a, b].forEach((v, j) => caption(card, 'Value' + i + '_' + j, columns[j + 1], y, 90,
            gross ? 19 : 17, gross ? money(v) : String(v)));
    });
    const diff = Math.round((extra.gross - standard.gross) * 10) / 10;
    box(13, 405, 300, 117, diff < 0 ? '#f8dcb9' : '#e0e8cb');
    caption(card, 'Verdict', 163, 431, 288, 18, '换成双水架，毛利'
        + (diff ? (diff > 0 ? '多 ' : '少 ') + money(Math.abs(diff)) : '不变'), diff < 0 ? orange : green);
    (['water', 'cola'] as const).forEach((sku, i) => {
        const delta = extra[sku] - standard[sku];
        const item = products[sku];
        const gain = extra.profits[sku] - standard.profits[sku];
        const text = delta ? (delta > 0 ? '多卖 ' : '少卖 ') + Math.abs(delta)
            + ' 瓶    毛利 ' + (gain > 0 ? '+' : '') + money(gain) : '销量和毛利不变';
        caption(card, 'Reason' + i, 163, 466 + 28 * i, 288, 15, item.name + text, delta < 0 ? orange : green);
    });
    caption(card, 'Hint', 163, 554, 306, 14, '薯片和面包销量相同。试算不计入账本。', ink);
    button(card, 'Back', 163, 602, 286, '返回小票', () => { leave(); back(); });
}

export function settlement(root: Node, report: DayReport, previous: DayReport | undefined, next: () => void,
                           archive?: { first: number; count: number; show: (day: number) => void; week: () => void }, store = '') {
    const title = store ? store + ' · 第 ' + report.day + ' 天小票' : '第 ' + report.day + ' 天  ·  ' + (archive ? '历史小票' : '打烊小票');
    const canCompare = !format && report.day > 1 && (!report.capacities || report.capacities.cola > 0);
    const detailed = (!!report.adPayment || !!report.bank || report.day >= 3 || !!report.investment || !!report.warehouseFee || !!report.homePayment || !!report.carPayment || !!report.tuition || !!report.fares || !!report.homeRent || !!report.livingCost || !!report.furnishingCost) && report.manualFills !== undefined;
    const extra = detailed ? 90 : 0;
    const { modal, card, box } = dayCard(root, archive ? 'History' : 'Settlement', 606 + extra, title, canCompare);
    if (canCompare) button(card, 'Compare', 260, 27, 106, '换架对比 ›', () => {
        card.active = false;
        comparisonPage(modal, report, () => card.active = true);
    }, 'quiet');
    const columns = [51, 115, 165, 225, 285];
    ['商品', '售出', '漏单', '收入', '成本'].forEach((label, i) =>
        caption(card, 'Heading' + i, columns[i], 79, 62, 14, label, ink));
    report.items.forEach((line, i) => {
        const y = 110 + i * 34;
        if (i % 2 === 0) box(13, y - 16, 300, 32, '#f6e9c6');
        const product=products[line.sku];
        const name=product.name+(line.unitPrice===undefined?'':' '+Math.round(line.unitPrice*10/product.price)+'折');
        const values = [name, line.sold, line.missed, money(line.revenue), money(line.cost)];
        values.forEach((value, j) => caption(card, line.sku + j, columns[j], y, j === 0 ? 72 : 54,
            j===0 && line.unitPrice!==undefined?12:15, String(value), (j===2 && line.missed) || (j===0 && line.unitPrice!==undefined) ? orange : green));
    });
    ['合计', report.sold, report.missed, money(report.revenue), money(report.cost)].forEach((value, j) =>
        caption(card, 'Total' + j, columns[j], 247, 57, 15, String(value), ink));
    for (let i = 0; i < 30; i++) box(16 + i * 10, 268, 5, 1, '#ba9669');
    const rows: [string, number][] = [
        ['销售毛利', report.gross], ['当日租金', report.rent-(report.warehouseFee ?? 0)-(report.vehicleFee ?? 0)], ['经营利润', report.profit],
        ['开店现金', report.openingCash], ['进货支出', report.spending-(report.materialPayment??0)], ['打烊现金', report.closingCash],
    ];
    if (detailed) {
        if(report.adPayment)rows.splice(2,0,['广告投放',report.adPayment]);
        if(report.bank)rows.splice(rows.length-1,0,['银行与变现净额',bankFlow(report.bank)]);
        if (report.wages) rows.splice(2, 0, [report.managed ? '店长工资' : '理货工资', report.wages]);

        if (report.branchPayment) rows.splice(rows.length - 1, 0, ['分店拨款', report.branchPayment]);
        const otherInvestment=report.investment-(report.vehiclePayment ?? 0)-(report.factoryPayment??0)-(report.acquisitionPayment??0);
        if(report.materialPayment)rows.splice(rows.length-1,0,['原料采购',report.materialPayment]);
        if(report.acquisitionPayment)rows.splice(rows.length-1,0,['同行收购',report.acquisitionPayment]);
        if(report.factoryPayment)rows.splice(rows.length-1,0,['工厂开办费',report.factoryPayment]);
        const housing=(report.homePayment??0)+(report.homeRent??0);
        if(housing)rows.splice(rows.length-1,0,[report.homePayment?(report.homeRent?'购房与房租':'购房支出'):'住宅租金',housing]);
        if(report.furnishingCost)rows.splice(rows.length-1,0,['家具支出',report.furnishingCost]);
        if(report.carPayment)rows.splice(rows.length-1,0,['私家车款',report.carPayment]);
        if(report.tuition)rows.splice(rows.length-1,0,['培训学费',report.tuition]);
        if(report.fares)rows.splice(rows.length-1,0,['打车费',report.fares]);
        if(report.livingCost)rows.splice(rows.length-1,0,['生活费',report.livingCost]);
        if(otherInvestment || (!report.wages && !report.vehiclePayment && !report.factoryPayment && !report.acquisitionPayment && !housing && !report.carPayment && !report.tuition && !report.livingCost && !report.fares))
            rows.splice(rows.length-1,0,['投资支出',otherInvestment]);
        if(report.vehiclePayment) rows.splice(rows.length-1,0,['配送车款',report.vehiclePayment]);
        if(report.driverWages) rows.splice(2,0,['司机工资',report.driverWages]);
        if (report.vehicleFee) rows.splice(2,0,['旧约费用',report.vehicleFee]);
        if (report.warehouseFee) rows.splice(2,0,['仓库费用', report.warehouseFee]);
        const expense = (r: DayReport) => (r.adPayment??0) + (r.branchPayment || 0) + r.rent + r.spending + (r.homePayment??0) + (r.homeRent??0) + (r.furnishingCost??0) + (r.livingCost??0) + (r.carPayment??0) + (r.tuition??0) + (r.fares??0) + (r.wages || 0) + (r.driverWages || 0) + (r.investment || 0);
        rows.push(['现金变化',report.closingCash-report.openingCash]);
        caption(card, 'Work', 163, 529, 300, 15, '手动补货 ' + report.manualFills + ' 次    自动补货 ' + report.autoFills + ' 次');
        const delta = (n: number) => (n > 0 ? '+' : '') + n;
        const trend = previous && previous.manualFills !== undefined
            ? '比昨天  漏单 ' + delta(report.missed - previous.missed) + '    手动 ' + delta(report.manualFills - previous.manualFills)
                + '    支出 ' + delta(expense(report) - expense(previous)) + ' 元'
            : '今日总支出 ' + money(expense(report));
        caption(card, 'Trend', 163, 555, 302, 14, report.transport || trend, ink);
    }
    rows.forEach(([label, value], i) => {
        const y = detailed ? 289 + i * (rows.length > 7 ? 204 / (rows.length - 1) : 34) : archive ? 292 + i * 36 + (i >= 3 ? 12 : 0) : 288 + i * 32 + (i >= 3 ? 10 : 0);
        const strong = label === '经营利润' || label === '打烊现金';
        const band=rows.length>11 ? 16 : rows.length>10 ? 18 : rows.length>8 ? 22 : rows.length===8 ? 28 : 32;
        if (strong) box(14, y - band/2, 298, band, value < 0 ? '#f8dcb9' : '#e0e8cb');
        caption(card, 'Label' + i, 80, y, 128, rows.length>13?12:rows.length>11?14:strong ? 17 : 15, label, ink);
        caption(card, 'Amount' + i, 243, y, 128, rows.length>13?12:rows.length>11?15:strong ? 19 : 16, (label==='现金变化' && value>0?'+':'')+money(value), value < 0 ? orange : green);
    });
    const loss = (line: DayReport['items'][number]) =>
        line.missed * ((line.unitPrice??products[line.sku].price) - products[line.sku].cost);
    const most = report.items.reduce((a, b) => loss(a) >= loss(b) ? a : b);
    const note = most.missed
        ? products[most.sku].name + '漏了 ' + most.missed + ' 单，估计少赚 ' + money(loss(most))
        : '今天没有漏单，未售库存留到明天。';
    const weekLink = archive && report.day % 7 === 0;
    if (!weekLink || detailed) caption(card, 'Note', 163, (weekLink ? 488 : archive ? 526 : 490) + extra, 304, 14, note, ink);
    if (archive) {
        if (weekLink) button(card, 'Week', 163, 521 + extra, 162, '查看本周周报 ›', archive.week, 'quiet');
        if (report.day > archive.first) button(card, 'Older', 58, 566 + extra, 84, '前一天', () => archive.show(report.day - 1), 'quiet');
        if (report.day < archive.count) button(card, 'Newer', 268, 566 + extra, 84, '后一天', () => archive.show(report.day + 1), 'quiet');
        button(card, 'Return', 163, 566 + extra, 108, '返回流水', next);
    } else {
        box(14, 507 + extra, 298, 30, '#f6e9c6');
        caption(card, 'Forecast', 163, 522 + extra, 292, 14, report.day % 7 === 0 ? '今晚可整箱订货 · 周一开门前配送'
            : report.television && report.day % 7 === 6 ? '周日客流较多 · 晚上可批发订货'
            : report.television && report.day % 7 === 5 ? '周末客流较多 · 记得提前备货'
            : report.television && sportsDay(report.day + 1)
            ? '明天校运会 · 矿泉水热销，可提前换货'
            : report.day === 2 ? '明天可投资 · 扩容货架或雇用理货员'
            : report.managed ? '明天店长继续托管，工资自动扣除'
            : report.wages ? (report.closingCash >= dailyWage + (report.driverWages || 0) ? '明天自动续排 · 开门前可取消' : '余额不足，明天不续排理货员')
            : '明天开门前可调整货架', orange);
        button(card, 'NextDay', 163, 566 + extra, 286, report.day % 7 === 0 ? '周日  ·  查看周报与订货 ›'
            : store ? '返回门店总览' : '返回家中', next);
    }
    return modal;
}
