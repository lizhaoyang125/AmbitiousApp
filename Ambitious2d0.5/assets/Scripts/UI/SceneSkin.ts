import { BlockInputEvents, Label, Layout, Node, Sprite, UITransform } from 'cc';
import { box, color, caption, card, child, paint, palette as p, place, storefront, styleControls, text, type } from './ShopTheme';

/** 现有 1080 × 2340 场景的排版。画布、按钮及事件绑定沿用编辑器中的节点。 */
export function skinStart(canvas: Node) {
    storefront(canvas, 380);
    canvas.getChildByName('LogoArea').active = false;
    const menu = canvas.getChildByName('MenuPanel');
    place(menu, 0, 0);
    menu.children.forEach((button, i) => place(button, 0, 415 - i * 223, 600, 142));
    const panel = place(canvas.getChildByName('PlayerInitPanel'), 0, -40, 920, 1170);
    card(panel, p.cream, p.edge, 28);
    place(panel.getChildByName('PanelTitle'), 0, 460, 560, 90);
    place(panel.getChildByName('BtnBack'), 344, 460, 160, 90);
    place(panel.getChildByName('TraitLabel'), 0, 82, 820, 560);
    place(panel.getChildByName('NameEditBox'), 0, -275, 770, 110);
    place(panel.getChildByName('BtnRandomTrait'), -200, -450, 370, 124);
    place(panel.getChildByName('BtnStartGame'), 200, -450, 370, 124);
    styleControls(canvas);
    const title = (name: string, y: number, size: number, ink: string) =>
        text(place(canvas.getChildByName(name), 0, y, 850, size*1.6).getComponent(Label), size, ink);
    title('TitleMain', 922, type.logo, p.paper);
    title('TitleSub', 808, type.title, p.gold);
    title('VersionLabel', -887, type.small, p.muted);
    text(panel.getChildByName('PanelTitle').getComponent(Label), type.title);
    const traits = text(panel.getChildByName('TraitLabel').getComponent(Label), type.body, p.edge, false);
    traits.enableWrapText = true;
    traits.horizontalAlign = Label.HorizontalAlign.LEFT;
}

