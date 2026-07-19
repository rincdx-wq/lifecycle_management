# ADR 0001: Phase 1 stack and local storage

## Status
Accepted for Phase 1 foundation implementation.

## Decision
Use Node.js 24+ ECMAScript modules for the Phase 1 domain, repository, and local persistence foundation in this repository. Use SQLite via built-in `node:sqlite` as the local-first data store and built-in `node:test` for unit tests.

## Rationale
The repository had no runnable mobile framework and the current container does not provide Flutter or Dart. Node.js 24 is available, allowing the MVP foundation to be implemented and tested now with no external packages while keeping the domain model, date calculation, and SQLite schema portable to a later React Native or other mobile shell.

## Consequences
- Phase 1 intentionally contains no mobile UI.
- Date-only values are stored as local ISO `YYYY-MM-DD` strings to avoid UTC day shifts.
- Month and year additions clamp to the last valid day of the target month, e.g. `2026-01-31 + 1 month = 2026-02-28`.
- SQLite migration version 1 owns the five core tables: managed items, item events, item milestones, photos, and item templates.

## Update: Expo mobile shell

A minimal Expo + React Native + TypeScript app has been added under `mobile/` for Android verification. The mobile app uses `expo-sqlite` and does not import or use Node.js `node:sqlite`. OCR, notifications, camera, and cloud sync remain outside this implementation slice.

## Update: Expo SDK 54

The mobile app has been updated to Expo SDK 54-compatible package versions: Expo `~54.0.0`, React `19.1.0`, React Native `0.81.5`, and expo-sqlite `~16.0.10`.
