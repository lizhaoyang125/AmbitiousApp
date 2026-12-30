import { Color, Node } from 'cc';
import { Cart, caseSize, products, Purchase, ShopState, skus, wholesaleCost } from './ShopState';
import { button, caption, green, ink, money, orange, paint, part, styleButton } from './ShopUI';
import { dayCard } from './ShopDayUI';
import { drawProduct } from './ShopVisual';

export function weekReport(root: Node, shop: ShopState, end: number, back: () => void,
                           actions?: { order: () => void; skip: () => void }, store = '') {
    const week = shop.week(end);
    const { modal, card, box } = dayCard(root, 'Week', 616, store + '第 ' + week.number + ' 周  ·  经营周报');
    caption(card, 'Range', 163, 75, 296, 14, '第 ' + week.start + ' 至 ' + end + ' 天    共接待 ' + (week.sold + week.missed) + ' 人', ink);
    const xs = [48, 107, 159, 210, 274];
    ['商品', '售出', '漏单', '余货', '占用资金'].forEach((text, i) => caption(card, 'Col' + i, xs[i], 105, 76, 14, text, ink));
    [...week.items, week].forEach((line, i) => {
        const y = 136 + 32 * i;
        const name = 'sku' in line ? products[line.sku].name : '合计';
        if (i % 2 === 0) box(12, y - 15, 302, 30, i === 4 ? '#e0e8cb' : '#f6e9c6');
        const cost = line.capital === undefined ? '—' : money(line.capital);
        [name, line.sold, line.missed, line.left ?? '—', cost].forEach((v, j) =>
            caption(card, 'Row' + i + '_' + j, xs[j], y, j === 4 ? 74 : 56, 15, String(v), j === 2 && line.missed ? orange : green));
    });
    caption(card, 'Loss', 163, 301, 300, 15, '按临时进价估算，漏单少赚 ' + money(week.missedGross), orange);
    caption(card, 'StockRule', 163, 326, 302, 13, week.capital === undefined
        ? '横线表示旧档没有记录该项' : '余货含货架和后仓，按实际进价计算占款', ink);
    box(13, 345, 300, 1, '#c7ad83');
    const stats: [string, number][] = [
        ['销售收入', week.revenue], ['销售毛利', week.gross], ['进货支出', week.spending],
        ['租金与工资', week.rent + week.wages], [week.branchPayment ? '投资与分店拨款' : '投资支出', week.investment + week.branchPayment], ['经营利润', week.profit],
    ];
    stats.forEach(([name, value], i) => {
        const x = i % 2 ? 238 : 88, y = 366 + Math.floor(i / 2) * 54;
        caption(card, 'Key' + i, x, y, 140, 14, name, ink);
        caption(card, 'Amount' + i, x, y + 23, 140, 18, money(value), value < 0 ? orange : green);
    });
    box(14, 520, 298, 33, '#e0e8cb');
    caption(card, 'Cash', 163, 536, 294, 16, '周末现金  ' + money(week.cash));
    if (actions) {
        button(card, 'Back', 59, 578, 88, '回小票', back, 'quiet');
        button(card, 'Skip', 154, 578, 90, store ? '回总览' : '不订货', actions.skip, 'quiet');
        button(card, 'Order', 263, 578, 114, '批发订货 ›', actions.order, 'accent');
    } else button(card, 'Back', 163, 578, 286, '返回历史小票', back);
    return modal;
}

