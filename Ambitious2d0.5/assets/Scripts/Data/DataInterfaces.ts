/**
 * 游戏数据接口定义
 * 《无名之辈：白手起家》
 *
 * 根据《数据接口策划1.0.md》整理
 */

// ==================== 基础类型 ====================

export type StoreType = 'convenience' | 'clothing' | 'flowers' | 'electronics';
export type StoreAreaType = 'small' | 'medium' | 'large' | 'luxury';
export type StoreLocationType = 'alley' | 'street' | 'avenue' | 'downtown' | 'landmark';
export type HomeLevelType = 'basement' | 'sharedApartment' | 'wholeApartment' | 'ownedHouse' | 'villa' | 'mansion';
export type WeatherType = 'Sunny' | 'Rainy';
export type OrderStatus = 'pending' | 'delivered' | 'overflow' | 'cancelled';
export type EmployeeRole = 'Cashier' | 'Stocker' | 'Cleaner' | 'Idle';
export type EmployeeStatus = 'training' | 'working' | 'resting' | 'on_break';
export type CustomerState = 'entering' | 'shopping' | 'queuing' | 'checking_out' | 'leaving' | 'angry_leaving';
export type EventType = 'dirt' | 'empty_shelf' | 'vip_customer' | 'bulk_purchase';
export type EventStatus = 'active' | 'resolving' | 'resolved';
export type TraitRarity = 'common' | 'rare' | 'epic' | 'legendary';
export type NotificationCategory = 'event' | 'financial';
export type NotificationScope = 'store' | 'global';
export type NotificationPriority = 'info' | 'warning' | 'urgent';
/** 经营流水的来源类型。 */
export type TransactionType =
  | 'sale'
  | 'purchase'
  | 'rent'
  | 'salary'
  | 'training'
  | 'store_opening'
  | 'store_upgrade'
  | 'loan_received'
  | 'loan_repayment'
  | 'loan_interest'
  | 'achievement_reward'
  | 'refund'
  | 'penalty'
  | 'other';
/** 货架的当前可用状态。 */
export type ShelfStatus = 'empty' | 'stocked' | 'locked' | 'maintenance';
/** 门店营业状态。 */
export type StoreOperatingStatus = 'preparing' | 'open' | 'closed' | 'suspended';

// ==================== 静态配置接口 ====================

/** 店铺类型配置 */
export interface IStoreTypeConfig {
  label: string;
  icon: string;
  desc: string;
}

/** 面积档位配置 */
export interface IStoreAreaConfig {
  label: string;
  maxShelves: number;
  maxEmployees: number;
  warehouseCapacity: number;
  baseRent: number;
  trafficMultiplier: number;
}

/** 位置档位配置 */
export interface IStoreLocationConfig {
  label: string;
  baseFootTraffic: number;
  baseRent: number;
}

/** 住宅等级配置 */
export interface IHomeLevelConfig {
  level: number;
  name: string;
  upgradeCost: number;
  bonusOptions: string[];
}

/** 住宅特性效果 */
export interface IHomeBonusEffect {
  type: 'toggle' | 'multiply' | 'add';
  value: number | boolean;
}

/** 商品数据（静态配置） */
export interface IItemData {
  id: string;
  name: string;
  baseBuyPrice: number;
  baseSellPrice: number;
  volume: number;
  icon: string;
  category: string;
  iconPath?: string;
}

/** 员工类型配置 */
export interface IEmployeeTypeConfig {
  id: string;
  name: string;
  moveSpeed: number;
  workSpeed: number;
  dailySalary: number;
  baseCost: number;
}

/** 事件配置 */
export interface IEventConfig {
  id: string;
  type: EventType;
  triggerInterval: [number, number];
  resolveTime: number;
  penaltyPerSec: number;
  reward: number;
  prefabPath: string;
  iconPath: string;
}

/** 特性模板 */
export interface ITraitTemplate {
  id: string;
  name: string;
  description: string;
  icon: string;
  effectType: TraitEffectType;
  effectValue: number;
  rarity: TraitRarity;
  stackable: boolean;
}

export type TraitEffectType =
  | 'money_add'
  | 'training_speed'
  | 'salary_discount'
  | 'rent_discount'
  | 'traffic_boost'
  | 'warehouse_bonus'
  | 'quit_rate_down'
  | 'loan_interest_down'
  | 'exp_boost'
  | 'purchase_discount'
  | 'multiple';

