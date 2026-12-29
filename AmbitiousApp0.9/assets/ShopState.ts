export const products = {
    cola:  { name: '可乐',   price: 5, cost: 3, capacity: 6 },
    chips: { name: '薯片',   price: 7, cost: 4, capacity: 6 },
    water: { name: '矿泉水', price: 2, cost: 1, capacity: 6 },
    bread: { name: '面包',   price: 5, cost: 3, capacity: 6 },
} as const;

export type Sku = keyof typeof products;
export const skus = Object.keys(products) as Sku[];

interface Sale {
    readonly id: number;
    readonly sku: Sku;
    readonly price: number;
    readonly cost: number;
}

// One active shopper. A pending item has left the shelf but isn't revenue yet.
export class ShopState {
    readonly stock = {} as Record<Sku, { shelf: number; backroom: number }>;
    private pending: Sale | null = null;
    private readonly sales: Sale[] = [];
    private readonly openingCash = 1000;

    constructor() {
        for (const sku of skus) {
            this.stock[sku] = { shelf: products[sku].capacity, backroom: 12 };
        }
    }

    get ledger(): readonly Sale[] { return this.sales; }
    get revenue() { return this.sales.reduce((sum, sale) => sum + sale.price, 0); }
    get cost() { return this.sales.reduce((sum, sale) => sum + sale.cost, 0); }
    get gross() { return this.revenue - this.cost; }
    get cash() { return this.openingCash + this.revenue; }

    pick(id: number, sku: Sku): boolean {
        if (id !== this.sales.length + 1 || this.pending || this.stock[sku].shelf <= 0) return false;
        const { price, cost } = products[sku];
        this.stock[sku].shelf--;
        this.pending = { id, sku, price, cost };
        return true;
    }

    pay(id: number): boolean {
        if (!this.pending || this.pending.id !== id) return false;
        this.sales.push(this.pending);
        this.pending = null;
        return true;
    }
}
