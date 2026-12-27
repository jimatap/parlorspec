# Changelog

All notable changes to ParlorSpec are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.3.0] - 2026-12-27

### Added
- New minor schema release `schemas/v0.3/script.schema.json` (`$id: "https://parlorspec.org/schemas/v0.3/script.schema.json"`, `parlorspec` pattern `^0\.3\.(0|[1-9][0-9]*)$`). `schemas/v0.2/script.schema.json` remains immutable and exported for backwards compatibility.
- **Night action ranges (#1):** Added optional `minCount` (`>= 0`) and `maxCount` (`>= 1`) on `pick_players`, `pick_roles`, and `show_info` actions alongside existing exact `count`. Enforced mutual exclusion between `count` and `minCount`/`maxCount` in both schema and semantic validator, plus `minCount <= maxCount`.
- **Setup composition modifiers (#2):** Added optional `role.setupModifiers` array (`$defs.setupModifier`) starting with `kind: "team_delta"` (`team`, optional `replaces`, and mutually exclusive `delta` or `choices`, plus `x-*` extensions). Added semantic validation for team references.
- **Player count distributions (#3):** Added optional `rules.distributions` (mapping positive integer player-count strings to team-count maps) and `rules.overflowTeam`. Added semantic validation for team references and row sum integrity.
- **Role reminders with descriptions (#4):** Introduced `$defs.roleReminder` allowing `role.reminders` items to be either plain non-empty strings (v0.2 shorthand) or objects with `label`, optional `description`, and `x-*` extensions, with documented tooltip fallback to `role.ability`.
- Multi-version validation in `scripts/validate.mjs` (automatically validating `0.2.x` scripts against v0.2 and `0.3.x` scripts against v0.3), new v0.3 valid/invalid fixtures, and multi-version static docs generation for both `v0.3` (latest) and `v0.2` (archived).

## [0.2.0] - 2026-12-26

### Added
- Initial pre-1.0 draft of ParlorSpec (`schemas/v0.2/script.schema.json`, JSON Schema Draft 2020-12).
- Grouped `meta` section with `id`, `name`, `author`, `version`, `difficulty`, `description`, and optional `storytellerTitle`.
- Optional `rules` section with `votingRule` (`on_the_block`, `strict_majority`, `half_up`, `plurality`).
- Built-in game-agnostic teams (`citizen`, `stranger`, `accomplice`, `fiend`, `wanderer`, `myth`) plus optional custom `teams` definitions and role `subtype` (`rule`, `variant`).
- Structured `night: { first, other }` wake order, host reminders, and discriminated guided actions (`pick_players`, `pick_roles`, `show_number`, `yes_no`, `show_info`, `board_peek`).
- Script-level `statuses` and pairwise `jinxes`.
- OpenAPI-style `x-*` vendor extension support via `patternProperties` alongside strict `additionalProperties: false`.
- RFC-style specification (`SPEC.md`), validation test suite (`ajv` + `ajv-formats` + semantic checks), valid/invalid fixtures, and `json-schema-for-humans` static docs pipeline.
