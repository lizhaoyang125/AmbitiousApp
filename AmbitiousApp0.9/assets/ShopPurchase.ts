import { Color, Node, UIOpacity } from 'cc';
import { Cart, products, ShopState, skus, Sku } from './ShopState';
import { button, caption, cream, green, ink, money, orange, paint, part, styleButton } from './ShopUI';
import type { WarehouseAccess } from './CityWarehouse';
import { shopSuppliers } from './CityMap';
import { drawProduct } from './ShopVisual';

export function drawBackroom(modal: Node, shop: ShopState, close: () => void, onPurchase: () => void,
                             access:WarehouseAccess, inStore?:{openShelf:(sku:Sku)=>void;warehouse:()=>void;focus?:Sku}) {
    const remote=!inStore,focus=inStore?.focus;
    const card = part(modal, 'Backroom', 180, 390, 328, 600);
    card.on(Node.EventType.TOUCH_END, event => event.propagationStopped = true);
    const frame = paint(card);
    frame(4, 6, 328, 600, '#19291c66');
    frame(0, 0, 328, 600, green);
    frame(3, 3, 322, 594, cream);
    frame(3, 3, 322, 56, green);
    let cart: Cart = {};
    let page: Node;

    // Both views share the same pause and draft. Closing the modal discards the draft.
    function show(name: string) {
        if (page) {
            page.active = false;
            page.destroy();
        }
        page = part(card, name, 164, 300, 328, 600);
        return page;
    }

    function orderForm() {
        const form = show('Order');
        const box = paint(form);
        if(remote){
            caption(form,'Title',114,30,214,16,shop.storeName+' · 社区供货站',cream);
        }else{
            caption(form, 'Title', 58, 30, 100, 16, '社区供货站', cream);
            button(form,'Suppliers',139,30,54,'货源',()=>shopSuppliers(modal,undefined,access),'quiet');
            button(form,'Warehouse',198,30,54,'仓库',()=>inStore.warehouse(),'quiet');
        }
        button(form, 'History', 274, 30, 86, '进货记录', () => receipt(shop.purchases.length - 1), 'quiet');
        caption(form, 'Cash', 83, 84, 142, 15, '现金  ' + money(shop.cash), green);
        caption(form, 'Occupancy', 238, 84, 144, 15, '后仓 '+shop.occupied+'/'+shop.capacity+(shop.incoming?'  在途 '+shop.incoming:''), green);
        const bar = part(form, 'Capacity', 164, 111, 292, 12);
        ['商品 / 进价', '架上', '后仓', '进货数量'].forEach((name, i) =>
            caption(form, 'Heading' + i, [49, 103, 141, 241][i], 141, [83, 38, 38, 140][i], 13, name, ink));

        const controls = skus.map((sku, index) => {
            const item = products[sku];
            const stock = shop.stock[sku];
            const y = 186 + index * 64;
            if (index % 2 === 0) box(10, y - 30, 308, 60, '#f6e9c6');
            if (sku === focus) box(9, y - 30, 4, 60, orange);
            const row = part(form, sku, 164, y, 328, 60);
            drawProduct(paint(row), sku, 18, 16);
            caption(row, 'Product', 62, 20, 46, 14, item.name);
            caption(row, 'Cost', 62, 41, 46, 14, money(shop.purchaseCost(sku)), ink);
            caption(row, 'Shelf', 103, 30, 36, 16, shop.shelfCapacity(sku) ? String(stock.shelf) : '撤架', stock.shelf ? green : orange);
            caption(row, 'Stock', 141, 30, 36, 16, String(stock.backroom), stock.backroom ? green : orange);
            const quantity = caption(row, 'Count', 219, 30, 36, 17, '0', orange);
            function change(delta: number) {
                cart[sku] = Math.min(shop.capacity, Math.max(0, (cart[sku] || 0) + delta));
                update();
            }
            const less = button(row, 'Less', 181, 30, 38, '−', () => change(-1), 'quiet').addComponent(UIOpacity);
            button(row, 'More', 257, 30, 38, '＋', () => change(1));
            button(row, 'Six', 298, 30, 38, '+6', () => change(6));
            return () => {
                const count = cart[sku] || 0;
                quantity.string = String(count);
                less.opacity = count ? 255 : 100;
            };
        });
        for (let j = 0; j < 29; ++j) box(21 + j * 10, 412, 5, 1, '#ba9669');
        const units = caption(form, 'Units', 83, 440, 142, 16, '', ink);
        const total = caption(form, 'Total', 236, 440, 154, 19, '', orange);
        box(14, 461, 300, 40, '#e5e9cb');
        const balance = caption(form, 'Balance', 87, 481, 143, 14, '');
        const space = caption(form, 'Free', 237, 481, 144, 14, '');
        const hint = caption(form, 'Hint', 164, 523, 299, 14, '');
        button(form, 'Cancel', 78, 564, 122, '取消', close, 'quiet');
        let canBuy = false;
        const confirm = button(form, 'Confirm', 231, 564, 160, '确认进货', () => {
            if (!canBuy || !modal.activeInHierarchy || !form.active || (remote && !access.first.hasPlaced('desk'))) return;
            if (!shop.purchase(cart)) {
                update();
                return;
            }
            cart = {};
            onPurchase();
            receipt(shop.purchases.length - 1, true);
        }, 'disabled');

        function update() {
            const { order, error } = shop.quote(cart);
            controls.forEach(refresh => refresh());
            const draw = paint(bar);
            const used = Math.round(288 * (shop.occupied+shop.incoming) / shop.capacity);
            const added = Math.min(288 - used, Math.round(288 * order.units / shop.capacity));
            draw(0, 0, 292, 12, '#b69b6c');
            draw(2, 2, 288, 8, '#f9ebcc');
            if (used) draw(2, 2, used, 8, '#397158');
            if (added) draw(2 + used, 2, added, 8, order.spaceAfter < 0 ? orange : '#e9a23b');
            units.string = '共进货 ' + order.units + ' 件';
            total.string = '合计  ' + money(order.total);
            balance.string = order.cashAfter < 0 ? '还差 ' + money(-order.cashAfter) : '付后余额 ' + money(order.cashAfter);
            space.string = order.spaceAfter < 0 ? '超出 ' + (-order.spaceAfter) + ' 件' : '到货后可放 ' + order.spaceAfter + ' 件';
            const full = shop.freeBackroom===0;
            hint.string = full ? (shop.incoming?'已为在途配送预留后仓空间':'后仓已满，请先把商品补到货架') : error ||
                (remote?'由'+shop.storeName+'付款，立即送入该店后仓':shop.wages ? '营业时理货员会自动补充低库存商品' : '立即入库，之后请点货架补货');
            hint.color = new Color().fromHEX(full || (error && order.units) ? orange : ink);
            if (canBuy !== !error) {
                canBuy = !error;
                styleButton(confirm, canBuy ? 'accent' : 'disabled');
            }
        }
        update();
    }

    function receipt(index: number, arrived = false) {
        const sheet = show('Receipt');
        const box = paint(sheet);
        const order = shop.purchases[index];
        caption(sheet, 'Title', 164, 30, 290, 21, order?.toWarehouse?'周一配送 · 已存入城市仓库':order?.channel==='trade' ? '周一配送 · 贸易到货' : order?.wholesale ? '周一配送 · 批发到货'
            : order?.byManager ? '店长自动进货' : arrived ? '已到货 · 存入后仓' : '临时进货记录', cream);
        button(sheet, 'Return', 89, 562, 143, '返回进货', orderForm, 'quiet');
        button(sheet, 'Close', 239, 562, 143, remote?'回到电脑':'回到店内', close);
        if (!order) {
            caption(sheet, 'Empty', 164, 280, 284, 17, '今天还没有进货', ink);
            return;
        }
        caption(sheet, 'Index', 164, 97, 166, 16, '第 ' + (index + 1) + ' 笔 / 共 ' + shop.purchases.length + ' 笔');
        if (index > 0) button(sheet, 'Older', 54, 97, 68, '上一笔', () => receipt(index - 1), 'quiet');
        if (index + 1 < shop.purchases.length) button(sheet, 'Newer', 274, 97, 68, '下一笔', () => receipt(index + 1), 'quiet');
        box(18, 132, 292, 162, '#f6e9c6');
        order.lines.forEach(({ sku, count, cost }, i) => {
            const y = 154 + 39 * i;
            drawProduct(box, sku, 31, y - 14);
            caption(sheet, 'Name' + i, 91, y, 70, 15, products[sku].name);
            caption(sheet, 'Count' + i, 169, y, 90, 15, count + ' × ' + money(cost), ink);
            caption(sheet, 'Cost' + i, 260, y, 82, 16, money(count * cost));
        });
        caption(sheet, 'Total', 164, 323, 285, 19, '共 ' + order.units + ' 件    实付 ' + money(order.total), orange);
        caption(sheet, 'Balance', 164, 359, 285, 15, '当时余额 ' + money(order.cashAfter) + (order.toWarehouse?'    剩余容量 ':'    剩余仓位 ') + order.spaceAfter);
        box(18, 387, 292, 1, '#ba9669');
        caption(sheet, 'Spending', 164, 414, 290, 15, '今日进货支出  ' + money(shop.spending), ink);
        const refill = order.lines.find(line => line.sku === focus && shop.restockLimit(line.sku))
            || order.lines.find(line => shop.restockLimit(line.sku));
        if (!remote && arrived && refill) {
            button(sheet, 'ToShelf', 164, 479, 220, '去补货 · ' + products[refill.sku].name,
                () => inStore.openShelf(refill.sku));
        } else {
            caption(sheet, 'Guide', 164, 478, 288, 14, order.toWarehouse?'货物存放在城市仓库，可调拨至门店':shop.wages
                ? '营业时理货员会自动补充低库存商品' : remote?'已送至'+shop.storeName+'后仓，进店后可补货':'进货只入后仓，点货架可手动补货', ink);
        }
    }

    orderForm();
}