/** 顾客模板 */
export interface ICustomerTemplate {
  id: string;
  minItems: number;
  maxItems: number;
  budgetRange: [number, number];
  spawnWeight: number;
  spritePath: string;
  colorTint: string;
}

/** 成就模板 */
export interface IAchievementTemplate {
  id: string;
  name: string;
  description: string;
  iconPath: string;
  conditionType: AchievementConditionType;
  conditionParams: Record<string, number>;
  reward: {
    type: 'money' | 'bonus';
    base: number;
    coefficient: number;
    formula: string;
  };
  category: 'economy' | 'operation' | 'social' | 'milestone';
}

export type AchievementConditionType =
  | 'money_reached'
  | 'store_rating'
  | 'streak_profitable'
  | 'employee_hired'
  | 'home_upgraded'
  | 'store_opened'
  | 'items_sold'
  | 'customers_served'
  | 'loan_paid_off';

// ==================== 运行时数据接口 ====================

/** 玩家数据 */
export interface IPlayerData {
  id: string;
  name: string;
  money: number;
  totalEarnings: number;
  currentDay: number;
  currentWeek: number;
  currentWeekDay: number;
  traits: string[];
  pendingTraitChoices: string[] | null;
  loanAmount: number;
  loanInterestRate: number;
  loanDueWeek: number;
  totalLoanTaken: number;
  unlockedStoreTypes: StoreType[];
  ownedStoreIds: string[];
  currentStoreId: string;
  achievements: string[];
  /** 当前未结清贷款；保留旧贷款字段，供旧存档迁移与兼容读取。 */
  loan: ILoanData | null;
  /** 玩家累计统计，供成就、行业页和结局计算使用。 */
  statistics: IPlayerStatistics;
}

/** 玩家累计经营统计。所有金额均为游戏内货币。 */
export interface IPlayerStatistics {
  totalSales: number;
  totalPurchaseCost: number;
  totalRentPaid: number;
  totalSalaryPaid: number;
  totalCustomersServed: number;
  totalItemsSold: number;
  totalStoresOpened: number;
  profitableDays: number;
  consecutiveProfitableDays: number;
  highestMoney: number;
}

/** 一笔贷款的可存档状态。 */
export interface ILoanData {
  id: string;
  principal: number;
  outstandingPrincipal: number;
  weeklyInterestRate: number;
  issuedWeek: number;
  dueWeek: number;
  lastInterestChargedWeek: number;
  status: 'active' | 'paid_off' | 'overdue';
}

/** 员工数据 */
export interface IEmployeeData {
  id: string;
  name: string;
  skills: {
    cashier: number;
    stocker: number;
    cleaner: number;
  };
  moveSpeed: number;
  levels: {
    cashier: number;
    stocker: number;
    cleaner: number;
  };
  experience: {
    cashier: number;
    stocker: number;
    cleaner: number;
  };
  expToNextLevel: number;
  trainingFee: number;
  trainingRemainingDays: number;
  trainingRole: 'Cashier' | 'Stocker' | 'Cleaner' | null;
  baseSalary: number;
  dailySalary: number;
  expectedSalary: number;
  quitProbability: number;
  daysEmployed: number;
  lastQuitCheckDay: number;
  currentRole: EmployeeRole;
  status: EmployeeStatus;
  storeId: string;
}

/** 店铺数据 */
export interface IStoreData {
  id: string;
  name: string;
  type: StoreType;
  location: StoreLocationType;
  dailyRent: number;
  area: StoreAreaType;
  maxShelves: number;
  maxEmployees: number;
  warehouseCapacity: number;
  baseFootTraffic: number;
  footTrafficBonus: number;
  satisfactionBonus: number;
  rating: number;
  ratingHistory: number[];
  level: number;
  upgradeCost: number;
  isUnlocked: boolean;
  isOwned: boolean;
  todayIncome: number;
  todayExpense: number;
  todayProfit: number;
  dailyProfitHistory: number[];
  shelves: Array<IShelfSlot | null>;
  /** 门店当前营业、客流与暂停信息。 */
  operating: IStoreOperatingState;
  /** 门店累计与当日经营统计。 */
  statistics: IStoreStatistics;
}

