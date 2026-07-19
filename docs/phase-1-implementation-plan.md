# LifeLine MVP Phase 1 Implementation Plan

## Repository investigation summary

- Current repository originally contained only `AGENTS.md`, `.git/`, and this planning document; Phase 1 foundation files have now been added.
- Current technology stack: Node.js 24+ ECMAScript modules with built-in `node:sqlite`/`node:test` for shared foundation tests, plus an Expo SDK 54 + React Native + TypeScript mobile app under `mobile/` using `expo-sqlite`.
- Current directory structure:
  - `AGENTS.md`: LifeLine product/design guidance for Codex.
  - `docs/phase-1-implementation-plan.md`: this investigation and Phase 1 plan.
- Current data storage: local SQLite schema migration version 1 implemented with five core tables.
- Current test method: `npm test`, which runs `node --test`.
- Reusable code: none found.
- Existing design conflicts: none in code, because there is no implementation yet. The main risk is selecting a stack before confirming target platform constraints.

## Recommended minimal stack decision for Phase 1

Because the repository is empty and the product target is a mobile app, Phase 1 should explicitly choose a minimal mobile stack before implementation. Implemented default for this environment:

- Node.js 24+ ECMAScript modules for the Phase 1 foundation.
- Built-in `node:sqlite` over SQLite for local offline-first persistence.
- Built-in `node:test` for domain, repository, seed, and date-calculation tests.

Originally considered mobile-default option:

- Flutter with Dart for the app shell and domain code.
- Drift over SQLite for local offline-first persistence.
- `flutter_test` plus Dart unit tests for domain services, repositories, and date calculations.

Rationale:

- SQLite satisfies the local-first MVP requirement.
- Drift gives typed tables and testable DAOs while keeping migrations explicit.
- Dart `DateTime`/calendar construction can cover required date arithmetic without converting months to fixed day counts, but behavior must be documented in tests.

If the project owner prefers React Native or native iOS/Android, this plan should be adapted before scaffolding.

## Phase 1 scope

Phase 1 should implement foundation only:

1. Project skeleton.
2. Local database and migrations.
3. Core data models for `ManagedItem`, `ItemEvent`, `ItemMilestone`, `Photo`, and `ItemTemplate`.
4. Repository interfaces and SQLite-backed implementations.
5. Use-case layer for minimal creation/query and lifecycle integrity operations.
6. Date calculation service, separated from UI.
7. Initial system template seed data.
8. Unit tests for models, repositories, date calculations, and template seed safety wording.

Original Phase 1 did not require UI, but a minimal Expo mobile shell has now been added for Android verification. Notifications, OCR, cloud sync, family sharing, purchase integrations, and safety/use-availability judgments remain out of scope.

## Proposed files to add or change

Implemented files / planned mobile-equivalent files:

```text
package.json
src/index.js
src/domain/constants.js
src/domain/dateService.js
src/data/local/schema.js
src/data/local/systemTemplates.js
src/data/repositories/sqliteRepositories.js
src/use_cases/lifecycleUseCases.js
mobile/App.tsx
mobile/src/database.ts
mobile/src/lifecycle.ts
mobile/src/types.ts
mobile/README.md
test/domain/dateService.test.js
test/data/repository.test.js
test/useCases.test.js
docs/adr/0001-phase-1-stack-and-storage.md
```

## Data model plan

### ManagedItem

Use a dedicated table instead of a single expiry-date field. Fields:

- `id` UUID text primary key.
- `workspaceId` UUID text; default local workspace for MVP.
- `templateId` nullable UUID text.
- `name` text nullable or empty-allowed, with UI/display fallback to `名称未設定`.
- `category` text enum value.
- `storageLocation`, `unit`, `manufacturer`, `modelNumber`, `memo` nullable text.
- `quantity` nullable numeric.
- `status` text: `active`, `completed`, `disposed`, `archived`.
- `confidenceScore` nullable real.
- `registeredAt`, `createdAt`, `updatedAt` datetime.
- `deletedAt` nullable datetime.

### ItemEvent

- `id` UUID text primary key.
- `itemId` foreign key to managed items.
- `eventType` text enum value.
- `eventDate` datetime.
- `newState` nullable JSON text.
- `source` text: `manual`, `ocr_candidate`, `template`, `migrated`.
- `note` nullable text.
- `createdAt`, `updatedAt` datetime.

### ItemMilestone

