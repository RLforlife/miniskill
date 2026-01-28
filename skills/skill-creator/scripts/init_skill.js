#!/usr/bin/env node
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const fs_1 = require("fs");
const path_1 = require("path");
const url_1 = require("url");
const __dirname = (0, path_1.dirname)((0, url_1.fileURLToPath)(import.meta.url));
function usage() {
    console.log(`
Usage: init_skill.js <skill-name> --path <output-directory> [--resources scripts,references,assets] [--examples]

Examples:
  node init_skill.js my-skill --path ./skills
  node init_skill.js my-skill --path ./skills --resources scripts,references
  node init_skill.js my-skill --path ./skills --resources scripts --examples

Options:
  --path      Output directory for the skill
  --resources Comma-separated list: scripts, references, assets
  --examples  Add example files
`);
}
function parseArgs() {
    const args = process.argv.slice(2);
    const options = {
        name: "",
        path: ".",
    };
    for (let i = 0; i < args.length; i++) {
        const arg = args[i];
        if (arg === "--path") {
            options.path = args[++i] || ".";
        }
        else if (arg === "--resources") {
            options.resources = (args[++i] || "").split(",").map((r) => r.trim());
        }
        else if (arg === "--examples") {
            options.examples = true;
        }
        else if (!arg.startsWith("--")) {
            options.name = arg;
        }
    }
    if (!options.name) {
        console.error("Error: skill name is required");
        usage();
        process.exit(1);
    }
    // Validate name
    if (!/^[a-z0-9-]+$/.test(options.name)) {
        console.error("Error: skill name must be lowercase, numbers, and hyphens only");
        process.exit(1);
    }
    if (options.name.startsWith("-") || options.name.endsWith("-")) {
        console.error("Error: skill name must not start or end with a hyphen");
        process.exit(1);
    }
    return options;
}
function generateSkillMd(name) {
    return `---
name: ${name}
description: TODO: Describe when to use this skill and what it does.
---

# ${name}

TODO: Write instructions for using this skill.

## Usage

Describe how to use this skill and when to invoke it.

## Examples

- "Example query 1"
- "Example query 2"
`;
}
function generateExampleScript() {
    return `#!/bin/bash
# Example script for the skill

echo "Hello from the skill script!"
`;
}
function generateExampleReference() {
    return `# Reference Document

TODO: Add reference documentation here.

## Sections

Add relevant sections for documentation.
`;
}
function main() {
    const options = parseArgs();
    const skillDir = (0, path_1.join)(options.path, options.name);
    if ((0, fs_1.existsSync)(skillDir)) {
        console.error(`Error: Directory already exists: ${skillDir}`);
        process.exit(1);
    }
    console.log(`Creating skill: ${options.name}`);
    console.log(`Output directory: ${skillDir}`);
    // Create skill directory
    (0, fs_1.mkdirSync)(skillDir, { recursive: true });
    // Generate SKILL.md
    const skillMdPath = (0, path_1.join)(skillDir, "SKILL.md");
    (0, fs_1.writeFileSync)(skillMdPath, generateSkillMd(options.name));
    console.log(`Created: ${skillMdPath}`);
    // Create resource directories
    const resources = options.resources || [];
    if (resources.includes("scripts")) {
        const scriptsDir = (0, path_1.join)(skillDir, "scripts");
        (0, fs_1.mkdirSync)(scriptsDir, { recursive: true });
        console.log(`Created: ${scriptsDir}/`);
        if (options.examples) {
            const scriptPath = (0, path_1.join)(scriptsDir, "example.sh");
            (0, fs_1.writeFileSync)(scriptPath, generateExampleScript());
            chmodSync(scriptPath, "755");
            console.log(`Created: ${scriptPath}`);
        }
    }
    if (resources.includes("references")) {
        const refsDir = (0, path_1.join)(skillDir, "references");
        (0, fs_1.mkdirSync)(refsDir, { recursive: true });
        console.log(`Created: ${refsDir}/`);
        if (options.examples) {
            const refPath = (0, path_1.join)(refsDir, "example.md");
            (0, fs_1.writeFileSync)(refPath, generateExampleReference());
            console.log(`Created: ${refPath}`);
        }
    }
    if (resources.includes("assets")) {
        const assetsDir = (0, path_1.join)(skillDir, "assets");
        (0, fs_1.mkdirSync)(assetsDir, { recursive: true });
        console.log(`Created: ${assetsDir}/`);
    }
    console.log("\nSkill created successfully!");
    console.log(`Next steps:`);
    console.log(`  1. Edit ${skillMdPath}`);
    console.log(`  2. Add scripts to ${skillDir}/scripts/`);
    console.log(`  3. Run: node package_skill.js ${skillDir}`);
}
main();