/** 门店在当前游戏日的运行状态。 */
export interface IStoreOperatingState {
  status: StoreOperatingStatus;
  openingHour: number;
  closingHour: number;
  currentCustomerCount: number;
  maxCustomerCount: number;
  suspendedReason: string | null;
  lastOpenedDay: number;
  lastClosedDay: number;
}

/** 按门店聚合的经营数据，用于报表、评分与解锁条件。 */
export interface IStoreStatistics {
  totalRevenue: number;
  totalExpense: number;
  totalProfit: number;
  totalItemsSold: number;
  totalCustomersServed: number;
  totalLostCustomers: number;
  stockoutCount: number;
  lastSettlementDay: number;
  todayTransactions: string[];
}

/** 货架槽位 */
export interface IShelfSlot {
  /** 货架槽位的稳定标识，不依赖数组下标，便于存档迁移和顾客寻路。 */
  id: string;
  itemId: string;
  itemName: string;
  icon: string;
  baseSellPrice: number;
  stock: number;
  maxStock: number;
  /** 实际陈列售价；为空时使用商品基础售价。 */
  displayPrice: number | null;
  status: ShelfStatus;
}

/** 仓库中某种商品的完整库存记录。 */
export interface IInventoryItem {
  itemId: string;
  quantity: number;
  reservedQuantity: number;
  averageUnitCost: number;
  lastPurchaseDay: number;
  expirationDay: number | null;
}

/** 仓库数据 */
export interface IWarehouseData {
  storeId: string;
  capacity: number;
  used: number;
  /** 兼容旧逻辑的商品数量索引。 */
  inventory: Record<string, number>;
  /** 商品库存明细；新增业务应以此作为成本和预留库存的来源。 */
  inventoryDetails: Record<string, IInventoryItem>;
  shelfContents: Record<string, string | null>;
}

/** 购物车 */
export interface ICartItem {
  itemId: string;
  quantity: number;
}

export interface IShoppingCart {
  items: ICartItem[];
  totalVolume: number;
  totalCost: number;
}

/** 订单 */
export interface IOrder {
  id: string;
  /** 订单归属门店。 */
  storeId: string;
  supplierId: string;
  items: ICartItem[];
  totalCost: number;
  totalVolume: number;
  orderDay: number;
  deliveryDay: number;
  status: OrderStatus;
  deliveredItems: ICartItem[];
  lostItems: ICartItem[];
  actualCost: number;
  createdAt: number;
  deliveredAt: number | null;
  cancelledAt: number | null;
  cancellationReason: string | null;
}

/** 员工岗位/门店分配。与员工基础属性分离，支持多店调动与排班。 */
export interface IEmployeeAssignment {
  employeeId: string;
  storeId: string;
  role: EmployeeRole;
  shiftStartHour: number;
  shiftEndHour: number;
  isActive: boolean;
  assignedDay: number;
}

/** 可追溯的资金流水。金额为正数，方向由 type 解释。 */
export interface ITransaction {
  id: string;
  type: TransactionType;
  amount: number;
  day: number;
  time: number;
  storeId: string | null;
  relatedOrderId: string | null;
  relatedEmployeeId: string | null;
  description: string;
}

/** 每日账单 */
export interface IDailyLedger {
  dayIndex: number;
  date: string;
  income: number;
  expense: number;
  itemsSold: Record<string, number>;
  expenseBreakdown: {
    purchaseCost: number;
    salaries: number;
    rent: number;
    loanInterest: number;
    penalty: number;
  };
  profit: number;
}

/** 顾客满意度 */
export interface ICustomerSatisfaction {
  productAvailability: number;
  waitTime: number;
  cleanliness: number;
  decoration: number;
  total: number;
  lostCustomers: number;
}

/** 住宅数据 */
export interface IHomeData {
  currentLevel: number;
  currentHomeType: string;
  unlockedBonuses: string[];
  pendingBonusChoice: string[] | null;
  daysOwned: number;
  totalUpgradeSpent: number;
}

/** 顾客数据（运行时） */
export interface ICustomerData {
  instanceId: string;
  templateId: string;
  spritePath: string;
  colorTint: string;
  state: CustomerState;
  shoppingList: Array<{
    itemId: string;
    quantity: number;
    fulfilled: boolean;
  }>;
  currentPosition: { x: number; y: number };
  targetShelfId: string | null;
  targetCheckoutId: string | null;
  checkoutTime: number;
  shoppingSatisfaction: number;
  carriedItems: Array<{ itemId: string; quantity: number }>;
}

