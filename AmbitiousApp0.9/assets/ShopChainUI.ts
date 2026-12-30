import { Node } from 'cc';
import { branchCash, branchFunding, chainTotals, chainUnlock, dailyRent, initialStockCost, managerWage,
    setupFee, ShopState, weekday } from './ShopState';
import { dayCard } from './ShopDayUI';
import { button, caption, cream, green, ink, money, orange } from './ShopUI';

type Action = 'back' | 'manage' | 'fund' | 'open' | 'switch' | 'receipt' | 'otherReceipt' | 'next';
type Choose = (action: Action) => void;

export function branchDialog(root: Node, shop: ShopState, choose: Choose) {
    const { modal, card, box } = dayCard(root, 'Funding', 490, '开设分店  ·  确认拨款');
    caption(card, 'Source', 163, 86, 292, 17, '首店现金  ' + money(shop.cash));
    const rows: [string, number][] = [
        ['一次性开店费', setupFee], ['首批商品 · 每种 18 件', initialStockCost], ['转入分店现金', branchCash],
    ];
    rows.forEach(([name, value], i) => {
        const y = 134 + i * 38;
        box(14, y - 18, 298, 36, '#f6e9c6');
        caption(card, 'Name' + i, 108, y, 176, 16, name, ink);
        caption(card, 'Value' + i, 252, y, 100, 17, money(value));
    });
    caption(card, 'After', 163, 261, 302, 17, '拨出 ' + money(branchFunding) + '    首店剩余 ' + money(shop.cash - branchFunding), orange);
    caption(card, 'Rule', 163, 307, 298, 15, '开店后首店持续托管，每天扣店长工资 ' + money(managerWage), ink);
    caption(card, 'Rent', 163, 338, 298, 15, '两店同时营业，各付租金 ' + money(dailyRent) + '，现金分开用', ink);
    caption(card, 'Hint', 163, 378, 298, 15, '确认后进入分店备货，开店无法撤销', orange);
    button(card, 'Cancel', 83, 438, 132, '返回', () => choose('back'), 'quiet');
    button(card, 'Confirm', 234, 438, 150, '拨款并开店', () => choose('open'), 'accent');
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
        caption(card, 'Status', 163, 93, 288, 18, '首店  ·  ' + (first.managed ? '店长托管' : first.wages ? '理货员在岗' : '自主经营'));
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
        caption(card, 'Branch', 163, 394, 294, 18, '第二家店    需拨款 ' + money(branchFunding));
        caption(card, 'Cost', 163, 429, 294, 15, '含开店费、首批库存和 ' + money(branchCash) + ' 分店现金', ink);
        const gap = branchFunding + dailyRent - first.cash;
        caption(card, 'Rule', 163, 457, 294, 14, '首店须保留 ' + money(dailyRent) + ' 租金，开分店后持续托管', ink);
        const reason = !first.managed ? '请先聘请店长' : !first.canManage ? '请在开门前办理' : gap > 0 ? '还差 ' + money(gap) : '';
        button(card, 'Fund', 163, 509, 274, reason || '查看开店明细 ›', () => { if (!reason) choose('fund'); }, reason ? 'disabled' : 'accent');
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
        ? '拨款 ' + money(branchFunding) + ' 含内部转款 ' + money(branchCash) + '，两店净投资 ' + money(values[2].investment)
        : '两店投资支出 ' + money(values[2].investment) + '    经营利润已计租金和工资', ink);
    caption(card, 'Staff', 163, 441, 300, 15, '首店 · 店长托管     分店 · ' + (branch.wages ? '理货员补货' : '手动补货'));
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
