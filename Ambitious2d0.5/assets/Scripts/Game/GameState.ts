import { _decorator, Component, director } from 'cc';
import {
  IGameState,
  IPlayerData,
  IHomeData,
  IStoreData,
  IWarehouseData,
  IShoppingCart,
  IDailyLedger,
  IOrder,
  IActiveEvent,
  ICustomerData,
  IEmployeeData,
  IGameRuntimeState,
  IInventoryItem,
  ISaveData,
  IShelfSlot,
  WeatherType,
} from '../Data/DataInterfaces';
import { STORE_AREA_CONFIG, STORE_LOCATION_CONFIG } from '../Data/StoreConfig';
import { getItemById } from '../Data/ProductConfig';

const { ccclass } = _decorator;

/**
 * 游戏运行时状态
 * 单例模式，全局唯一
 */
@ccclass('GameState')
export class GameState extends Component {
  private static _instance: GameState | null = null;

  public static get instance(): GameState {
    if (!GameState._instance) {
      GameState._instance = new GameState();
    }
    return GameState._instance;
  }

  // 当前游戏状态
  /** 可存档的经营状态。 */
  public state: IGameState;
  /** 仅限当前场景的实体状态，不参与存档。 */
  private runtime: IGameRuntimeState = this.createInitialRuntimeState();

  public constructor() {
    super();
    this.state = this.createInitialState();
  }

  /**
   * MainScene 中的 GameState 节点初始化后接管全局状态，并跨场景保留。
   * 启动场景若已提前访问 GameState.instance，其内存状态会在此处迁移。
   */
  protected onLoad(): void {
    const existingState = GameState._instance;
    if (existingState && existingState !== this) {
      this.state = existingState.state;
      this.runtime = existingState.runtime;
    }

    GameState._instance = this;

    if (!director.isPersistRootNode(this.node)) {
      director.addPersistRootNode(this.node);
    }
  }

  protected onDestroy(): void {
    if (GameState._instance === this) {
      GameState._instance = null;
    }
  }

  /**
   * 创建初始游戏状态
   */
  private createInitialState(): IGameState {
    const player: IPlayerData = {
      id: 'player_001',
      name: '',
      money: 10000, // 初始资金
      totalEarnings: 0,
      currentDay: 1,
      currentWeek: 1,
      currentWeekDay: 1,
      traits: [],
      pendingTraitChoices: null,
      loanAmount: 0,
      loanInterestRate: 0.10,
      loanDueWeek: 0,
      totalLoanTaken: 0,
      unlockedStoreTypes: ['convenience'],
      ownedStoreIds: [],
      currentStoreId: '',
      achievements: [],
      loan: null,
      statistics: {
        totalSales: 0,
        totalPurchaseCost: 0,
        totalRentPaid: 0,
        totalSalaryPaid: 0,
        totalCustomersServed: 0,
        totalItemsSold: 0,
        totalStoresOpened: 0,
        profitableDays: 0,
        consecutiveProfitableDays: 0,
        highestMoney: 10000,
      },
    };

    const home: IHomeData = {
      currentLevel: 1,
      currentHomeType: 'basement',
      unlockedBonuses: [],
      pendingBonusChoice: null,
      daysOwned: 0,
      totalUpgradeSpent: 0,
    };

    return {
      player,
      home,
      stores: {},
      employees: [],
      warehouses: {},
      shoppingCart: {
        items: [],
        totalVolume: 0,
        totalCost: 0,
      },
      pendingOrders: [],
      orderHistory: [],
      currentTime: 8, // 08:00
      weather: 'Sunny',
      tomorrowWeather: 'Sunny',
      activeEvents: [],
      ledgerHistory: [],
      transactions: [],
      employeeAssignments: [],
      achievementProgress: [],
      notifications: [],
      offlineSettlement: {
        lastActiveAt: Date.now(),
        pendingOfflineSeconds: 0,
        processedDays: 0,
        income: 0,
        expense: 0,
        profit: 0,
        summary: [],
        isPendingDisplay: false,
      },
      ui: {
        selectedStoreId: null,
        lastOpenedPanel: null,
        unreadNotificationCount: 0,
      },
    };
  }

  /** 创建不应写入存档的场景内实体状态。 */
  private createInitialRuntimeState(): IGameRuntimeState {
    return {
      customers: [],
      activeSceneEventIds: [],
      isSimulationPaused: false,
    };
  }

  // ==================== 玩家相关 ====================

  public get player(): IPlayerData {
    return this.state.player;
  }

  public addMoney(amount: number): void {
    this.state.player.money += amount;
    if (amount > 0) {
      this.state.player.totalEarnings += amount;
    }
  }

  public spendMoney(amount: number): boolean {
    if (this.state.player.money < amount) {
      return false;
    }
    this.state.player.money -= amount;
    return true;
  }

  // ==================== 店铺相关 ====================

  public get stores(): Record<string, IStoreData> {
    return this.state.stores;
  }

  public get currentStore(): IStoreData | null {
    if (!this.state.player.currentStoreId) return null;
    return this.state.stores[this.state.player.currentStoreId] || null;
  }

