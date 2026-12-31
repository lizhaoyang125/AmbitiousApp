import { _decorator, Component, director, UITransform, view } from 'cc';
import { cityLaunch, cityMap } from './CityMap';
import { green, paint } from './ShopUI';

// Dedicated preview entry. In the mobile build the same map runs in Shop's menu
// so returning from the map doesn't tear down the active simulation.
@_decorator.ccclass('CityScene')
export class CityScene extends Component {
    private fit() {
        const size = view.getVisibleSize();
        const ui = this.getComponent(UITransform);
        const scale = Math.min(size.width/ui.width,size.height/ui.height);
        if (scale > 0) this.node.setScale(scale,scale,1);
    }

    start() {
        this.fit();
        view.on('canvas-resize',this.fit,this);
        paint(this.node)(0,0,360,780,green);
        cityMap(this.node,(slot,fresh,branch=false,lease,facility)=>{
            cityLaunch.next={slot,fresh,branch,lease,facility};
            director.loadScene('Shop');
        },()=>director.loadScene('Shop'));
    }

    onDestroy() {
        view.off('canvas-resize',this.fit,this);
    }
}
