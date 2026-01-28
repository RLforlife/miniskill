#!/usr/bin/env node
"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
const fs_1 = require("fs");
const path_1 = require("path");
const url_1 = require("url");
const __dirname = (0, path_1.dirname)((0, url_1.fileURLToPath)(import.meta.url));
function usage() {
    console.log(`
Usage: package_skill.js <path/to/skill-folder> [output-directory]

Examples:
  node package_skill.js ./skills/my-skill
  node package_skill.js ./skills/my-skill ./dist

This script validates and packages a skill into a .skill file.
`);
}
function parseArgs() {
    const args = process.argv.slice(2);
    if (args.length === 0 || args[0] === "--help" || args[0] === "-h") {
        usage();
        process.exit(0);
    }
    const skillPath = args[0];
    const outputDir = args[1] || ".";
    if (!(0, fs_1.existsSync)(skillPath)) {
        console.error(`Error: Skill directory not found: ${skillPath}`);
        process.exit(1);
    }
    return { skillPath, outputDir };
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
        const description = frontmatter.description || "";
        // Validate name
        const nameErrors = validateName(name, parentDirName);
        errors.push(...nameErrors.map((e) => ({ ...e, skillPath: skillFile })));
        // Validate description
        const descErrors = validateDescription(description);
        errors.push(...descErrors.map((e) => ({ ...e, skillPath: skillFile })));
        if (!description) {
            return { valid: false, errors, name, description: "" };
        }
        return { valid: errors.length === 0, errors, name, description };
    }
    catch (error) {
        const msg = error instanceof Error ? error.message : "failed to parse";
        errors.push({ skillPath: skillFile, message: msg });
        return { valid: false, errors };
    }
}
async function packageSkill(skillPath, outputDir) {
    console.log(`Validating skill: ${skillPath}`);
    const result = validateSkill(skillPath);
    if (!result.valid) {
        console.error("\nValidation failed:");
        for (const error of result.errors) {
            console.error(`  - ${error.message}`);
        }
        process.exit(1);
    }
    console.log(`Validation passed for: ${result.name}`);
    // Create output directory if needed
    if (!(0, fs_1.existsSync)(outputDir)) {
        const { mkdirSync } = await Promise.resolve().then(() => __importStar(require("fs")));
        mkdirSync(outputDir, { recursive: true });
    }
    // Package as .skill file (ZIP format)
    const skillName = result.name;
    const outputFile = (0, path_1.join)(outputDir, `${skillName}.skill`);
    console.log(`Packaging to: ${outputFile}`);
    // Simple ZIP creation (using raw bytes for .zip format)
    const { createWriteStream } = await Promise.resolve().then(() => __importStar(require("fs")));
    const archiver = await Promise.resolve().then(() => __importStar(require("archiver")));
    const output = createWriteStream(outputFile);
    const archive = archiver.create("zip", { zlib: { level: 9 } });
    archive.pipe(output);
    // Add all files from skill directory
    const { statSync, readdirSync } = await Promise.resolve().then(() => __importStar(require("fs")));
    function addFiles(dir, prefix = "") {
        const entries = readdirSync(dir, { withFileTypes: true });
        for (const entry of entries) {
            if (entry.name.startsWith(".") || entry.name === "node_modules")
                continue;
            const fullPath = (0, path_1.join)(dir, entry.name);
            const relativePath = (0, path_1.join)(prefix, entry.name);
            if (entry.isDirectory()) {
                addFiles(fullPath, relativePath);
            }
            else {
                archive.file(fullPath, { name: relativePath });
            }
        }
    }
    addFiles(skillPath);
    await archive.finalize();
    // Wait for archive to complete
    await new Promise((resolve, reject) => {
        output.on("close", resolve);
        output.on("error", reject);
    });
    const fsStat = statSync(outputFile);
    console.log(`Created: ${outputFile} (${(fsStat.size / 1024).toFixed(2)} KB)`);
}
async function main() {
    const { skillPath, outputDir } = parseArgs();
    await packageSkill(skillPath, outputDir);
}
main().catch(console.error);