  public addStore(store: IStoreData): void {
    this.state.stores[store.id] = store;
    this.state.player.ownedStoreIds.push(store.id);
    if (!this.state.player.currentStoreId) {
      this.state.player.currentStoreId = store.id;
    }
  }

  /** 创建新游戏的初始便利店；新游戏仍停留在 home HUD。 */
  public initializeNewGame(playerName: string, traitId: string, initialMoney: number): void {
    this.state = this.createInitialState();
    this.runtime = this.createInitialRuntimeState();
    const player = this.state.player;
    player.name = playerName;
    player.traits = [traitId];
    player.money = initialMoney;
    player.statistics.highestMoney = initialMoney;

    const storeId = 'store_initial';
    const areaConfig = STORE_AREA_CONFIG.small;
    const locationConfig = STORE_LOCATION_CONFIG.street;
    const itemIds = ['cola', 'chips', 'water', 'bread'];
    const shelves: IShelfSlot[] = itemIds.map((itemId, index) => {
      const item = getItemById('convenience', itemId);
      if (!item) throw new Error(`Missing initial item config: ${itemId}`);
      return {
        id: `${storeId}_shelf_${index + 1}`,
        itemId: item.id,
        itemName: item.name,
        icon: item.icon,
        baseSellPrice: item.baseSellPrice,
        stock: 6,
        maxStock: 12,
        displayPrice: null,
        status: 'stocked',
      };
    });
    const store: IStoreData = {
      id: storeId,
      name: this.getRandomInitialStoreName(),
      type: 'convenience', location: 'street',
      dailyRent: areaConfig.baseRent + locationConfig.baseRent,
      area: 'small', maxShelves: 4, maxEmployees: areaConfig.maxEmployees,
      warehouseCapacity: areaConfig.warehouseCapacity,
      baseFootTraffic: Math.floor(locationConfig.baseFootTraffic * areaConfig.trafficMultiplier),
      footTrafficBonus: 0, satisfactionBonus: 0, rating: 60, ratingHistory: [60],
      level: 1, upgradeCost: 2000, isUnlocked: true, isOwned: true,
      todayIncome: 0, todayExpense: 0, todayProfit: 0, dailyProfitHistory: [], shelves,
      operating: {
        status: 'closed', openingHour: 8, closingHour: 22,
        currentCustomerCount: 0, maxCustomerCount: 10,
        suspendedReason: null, lastOpenedDay: 0, lastClosedDay: 0,
      },
      statistics: {
        totalRevenue: 0, totalExpense: 0, totalProfit: 0,
        totalItemsSold: 0, totalCustomersServed: 0, totalLostCustomers: 0,
        stockoutCount: 0, lastSettlementDay: 0, todayTransactions: [],
      },
    };
    this.addStore(store);
    const warehouse = this.createWarehouse(storeId, areaConfig.warehouseCapacity);
    const backupStock: Record<string, number> = { cola: 12, chips: 10, water: 16, bread: 8 };
    Object.entries(backupStock).forEach(([itemId, quantity]) => {
      const item = getItemById('convenience', itemId);
      if (!item) return;
      warehouse.inventory[itemId] = quantity;
      warehouse.inventoryDetails[itemId] = {
        itemId, quantity, reservedQuantity: 0, averageUnitCost: item.baseBuyPrice,
        lastPurchaseDay: 1, expirationDay: null,
      };
      warehouse.used += item.volume * quantity;
    });
    player.statistics.totalStoresOpened = 1;
    this.state.ui.selectedStoreId = storeId;
  }

  /** 返回开局便利店的随机名称。 */
  private getRandomInitialStoreName(): string {
    const names = ['晨光便利店', '街角便利店', '好运便利店', '星火便利店', '小满便利店', '邻里便利店'];
    return names[Math.floor(Math.random() * names.length)];
  }

  // ==================== 仓库相关 ====================

  public getWarehouse(storeId: string): IWarehouseData | null {
    return this.state.warehouses[storeId] || null;
  }

  public createWarehouse(storeId: string, capacity: number): IWarehouseData {
    const warehouse: IWarehouseData = {
      storeId,
      capacity,
      used: 0,
      inventory: {},
      inventoryDetails: {},
      shelfContents: {},
    };
    this.state.warehouses[storeId] = warehouse;
    return warehouse;
  }

  // ==================== 购物车相关 ====================

  public get shoppingCart(): IShoppingCart {
    return this.state.shoppingCart;
  }

  public addToCart(itemId: string, quantity: number): void {
    const existing = this.state.shoppingCart.items.find(i => i.itemId === itemId);
    if (existing) {
      existing.quantity += quantity;
    } else {
      this.state.shoppingCart.items.push({ itemId, quantity });
    }
  }

  public clearCart(): void {
    this.state.shoppingCart.items = [];
    this.state.shoppingCart.totalVolume = 0;
    this.state.shoppingCart.totalCost = 0;
  }

  // ==================== 员工相关 ====================

  public get employees(): IEmployeeData[] {
    return this.state.employees;
  }

  public addEmployee(employee: IEmployeeData): void {
    this.state.employees.push(employee);
  }

