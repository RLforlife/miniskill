#!/usr/bin/env node
import { existsSync, readFileSync, statSync, createWriteStream, rmSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { createHash } from "crypto";

const __dirname = dirname(fileURLToPath(import.meta.url));

const args = process.argv.slice(2);

if (args.length === 0 || args[0] === "--help" || args[0] === "-h") {
  console.log(`
Usage: package_skill.js <path/to/skill-folder> [output-directory]

Examples:
  node package_skill.js ./skills/my-skill
  node package_skill.js ./skills/my-skill ./dist

Validates and packages a skill into a .skill file.
`);
  process.exit(0);
}

const skillPath = args[0];
const outputDir = args[1] || ".";

if (!existsSync(skillPath)) {
  console.error(`Error: Skill directory not found: ${skillPath}`);
  process.exit(1);
}

const skillFile = join(skillPath, "SKILL.md");

if (!existsSync(skillFile)) {
  console.error("Error: SKILL.md not found");
  process.exit(1);
}

// Parse frontmatter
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

// Validate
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

if (name.includes("--")) {
  console.error("Error: name must not contain consecutive hyphens");
  valid = false;
}

if (!description || description.trim() === "") {
  console.error("Error: description is required");
  valid = false;
} else if (description.length > 1024) {
  console.error(`Error: description exceeds 1024 characters (${description.length})`);
  valid = false;
}

if (!valid) {
  process.exit(1);
}

console.log(`Validation passed for: ${name}`);

// Create output directory
if (!existsSync(outputDir)) {
  mkdirSync(outputDir, { recursive: true });
}

const outputFile = join(outputDir, `${name}.skill`);
console.log(`Packaging to: ${outputFile}`);

// Simple ZIP using archiver
const archiver = (await import("archiver")).default;
const output = createWriteStream(outputFile);
const archive = archiver("zip", { zlib: { level: 9 } });

archive.pipe(output);

function addFiles(dir, prefix = "") {
  const { readdirSync } = require("fs");
  const entries = readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name.startsWith(".") || entry.name === "node_modules") continue;
    const fullPath = join(dir, entry.name);
    const relativePath = join(prefix, entry.name);
    if (entry.isDirectory()) {
      addFiles(fullPath, relativePath);
    } else {
      archive.file(fullPath, { name: relativePath });
    }
  }
}

addFiles(skillPath);

await archive.finalize();

const size = statSync(outputFile).size;
console.log(`Created: ${outputFile} (${(size / 1024).toFixed(2)} KB)`);
