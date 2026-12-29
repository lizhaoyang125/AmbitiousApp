import { _decorator, Component, Node, Label, Button, Sprite } from 'cc';
import { GameState } from '../Game/GameState';
import { drawShelf } from './ShopArt';
import { palette as p, place, text, type } from './ShopTheme';

const { ccclass, property } = _decorator;

@ccclass('ShelfSlotCtrl')
export class ShelfSlotCtrl extends Component {

    @property(Label)
    iconLabel: Label = null;

    @property(Label)
    nameLabel: Label = null;

    @property(Label)
    priceLabel: Label = null;

    @property(Label)
    stockLabel: Label = null;

    @property(Sprite)
    background: Sprite = null;

    @property(Button)
    button: Button = null;

    private _shelfIndex: number = -1;
    private _storeId: string = '';

    /**
     * 初始化货架
     */
    public init(shelfIndex: number, storeId: string) {
        this._shelfIndex = shelfIndex;
        this._storeId = storeId;
        this.button.transition = Button.Transition.NONE;
        place(this.nameLabel.node, -82, -63, 192, 60);
        place(this.stockLabel.node, 104, -63, 142, 60);
        place(this.priceLabel.node, 0, -145, 288, 56);
        place(this.iconLabel.node, 0, 38, 106, 98);
        text(this.nameLabel, type.small, p.paper);
        text(this.stockLabel, type.small, p.paper);
        text(this.priceLabel, type.small, p.edge);
        this.refresh();
    }

    /**
     * 刷新显示
     */
    public refresh() {
        const store = GameState.instance.stores[this._storeId];
        if (!store) return;

        const slot = store.shelves[this._shelfIndex];

        const inventory = GameState.instance.getWarehouse(store.id)?.inventory;
        const urgent = !!slot && slot.stock === 0 && inventory?.[slot.itemId] > 0;
        const illustrated = drawShelf(this.node, slot, urgent);
        this.iconLabel.string = !illustrated && slot?.stock > 0 ? slot.icon : '';
        this.nameLabel.string = slot?.itemName || '空货架';
        this.stockLabel.string = urgent ? '缺货 ↑' : slot ? slot.stock + ' 件' : '';
        this.priceLabel.string = slot ? '售价 ¥' + (slot.displayPrice ?? slot.baseSellPrice) : '';
    }

    /**
     * 点击回调
     */
    public onClick() {
        const store = GameState.instance.stores[this._storeId];
        if (!store) return;

        const slot = store.shelves[this._shelfIndex];

        if (slot) {
            // TODO: 打开商品详情/移除面板
            console.log(`Shelf ${this._shelfIndex} clicked: ${slot.itemName}`);
        } else {
            // TODO: 打开商品选择面板
            console.log(`Shelf ${this._shelfIndex} clicked: empty`);
        }
    }
}