function layoutPopup(root: Node) {
    const panel = root.getChildByName('Panel') || root;
    const mask = root.getChildByName('Mask') || child(root, 'Mask');
    mask.setSiblingIndex(0);
    place(mask, 0, 0, 6000, 2600);
    box(paint(mask), 0, 0, 6000, 2600, p.veil);
    if (!mask.getComponent(BlockInputEvents)) mask.addComponent(BlockInputEvents);
    const body = panel === root ? child(root, 'Frame') : panel;
    body.setSiblingIndex(1);
    const bg = card(place(body, 0, 0, 976, 1800), p.cream, p.pine, 30);
    box(bg, 0, 824, 968, 142, p.pine, 22);
    box(bg, 0, 754, 966, 9, p.orange);
    const title = panel.getChildByName('Title') || caption(panel, 'Title', '进货市场', 0, 0, 600).node;
    place(title, 0, 822, 690, 90);
    place(panel.getChildByName('CloseBtn'), 403, 822, 104, 96);
    const obsolete = root.getChildByName('PanelBg');
    if (obsolete) obsolete.active = false;

    switch (root.name) {
        case 'NewStorePanel': {
            place(panel.getChildByName('StepIndicator'), 0, 635, 540, 75);
            place(panel.getChildByName('ActionBar'), 0, -726);
            const info = panel.getChildByPath('ContentArea/Step4Confirm/ConfirmInfo');
            place(info, 0, 0, 800, 1000);
            info.getComponent(Label).horizontalAlign = Label.HorizontalAlign.LEFT;
            place(panel.getChildByPath('ContentArea/Step2Name/NameInput'), 0, 0, 720, 110);
            break;
        }
        case 'PurchasePanel': {
            place(panel.getChildByName('ModeTabs'), -150, 611);
            place(panel.getChildByName('CategoryTabs'), 0, 475);
            const list = panel.getChildByName('ProductList');
            const product = list.getChildByPath('content/ProductCard');
            list.getChildByName('content').getComponent(Layout).enabled = false;
            card(place(product.getChildByName('Background'), 0, 0, 870, 145));
            product.getChildByName('Icon').active = false;
            place(product.getChildByName('AddBtn'), 348, 0, 115, 90);
            place(list.getChildByName('CartSummary'), 0, -698);
            list.getChildByPath('CartSummary/TextSummary').getComponent(Sprite).enabled = false;
            place(list.getChildByName('ActionBar'), 0, -899);
            place(list.getChildByPath('ActionBar/BtnClear'), -202, 0, 246, 100);
            place(list.getChildByPath('ActionBar/BtnConfirm'), 146, 0, 356, 100);
            break;
        }
        case 'TalentPanel': {
            place(panel.getChildByName('ModeTabs'), -134, 596);
            const area = place(panel.getChildByName('ContentArea'), 0, 300);
            const recruit = area.getChildByName('RecruitmentContent');
            const manage = place(area.getChildByName('ManagementContent'), 0, 8);
            const row = manage.getChildByPath('EmployeeList/Employee_1');
            const actions = row.getChildByName('Actions');
            [row.parent, row, actions].forEach(n => n.getComponent(Layout).enabled = false);
            place(row.parent, 0, -108);
            place(manage.getChildByName('Header'), 0, 0);
            for (const line of [manage.getChildByName('Header'), row,
                recruit.getChildByName('Header'), recruit.getChildByPath('CandidateList/Candidate_1')]) {
                const columns = [-395,-277,-156,-50,55,187,363];
                line.children.forEach((c,i) => place(c, columns[i], 0, [92,127,92,92,92,160,150][i], 72));
            }
            place(actions.getChildByName('TrainBtn'), 0, 34, 130, 60);
            place(actions.getChildByName('FireBtn'), 0, -34, 130, 60);
            break;
        }
        case 'OrderPanel':
            for (const order of panel.getChildByPath('OrderList/content').children) {
                const info = order.getChildByName('ProductInfo');
                place(info, 0, 50);
                info.children.forEach((n,i) => place(n, i%2 ? 202 : -202, 50 - Math.floor(i/2)*75, 386, 64));
                place(order.getChildByName('ModeTag'), -224, 208, 372, 64);
                place(info.getChildByPath('CancelBtn/Label'), 0, 0, 236, 74);
                card(place(order, 0, order.name === 'WholesaleOrder' ? 112 : -427, 888, 506));
            }
            break;
        case 'IndustryPanel': {
            const scroll = panel.getChildByName('ScrollView');
            card(scroll);
            const shop = scroll.getChildByPath('view/StoreList/ShopCard');
            place(shop.getChildByName('ToggleBtn'), 390, 106, 156, 82);
            scroll.getChildByPath('scrollBar/bar').getComponent(Sprite).color = color(p.pine);
            break;
        }
    }
    return title.getComponent(Label);
}

export function skinMain(canvas: Node, home: Node, store: Node, popups: Node) {
    storefront(canvas, 240);
    place(home, 0, 0);
    const common = canvas.getChildByPath('HUDLayer/commonHUDLayer');
    const top = place(home.getChildByName('TopBar'), 0, 0);
    const day = place(top.getChildByName('DayLabel'), -281, 929, 362, 72);
    day.parent = common;
    const heads = [
        place(common.getChildByName('TimeLabel'), 260, 929, 222, 72),
        place(common.getChildByName('WeatherLabel'), 408, 929, 100, 72),
        place(common.getChildByName('MoneyLabel'), -277, 676, 348, 86),
        place(common.getChildByName('RatingLabel'), 291, 676, 266, 86),
        place(common.getChildByName('WarehouseLabel'), 199, -556, 449, 80),
    ];
    for (let i=1; i<=3; i++) place(common.getChildByName('BtnSpeed'+i), -375+(i-1)*133, -556, 118, 94);
    const tabs = place(home.getChildByName('TabBar'), 0, -966);
    tabs.getComponent(Layout).enabled = false;
    tabs.children.forEach((n,i) => place(n, (i-1.5)*232, 0, 216, 96));
    tabs.getChildByPath('TabMarket/Indicator').active = false;
    place(home.getChildByName('BtnGoShop'), 216, -814, 390, 120);
    place(home.getChildByName('BtnNewStore'), -216, -814, 390, 120);
    const back = place(common.getChildByName('BtnHome'), 0, -886, 430, 118);
    back.parent = store;
    const titles = popups.children
        .filter(n => n.getChildByName('CloseBtn') || n.getChildByPath('Panel/CloseBtn'))
        .map(layoutPopup);
    styleControls(canvas);
    titles.forEach(l => text(l, type.title, p.paper));
    text(day.getComponent(Label), type.action, p.paper);
    heads.forEach((n,i) => text(n.getComponent(Label), type.action, i<2 ? p.gold : p.pine));
    const name = caption(common, 'StoreName', '', 0, 484, 850, type.title);
    return { name, common };
}
