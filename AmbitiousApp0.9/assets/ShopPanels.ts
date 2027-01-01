import { Node, UIOpacity } from 'cc';
import { displayName } from './ShopDisplay';
import { format, products, ShopState, skus, Sku } from './ShopState';
import { button, caption, cream, green, ink, money, orange, paint, part } from './ShopUI';
import type { WarehouseAccess } from './CityWarehouse';
import { drawBackroom } from './ShopPurchase';

export type Panel = Sku | 'credits' | 'ledger' | 'backroom';
interface PanelActions {
    onClose: () => void;
    onWarehouse: () => void;
    access:WarehouseAccess;
    onRestock: (sku: Sku, amount: number) => void;
    onPurchase: () => void;
    onHistory: () => void;
    navigate: (page: Panel, focus?: Sku) => void;
}

export function openPanel(root: Node, shop: ShopState, target: Panel, actions: PanelActions, focus?: Sku) {
    const modal = part(root, 'Details', 180, 390, 360, 780);
    paint(modal)(0, 0, 360, 780, '#162b27a8');
    const close = () => {
        if (!modal.active) return;
        modal.active = false;
        modal.destroy();
        actions.onClose();
    };
    modal.on(Node.EventType.TOUCH_END, close);
    if (target === 'backroom') {
        drawBackroom(modal, shop, close, actions.onPurchase, actions.access, {
            focus,warehouse:actions.onWarehouse,openShelf:sku=>{
                close();
                actions.navigate(sku);
            }
        });
        return modal;
    }
    const height = target === 'credits' ? 304 : target === 'ledger' && (shop.managed || shop.adPayment) ? 490 : 442;
    const card = part(modal, 'Card', 180, 390, 284, height);
    card.on(Node.EventType.TOUCH_END, event => event.propagationStopped = true);
    const box = paint(card);
    box(4, 6, 284, height, '#19291c66');
    box(0, 0, 284, height, green);
    box(3, 3, 278, height - 6, cream);
    box(3, 3, 278, 49, green);
    button(card, 'Close', 142, height - 38, 240, '关闭', close, 'quiet');
    if (target === 'credits') {
        caption(card, 'Title', 142, 26, 252, 20, '美术署名', cream);
        caption(card, 'Interior', 142, 78, 260, 15, 'Super Retro World · 室内与角色', ink);
        ['Gif  @gif_not_jif', 'Noiracide  @Noiracide', 'Romi  @DessRomaric'].forEach((line, i) =>
            caption(card, 'Artist' + i, 142, 107 + i * 23, 252, 14, line));
        caption(card, 'Interface', 142, 194, 252, 15, 'Modern User Interface · 图标', ink);
        caption(card, 'ArtistUI', 142, 218, 252, 14, 'LimeZu');
        return modal;
    }
    if (target === 'ledger') {
        const history = shop.history.length > 0;
        caption(card, 'Title', history ? 86 : 142, 26, history ? 156 : 252, 18, '第 ' + shop.day + ' 天 · 流水', cream);
        if (history) button(card, 'History', 220, 26, 102, '历史小票', () => {
            close();
            actions.onHistory();
        }, 'quiet');
        const columns = [53, 119, 175, 231];
        ['商品', '需求', '成交', '漏单'].forEach((label, i) =>
            caption(card, 'Heading' + i, columns[i], 75, 62, 14, label, ink));
        skus.forEach((sku, i) => {
            const sold = shop.ledger.filter(sale => sale.sku === sku).length;
            const row = [products[sku].name, shop.demand[sku], sold, shop.misses[sku]];
            const y = 105 + i * 29;
            if (i % 2 === 0) box(14, y - 14, 256, 28, '#f5e7c0');
            row.forEach((value, j) => caption(card, sku + j, columns[j], y, 62, 15, String(value),
                j === 3 && value ? orange : green));
        });
        caption(card, 'Summary', 142, 227, 256, 15,
            '已收款 ' + shop.ledger.length + ' 单    漏单 ' + shop.missed + ' 单', green);
        box(20, 246, 244, 1, '#c7ad83');
        const rows: [string, number][] = [['销售收入', shop.revenue], ['已售成本', shop.cost],
            ['销售毛利', shop.gross], ['漏单少赚（估算）', shop.missedGross], ['进货支出', shop.spending]];
        if (shop.day >= 3 || shop.investment) rows.push(shop.wages ? [shop.managed ? '店长工资' : '理货工资', shop.wages] : ['投资支出', shop.investment]);
        if(shop.adPayment)rows.push(['广告投放',shop.adPayment]);
        if (shop.branchPayment) rows.push(['分店拨款', shop.branchPayment]);
        if (shop.wages && shop.investment) rows.push(['投资支出', shop.investment]);
        rows.forEach(([label, value], i) => {
            const y = 261 + i * (rows.length > 5 ? 22 : 25);
            caption(card, 'Key' + i, 91, y, 156, 15, label, ink);
            caption(card, 'Value' + i, 216, y, 94, 16, money(value), i === 3 ? orange : green);
        });
        return modal;
    }

    const sku = target;
    const item = products[sku];
    const stock = shop.stock[sku];
    const max = shop.restockLimit(sku);
    const capacity = shop.shelfCapacity(sku);
    caption(card, 'Title', 142, 26, 252, 20, item.name+' · '+displayName(format,sku)+'合计', cream);
    const rows = [
        ['架上 / 容量', stock.shelf + ' / ' + capacity],
        ['后仓库存', stock.backroom + ' 件'],
        ['下一件成本', money(shop.nextCost(sku))],
        [shop.promotion()?.sku===sku?'促销售价':'售价', money(shop.unitPrice(sku))],
        ['下一件毛利', money(shop.unitPrice(sku) - shop.nextCost(sku))],
    ];
    rows.forEach(([key, value], i) => {
        caption(card, 'Key' + i, 78, 76 + i * 30, 130, 16, key, ink);
        caption(card, 'Value' + i, 210, 76 + i * 30, 118, 17, value, i === 4 ? orange : green);
    });
    for (let j = 0; j < 24; j++) box(23 + j * 10, 218, 5, 1, '#c7ad83');
    if (!max) {
        const full = stock.shelf === capacity;
        caption(card, 'Reason', 142, 267, 240, 18, full ? '货架已满' : '后仓无货', full ? green : orange);
        caption(card, 'Guide', 142, 306, 250, 14, full ? '顾客取货后就可以补货' : '需要先进货才能继续补货', ink);
        if (!full) button(card, 'Purchase', 142, 357, 240, '去后仓进货', () => {
            close();
            actions.navigate('backroom', sku);
        });
        return modal;
    }

    let quantity = max;
    caption(card, 'Prompt', 142, 240, 254, 14, '从后仓补货 · 不扣现金', ink);
    const amount = caption(card, 'Amount', 142, 278, 88, 21, '');
    const preview = caption(card, 'Preview', 142, 316, 256, 14, '', ink);
    const less = button(card, 'Less', 55, 278, 62, '－', () => select(quantity - 1)).addComponent(UIOpacity);
    const more = button(card, 'More', 229, 278, 62, '＋', () => select(quantity + 1)).addComponent(UIOpacity);
    function select(count: number) {
        quantity = Math.max(1, Math.min(max, count));
        amount.string = quantity + ' 件';
        less.opacity = quantity === 1 ? 110 : 255;
        more.opacity = quantity === max ? 110 : 255;
        preview.string = '补后架上 ' + (stock.shelf + quantity) + ' 件    后仓 ' + (stock.backroom - quantity) + ' 件';
    }
    function confirm(count: number) {
        if (!modal.active || !shop.restock(sku, count)) return;
        close();
        actions.onRestock(sku, count);
    }
    select(max);
    button(card, 'Fill', 79, 357, 114, max + stock.shelf < capacity ? '全部上架' : '一键补满',
        () => confirm(max));
    button(card, 'Confirm', 205, 357, 114, '确认补货', () => confirm(quantity), 'accent');
    return modal;
}
