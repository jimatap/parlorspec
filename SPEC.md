# ParlorSpec v0.3 Specification

**Version:** `0.3.0` (Pre-1.0 Draft)  
**Canonical Schema:** `https://parlorspec.org/schemas/v0.3/script.schema.json`  
**JSON Schema Dialect:** Draft 2020-12  

The key words **MUST**, **MUST NOT**, **REQUIRED**, **SHALL**, **SHALL NOT**, **SHOULD**, **SHOULD NOT**, **RECOMMENDED**, **MAY**, and **OPTIONAL** in this document are to be interpreted as described in [RFC 2119](https://datatracker.ietf.org/doc/html/rfc2119).

---

## 1. Purpose and Scope

ParlorSpec defines an open, versioned, game-agnostic JSON format for describing social deduction and parlor game scripts (such as hidden-role village games, Werewolf variants, Mafia, and Blood on the Clocktower-style scripts).

A ParlorSpec document describes:

- Script identity and metadata (`meta`)
- Optional default table rules, including voting mechanics (`rules.votingRule`) and player-count team distributions (`rules.distributions`, `rules.overflowTeam`)
- Optional custom factions/teams (`teams`)
- Playable roles, drop-in roles, and rule-variant modifiers (`roles`), including setup modifiers (`setupModifiers`), structured reminder tokens (`reminders`), night wake order, and guided host actions
- Script-level status tokens (`statuses`)
- Pairwise role interaction rules (`jinxes`)
- Application-specific vendor extensions (`x-*`)

This specification defines both the structural rules enforced by `script.schema.json` and the **semantic requirements** that JSON Schema alone cannot enforce.

---

## 2. Versioning Policy (SemVer)

ParlorSpec follows [Semantic Versioning 2.0.0](https://semver.org/):

- **Pre-1.0 (`0.x.y`)**: Minor bumps (`0.2.0` → `0.3.0`) MAY introduce breaking schema changes. Patch bumps (`0.3.0` → `0.3.1`) MUST remain backward-compatible within the `0.3.x` line (clarifications, documentation fixes, or non-breaking constraint relaxations).
- **Post-1.0 (`MAJOR.MINOR.PATCH`)**: Breaking changes require a `MAJOR` increment.
- **Schema Paths**: Published minor-version schemas are immutable. Each minor release is published at its own path (e.g., `https://parlorspec.org/schemas/v0.2/script.schema.json` and `https://parlorspec.org/schemas/v0.3/script.schema.json`).
- **Document Declaration**: Every script MUST declare a top-level `parlorspec` string matching the version it targets (e.g., `"0.3.0"`). For `v0.3`, `parlorspec` MUST match `^0\.3\.(0|[1-9][0-9]*)$`.

---

## 3. Document Structure & Semantic Integrity

### 3.1 Unique Identifiers

1. Every role in `roles` MUST have a unique `id` within the script.
2. If `statuses` is present, every status MUST have a unique `id` within `statuses`.
3. If `teams` is present, every custom team MUST have a unique `id` within `teams`, and SHOULD NOT redefine a built-in team ID unless intentionally overriding display metadata.

### 3.2 Teams and Factions

ParlorSpec defines six built-in game-agnostic team identifiers:

| Team ID | Typical Role Archetype | Default Alignment |
| :--- | :--- | :--- |
| `citizen` | Core informed or investigative good role | Good |
| `stranger` | Unconventional or handicapped good role | Good |
| `accomplice` | Supporting evil role | Evil |
| `fiend` | Primary evil role (e.g., killer/demon/werewolf) | Evil |
| `wanderer` | Drop-in, late-joining, or neutral role | Neutral |
| `myth` | Table-level rule modifier or game variant | None |

Every team reference (`role.team`, `setupModifier.team`, `setupModifier.replaces`, keys inside `rules.distributions[count]`, and `rules.overflowTeam`) MUST either:
- Be one of the six built-in team IDs above, **OR**
- Match the `id` of an entry declared in the top-level `teams` array.

Roles with `team: "myth"` MAY specify `subtype: "rule"` (an ongoing house/table rule) or `subtype: "variant"` (a script variant modifier).

### 3.3 Role Reminders (`role.reminders`)

Each entry in `role.reminders` conforms to `$defs.roleReminder` and MAY be either:

- **String shorthand**: A non-empty string representing the reminder token label (e.g., `"Dead"`), **OR**
- **Detailed object**: An object with a required non-empty `label`, an optional non-empty `description`, and optional `x-*` vendor extensions.

```json
"reminders": [
  "Heard",
  {
    "label": "Echo",
    "description": "This player was selected by the Bellringer on the previous night."
  }
]
```

**Tooltip Fallback:** When displaying a tooltip or detailed explanation for a reminder token, consuming applications SHOULD display the reminder's `description` if present, and otherwise fall back to the parent role's `ability` text.

### 3.4 Setup Composition Modifiers (`role.setupModifiers`)

Roles that modify team composition during setup (typically paired with `"setup": true`) MAY declare a `setupModifiers` array of machine-readable modifiers.

In `v0.3`, the supported modifier kind is `"team_delta"`:

| Field | Required | Type / Constraints | Semantics |
| :--- | :--- | :--- | :--- |
| `kind` | Yes | `"team_delta"` | Discriminator identifying a team-count adjustment. |
| `team` | Yes | Built-in team or custom `idSlug` | Team whose count is adjusted. |
| `replaces` | No | Built-in team or custom `idSlug` | Optional team whose count is offset by the inverse delta (e.g., `"citizen"`). |
| `delta` | XOR `choices` | Non-zero integer | Fixed adjustment applied to `team` (e.g., `2`, `-1`). |
| `choices` | XOR `delta` | Non-empty array of unique integers | Host-selectable adjustments (e.g., `[-1, 1]`, `[0, 1, 2]`). |

1. Each `team_delta` modifier MUST specify **exactly one** of `delta` or `choices` (MUST NOT specify both or neither).
2. Both `team` and `replaces` (when present) MUST reference a built-in team or a team declared in top-level `teams`.
3. `setupModifiers` items MAY include `x-*` vendor extensions.

```json
"setup": true,
"setupModifiers": [
  {
    "kind": "team_delta",
    "team": "stranger",
    "replaces": "citizen",
    "delta": 2
  }
]
```

### 3.5 Jinx Referential Integrity

Each entry in `jinxes` contains `roles: [roleA, roleB]` and `reason`.

1. Both role IDs in `jinx.roles` MUST exist in the script's top-level `roles` array.
2. The two role IDs in `jinx.roles` MUST be distinct (`roleA !== roleB`).
3. A script SHOULD NOT contain duplicate jinxes for the same unordered pair of roles (`[A, B]` and `[B, A]` are considered equivalent).

---

## 4. Script Rules (`rules`)

The optional `rules` object declares default mechanical rules for running the script. Consuming applications MAY allow the host/Storyteller to override these settings per table.

### 4.1 `votingRule` Semantics

Let:
- `living` = the number of living players eligible to determine the vote threshold (an integer $\ge 1$).
- `dayHighVotes` = the highest vote total achieved by any nomination so far during the current day (initially `0`).
- `votes` = the number of votes cast for the current nomination.

#### `"on_the_block"`

Tracks the day's current leader "on the block" (marked for execution/elimination at the end of the day):

1. **Threshold to take the block:**
   $$\text{threshold} = \max\left(\lceil \text{living} / 2 \rceil,\; \text{dayHighVotes} + 1\right)$$
2. **When `votes >= threshold`:**
   - The nominated player becomes the sole leader on the block (e.g., `"On the Block: Alice (4)"`).
   - `dayHighVotes` is updated to `votes`.
3. **Tie-breaking (when `dayHighVotes >= ceil(living / 2)` and `votes === dayHighVotes`):**
   - If another nomination ties the current leader's vote total (`votes === dayHighVotes`), the block is **cleared** (e.g., `"Tied at 4 - No one on the block"`).
   - `dayHighVotes` remains at the tied value, so any subsequent nomination must reach `dayHighVotes + 1` to take the block.
4. **When `votes < ceil(living / 2)` or `votes < dayHighVotes`:**
   - The nomination fails and the current block state is unchanged.

#### `"strict_majority"`

Each vote is evaluated independently with a strict majority threshold:

$$\text{threshold} = \lfloor \text{living} / 2 \rfloor + 1$$

- Passes if `votes >= threshold`.
- Does not carry a "block" state across nominations. Well-suited for proposal games and majority Werewolf.

#### `"half_up"`

Each vote is evaluated independently with a ceiling-half threshold:

$$\text{threshold} = \lceil \text{living} / 2 \rceil$$

- Passes if `votes >= threshold`.
- Does not carry a "block" state across nominations.

#### `"plurality"`

- No pass/fail threshold is enforced per vote.
- Applications track vote totals across candidates and determine the outcome by highest vote count (or host adjudication on ties). Well-suited for plurality Werewolf and One Night games.

### 4.2 Player Count Distributions (`rules.distributions` & `rules.overflowTeam`)

Scripts MAY declare baseline team counts by player count under `rules.distributions`, plus an optional `rules.overflowTeam` for games exceeding the largest defined key:

```json
"rules": {
  "votingRule": "on_the_block",
  "distributions": {
    "5": { "citizen": 3, "stranger": 0, "accomplice": 1, "fiend": 1 },
    "7": { "citizen": 4, "stranger": 1, "accomplice": 1, "fiend": 1 }
  },
  "overflowTeam": "wanderer"
}
```

1. Keys of `rules.distributions` MUST be positive integer strings matching `^[1-9][0-9]*$` (e.g., `"5"`, `"7"`, `"15"`).
2. Each distribution row maps team IDs (built-in or declared in `teams`) to non-negative integers (`>= 0`).
3. **Row Sum Integrity:** The sum of all team counts in a distribution row MUST equal the numeric value of its player-count key (partial rows are not permitted).
4. **Overflow Team:** If `rules.overflowTeam` is specified, it MUST reference a built-in team or a team declared in `teams`. When the number of players exceeds the largest key in `rules.distributions`, applications SHOULD use the largest defined row as the base distribution and assign each additional player to `overflowTeam`.

---

## 5. Night Order Sorting & Guided Actions

Each role MAY specify `night.first` (for Night 1) and/or `night.other` (for Night 2 and all subsequent nights).

### 5.1 Wake Eligibility & Sorting

1. A role wakes on a given night if and only if the corresponding `nightStep` is present and `order` is a positive integer (`order >= 1`).
2. If `night`, the specific phase (`first` or `other`), or `order` is omitted—or if `order === 0`—the role **does not wake** during that phase.
3. Waking roles MUST be sorted in **ascending numeric order** of `order` (smaller numbers wake earlier).
4. **Tie-breaking:** If two roles share the same positive `order`, applications SHOULD preserve their relative order in the script's `roles` array (stable sort).

### 5.2 Guided Actions (`nightStep.action`)

The optional `action` object provides a machine-readable hint for host/player UI flows, discriminated by `kind`:

| `kind` | Count / Range Fields | Optional Fields | Semantics |
| :--- | :--- | :--- | :--- |
| `pick_players` | Exact `count` ($\ge 1$) **OR** `minCount` ($\ge 0$) / `maxCount` ($\ge 1$) | `prompt`, `reply` | Player chooses players; host optionally responds per `reply`. |
| `pick_roles` | Exact `count` ($\ge 1$) **OR** `minCount` ($\ge 0$) / `maxCount` ($\ge 1$) | `prompt`, `reply` | Player chooses roles; host optionally responds per `reply`. |
| `show_number` | *(none)* | `prompt` | Host displays a numeric value to the player. |
| `yes_no` | *(none)* | `prompt` | Host signals yes or no to the player. |
| `show_info` | Optional exact `count` ($\ge 1$) **OR** `minCount` ($\ge 0$) / `maxCount` ($\ge 1$) | `prompt` | Host reveals players, roles, or general info. |
| `board_peek` | *(none)* | `prompt` | Host allows the player to inspect the full game board / table state. |

#### Range & Count Rules

1. `pick_players` and `pick_roles` MUST specify either an exact `count` (`>= 1`) **or** at least one range bound (`minCount >= 0` and/or `maxCount >= 1`).
2. `show_info` MAY omit all count/range fields, or specify either `count` **or** `minCount`/`maxCount`.
3. An action MUST NOT combine `count` with `minCount` or `maxCount`.
4. When both `minCount` and `maxCount` are specified, `minCount` MUST be less than or equal to `maxCount` (`minCount <= maxCount`).
5. Omitting `minCount` when `maxCount` is set (e.g., `{ "kind": "pick_roles", "maxCount": 2 }`) represents "up to `maxCount`" (effective minimum `0`).
6. When `reply` is present on `pick_players` or `pick_roles`, its value (`"yes_no"`, `"number"`, `"role"`, or `"players"`) indicates the expected format of the host's response.

---

## 6. Vendor Extensions (`x-*`)

Following the OpenAPI convention, ParlorSpec allows arbitrary vendor extension properties whose keys begin with `x-` (`^x-`) on:

- Root script object
- `meta`
- `rules`
- `teams[]` items
- `roles[]` items, including `setupModifiers[]` items, object `reminders[]` items, `night`, `night.first` / `night.other`, and `action`
- `statuses[]` items
- `jinxes[]` items

### Conventions

- Applications SHOULD namespace vendor-specific extensions when they are not broadly shared (e.g., `x-grimcircle-accentColor` or `x-grimcircle: { "accentColor": "#9b1c1c" }`), or use clear camelCase names for common UI hints (e.g., `x-accentColor`, `x-iconKey`).
- Consuming applications MUST ignore unknown `x-*` fields rather than rejecting the script.
- Core game mechanics that affect cross-app interoperability SHOULD be proposed for the core specification rather than hidden in `x-*` fields.
