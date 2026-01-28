#!/usr/bin/env node
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const fs_1 = require("fs");
const path_1 = require("path");
const url_1 = require("url");
const __dirname = dirname((0, url_1.fileURLToPath)(import.meta.url));
function usage() {
    console.log(`
Usage: quick_validate.js <path/to/skill-folder>

Validates a skill without packaging it.

Exit codes:
  0 - Validation passed
  1 - Validation failed
`);
}
function parseArgs() {
    const args = process.argv.slice(2);
    if (args.length === 0 || args[0] === "--help" || args[0] === "-h") {
        usage();
        process.exit(0);
    }
    const skillPath = args[0];
    if (!(0, fs_1.existsSync)(skillPath)) {
        console.error(`Error: Skill directory not found: ${skillPath}`);
        process.exit(1);
    }
    return skillPath;
}
function validateName(name, parentDirName) {
    const errors = [];
    if (name !== parentDirName) {
        errors.push({ skillPath: "", message: `name "${name}" does not match parent directory "${parentDirName}"` });
    }
    if (name.length > 64) {
        errors.push({ skillPath: "", message: `name exceeds 64 characters (${name.length})` });
    }
    if (!/^[a-z0-9-]+$/.test(name)) {
        errors.push({ skillPath: "", message: "name contains invalid characters (must be lowercase a-z, 0-9, hyphens only)" });
    }
    if (name.startsWith("-") || name.endsWith("-")) {
        errors.push({ skillPath: "", message: "name must not start or end with a hyphen" });
    }
    if (name.includes("--")) {
        errors.push({ skillPath: "", message: "name must not contain consecutive hyphens" });
    }
    return errors;
}
function validateDescription(description) {
    const errors = [];
    if (!description || description.trim() === "") {
        errors.push({ skillPath: "", message: "description is required" });
    }
    else if (description.length > 1024) {
        errors.push({ skillPath: "", message: `description exceeds 1024 characters (${description.length})` });
    }
    return errors;
}
function parseFrontmatter(content) {
    const match = content.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
    if (!match) {
        return { frontmatter: {}, body: content };
    }
    const [, frontmatterStr, body] = match;
    const frontmatter = {};
    const lines = frontmatterStr.split("\n");
    let currentKey = "";
    for (const line of lines) {
        const keyMatch = line.match(/^(\w+):\s*(.*)$/);
        if (keyMatch) {
            currentKey = keyMatch[1];
            const value = keyMatch[2].trim();
            if (value) {
                frontmatter[currentKey] = value.replace(/^["']|["']$/g, "");
            }
        }
    }
    return { frontmatter, body };
}
function validateSkill(skillDir) {
    const errors = [];
    const skillFile = (0, path_1.join)(skillDir, "SKILL.md");
    if (!(0, fs_1.existsSync)(skillFile)) {
        errors.push({ skillPath: skillDir, message: "SKILL.md not found" });
        return { valid: false, errors };
    }
    try {
        const rawContent = (0, fs_1.readFileSync)(skillFile, "utf-8");
        const { frontmatter } = parseFrontmatter(rawContent);
        const parentDirName = skillDir.split("/").pop() || "";
        const name = frontmatter.name || parentDirName;
        // Validate name
        const nameErrors = validateName(name, parentDirName);
        errors.push(...nameErrors.map((e) => ({ ...e, skillPath: skillFile })));
        // Validate description
        const description = frontmatter.description || "";
        const descErrors = validateDescription(description);
        errors.push(...descErrors.map((e) => ({ ...e, skillPath: skillFile })));
        return { valid: errors.length === 0, errors, name };
    }
    catch (error) {
        const msg = error instanceof Error ? error.message : "failed to parse";
        errors.push({ skillPath: skillFile, message: msg });
        return { valid: false, errors };
    }
}
function main() {
    const skillPath = parseArgs();
    console.log(`Validating: ${skillPath}`);
    const result = validateSkill(skillPath);
    if (result.valid) {
        console.log(`\n✓ Validation passed for: ${result.name}`);
        process.exit(0);
    }
    else {
        console.error(`\n✗ Validation failed:`);
        for (const error of result.errors) {
            console.error(`  - ${error.message}`);
        }
        process.exit(1);
    }
}
main();