- `id` UUID text primary key.
- `itemId` foreign key to managed items.
- `milestoneType` text enum value.
- `label` text.
- `baseEventId` nullable foreign key to item events.
- `baseDate` nullable date string in `YYYY-MM-DD`.
- `durationValue` nullable integer or numeric.
- `durationUnit` nullable text: `day`, `week`, `month`, `year`.
- `targetDate` nullable date string in `YYYY-MM-DD`.
- `datePrecision` text: `day`, `month`, `year`, `unknown`.
- `isEstimated` boolean.
- `status` text: `active`, `completed`, `postponed`, `disabled`, `superseded`.
- `confidenceScore` nullable real.
- `completedAt` nullable datetime.
- `note` nullable text.
- `createdAt`, `updatedAt` datetime.

### Photo

- `id` UUID text primary key.
- `itemId` foreign key to managed items.
- `photoType` text: `what`, `label`, `condition`, `location`, `other`.
- `url` text.
- `ocrText` nullable text; avoid logging.
- `detectedCandidates` nullable JSON text.
- `createdAt` datetime.

### ItemTemplate

- `id` UUID text primary key.
- `name` text.
- `category` text.
- `requiredFields`, `quickActions`, `defaultMilestones` JSON text.
- `safetyMessage` nullable text.
- `isSystem` boolean.
- `version` integer.

System templates must be seeded idempotently and must not overwrite user-edited copies or mutate existing item milestones.

## Date calculation test plan

Implement `MilestoneDateService` with tests for:

- `2026-01-31 + 1 month` using the selected date library's documented month-end behavior.
- `2024-02-29 + 1 year` using the selected date library's documented leap-year behavior.
- `2026-12-31 + 1 day` equals `2027-01-01`.
- 14-day replacement lens: base date plus 14 calendar days.
- 6-month filter: base date plus 6 calendar months.
- Month precision `EXP 07/2027`: target stores month precision and remains user-confirmable.
- `baseDate == null && targetDate != null`: calendar point display eligibility and requires-confirmation classification.
- `baseDate != null && targetDate == null`: no lifecycle line and unscheduled classification.
- Multiple milestones on the same item calculate independently.
- Date-only strings do not shift when interpreted under local time.

## Required migrations

No previous migrations were present. Phase 1 migration version 1 creates:

1. `managed_items`.
2. `item_events`.
3. `item_milestones`.
4. `photos`.
5. `item_templates`.
6. Indexes on `item_id`, `target_date`, `status`, and `updated_at` where applicable.
7. Foreign key relationships matching the domain model.

The migration should be tested against an in-memory SQLite database.

## Initial template seed plan

Seed only MVP-relevant system templates plus the representative emergency template for multi-milestone tests:

- Commercial food.
- Homemade food.
- Cosmetics.
- Household supplies.
- Replacement/filter item.
- Emergency supplies.

Safety messages must avoid definitive statements such as “safe”, “edible”, “usable”, “will break”, or “must replace”; Japanese UI text should use confirmation-oriented wording.

## Existing design conflicts and risks

- No stack existed; selecting Node.js built-ins for the Phase 1 foundation is recorded in ADR 0001. A later mobile shell decision remains open.
- `name` needs implementation-specific handling: allow nullable/empty storage or enforce a generated temporary display name. Recommended: nullable storage plus display fallback in domain/UI.
- Date-only values should be stored as ISO local dates, not UTC datetimes, to avoid day shifts.
- `workspace_id` is required for future sync/workspaces but MVP has no sharing. Recommended: seed a fixed local workspace id until workspace management exists.
- Notifications are Phase 5, but Phase 1 schema should avoid assumptions that make notification cancellation difficult later.
- OCR is Phase 6, but `source`, `confidenceScore`, `isEstimated`, and `detectedCandidates` must be present from Phase 1.

## Open decisions before implementation

- Expo + React Native is now present for Android verification. A future decision remains for production navigation/UI architecture and whether to share more domain code directly with the Node.js foundation.
- Confirm local photo storage path strategy; Phase 1 can store only a URI/path string.
- Confirm whether medical/contact lens templates are excluded from initial seed or added later.
- Confirm exact calendar month/year overflow behavior and document it in tests and ADR.
- Confirm whether `quantity` should be integer-only or decimal.
- Confirm deletion strategy for Phase 1: soft-delete item rows with `deletedAt`, plus cascading hard delete only for test cleanup.

## Phase 1 completion criteria

- A runnable project skeleton exists.
- Local SQLite schema is created by migration version 1.
- All five core model groups are represented without a single `expiry_date` shortcut.
- Repository interfaces and SQLite implementations can create/read/update the Phase 1 entities, including events, photos, milestone status changes, and item disposal/archive operations.
- Date calculation service passes required edge-case unit tests, and lifecycle use-case tests cover template registration, milestone completion/postponement/disablement, and replacement-cycle proposal without auto-saving.
- Initial system templates are seeded idempotently.
- Safety wording tests or static checks cover seeded templates.
- All Phase 1 tests pass in CI/local command line.
- ADR documents the selected stack, storage approach, date-only policy, and unresolved decisions.
