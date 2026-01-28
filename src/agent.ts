import { Anthropic } from "@anthropic-ai/sdk";
import { loadSkillsFromDir, formatSkillsForPrompt, Skill } from "./skills/loader.js";
import { executeSkillScript, readSkillReference, listSkillResources } from "./skills/executor.js";

export interface MiniskillConfig {
  apiKey: string;
  skillsDir?: string;
  model?: string;
}

export interface Message {
  role: "user" | "assistant" | "system";
  content: string;
}

export class MiniskillAgent {
  private client: Anthropic;
  private skills: Skill[] = [];
  private skillsDir: string;
  private model: string;
  private messages: Message[] = [];

  constructor(config: MiniskillConfig) {
    this.client = new Anthropic({ apiKey: config.apiKey });
    this.skillsDir = config.skillsDir || "./skills";
    this.model = config.model || "claude-sonnet-4-20250514";
  }

  /**
   * Load skills from the skills directory
   */
  loadSkills(): { loaded: number; warnings: string[] } {
    const result = loadSkillsFromDir(this.skillsDir);
    this.skills = result.skills;
    return { loaded: result.skills.length, warnings: result.warnings };
  }

  /**
   * Get available skills
   */
  getSkills(): Skill[] {
    return this.skills;
  }

  /**
   * Read a skill file
   */
  readSkill(skillName: string): string | null {
    const skill = this.skills.find((s) => s.name === skillName);
    if (!skill) return null;
    
    try {
      const { readFileSync } = require("fs");
      return readFileSync(skill.filePath, "utf-8");
    } catch {
      return null;
    }
  }

  /**
   * Execute a skill script
   */
  async runSkillScript(skillName: string, scriptName: string, args: string[] = []): Promise<{ success: boolean; output: string; error?: string }> {
    const skill = this.skills.find((s) => s.name === skillName);
    if (!skill) {
      return { success: false, output: "", error: `Skill "${skillName}" not found` };
    }
    
    return executeSkillScript(skill, scriptName, args);
  }

  /**
   * Get skill resources
   */
  getSkillResources(skillName: string): { scripts: string[]; references: string[]; assets: string[] } | null {
    const skill = this.skills.find((s) => s.name === skillName);
    if (!skill) return null;
    return listSkillResources(skill);
  }

  /**
   * Read a skill reference file
   */
  readSkillReference(skillName: string, refPath: string): string | null {
    const skill = this.skills.find((s) => s.name === skillName);
    if (!skill) return null;
    return readSkillReference(skill, refPath);
  }

  /**
   * Build the system prompt with skills
   */
  private buildSystemPrompt(): string {
    const basePrompt = `You are Miniskill, a helpful assistant with skill capabilities.

When a user asks you to use a skill:
1. First read the skill file using the read_skill tool
2. Check the scripts/ directory for executable scripts
3. Use the run_skill_script tool to execute scripts when needed
4. Reference files in references/ when additional context is needed

Always explain what you're doing when using skills.`;

    const skillsPrompt = formatSkillsForPrompt(this.skills);
    return basePrompt + skillsPrompt;
  }

  /**
   * Send a message and get a response
   */
  async chat(userMessage: string): Promise<string> {
    this.messages.push({ role: "user", content: userMessage });

    const systemPrompt = this.buildSystemPrompt();

    try {
      const response = await this.client.messages.create({
        model: this.model,
        max_tokens: 4096,
        system: systemPrompt,
        messages: this.messages.map((m) => ({
          role: m.role as "user" | "assistant",
          content: [{ type: "text", text: m.content }],
        })),
      });

      const assistantMessage = response.content[0]?.type === "text" 
        ? response.content[0].text 
        : "No response";

      this.messages.push({ role: "assistant", content: assistantMessage });
      return assistantMessage;
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Unknown error";
      return `Error: ${msg}`;
    }
  }

  /**
   * Clear conversation history
   */
  clearHistory(): void {
    this.messages = [];
  }
}
