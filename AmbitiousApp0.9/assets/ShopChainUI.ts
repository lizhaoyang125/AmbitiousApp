import { Label, Node } from 'cc';
import { branchCash, branchFunding, chainTotals, chainUnlock, initialCash, initialStockCost, managerWage,
    setupFee, ShopState, Site, siteTerms, Tenure, tenureNames, weekday } from './ShopState';
import { area, sizes } from './ShopLayout';
import { dayCard } from './ShopDayUI';
import { button, caption, cream, green, ink, money, orange, paint, part, styleButton } from './ShopUI';

type Action = 'back' | 'manage' | 'fund' | 'switch' | 'receipt' | 'otherReceipt' | 'next';
type Choose = (action: Action) => void;

function description(shop: ShopState) {
    return tenureNames[shop.site.mode] + ' ' + area(shop.site.size) + '㎡';
}

export function siteDialog(root: Node, first: ShopState | undefined, choose: (site?: Site) => void) {
    const { modal, card, box } = dayCard(root, 'ChooseSite', 676, first ? '开设分店  ·  选择店面' : '小满便利店  ·  选择首店');
    let mode: Tenure = 'rent';
    let size = 0;
    const cash = first ? first.cash : initialCash;
    const modes: Tenure[] = ['rent', 'build', 'buy'];
    const tabs = modes.map((m, i) => button(card, 'Mode_' + m, 65 + 98*i, 88, 92, tenureNames[m],
        () => { mode = m; render(); }));
    const terms = caption(card, 'Terms', 163, 128, 300, 14, '', ink);
    const rows = sizes.map((s, i) => {
        const row = part(card, 'Size' + i, 163, 179 + i*70, 296, 64);
        const mark = caption(row, 'Mark', 15, 32, 22, 16, '');
        caption(row, 'Size', 82, 19, 116, 17, s.name + '  ' + area(i) + '㎡');
        caption(row, 'Capacity', 99, 45, 154, 13, '最多 ' + s.racks + ' 货架 / ' + s.counters + ' 收银台', ink);
        const fee = caption(row, 'Fee', 232, 20, 116, 16, '');
        const note = caption(row, 'Note', 232, 45, 116, 13, '', ink);
        row.on(Node.EventType.TOUCH_END, () => { size = i; render(); });
        return { row, mark, fee, note };
    });
    caption(card, 'Area', 163, 442, 300, 14, '每 4 格为 1㎡   ·   中型及以上可滑动查看', ink);
    box(15, 465, 296, 91, '#f4e5bf');
    caption(card, 'Cash', 163, 483, 288, 15, (first ? '首店现金  ' : '启动资金  ') + money(cash));
    const costs = caption(card, 'Costs', 163, 510, 288, 13, '', ink);
    const after = caption(card, 'After', 163, 537, 288, 16, '', orange);
    caption(card, 'Lock', 163, 579, 302, 14, first ? '面积固定，首店持续托管并预留当日租金' : '确认后面积固定，装修时可自由摆放设施', ink);
    if (first) button(card, 'Cancel', 79, 626, 124, '返回', () => choose(), 'quiet');
    const due = () => (first ? branchFunding : 0) + siteTerms({ size, mode }).upfront;
    const gap = () => due() + (first?.rent ?? 0) - cash;
    const confirm = button(card, 'Confirm', first ? 229 : 163, 626, first ? 158 : 294, '', () => {
        if (gap() <= 0) choose({ size, mode });
    });
    function render() {
        tabs.forEach((tab, i) => styleButton(tab, modes[i] === mode ? 'primary' : 'quiet'));
        terms.string = mode === 'rent' ? '确认时无需付款，每天打烊时收取租金' : mode === 'build' ? '先付建造费，每天打烊时收取地租' : '一次付清房款，免每日租金';
        rows.forEach(({ row, mark, fee, note }, i) => {
            const rect = paint(row);
            rect(0, 0, 296, 64, i === size ? green : '#d6bd92');
            rect(2, 2, 292, 60, i === size ? '#dcebcf' : '#fff6de');
            mark.string = i === size ? '›' : '';
            const t = siteTerms({ size: i, mode });
            fee.string = t.upfront ? money(t.upfront) : money(t.rent) + ' / 天';
            note.string = mode === 'build' ? '地租 ' + money(t.rent) + ' / 天' : mode === 'rent' ? '无需首付' : '免租金';
        });
        const t = siteTerms({ size, mode });
        costs.string = first ? '开店 ' + money(setupFee) + '  进货 ' + money(initialStockCost) + '  转入分店 ' + money(branchCash)
            : sizes[size].width + '×' + sizes[size].height + ' 格  ·  ' + tenureNames[mode] + ' ' + sizes[size].name + '店  ·  每日租金 ' + money(t.rent);
        after.string = (first ? '共拨款 ' : '当场支付 ') + money(due()) + (first ? '   首店剩余 ' : '   剩余现金 ') + money(cash-due());
        confirm.getChildByName('Title').getComponent(Label).string = gap() > 0 ? '还差 ' + money(gap())
            : first ? '确认开设分店' : '确认选择  ·  ' + area(size) + '㎡';
        styleButton(confirm, gap() > 0 ? 'disabled' : 'accent');
    }
    render();
    return modal;
}

