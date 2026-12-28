# 数据模型说明

## 设计边界

项目将数据分为三层：

| 层级 | 位置 | 是否写入存档 | 用途 |
| --- | --- | --- | --- |
| 静态配置 | `assets/Scripts/Data/*Config.ts` | 否 | 商品、门店类型、住宅、天赋、顾客、事件与全局规则 |
| 持久状态 | `GameState.state: IGameState` | 是 | 玩家经营进度、门店、库存、订单、财务、成就与通知 |
| 场景运行状态 | `GameState.runtime: IGameRuntimeState` | 否 | 当前场内顾客、场景事件实体、暂停状态 |

接口定义唯一来源为 [DataInterfaces.ts](../assets/Scripts/Data/DataInterfaces.ts)。

## 可存档数据

`IGameState` 是一份完整游戏档案，包含：

- `player`：资金、日期、拥有门店 ID、当前门店、天赋、旧贷款字段、结构化贷款和累计统计。
- `home`：住宅等级、已解锁与待选住宅加成。
- `stores`：以门店 ID 为键的门店资料；每家店拥有货架、营业状态、每日数据和累计经营统计。
- `warehouses`：每店一份仓库。`inventory` 保留数量索引以兼容旧逻辑，`inventoryDetails` 保存预留量、平均进价与保质期等完整条目。
- `employees` 与 `employeeAssignments`：员工本体，以及员工—门店—岗位—班次的关系。
- `shoppingCart`、`pendingOrders`、`orderHistory`：采购状态。订单带有门店、供应商、创建/到货/取消时间与原因。
- `ledgerHistory` 与 `transactions`：每日汇总账本和逐笔资金流水。
- `achievementProgress`、`notifications`：成就进度/领奖状态与跨重启保留的通知。
- `offlineSettlement`：离线结算起点、结果和待展示摘要。
- `ui`：当前选中门店、最后打开面板、未读通知数等跨场景 UI 选择。

## 货架与库存

`IShelfSlot` 增加稳定的 `id`、`displayPrice` 与 `status`。货架 ID 不再依赖数组下标，因此未来调整货架顺序时，顾客目标和存档引用仍可保持正确。

库存同时维护 `Record<string, number>` 与 `Record<string, IInventoryItem>`：前者保障旧代码可继续读取数量，后者承载成本、预留量和过期信息。新业务应优先更新两者，逐步淘汰仅数量的写法。

## 存档格式与兼容

新档由 `ISaveData` 包装：

```ts
interface ISaveData {
  version: string;
  savedAt: number;
  state: IGameState;
}
```

`SaveManager` 以 `2.0.0` 格式写入 `localStorage` 的 `wmb_save_data`。`GameState.deserialize()` 同时接受：

1. 新版 `{ version, savedAt, state }`；
2. 旧版直接展开的 `IGameState`。

读取旧档时会自动补充新增的玩家统计、门店营业/统计、库存明细、订单元数据、通知、成就、离线结算和 UI 状态。场景运行状态会始终重置，不会尝试恢复失效的 Cocos 节点或场内实体。

## 当前接入状态

| 数据域 | 接口 | 默认状态 | 业务逻辑 |
| --- | --- | --- | --- |
| 玩家、门店、仓库 | 已定义 | 已创建 | 部分接入 |
| 货架与库存明细 | 已定义 | 已创建/兼容迁移 | 待接入进货、上架与销售 |
| 员工与排班 | 已定义 | 已创建 | 待接入招聘与管理 |
| 订单、账本、流水 | 已定义 | 已创建 | 待接入采购与日结 |
| 贷款、住宅、天赋 | 已定义 | 已创建 | 待接入业务规则 |
| 成就、通知、离线结算 | 已定义 | 已创建 | 待接入触发与 UI |
| 顾客与场景事件 | 已定义 | 运行时创建 | 待接入模拟系统，不存档 |