  public removeEmployee(employeeId: string): void {
    this.state.employees = this.state.employees.filter(e => e.id !== employeeId);
  }

  // ==================== 顾客相关 ====================

  public get customers(): ICustomerData[] {
    return this.runtime.customers;
  }

  public set customers(value: ICustomerData[]) {
    this.runtime.customers = value;
  }

  public addCustomer(customer: ICustomerData): void {
    this.customers.push(customer);
  }

  public removeCustomer(instanceId: string): void {
    this.customers = this.customers.filter(c => c.instanceId !== instanceId);
  }

  // ==================== 时间相关 ====================

  public advanceTime(hours: number): void {
    this.state.currentTime += hours;
    if (this.state.currentTime >= 24) {
      this.state.currentTime -= 24;
      this.state.player.currentDay += 1;
      this.state.player.currentWeekDay += 1;
      if (this.state.player.currentWeekDay > 7) {
        this.state.player.currentWeekDay = 1;
        this.state.player.currentWeek += 1;
      }
    }
  }

  public setWeather(weather: WeatherType): void {
    this.state.weather = weather;
  }

  // ==================== 存档相关 ====================

  public serialize(): string {
    return JSON.stringify(this.state);
  }

  public deserialize(json: string): void {
    try {
      const parsed: ISaveData | IGameState = JSON.parse(json);
      const data = this.isVersionedSave(parsed) ? parsed.state : parsed;
      this.state = this.hydrateState(data);
      this.runtime = this.createInitialRuntimeState();
    } catch (e) {
      console.error('Failed to deserialize game state:', e);
    }
  }

  /** 新版存档使用 { version, savedAt, state } 外层；旧版直接保存 IGameState。 */
  private isVersionedSave(data: ISaveData | IGameState): data is ISaveData {
    return 'state' in data && 'version' in data && 'savedAt' in data;
  }

  /** 为旧存档补足新增字段，并保留其中已有的经营数据。 */
  private hydrateState(savedState: Partial<IGameState>): IGameState {
    const defaults = this.createInitialState();
    const stores = Object.fromEntries(Object.entries(savedState.stores || {}).map(([storeId, store]) => {
      const savedStore = store as IStoreData;
      const shelves = (savedStore.shelves || []).map((slot, index) => slot ? {
        ...slot,
        id: slot.id || `${storeId}_shelf_${index + 1}`,
        displayPrice: slot.displayPrice ?? null,
        status: slot.status || 'stocked',
      } : null);
      return [storeId, {
        ...savedStore,
        shelves,
        operating: {
          status: 'closed', openingHour: 8, closingHour: 22,
          currentCustomerCount: 0, maxCustomerCount: 10,
          suspendedReason: null, lastOpenedDay: 0, lastClosedDay: 0,
          ...savedStore.operating,
        },
        statistics: {
          totalRevenue: 0, totalExpense: 0, totalProfit: 0,
          totalItemsSold: 0, totalCustomersServed: 0, totalLostCustomers: 0,
          stockoutCount: 0, lastSettlementDay: 0, todayTransactions: [],
          ...savedStore.statistics,
        },
      }];
    }));
    const warehouses = Object.fromEntries(Object.entries(savedState.warehouses || {}).map(([storeId, warehouse]) => {
      const savedWarehouse = warehouse as IWarehouseData;
      const inventoryDetails: Record<string, IInventoryItem> = { ...savedWarehouse.inventoryDetails };
      Object.entries(savedWarehouse.inventory || {}).forEach(([itemId, quantity]) => {
        if (!inventoryDetails[itemId]) {
          inventoryDetails[itemId] = {
            itemId, quantity, reservedQuantity: 0, averageUnitCost: 0,
            lastPurchaseDay: 0, expirationDay: null,
          };
        }
      });
      return [storeId, { ...savedWarehouse, inventoryDetails }];
    }));

    return {
      ...defaults,
      ...savedState,
      player: {
        ...defaults.player,
        ...savedState.player,
        loan: savedState.player?.loan ?? defaults.player.loan,
        statistics: { ...defaults.player.statistics, ...savedState.player?.statistics },
      },
      home: { ...defaults.home, ...savedState.home },
      stores,
      warehouses,
      shoppingCart: { ...defaults.shoppingCart, ...savedState.shoppingCart },
      offlineSettlement: { ...defaults.offlineSettlement, ...savedState.offlineSettlement },
      ui: { ...defaults.ui, ...savedState.ui },
      pendingOrders: (savedState.pendingOrders || []).map(order => this.hydrateOrder(order)),
      orderHistory: (savedState.orderHistory || []).map(order => this.hydrateOrder(order)),
    };
  }

  /** 为旧订单补足归属、时间与取消信息。 */
  private hydrateOrder(order: IOrder): IOrder {
    return {
      ...order,
      storeId: order.storeId || '',
      supplierId: order.supplierId || 'default_supplier',
      createdAt: order.createdAt || 0,
      deliveredAt: order.deliveredAt ?? null,
      cancelledAt: order.cancelledAt ?? null,
      cancellationReason: order.cancellationReason ?? null,
    };
  }
}
