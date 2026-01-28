import { existsSync, readFileSync, statSync } from "fs";
import { join } from "path";
import { Skill } from "./loader.js";

export interface ToolResult {
  success: boolean;
  output: string;
  error?: string;
}

/**
 * Execute a skill script
 */
export async function executeSkillScript(
  skill: Skill,
  scriptName: string,
  args: string[] = []
): Promise<ToolResult> {
  const scriptsDir = join(skill.baseDir, "scripts");
  
  if (!existsSync(scriptsDir)) {
    return { success: false, output: "", error: `No scripts directory in skill "${skill.name}"` };
  }
  
  const scriptPath = join(scriptsDir, scriptName);
  
  if (!existsSync(scriptPath)) {
    return { success: false, output: "", error: `Script "${scriptName}" not found in skill "${skill.name}"` };
  }
  
  // Check if executable
  try {
    const stats = statSync(scriptPath);
    if ((stats.mode & 0o111) === 0) {
      // Not executable, try to run with sh
      const { execSync } = await import("child_process");
      const fullCmd = `sh "${scriptPath}" ${args.map(a => `"${a}"`).join(" ")}`;
      const output = execSync(fullCmd, { encoding: "utf-8", timeout: 30000 });
      return { success: true, output };
    }
  } catch {
    // Fall through to try execSync directly
  }
  
  try {
    const { execSync } = await import("child_process");
    const output = execSync(`"${scriptPath}" ${args.map(a => `"${a}"`).join(" ")}`, {
      encoding: "utf-8",
      timeout: 30000,
    });
    return { success: true, output };
  } catch (error) {
    const msg = error instanceof Error ? error.message : "unknown error";
    return { success: false, output: "", error: msg };
  }
}

/**
 * Read a skill reference file
 */
export function readSkillReference(skill: Skill, refPath: string): string | null {
  const fullPath = join(skill.baseDir, "references", refPath);
  
  if (!existsSync(fullPath)) {
    return null;
  }
  
  try {
    return readFileSync(fullPath, "utf-8");
  } catch {
    return null;
  }
}

/**
 * List skill resources
 */
export function listSkillResources(skill: Skill): { scripts: string[]; references: string[]; assets: string[] } {
  const { readdirSync, existsSync } = require("fs");
  
  const scriptsDir = join(skill.baseDir, "scripts");
  const referencesDir = join(skill.baseDir, "references");
  const assetsDir = join(skill.baseDir, "assets");
  
  const listDir = (dir: string): string[] => {
    if (!existsSync(dir)) return [];
    try {
      return readdirSync(dir);
    } catch {
      return [];
    }
  };
  
  return {
    scripts: listDir(scriptsDir),
    references: listDir(referencesDir),
    assets: listDir(assetsDir),
  };
}
