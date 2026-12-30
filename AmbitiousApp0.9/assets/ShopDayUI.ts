import { Label, Node, Sprite, SpriteFrame } from 'cc';
import { compareShelves, dailyWage, DayReport, expandedCapacity, expansionCost, Investment, lowStock, products, skus, ShopState, sportsDay } from './ShopState';
import { drawProduct } from './ShopVisual';
import { clockText, closing, ShopHours } from './ShopHours';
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

export function skipDialog(root: Node, hours: ShopHours, shop: ShopState, finish: (skip: boolean) => void) {
    const wave = hours.wave;
    const end = clockText(wave.end);
    const last = wave.end === closing;
    const { modal, card, box } = dayCard(root, 'Skip', 329, wave.name + '  ·  快进至 ' + end);
    const remaining = hours.waveEndCount - shop.ledger.length - shop.missed;
    caption(card, 'Remaining', 163, 82, 294, 17, '本波还有 ' + remaining + ' 位顾客未结算');
    box(14, 106, 298, 68, '#f6e9c6');
    skus.forEach((sku, i) => {
        const x = 52 + i * 74;
        const count = shop.stock[sku].shelf;
        caption(card, sku, x, 124, 70, 14, products[sku].name, ink);
        caption(card, sku + 'Stock', x, 152, 70, 17, shop.shelfCapacity(sku) ? count + ' 件' : '已撤架', count ? green : orange);
    });
    caption(card, 'Notice', 163, 201, 300, 15, shop.managed ? '店长会自动上架，预留租金后按需进货。' : shop.wages ? '理货员照常补货，后仓空了就会缺货。' : '按架上余量成交，不自动补货。', ink);
    caption(card, 'Risk', 163, 228, 300, 15, last ? '缺货记漏单，结完最后一单后扣租。' : '缺货记漏单，可先返回店内补货。', orange);
    button(card, 'Cancel', 87, 284, 134, '返回店内', () => finish(false), 'quiet');
    button(card, 'SkipNow', 238, 284, 138, last ? '快进至打烊' : '确认快进', () => finish(true), 'accent');
    return modal;
}

export function shelfDialog(root: Node, shop: ShopState, finish: (change: boolean) => void) {
    const { from, to, returning, space, shortage, allowed } = shop.shelfChange();
    const { modal, card, box } = dayCard(root, 'ShelfChange', 430, '开门前  ·  调整可乐区');
    const water = to === 'water';
    caption(card, 'Outlook', 163, 79, 300, 16, sportsDay(shop.day)
        ? '今日校运会，预计 28 人买水、2 人买可乐' : '今天客流正常，四种商品都有人买', ink);
    [from, to].forEach((sku, i) => {
        const x = 83 + 160 * i;
        box(x - 64, 104, 128, 99, i ? '#e0e8cb' : '#f6e9c6');
        caption(card, 'Label' + i, x, 121, 118, 13, i ? '换架后' : '当前', ink);
        for (let j = 0; j < 3; j++) drawProduct(box, sku, x - 37 + j * 27, 135);
        caption(card, 'Product' + i, x, 184, 118, 17, products[sku].name);
    });
    caption(card, 'Arrow', 163, 154, 30, 22, '→', ink);
    caption(card, 'Capacity', 163, 228, 300, 16, water
        ? '水架合计可放 ' + (shop.slots.water + shop.slots.cola) + ' 瓶，可乐暂停销售'
        : '矿泉水可放 ' + shop.slots.water + ' 瓶，可乐可放 ' + shop.slots.cola + ' 瓶');
    caption(card, 'Return', 163, 258, 300, 15, products[from].name + '退仓 ' + returning + ' 瓶    后仓空位 ' + space + ' 格', ink);
    box(14, 282, 298, 64, shortage ? '#f8dcb9' : '#f6e9c6');
    caption(card, 'Notice', 163, 300, 290, 15, shortage ? '还差 ' + shortage + ' 个仓位，暂时无法换架'
        : water ? '想买可乐的顾客会空手离开' : '可乐区将停止陈列矿泉水', orange);
    caption(card, 'Guide', 163, 326, 290, 14, shortage ? '可先给其他货架补货，腾出后仓空间'
        : shop.wages ? '换架免费，开门后自动补货' : '换架免费，之后需手动补货', ink);
    button(card, 'Cancel', 88, 386, 132, '保持原样', () => finish(false), 'quiet');
    button(card, 'Confirm', 238, 386, 140, shortage ? '仓位不足' : water ? '换成水架' : '换回可乐架',
        () => { if (allowed) finish(true); }, allowed ? 'accent' : 'disabled');
    return modal;
}

