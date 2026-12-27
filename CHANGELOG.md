# Changelog

All notable changes to ParlorSpec are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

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
