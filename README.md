# ParlorSpec

An open, versioned JSON specification for game-agnostic social deduction and parlor game scripts.

- **Canonical Domain:** [https://parlorspec.org](https://parlorspec.org)
- **Current Version:** `v0.2.0` (Pre-1.0 Draft)
- **Schema URL:** `https://parlorspec.org/schemas/v0.2/script.schema.json`
- **Full Specification:** [SPEC.md](./SPEC.md)
- **License:** [Apache 2.0](./LICENSE)

---

## Minimal Example

```json
{
  "$schema": "https://parlorspec.org/schemas/v0.2/script.schema.json",
  "parlorspec": "0.2.0",
  "meta": {
    "id": "lantern-hollow",
    "name": "Lantern Hollow",
    "author": "ParlorSpec Contributors",
    "version": "1.0.0",
    "difficulty": "beginner",
    "storytellerTitle": "Storyteller"
  },
  "rules": {
    "votingRule": "on_the_block"
  },
  "roles": [
    {
      "id": "watchman",
      "name": "Watchman",
      "team": "citizen",
      "ability": "Each night, choose a player to learn if they are a Fiend.",
      "night": {
        "first": {
          "order": 10,
          "reminder": "The Watchman points to a player. Give a thumbs up or down.",
          "action": {
            "kind": "pick_players",
            "count": 1,
            "reply": "yes_no"
          }
        },
        "other": {
          "order": 20,
          "reminder": "The Watchman points to a player. Give a thumbs up or down.",
          "action": {
            "kind": "pick_players",
            "count": 1,
            "reply": "yes_no"
          }
        }
      }
    },
    {
      "id": "nightshade",
      "name": "Nightshade",
      "team": "fiend",
      "ability": "Each night*, choose a player: they die.",
      "reminders": ["Dead"],
      "night": {
        "other": {
          "order": 10,
          "reminder": "The Nightshade points to a player to eliminate.",
          "action": {
            "kind": "pick_players",
            "count": 1
          }
        }
      }
    }
  ]
}
```

---

## Consuming ParlorSpec

Install directly from GitHub using a version tag:

```json
{
  "dependencies": {
    "parlorspec": "github:jimatap/parlorspec#v0.2.0"
  }
}
```

Import the v0.2 JSON Schema in Node.js / TypeScript:

```js
import scriptSchema from "parlorspec/schemas/v0.2/script.schema.json" with { type: "json" };
```

---

## Validating Scripts Locally

```bash
npm install
npm test
```

The test suite validates:
1. Schema validity against JSON Schema Draft 2020-12 (`ajv` + `ajv-formats`).
2. All `fixtures/valid/*.json` scripts pass both schema and semantic checks.
3. All `fixtures/invalid/*.json` scripts fail validation.
4. Semantic rules defined in [SPEC.md](./SPEC.md) (unique IDs, valid team references, and jinx role ID integrity).

You can also validate any single script file directly:

```bash
node scripts/validate.mjs path/to/script.json
```

---

## Building the Documentation Site

ParlorSpec uses [`json-schema-for-humans`](https://github.com/coveooss/json-schema-for-humans) to generate human-readable HTML documentation alongside the raw versioned schemas:

```bash
pip install json-schema-for-humans
npm run docs:build
```

The static site is emitted to `dist/`, ready for GitHub Pages or Cloudflare Pages at `parlorspec.org`.