export function investmentDialog(root: Node, shop: ShopState, portrait: SpriteFrame,
                                 finish: (option?: Investment | 'cancel') => void) {
    const active = shop.wages > 0;
    const { modal, card, box } = dayCard(root, 'Investment', 542, active || shop.layout ? '今日排班' : '第一笔投资  ·  二选一');
    caption(card, 'Balance', 163, 79, 300, 17, '可用现金  ' + money(shop.cash), ink);
    const options: Investment[] = ['shelves', 'clerk'];
    let selected: Investment = active || shop.layout || shop.cash < expansionCost ? 'clerk' : 'shelves';
    const preview = caption(card, 'Preview', 163, 423, 300, 16, '');
    const guide = caption(card, 'Guide', 163, 452, 300, 14, '', ink);
    const choices = options.map((option, i) => {
        const row = part(card, option, 163, 170 + i * 150, 298, 140);
        const shelves = option === 'shelves';
        const name = shelves ? '货架扩容' : '兼职理货员';
        caption(row, 'Title', 98, 25, 164, 18, name);
        caption(row, 'Cost', 234, 25, 110, 16, shelves ? shop.layout ? '独立升级' : money(expansionCost) + ' 一次' : money(dailyWage) + ' / 天', orange);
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
        const lines = shelves && shop.layout ? ['已启用自定义布局', '请在「装修布局」中', '选择单个货架升级']
            : shelves ? ['每架 6 件增至 ' + expandedCapacity + ' 件', '永久生效，仍需手动补货', '整店扩容后不能再雇理货员']
            : ['架上剩 ' + lowStock + ' 件及以下就补货', '只搬后仓现货，快进也有效', '次日自动续排，开门前可取消'];
        lines.forEach((line, j) => caption(row, 'Rule' + j, 181, 56 + j * 28, 214, 14, line, ink));
        row.on(Node.EventType.TOUCH_END, () => {
            if (active || (shop.layout && shelves)) return;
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
            : remaining < 0 ? '现金不足' : selected === 'shelves' ? '确认扩容' : '确认雇用';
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
    const canCompare = report.day > 1;
    const detailed = (report.day >= 3 || !!report.investment) && report.manualFills !== undefined;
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
        const values = [products[line.sku].name, line.sold, line.missed, money(line.revenue), money(line.cost)];
        values.forEach((value, j) => caption(card, line.sku + j, columns[j], y, j === 0 ? 72 : 54,
            15, String(value), j === 2 && line.missed ? orange : green));
    });
    ['合计', report.sold, report.missed, money(report.revenue), money(report.cost)].forEach((value, j) =>
        caption(card, 'Total' + j, columns[j], 247, 57, 15, String(value), ink));
    for (let i = 0; i < 30; i++) box(16 + i * 10, 268, 5, 1, '#ba9669');
    const rows: [string, number][] = [
        ['销售毛利', report.gross], ['当日租金', report.rent], ['当日利润', report.profit],
        ['开店现金', report.openingCash], ['进货支出', report.spending], ['打烊现金', report.closingCash],
    ];
    if (detailed) {
        if (report.wages) rows.splice(2, 0, [report.managed ? '店长工资' : '理货工资', report.wages]);
        else rows.splice(5, 0, [report.capacities ? '装修支出' : report.slotCapacity === expandedCapacity ? '货架扩容' : '投资支出', report.investment]);
        if (report.branchPayment) rows.splice(rows.length - 1, 0, ['分店拨款', report.branchPayment]);
        if (report.wages && report.investment) rows.splice(rows.length - 1, 0, ['装修支出', report.investment]);
        const expense = (r: DayReport) => (r.branchPayment || 0) + r.rent + r.spending + (r.wages || 0) + (r.investment || 0);
        caption(card, 'Work', 163, 529, 300, 15, '手动补货 ' + report.manualFills + ' 次    自动补货 ' + report.autoFills + ' 次');
        const delta = (n: number) => (n > 0 ? '+' : '') + n;
        const trend = previous && previous.manualFills !== undefined
            ? '比昨天  漏单 ' + delta(report.missed - previous.missed) + '    手动 ' + delta(report.manualFills - previous.manualFills)
                + '    支出 ' + delta(expense(report) - expense(previous)) + ' 元'
            : '今日总支出 ' + money(expense(report));
        caption(card, 'Trend', 163, 555, 302, 14, trend, ink);
    }
    rows.forEach(([label, value], i) => {
        const y = detailed ? 289 + i * (rows.length > 7 ? 204 / (rows.length - 1) : 34) : archive ? 292 + i * 36 + (i >= 3 ? 12 : 0) : 288 + i * 32 + (i >= 3 ? 10 : 0);
        const strong = label === '当日利润' || label === '打烊现金';
        if (strong) box(14, y - 16, 298, 32, value < 0 ? '#f8dcb9' : '#e0e8cb');
        caption(card, 'Label' + i, 80, y, 128, strong ? 17 : 15, label, ink);
        caption(card, 'Amount' + i, 243, y, 128, strong ? 19 : 16, money(value), value < 0 ? orange : green);
    });
    const loss = (line: DayReport['items'][number]) =>
        line.missed * (products[line.sku].price - products[line.sku].cost);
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
            : report.day % 7 === 6 ? '周日预计 60 人 · 晚上可批发订货'
            : report.day % 7 === 5 ? '周末每天预计 60 人 · 记得提前备货'
            : sportsDay(report.day + 1)
            ? '明天校运会 · 矿泉水热销，可提前换架'
            : report.day === 2 ? '明天可投资 · 扩容货架或雇用理货员'
            : report.managed ? '明天店长继续托管，工资自动扣除'
            : report.wages ? (report.closingCash >= dailyWage ? '明天自动续排 · 开门前可取消' : '余额不足，明天不续排理货员')
            : '明天客流正常 · 开门前可调整货架', orange);
        button(card, 'NextDay', 163, 566 + extra, 286, report.day % 7 === 0 ? '周日  ·  查看周报与订货 ›'
            : store ? '返回两店总览' : '第 ' + (report.day + 1) + ' 天  ·  开门前备货', next);
    }
    return modal;
}
