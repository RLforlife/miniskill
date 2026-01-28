import { readFileSync } from "fs";
import { Anthropic } from "@anthropic-ai/sdk";
import { loadSkillsFromDir, formatSkillsForPrompt, Skill } from "./skills/loader.js";
import { executeSkillScript, readSkillReference, listSkillResources } from "./skills/executor.js";
import { getTools, Tool, ToolResult } from "./tools/index.js";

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
  private tools: Tool[] = [];
  private skillsDir: string;
  private model: string;
  private messages: Message[] = [];

  constructor(config: MiniskillConfig) {
    this.client = new Anthropic({ apiKey: config.apiKey });
    this.skillsDir = config.skillsDir || "./skills";
    this.model = config.model || "claude-sonnet-4-20250514";
    this.tools = getTools();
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
   * Get available tools
   */
  getTools(): Tool[] {
    return this.tools;
  }

  /**
   * Read a skill file
   */
  readSkill(skillName: string): string | null {
    const skill = this.skills.find((s) => s.name === skillName);
    if (!skill) return null;
    
    try {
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
   * Build the system prompt with skills and tools
   */
  private buildSystemPrompt(): string {
    const toolDescriptions = this.tools
      .map((t) => `### ${t.name}\n${t.description}\nInput: ${JSON.stringify(t.inputSchema.properties)}`)
      .join("\n\n");

    const basePrompt = `You are Miniskill, a helpful assistant with skill capabilities.

## Tools

You have access to the following tools:

${toolDescriptions}

When you need to call tools, use this XML format:
<tool_calls>
  <tool_call>
    <tool_name>tool-name</tool_name>
    <tool_args>{"arg1": "value1", "arg2": "value2"}</tool_args>
  </tool_call>
</tool_calls>

## Skills

Skills are modular packages that extend your capabilities. When a user asks you to use a skill:
1. First read the skill file using the read tool to understand its capabilities
2. Check the scripts/ directory for executable scripts
3. Use the exec tool to run scripts when needed
4. Reference files in references/ for additional context

${formatSkillsForPrompt(this.skills)}

## Important

- Always read skill files before executing scripts
- Use tools when you need to read files, fetch URLs, or run commands
- After receiving tool results, summarize what happened for the user`;

    return basePrompt;
  }

  /**
   * Call a tool
   */
  async callTool(name: string, input: Record<string, unknown>): Promise<ToolResult> {
    const tool = this.tools.find((t) => t.name === name);
    if (!tool) {
      return { success: false, error: `Tool "${name}" not found` };
    }
    return tool.func(input);
  }

  /**
   * Extract and process tool calls from response
   */
  private async processToolCalls(responseText: string): Promise<string> {
    const toolCallRegex = /<tool_calls>\s*<tool_call>\s*<tool_name>([^<]+)<\/tool_name>\s*<tool_args>([^<]*)<\/tool_args>\s*<\/tool_call>\s*<\/tool_calls>/g;
    const matches = [...responseText.matchAll(toolCallRegex)];
    
    if (matches.length === 0) {
      return responseText;
    }

    let resultText = responseText;
    
    for (const match of matches) {
      const toolName = match[1].trim();
      const argsStr = match[2].trim();
      
      try {
        const args = argsStr ? JSON.parse(argsStr) : {};
        const result = await this.callTool(toolName, args);
        
        const resultBlock = `<tool_result tool_name="${toolName}">\n${result.success ? result.content : `Error: ${result.error}`}\n</tool_result>`;
        
        // Replace the tool_call block with result
        resultText = resultText.replace(match[0], `\n${resultBlock}\n`);
      } catch (e) {
        const error = e instanceof Error ? e.message : "Unknown error";
        const errorBlock = `<tool_result tool_name="${toolName}">\nError: ${error}\n</tool_result>`;
        resultText = resultText.replace(match[0], `\n${errorBlock}\n`);
      }
    }
    
    return resultText;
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

      let assistantMessage = response.content[0]?.type === "text" 
        ? response.content[0].text 
        : "No response";

      // Process tool calls (single pass for simplicity)
      assistantMessage = await this.processToolCalls(assistantMessage);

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