export function chainDialog(root: Node, current: ShopState, other: ShopState | undefined, choose: Choose) {
    const first = current.branch ? other : current;
    const branch = current.branch ? current : other;
    const day = first.day;
    const closed = first.closed;
    const { modal, card, box } = dayCard(root, 'Chain', 640,
        '第 ' + day + ' 天  ·  ' + weekday(day) + (closed ? '  ·  打烊总览' : '  ·  门店管理'));
    if (!branch) {
        box(14, 70, 298, 80, '#e0e8cb');
        caption(card, 'Status', 163, 93, 288, 18, '首店  ·  ' + description(first) + '  ·  ' + (first.managed ? '店长托管' : first.wages ? '理货员在岗' : '自主经营'));
        caption(card, 'Cash', 163, 127, 288, 16, '可用现金 ' + money(first.cash) + '    今日工资 ' + money(first.wages), ink);
        caption(card, 'Manager', 163, 187, 294, 18, '店长托管    每天 ' + money(managerWage));
        caption(card, 'Work', 163, 222, 294, 15, '自动上架，顾客所需商品库存不足 3 件时', ink);
        caption(card, 'Purchase', 163, 249, 294, 15, '预留租金，按现金和仓位最多进 6 件', ink);
        caption(card, 'Pay', 163, 276, 294, 14, '接替理货员，工资不叠加，开分店前可解聘', ink);
        const locked = day < chainUnlock ? '第 ' + chainUnlock + ' 天开放托管' : !first.canManage ? '请在开门前安排店长'
            : first.cash + first.wages < managerWage ? '现金不足' : '';
        button(card, 'ManagerAction', 163, 321, 274, locked || (first.managed ? '解除托管' : '聘请店长'),
            () => { if (!locked) choose('manage'); }, locked ? 'disabled' : first.managed ? 'quiet' : 'primary');
        box(14, 361, 298, 1, '#ba9669');
        caption(card, 'Branch', 163, 394, 294, 18, '第二家店    最低拨款 ' + money(branchFunding));
        caption(card, 'Cost', 163, 429, 294, 15, '含开店费、首批库存和 ' + money(branchCash) + ' 分店现金', ink);
        const gap = branchFunding + first.rent - first.cash;
        caption(card, 'Rule', 163, 457, 294, 14, '首店预留租金 ' + money(first.rent) + '，开分店后持续托管', ink);
        const reason = !first.managed ? '请先聘请店长' : !first.canManage ? '请在开门前办理' : gap > 0 ? '还差 ' + money(gap) : '';
        button(card, 'Fund', 163, 509, 274, reason || '选择分店面积 ›', () => { if (!reason) choose('fund'); }, reason ? 'disabled' : 'accent');
        button(card, 'Back', 163, 591, 274, '返回首店', () => choose('back'), 'quiet');
        return modal;
    }
    const columns = [53, 125, 197, 271];
    const values = [chainTotals(first), chainTotals(branch), chainTotals(first, branch)];
    const rows: [string, keyof typeof values[0]][] = [
        ['现金', 'cash'], ['库存货值', 'inventory'], ['成交', 'sold'], ['漏单', 'missed'], ['收入', 'revenue'],
        ['进货', 'spending'], ['毛利', 'gross'], ['工资', 'wages'], ['租金', 'rent'], [closed ? '利润' : '预计利润', 'profit'],
    ];
    box(13, 68, 300, 32, green);
    ['今日', '首店', '分店', '合计'].forEach((name, i) => caption(card, 'Head' + i, columns[i], 84, 70, 15, name, cream));
    rows.forEach(([name, key], i) => {
        const y = 117 + i * 29;
        if (i % 2 === 0 || key === 'profit') box(13, y - 14, 300, 28, key === 'profit' ? '#e0e8cb' : '#f6e9c6');
        caption(card, 'Row' + i, columns[0], y, 72, 14, name, ink);
        values.forEach((v, j) => {
            const n = v[key];
            caption(card, key + j, columns[j + 1], y, 70, 15, key === 'sold' || key === 'missed' ? String(n) : money(n),
                n < 0 || (key === 'missed' && n > 0) ? orange : green);
        });
    });
    caption(card, 'Funds', 163, 410, 300, 14, first.branchPayment
        ? '拨款 ' + money(first.branchPayment) + ' 含内部转款 ' + money(branchCash) + '，两店净投资 ' + money(values[2].investment)
        : '两店投资支出 ' + money(values[2].investment) + '    经营利润已计租金和工资', ink);
    caption(card, 'Staff', 163, 441, 300, 15, '首店托管 ' + description(first) + '   /   分店' + (branch.wages ? '理货 ' : '手动 ') + description(branch));
    if (closed) {
        const sunday = day % 7 === 0;
        caption(card, 'Hint', 163, 474, 300, 14, sunday ? '分别查看小票和周报订货，再一起进入周一' : '今日已结账，可分别查看两店小票', ink);
        [first, branch].forEach((shop, i) => button(card, 'Receipt' + i, 86 + 154 * i, 521, 140,
            (i ? '分店' : '首店') + (shop.delivery ? ' · 已订货' : '小票 ›'),
            () => choose(shop === current ? 'receipt' : 'otherReceipt'), 'quiet'));
        button(card, 'Next', 163, 591, 294, sunday ? '两店进入周一备货' : '第 ' + (day + 1) + ' 天  ·  两店备货', () => choose('next'));
    } else {
        caption(card, 'Active', 163, 477, 300, 16, '当前在' + (current.branch ? '分店' : '首店') + '  ·  两店同步开门和打烊', ink);
        caption(card, 'Hint', 163, 511, 300, 14, current.admitted ? '切店会结清当前顾客，空架记漏单' : '请分别备货，营业时两店各自接待顾客', orange);
        button(card, 'Back', 86, 583, 140, '返回', () => choose('back'), 'quiet');
        button(card, 'Switch', 240, 583, 140, '切到' + (current.branch ? '首店' : '分店') + ' ›', () => choose('switch'));
    }
    return modal;
}