/** 事件运行时实例 */
export interface IActiveEvent {
  id: string;
  configId: string;
  storeId: string;
  position: { x: number; y: number };
  status: EventStatus;
  spawnedAt: number;
  assignedEmployeeId: string | null;
  resolveStartedAt: number | null;
  accumulatedPenalty: number;
}

/** 通知 */
export interface INotification {
  id: string;
  category: NotificationCategory;
  scope: NotificationScope;
  priority: NotificationPriority;
  title: string;
  message: string;
  relatedStoreId?: string;
  relatedEmployeeId?: string;
  createdAt: number;
  isRead: boolean;
  isDismissed: boolean;
  autoDismissMs: number;
}

/** 成就运行时进度与领奖状态。 */
export interface IAchievementData {
  achievementId: string;
  progress: Record<string, number>;
  isUnlocked: boolean;
  unlockedAtDay: number | null;
  isClaimed: boolean;
  claimedAtDay: number | null;
}

/** 离线期间产生的可展示结算摘要。 */
export interface IOfflineSettlementData {
  lastActiveAt: number;
  pendingOfflineSeconds: number;
  processedDays: number;
  income: number;
  expense: number;
  profit: number;
  summary: string[];
  isPendingDisplay: boolean;
}

/** 需要跨场景保留、但不影响核心经营计算的 UI 选择状态。 */
export interface IGameUIState {
  selectedStoreId: string | null;
  lastOpenedPanel: string | null;
  unreadNotificationCount: number;
}

/** 仅在当前场景有效的运行时数据，禁止写入存档。 */
export interface IGameRuntimeState {
  customers: ICustomerData[];
  activeSceneEventIds: string[];
  isSimulationPaused: boolean;
}

/** 全局游戏状态 */
export interface IGameState {
  player: IPlayerData;
  home: IHomeData;
  stores: Record<string, IStoreData>;
  employees: IEmployeeData[];
  warehouses: Record<string, IWarehouseData>;
  shoppingCart: IShoppingCart;
  pendingOrders: IOrder[];
  orderHistory: IOrder[];
  currentTime: number;
  weather: WeatherType;
  tomorrowWeather: WeatherType;
  activeEvents: IActiveEvent[];
  ledgerHistory: IDailyLedger[];
  /** 所有可追溯的资金流水。 */
  transactions: ITransaction[];
  /** 员工与门店、岗位、班次的关系。 */
  employeeAssignments: IEmployeeAssignment[];
  /** 所有成就的进度；玩家 achievements 保留为已解锁 ID 的快速索引。 */
  achievementProgress: IAchievementData[];
  /** 可跨重启保留的系统通知。 */
  notifications: INotification[];
  /** 离线结算结果与下次结算起点。 */
  offlineSettlement: IOfflineSettlementData;
  /** 非业务 UI 的跨场景选择状态。 */
  ui: IGameUIState;
}

/** 版本化存档外层。新档使用本结构，读取时仍兼容旧版扁平 IGameState。 */
export interface ISaveData {
  version: string;
  savedAt: number;
  state: IGameState;
}

/** 全局游戏配置 */
export interface IGameConfig {
  storeUpgradeCosts: Record<string, number>;
  trainingFeeBase: number;
  trainingFeePerLevel: number;
  trainingSkillGainMin: number;
  trainingSkillGainMax: number;
  expBase: number;
  expIncrement: number;
  expPerWorkActionMin: number;
  expPerWorkActionMax: number;
  hiringCost: number;
  hiringCooldownDays: number;
  initialSalary: number;
  salaryPerLevel: number;
  baseQuitProbability: number;
  quitProbabilityPerShortfall: number;
  quitProbabilityMin: number;
  expectedSalaryCoefficient: number;
  loanInterestRate: number;
  loanMinAmount: number;
  loanMaxAmountBase: number;
  loanDueWeeksOptions: number[];
  homeLoanMultiplier: Record<string, number>;
  weatherChanceRainy: number;
  customerSpawnInterval: number;
  maxCustomersInStore: number;
  baseCheckoutTime: number;
  eventDirtInterval: [number, number];
}
