#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const schemaPath = path.join(rootDir, "schemas/v0.2/script.schema.json");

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

function createValidator() {
  const ajv = new Ajv2020({ allErrors: true, strict: true });
  addFormats(ajv);
  const schema = loadJson(schemaPath);
  return ajv.compile(schema);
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

  // 2. Unique role IDs & valid team references
  const roleIds = new Set();
  if (Array.isArray(doc.roles)) {
    for (const [i, role] of doc.roles.entries()) {
      if (roleIds.has(role.id)) {
        errors.push(`roles[${i}]: duplicate role id "${role.id}"`);
      }
      roleIds.add(role.id);

      if (!BUILT_IN_TEAMS.has(role.team) && !customTeamIds.has(role.team)) {
        errors.push(
          `roles[${i}] ("${role.id}"): team "${role.team}" is neither a built-in team nor declared in top-level "teams"`
        );
      }
    }
  }

  // 3. Unique status IDs
  if (Array.isArray(doc.statuses)) {
    const statusIds = new Set();
    for (const [i, status] of doc.statuses.entries()) {
      if (statusIds.has(status.id)) {
        errors.push(`statuses[${i}]: duplicate status id "${status.id}"`);
      }
      statusIds.add(status.id);
    }
  }

  // 4. Jinx role ID referential integrity & duplicate unordered pairs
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

function validateScript(validateSchema, doc) {
  const schemaOk = validateSchema(doc);
  const schemaErrors = schemaOk
    ? []
    : (validateSchema.errors ?? []).map(
        (e) => `${e.instancePath || "/"} ${e.message}`
      );

  const semanticErrors = schemaOk ? runSemanticChecks(doc) : [];
  return {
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

function runFixtureSuite(validateSchema) {
  const validDir = path.join(rootDir, "fixtures/valid");
  const invalidDir = path.join(rootDir, "fixtures/invalid");
  let failures = 0;

  console.log("Validating valid fixtures...");
  for (const file of listJsonFiles(validDir)) {
    const rel = path.relative(rootDir, file);
    const result = validateScript(validateSchema, loadJson(file));
    if (result.valid) {
      console.log(`  PASS  ${rel}`);
    } else {
      failures++;
      console.error(`  FAIL  ${rel} (expected valid)`);
      for (const err of [...result.schemaErrors, ...result.semanticErrors]) {
        console.error(`        - ${err}`);
      }
    }
  }

  console.log("\nValidating invalid fixtures...");
  for (const file of listJsonFiles(invalidDir)) {
    const rel = path.relative(rootDir, file);
    const result = validateScript(validateSchema, loadJson(file));
    if (!result.valid) {
      const firstErr = result.schemaErrors[0] ?? result.semanticErrors[0];
      console.log(`  PASS  ${rel} (rejected: ${firstErr})`);
    } else {
      failures++;
      console.error(`  FAIL  ${rel} (expected invalid, but passed!)`);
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
  const validateSchema = createValidator();

  if (args.length === 0 || args.includes("--fixtures")) {
    runFixtureSuite(validateSchema);
    return;
  }

  let hasErrors = false;
  for (const target of args) {
    const resolved = path.resolve(process.cwd(), target);
    const result = validateScript(validateSchema, loadJson(resolved));
    if (result.valid) {
      console.log(`VALID   ${target}`);
    } else {
      hasErrors = true;
      console.error(`INVALID ${target}`);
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
