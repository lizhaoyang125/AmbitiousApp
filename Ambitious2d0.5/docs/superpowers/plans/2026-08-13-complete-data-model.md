# Complete Data Model Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Provide a fully documented, serializable data model for all planned management-game systems while keeping existing saves readable.

**Architecture:** Static configuration remains separate from player save data. `IGameState` stores durable game state, `IGameRuntimeState` holds scene-only entities, and `ISaveData` wraps versioned save metadata around the state. Loading accepts both the new wrapper and legacy flat saves, then hydrates missing fields from defaults.

**Tech Stack:** Cocos Creator 3.8.4, TypeScript, Cocos `sys.localStorage`.

---

### Task 1: Extend durable and runtime interfaces

**Files:**
- Modify: `assets/Scripts/Data/DataInterfaces.ts`

- [ ] Define documented interfaces for inventory batches, store operations/statistics, employee assignments, transactions, loans, achievement progress, offline settlement, UI selection, and versioned saves.
- [ ] Add these durable collections to `IGameState`; keep active scene entities in a separate `IGameRuntimeState` so node-bound objects are not serialized.

### Task 2: Hydrate defaults and preserve legacy saves

**Files:**
- Modify: `assets/Scripts/Game/GameState.ts`
- Modify: `assets/Scripts/Game/SaveManager.ts`

- [ ] Create defaults for every newly required state field.
- [ ] Normalize a parsed legacy or versioned save by merging every nested root with defaults before it becomes live game state.
- [ ] Save through `ISaveData` with version and timestamp; accept the existing flat format when loading.

### Task 3: Document the model and update delivery scope

**Files:**
- Create: `docs/DATA_MODEL.md`
- Modify: `PROJECT_TODO.md`

- [ ] Document static configuration, durable state, runtime-only state, save envelope, and current implementation status.
- [ ] Mark the data-model and save-schema items as completed while retaining unimplemented gameplay tasks.

### Task 4: Verify type safety and compatibility

**Files:**
- Verify: `assets/Scripts/Data/DataInterfaces.ts`
- Verify: `assets/Scripts/Game/GameState.ts`
- Verify: `assets/Scripts/Game/SaveManager.ts`

- [ ] Run the project TypeScript check available through Cocos Creator.
- [ ] Run a small TypeScript-compatible save-shape check to confirm both wrapped and flat saves hydrate required root sections.
