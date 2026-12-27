#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

const SCHEMA_PATHS = {
  "0.2": path.join(rootDir, "schemas/v0.2/script.schema.json"),
  "0.3": path.join(rootDir, "schemas/v0.3/script.schema.json"),
};

const LATEST_MINOR = "0.3";

const BUILT_IN_TEAMS = new Set([
  "citizen",
  "stranger",
  "accomplice",
  "fiend",
  "wanderer",
  "myth",
]);

function loadJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function createValidators() {
  const validators = {};
  for (const [minor, schemaPath] of Object.entries(SCHEMA_PATHS)) {
    const ajv = new Ajv2020({ allErrors: true, strict: true });
    addFormats(ajv);
    const schema = loadJson(schemaPath);
    validators[minor] = ajv.compile(schema);
  }
  return validators;
}

function selectValidator(validators, doc) {
  if (doc && typeof doc.parlorspec === "string") {
    const match = doc.parlorspec.match(/^(\d+\.\d+)\./);
    if (match && validators[match[1]]) {
      return { minor: match[1], validate: validators[match[1]] };
    }
  }
  return { minor: LATEST_MINOR, validate: validators[LATEST_MINOR] };
}

function isKnownTeam(teamId, customTeamIds) {
  return BUILT_IN_TEAMS.has(teamId) || customTeamIds.has(teamId);
}

/**
 * Semantic checks defined in SPEC.md that JSON Schema cannot enforce on its own.
 */
function runSemanticChecks(doc) {
  const errors = [];

  // 1. Unique custom team IDs
  const customTeamIds = new Set();
  if (Array.isArray(doc.teams)) {
    for (const [i, team] of doc.teams.entries()) {
      if (customTeamIds.has(team.id)) {
        errors.push(`teams[${i}]: duplicate team id "${team.id}"`);
      }
      customTeamIds.add(team.id);
    }
  }

  // 2. Rules: distributions and overflowTeam
  if (doc.rules && typeof doc.rules === "object") {
    if (doc.rules.distributions && typeof doc.rules.distributions === "object") {
      for (const [playerCountKey, row] of Object.entries(doc.rules.distributions)) {
        const expectedTotal = Number(playerCountKey);
        let actualTotal = 0;
        for (const [teamId, count] of Object.entries(row)) {
          if (!isKnownTeam(teamId, customTeamIds)) {
            errors.push(
              `rules.distributions["${playerCountKey}"]: team "${teamId}" is neither a built-in team nor declared in top-level "teams"`
            );
          }
          actualTotal += count;
        }
        if (actualTotal !== expectedTotal) {
          errors.push(
            `rules.distributions["${playerCountKey}"]: team counts sum to ${actualTotal}, expected ${expectedTotal}`
          );
        }
      }
    }

    if (typeof doc.rules.overflowTeam === "string") {
      if (!isKnownTeam(doc.rules.overflowTeam, customTeamIds)) {
        errors.push(
          `rules.overflowTeam: team "${doc.rules.overflowTeam}" is neither a built-in team nor declared in top-level "teams"`
        );
      }
    }
  }

  // 3. Unique role IDs, valid team references, setupModifiers, and night action ranges
  const roleIds = new Set();
  if (Array.isArray(doc.roles)) {
    for (const [i, role] of doc.roles.entries()) {
      if (roleIds.has(role.id)) {
        errors.push(`roles[${i}]: duplicate role id "${role.id}"`);
      }
      roleIds.add(role.id);

      if (!isKnownTeam(role.team, customTeamIds)) {
        errors.push(
          `roles[${i}] ("${role.id}"): team "${role.team}" is neither a built-in team nor declared in top-level "teams"`
        );
      }

      if (Array.isArray(role.setupModifiers)) {
        for (const [m, mod] of role.setupModifiers.entries()) {
          if (!isKnownTeam(mod.team, customTeamIds)) {
            errors.push(
              `roles[${i}].setupModifiers[${m}] ("${role.id}"): team "${mod.team}" is neither a built-in team nor declared in top-level "teams"`
            );
          }
          if (typeof mod.replaces === "string" && !isKnownTeam(mod.replaces, customTeamIds)) {
            errors.push(
              `roles[${i}].setupModifiers[${m}] ("${role.id}"): replaces "${mod.replaces}" is neither a built-in team nor declared in top-level "teams"`
            );
          }
        }
      }

      if (role.night && typeof role.night === "object") {
        for (const phase of ["first", "other"]) {
          const action = role.night[phase]?.action;
          if (!action || typeof action !== "object") continue;

          const hasCount = action.count !== undefined;
          const hasMin = action.minCount !== undefined;
          const hasMax = action.maxCount !== undefined;

          if (hasCount && (hasMin || hasMax)) {
            errors.push(
              `roles[${i}].night.${phase}.action ("${role.id}"): cannot combine "count" with "minCount" or "maxCount"`
            );
          }
          if (hasMin && hasMax && action.minCount > action.maxCount) {
            errors.push(
              `roles[${i}].night.${phase}.action ("${role.id}"): minCount (${action.minCount}) cannot exceed maxCount (${action.maxCount})`
            );
          }
        }
      }
    }
  }

  // 4. Unique status IDs
  if (Array.isArray(doc.statuses)) {
    const statusIds = new Set();
    for (const [i, status] of doc.statuses.entries()) {
      if (statusIds.has(status.id)) {
        errors.push(`statuses[${i}]: duplicate status id "${status.id}"`);
      }
      statusIds.add(status.id);
    }
  }

  // 5. Jinx role ID referential integrity & duplicate unordered pairs
  if (Array.isArray(doc.jinxes)) {
    const seenPairs = new Set();
    for (const [i, jinx] of doc.jinxes.entries()) {
      const [a, b] = jinx.roles;
      if (!roleIds.has(a)) {
        errors.push(`jinxes[${i}]: referenced role id "${a}" does not exist in "roles"`);
      }
      if (!roleIds.has(b)) {
        errors.push(`jinxes[${i}]: referenced role id "${b}" does not exist in "roles"`);
      }
      const pairKey = [a, b].sort().join("::");
      if (seenPairs.has(pairKey)) {
        errors.push(`jinxes[${i}]: duplicate jinx pair [${a}, ${b}]`);
      }
      seenPairs.add(pairKey);
    }
  }

  return errors;
}

