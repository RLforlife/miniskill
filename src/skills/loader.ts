import { readFileSync, writeFileSync, statSync, readdirSync, mkdirSync, existsSync } from "fs";
import { join, dirname } from "path";

export interface Skill {
  name: string;
  description: string;
  filePath: string;
  baseDir: string;
  source: string;
  metadata?: Record<string, unknown>;
}

/**
 * Parse YAML frontmatter from skill content
 */
function parseFrontmatter(content: string): { frontmatter: Record<string, unknown>; body: string } {
  const match = content.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!match) {
    return { frontmatter: {}, body: content };
  }
  const [, frontmatterStr, body] = match;
  try {
    // Simple YAML parser for frontmatter
    const frontmatter: Record<string, unknown> = {};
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
      } else if (currentKey && line.trim()) {
        const existing = frontmatter[currentKey];
        if (Array.isArray(existing)) {
          existing.push(line.trim().replace(/^["']|["']$/g, ""));
        } else if (typeof existing === "string" && existing) {
          frontmatter[currentKey] = [existing, line.trim().replace(/^["']|["']$/g, "")];
        }
      }
    }
    return { frontmatter, body };
  } catch {
    return { frontmatter: {}, body };
  }
}

/**
 * Load a single skill from a SKILL.md file
 */
function loadSkillFromFile(filePath: string, source: string): { skill: Skill | null; warnings: string[] } {
  const warnings: string[] = [];
  try {
    const rawContent = readFileSync(filePath, "utf-8");
    const { frontmatter } = parseFrontmatter(rawContent);
    
    const skillDir = dirname(filePath);
    const name = (frontmatter.name as string) || skillDir.split("/").pop() || "unknown";
    const description = (frontmatter.description as string) || "";
    
    if (!description) {
      warnings.push(`Skill "${name}" missing description`);
      return { skill: null, warnings };
    }
    
    return {
      skill: {
        name,
        description,
        filePath,
        baseDir: skillDir,
        source,
        metadata: frontmatter.metadata as Record<string, unknown>,
      },
      warnings,
    };
  } catch (error) {
    const msg = error instanceof Error ? error.message : "failed to parse";
    warnings.push(`Failed to load skill: ${msg}`);
    return { skill: null, warnings };
  }
}

/**
 * Load skills from a directory recursively
 */
export function loadSkillsFromDir(dir: string, source: string = "local"): { skills: Skill[]; warnings: string[] } {
  const skills: Skill[] = [];
  const warnings: string[] = [];
  
  if (!existsSync(dir)) {
    return { skills, warnings };
  }
  
  function scan(directory: string) {
    const entries = readdirSync(directory, { withFileTypes: true });
    
    for (const entry of entries) {
      if (entry.name.startsWith(".") || entry.name === "node_modules") continue;
      
      const fullPath = join(directory, entry.name);
      
      if (entry.isDirectory()) {
        const skillFile = join(fullPath, "SKILL.md");
        if (existsSync(skillFile)) {
          const result = loadSkillFromFile(skillFile, source);
          if (result.skill) {
            skills.push(result.skill);
          }
          warnings.push(...result.warnings);
        } else {
          scan(fullPath); // Recurse into subdirectories
        }
      }
    }
  }
  
  scan(dir);
  return { skills, warnings };
}

/**
 * Format skills for inclusion in a system prompt
 */
export function formatSkillsForPrompt(skills: Skill[]): string {
  if (skills.length === 0) return "";
  
  const lines = [
    "\n\n<available_skills>",
  ];
  
  for (const skill of skills) {
    lines.push("  <skill>");
    lines.push(`    <name>${escapeXml(skill.name)}</name>`);
    lines.push(`    <description>${escapeXml(skill.description)}</description>`);
    lines.push(`    <location>${escapeXml(skill.filePath)}</location>`);
    lines.push("  </skill>");
  }
  
  lines.push("</available_skills>");
  return lines.join("\n");
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}
