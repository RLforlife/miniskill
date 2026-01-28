#!/usr/bin/env node
import { existsSync, mkdirSync, writeFileSync, chmodSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));

const args = process.argv.slice(2);
const options = {
  name: "",
  path: ".",
  resources: [],
  examples: false,
};

for (let i = 0; i < args.length; i++) {
  const arg = args[i];
  if (arg === "--path") options.path = args[++i];
  else if (arg === "--resources") options.resources = (args[++i] || "").split(",").map(r => r.trim());
  else if (arg === "--examples") options.examples = true;
  else if (!arg.startsWith("--")) options.name = arg;
}

if (!options.name) {
  console.log(`
Usage: init_skill.js <skill-name> --path <output-directory> [--resources scripts,references,assets] [--examples]

Examples:
  node init_skill.js my-skill --path ./skills
  node init_skill.js my-skill --path ./skills --resources scripts,references
  node init_skill.js my-skill --path ./skills --resources scripts --examples
`);
  process.exit(1);
}

if (!/^[a-z0-9-]+$/.test(options.name)) {
  console.error("Error: skill name must be lowercase, numbers, and hyphens only");
  process.exit(1);
}

if (options.name.startsWith("-") || options.name.endsWith("-")) {
  console.error("Error: skill name must not start or end with a hyphen");
  process.exit(1);
}

const skillDir = join(options.path, options.name);

if (existsSync(skillDir)) {
  console.error(`Error: Directory already exists: ${skillDir}`);
  process.exit(1);
}

console.log(`Creating skill: ${options.name}`);
console.log(`Output directory: ${skillDir}`);

mkdirSync(skillDir, { recursive: true });

const skillMd = `---
name: ${options.name}
description: TODO: Describe when to use this skill and what it does.
---

# ${options.name}

TODO: Write instructions for using this skill.

## Usage

Describe how to use this skill and when to invoke it.

## Examples

- "Example query 1"
- "Example query 2"
`;

writeFileSync(join(skillDir, "SKILL.md"), skillMd);
console.log(`Created: ${join(skillDir, "SKILL.md")}`);

const resources = options.resources;

if (resources.includes("scripts")) {
  const scriptsDir = join(skillDir, "scripts");
  mkdirSync(scriptsDir, { recursive: true });
  console.log(`Created: ${scriptsDir}/`);
  if (options.examples) {
    const scriptPath = join(scriptsDir, "example.sh");
    writeFileSync(scriptPath, "#!/bin/bash\necho \"Hello from the skill script!\"\n");
    chmodSync(scriptPath, "755");
    console.log(`Created: ${scriptPath}`);
  }
}

if (resources.includes("references")) {
  const refsDir = join(skillDir, "references");
  mkdirSync(refsDir, { recursive: true });
  console.log(`Created: ${refsDir}/`);
  if (options.examples) {
    writeFileSync(join(refsDir, "example.md"), "# Reference Document\n\nTODO: Add documentation here.\n");
    console.log(`Created: ${join(refsDir, "example.md")}`);
  }
}

if (resources.includes("assets")) {
  const assetsDir = join(skillDir, "assets");
  mkdirSync(assetsDir, { recursive: true });
  console.log(`Created: ${assetsDir}/`);
}

console.log("\nSkill created successfully!");
console.log(`Next: Edit ${join(skillDir, "SKILL.md")} and add scripts to ${join(skillDir, "scripts/")}`);
