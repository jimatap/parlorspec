# ParlorSpec

An open, versioned JSON specification for game-agnostic social deduction and parlor game scripts.

- **Canonical Domain:** [https://parlorspec.org](https://parlorspec.org)
- **Current Version:** `v0.3.0` (Pre-1.0 Draft)
- **Schema URL:** `https://parlorspec.org/schemas/v0.3/script.schema.json`
- **Archived Schemas:** `https://parlorspec.org/schemas/v0.2/script.schema.json`
- **Full Specification:** [SPEC.md](./SPEC.md)
- **License:** [Apache 2.0](./LICENSE)

---

## Example (`v0.3.0`)

```json
{
  "$schema": "https://parlorspec.org/schemas/v0.3/script.schema.json",
  "parlorspec": "0.3.0",
  "meta": {
    "id": "lantern-hollow",
    "name": "Lantern Hollow",
    "author": "ParlorSpec Contributors",
    "version": "1.0.0",
    "difficulty": "beginner",
    "storytellerTitle": "Storyteller"
  },
  "rules": {
    "votingRule": "on_the_block",
    "distributions": {
      "5": { "citizen": 3, "stranger": 0, "accomplice": 1, "fiend": 1 },
      "7": { "citizen": 4, "stranger": 1, "accomplice": 1, "fiend": 1 }
    },
    "overflowTeam": "wanderer"
  },
  "roles": [
    {
      "id": "bellringer",
      "name": "Bellringer",
      "team": "citizen",
      "ability": "Each night, choose 1 to 2 players: you learn how many are evil.",
      "reminders": [
        "Heard",
        {
          "label": "Echo",
          "description": "Selected by the Bellringer on the previous night."
        }
      ],
      "night": {
        "first": {
          "order": 10,
          "reminder": "The Bellringer points to 1 or 2 players. Show how many are evil.",
          "action": {
            "kind": "pick_players",
            "minCount": 1,
            "maxCount": 2,
            "reply": "number"
          }
        }
      }
    },
    {
      "id": "baroness",
      "name": "Baroness",
      "team": "accomplice",
      "ability": "There are extra Strangers in play. [+2 Strangers]",
      "setup": true,
      "setupModifiers": [
        {
          "kind": "team_delta",
          "team": "stranger",
          "replaces": "citizen",
          "delta": 2
        }
      ]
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
    "parlorspec": "github:jimatap/parlorspec#v0.3.0"
  }
}
```

Import the latest (`v0.3`) JSON Schema in Node.js / TypeScript:

```js
import scriptSchema from "parlorspec" with { type: "json" };
// or explicitly:
import scriptSchemaV03 from "parlorspec/v0.3" with { type: "json" };
import scriptSchemaV02 from "parlorspec/v0.2" with { type: "json" };
```

---

## Validating Scripts Locally

```bash
npm install
npm test
```

The test suite validates:
1. Schema validity against JSON Schema Draft 2020-12 (`ajv` + `ajv-formats`) for both `v0.2` and `v0.3` scripts.
2. All `fixtures/valid/*.json` scripts pass both schema and semantic checks.
3. All `fixtures/invalid/*.json` scripts fail validation.
4. Semantic rules defined in [SPEC.md](./SPEC.md) (unique IDs, valid team references, distribution row sums, night action ranges, and jinx role ID integrity).

You can also validate any single script file directly:

```bash
node scripts/validate.mjs path/to/script.json
```

---

## Building the Documentation Site

ParlorSpec uses [`json-schema-for-humans`](https://github.com/coveooss/json-schema-for-humans) to generate human-readable HTML documentation alongside the raw versioned schemas for `v0.3` (latest) and `v0.2` (archived):

```bash
pip install json-schema-for-humans
npm run docs:build
```

The static site is emitted to `dist/`, ready for GitHub Pages or Cloudflare Pages at `parlorspec.org`.