export function wholesaleForm(root: Node, shop: ShopState, back: () => void, submit: (cart: Cart) => void) {
    const { modal, card, box } = dayCard(root, 'Wholesale', 644, '周日订货  ·  周一配送');
    const cart: Cart = {};
    caption(card, 'Terms', 163, 78, 298, 16, '每箱 ' + caseSize + ' 件，批发八折，到货扣款');
    caption(card, 'Warehouse', 163, 107, 300, 14,
        '后仓 ' + shop.occupied + ' / ' + shop.capacity + '     现金 ' + money(shop.cash) + '     预留工资 ' + money(shop.nextWage), ink);
    ['商品', '每件 临时 / 批发', '订货箱数'].forEach((t, i) =>
        caption(card, 'Head' + i, [45, 128, 242][i], 142, [70, 114, 125][i], 13, t, ink));
    const rows = skus.map((sku, i) => {
        const y = 187 + 59 * i;
        if (i % 2 === 0) box(10, y - 29, 306, 58, '#f6e9c6');
        const item = products[sku];
        caption(card, 'Name' + i, 46, y - 10, 68, 15, item.name);
        caption(card, 'Stock' + i, 46, y + 11, 68, 12, '余 ' + (shop.stock[sku].backroom + shop.stock[sku].shelf) + ' 件', ink);
        caption(card, 'Price' + i, 126, y, 95, 15, money(item.cost) + ' / ' + money(wholesaleCost(sku)), ink);
        const quantity = caption(card, 'Count' + i, 244, y, 46, 17, '0');
        function change(delta: number) {
            cart[sku] = Math.max(0, Math.min(shop.capacity, (cart[sku] || 0) + delta * caseSize));
            update();
        }
        button(card, 'Less' + i, 198, y, 42, '−', () => change(-1), 'quiet');
        button(card, 'More' + i, 290, y, 42, '＋', () => change(1));
        return () => quantity.string = String((cart[sku] || 0) / caseSize);
    });
    box(13, 411, 300, 92, '#e0e8cb');
    const total = caption(card, 'Total', 163, 434, 292, 18, '');
    const save = caption(card, 'Save', 163, 462, 292, 15, '', ink);
    const left = caption(card, 'Left', 163, 486, 294, 14, '');
    const space = caption(card, 'Space', 163, 529, 300, 16, '');
    const hint = caption(card, 'Hint', 163, 557, 304, 14, '');
    button(card, 'Back', 87, 603, 138, '返回周报', back, 'quiet');
    const confirm = button(card, 'Confirm', 239, 603, 138, '确认订货', () => {
        if (modal.active && !shop.wholesaleQuote(cart).error) submit(cart);
    });
    function update() {
        rows.forEach(refresh => refresh());
        const { order, retail, error } = shop.wholesaleQuote(cart);
        total.string = order.units + ' 件    批发合计 ' + money(order.total);
        save.string = '临时进货 ' + money(retail) + '    可省 ' + money(retail - order.total);
        left.string = order.cashAfter < 0 ? '现金还差 ' + money(-order.cashAfter) : '到货后余额 ' + money(order.cashAfter);
        space.string = order.spaceAfter < 0 ? '超过后仓容量 ' + (-order.spaceAfter) + ' 件'
            : '到货后占用 ' + (shop.capacity - order.spaceAfter) + ' / ' + shop.capacity + '    剩 ' + order.spaceAfter + ' 格';
        space.color = new Color().fromHEX(order.spaceAfter < 0 ? orange : green);
        hint.string = order.spaceAfter < 0 ? '整单无法入仓，请减少箱数' : error || '周一开门前送入后仓，周日可撤单';
        hint.color = new Color().fromHEX(error && order.units ? orange : ink);
        styleButton(confirm, error ? 'disabled' : 'accent');
    }
    update();
    return modal;
}

export function deliveryCard(root: Node, order: Purchase, proceed: () => void, cancel?: () => void, store = '', more = false) {
    const { modal, card, box } = dayCard(root, 'Delivery', 474, store ? store + (cancel ? '已订货 · 等待周一配送' : '到货 · 已存入后仓') : cancel ? '已订货  ·  等待周一配送' : '周一到货  ·  已存入后仓');
    caption(card, 'Status', 163, 82, 300, 16, cancel ? '尚未扣款，货物将在开门前送达' : '已扣款，可在后仓查看进货记录', ink);
    box(13, 106, 300, 162, '#f6e9c6');
    order.lines.forEach(({ sku, count, cost }, i) => {
        const y = 128 + i * 39;
        drawProduct(paint(part(card, 'Icon' + i, 38, y, 24, 30)), sku, 2, 0);
        caption(card, 'Item' + i, 91, y, 70, 15, products[sku].name);
        caption(card, 'Line' + i, 175, y, 98, 15, count + ' × ' + money(cost), ink);
        caption(card, 'Sum' + i, 269, y, 70, 16, money(cost * count));
    });
    const retail = order.lines.reduce((n, line) => n + products[line.sku].cost * line.count, 0);
    caption(card, 'Total', 163, 298, 300, 19, '共 ' + order.units + ' 件    合计 ' + money(order.total));
    caption(card, 'Saved', 163, 333, 290, 16, '比临时进货节省 ' + money(retail - order.total), orange);
    caption(card, 'Space', 163, 371, 300, 15, '到货后余额 ' + money(order.cashAfter) + '    剩余 ' + order.spaceAfter + ' 格', ink);
    if (cancel) button(card, 'Cancel', 80, 427, 124, '撤单', cancel, 'quiet');
    button(card, 'Proceed', cancel ? 231 : 163, 427, cancel ? 160 : 286, cancel ? (store ? '返回两店总览' : '进入周一收货') : more ? '下一家到货单' : '回店备货', proceed);
    return modal;
}