function validateScript(validators, doc) {
  const { minor, validate } = selectValidator(validators, doc);
  const schemaOk = validate(doc);
  const schemaErrors = schemaOk
    ? []
    : (validate.errors ?? []).map(
        (e) => `${e.instancePath || "/"} ${e.message}`
      );

  const semanticErrors = schemaOk ? runSemanticChecks(doc) : [];
  return {
    minor,
    valid: schemaErrors.length === 0 && semanticErrors.length === 0,
    schemaErrors,
    semanticErrors,
  };
}

function listJsonFiles(dir) {
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map((f) => path.join(dir, f));
}

function runFixtureSuite(validators) {
  const validDir = path.join(rootDir, "fixtures/valid");
  const invalidDir = path.join(rootDir, "fixtures/invalid");
  let failures = 0;

  console.log("Validating valid fixtures...");
  for (const file of listJsonFiles(validDir)) {
    const rel = path.relative(rootDir, file);
    const result = validateScript(validators, loadJson(file));
    if (result.valid) {
      console.log(`  PASS  ${rel} (v${result.minor})`);
    } else {
      failures++;
      console.error(`  FAIL  ${rel} (v${result.minor}, expected valid)`);
      for (const err of [...result.schemaErrors, ...result.semanticErrors]) {
        console.error(`        - ${err}`);
      }
    }
  }

  console.log("\nValidating invalid fixtures...");
  for (const file of listJsonFiles(invalidDir)) {
    const rel = path.relative(rootDir, file);
    const result = validateScript(validators, loadJson(file));
    if (!result.valid) {
      const firstErr = result.schemaErrors[0] ?? result.semanticErrors[0];
      console.log(`  PASS  ${rel} (v${result.minor}, rejected: ${firstErr})`);
    } else {
      failures++;
      console.error(`  FAIL  ${rel} (v${result.minor}, expected invalid, but passed!)`);
    }
  }

  console.log("");
  if (failures > 0) {
    console.error(`Validation suite failed with ${failures} error(s).`);
    process.exit(1);
  }
  console.log("All schema and semantic validation checks passed.");
}

function main() {
  const args = process.argv.slice(2);
  const validators = createValidators();

  if (args.length === 0 || args.includes("--fixtures")) {
    runFixtureSuite(validators);
    return;
  }

  let hasErrors = false;
  for (const target of args) {
    const resolved = path.resolve(process.cwd(), target);
    const result = validateScript(validators, loadJson(resolved));
    if (result.valid) {
      console.log(`VALID   ${target} (v${result.minor})`);
    } else {
      hasErrors = true;
      console.error(`INVALID ${target} (v${result.minor})`);
      for (const err of [...result.schemaErrors, ...result.semanticErrors]) {
        console.error(`  - ${err}`);
      }
    }
  }

  if (hasErrors) {
    process.exit(1);
  }
}

main();
