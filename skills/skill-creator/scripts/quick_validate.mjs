#!/usr/bin/env node
import { existsSync, readFileSync } from "fs";
import { join } from "path";

const args = process.argv.slice(2);

if (args.length === 0 || args[0] === "--help" || args[0] === "-h") {
  console.log(`
Usage: quick_validate.js <path/to/skill-folder>

Validates a skill without packaging.

Exit codes:
  0 - Validation passed
  1 - Validation failed
`);
  process.exit(0);
}

const skillPath = args[0];

if (!existsSync(skillPath)) {
  console.error(`Error: Skill directory not found: ${skillPath}`);
  process.exit(1);
}

const skillFile = join(skillPath, "SKILL.md");

if (!existsSync(skillFile)) {
  console.error("Error: SKILL.md not found");
  process.exit(1);
}

console.log(`Validating: ${skillPath}`);

const rawContent = readFileSync(skillFile, "utf-8");
const match = rawContent.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
const frontmatter = {};

if (match) {
  const lines = match[1].split("\n");
  for (const line of lines) {
    const keyMatch = line.match(/^(\w+):\s*(.*)$/);
    if (keyMatch) {
      const key = keyMatch[1];
      const value = keyMatch[2].trim().replace(/^["']|["']$/g, "");
      if (value) frontmatter[key] = value;
    }
  }
}

const parentDirName = skillPath.split("/").pop() || "";
const name = frontmatter.name || parentDirName;
const description = frontmatter.description || "";

let valid = true;

if (name !== parentDirName) {
  console.error(`Error: name "${name}" does not match parent directory "${parentDirName}"`);
  valid = false;
}

if (name.length > 64) {
  console.error(`Error: name exceeds 64 characters (${name.length})`);
  valid = false;
}

if (!/^[a-z0-9-]+$/.test(name)) {
  console.error("Error: name contains invalid characters (must be lowercase a-z, 0-9, hyphens only)");
  valid = false;
}

if (name.startsWith("-") || name.endsWith("-")) {
  console.error("Error: name must not start or end with a hyphen");
  valid = false;
}

if (!description || description.trim() === "") {
  console.error("Error: description is required");
  valid = false;
} else if (description.length > 1024) {
  console.error(`Error: description exceeds 1024 characters (${description.length})`);
  valid = false;
}

if (valid) {
  console.log(`\n✓ Validation passed for: ${name}`);
  process.exit(0);
} else {
  console.error(`\n✗ Validation failed`);
  process.exit(1);
}
