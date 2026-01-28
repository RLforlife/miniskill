import { existsSync, readFileSync, writeFileSync, statSync, readdirSync, mkdirSync } from "fs";
import { join, dirname, isAbsolute, resolve } from "path";

export interface ToolResult {
  success: boolean;
  content?: string;
  error?: string;
  path?: string;
}

export interface Tool {
  name: string;
  description: string;
  inputSchema: {
    type: "object";
    properties: Record<string, unknown>;
    required?: string[];
  };
  func: (args: Record<string, unknown>) => Promise<ToolResult>;
}

/**
 * Read a file
 */
function createReadTool(): Tool {
  return {
    name: "read",
    description: "Read the contents of a file. Supports text files. Use for reading skill files, configuration, or any text content.",
    inputSchema: {
      type: "object",
      properties: {
        path: { type: "string", description: "Path to the file to read (relative or absolute)" },
        limit: { type: "number", description: "Maximum number of lines to read" },
        offset: { type: "number", description: "Line number to start reading from (1-indexed)" },
      },
      required: ["path"],
    },
    func: async (args) => {
      const { path, limit, offset } = args as { path?: string; limit?: number; offset?: number };
      if (!path) return { success: false, error: "path is required" };

      try {
        let content = readFileSync(path, "utf-8");
        const lines = content.split("\n");
        
        if (offset) {
          content = lines.slice(offset - 1).join("\n");
        }
        if (limit) {
          const lines = content.split("\n");
          content = lines.slice(0, limit).join("\n");
        }
        
        return { success: true, content };
      } catch (error) {
        const msg = error instanceof Error ? error.message : "Unknown error";
        return { success: false, error: `Failed to read ${path}: ${msg}` };
      }
    },
  };
}

/**
 * Write content to a file
 */
function createWriteTool(): Tool {
  return {
    name: "write",
    description: "Create or overwrite a file with content. Use for saving outputs, creating scripts, or writing documentation.",
    inputSchema: {
      type: "object",
      properties: {
        path: { type: "string", description: "Path to the file to write" },
        content: { type: "string", description: "Content to write to the file" },
      },
      required: ["path", "content"],
    },
    func: async (args) => {
      const { path, content } = args as { path?: string; content?: string };
      if (!path || content === undefined) {
        return { success: false, error: "path and content are required" };
      }

      try {
        // Create parent directories if they don't exist
        const dir = dirname(path);
        if (!existsSync(dir)) {
          mkdirSync(dir, { recursive: true });
        }
        writeFileSync(path, content, "utf-8");
        return { success: true, content: `Written to ${path}` };
      } catch (error) {
        const msg = error instanceof Error ? error.message : "Unknown error";
        return { success: false, error: `Failed to write ${path}: ${msg}` };
      }
    },
  };
}

/**
 * Execute a shell command
 */
function createExecTool(): Tool {
  return {
    name: "exec",
    description: "Execute a shell command. Use for running scripts, checking git status, or any command-line operations.",
    inputSchema: {
      type: "object",
      properties: {
        command: { type: "string", description: "Shell command to execute" },
        timeout: { type: "number", description: "Timeout in seconds (default: 30)" },
      },
      required: ["command"],
    },
    func: async (args) => {
      const { command, timeout } = args as { command?: string; timeout?: number };
      if (!command) return { success: false, error: "command is required" };

      try {
        const { execSync } = await import("child_process");
        const output = execSync(command, {
          encoding: "utf-8",
          timeout: (timeout || 30) * 1000,
          maxBuffer: 10 * 1024 * 1024, // 10MB
        });
        return { success: true, content: output };
      } catch (error) {
        const msg = error instanceof Error ? error.message : "Unknown error";
        return { success: false, error: msg };
      }
    },
  };
}

/**
 * Fetch and extract readable content from a URL
 */
function createFetchTool(): Tool {
  return {
    name: "web_fetch",
    description: "Fetch and extract readable content from a URL (HTML to markdown/text). Use for reading web pages, API documentation, or online resources.",
    inputSchema: {
      type: "object",
      properties: {
        url: { type: "string", description: "HTTP or HTTPS URL to fetch" },
        maxChars: { type: "number", description: "Maximum characters to return (truncates when exceeded)" },
        extractMode: { type: "string", enum: ["markdown", "text"], description: "Extraction mode" },
      },
      required: ["url"],
    },
    func: async (args) => {
      const { url, maxChars, extractMode } = args as {
        url?: string;
        maxChars?: number;
        extractMode?: string;
      };
      if (!url) return { success: false, error: "url is required" };

      try {
        const response = await fetch(url);
        if (!response.ok) {
          return { success: false, error: `HTTP ${response.status}: ${response.statusText}` };
        }

        let content = await response.text();

        // Simple HTML to text conversion
        if (extractMode !== "text") {
          // Basic markdown conversion
          content = content
            .replace(/<h1[^>]*>(.*?)<\/h1>/gi, "\n# $1\n")
            .replace(/<h2[^>]*>(.*?)<\/h2>/gi, "\n## $1\n")
            .replace(/<h3[^>]*>(.*?)<\/h3>/gi, "\n### $1\n")
            .replace(/<p[^>]*>(.*?)<\/p>/gi, "$1\n\n")
            .replace(/<br\s*\/?>/gi, "\n")
            .replace(/<a[^>]*href="([^"]*)"[^>]*>(.*?)<\/a>/gi, "[$2]($1)")
            .replace(/<[^>]+>/g, "")
            .replace(/&nbsp;/g, " ")
            .replace(/&amp;/g, "&")
            .replace(/&lt;/g, "<")
            .replace(/&gt;/g, ">")
            .replace(/&quot;/g, '"')
            .replace(/\n{3,}/g, "\n\n")
            .trim();
        }

        if (maxChars && content.length > maxChars) {
          content = content.slice(0, maxChars) + "\n...[truncated]";
        }

        return { success: true, content };
      } catch (error) {
        const msg = error instanceof Error ? error.message : "Unknown error";
        return { success: false, error: `Failed to fetch ${url}: ${msg}` };
      }
    },
  };
}

/**
 * List directory contents
 */
function createListTool(): Tool {
  return {
    name: "ls",
    description: "List directory contents. Use for exploring file structure, finding files, or checking directory contents.",
    inputSchema: {
      type: "object",
      properties: {
        path: { type: "string", description: "Path to the directory (default: current directory)" },
      },
    },
    func: async (args) => {
      const { path } = args as { path?: string };
      const dir = path || ".";

      try {
        if (!existsSync(dir) || !statSync(dir).isDirectory()) {
          return { success: false, error: `${dir} is not a valid directory` };
        }

        const entries = readdirSync(dir, { withFileTypes: true });
        const result = entries.map((e) => {
          if (e.isDirectory()) return `${e.name}/`;
          if (e.isSymbolicLink()) return `${e.name}@`;
          return e.name;
        });

        return { success: true, content: result.join("\n") };
      } catch (error) {
        const msg = error instanceof Error ? error.message : "Unknown error";
        return { success: false, error: `Failed to list ${dir}: ${msg}` };
      }
    },
  };
}

/**
 * Check if a file or directory exists
 */
function createExistsTool(): Tool {
  return {
    name: "exists",
    description: "Check if a file or directory exists. Use for verifying paths before reading or writing.",
    inputSchema: {
      type: "object",
      properties: {
        path: { type: "string", description: "Path to check" },
      },
      required: ["path"],
    },
    func: async (args) => {
      const { path } = args as { path?: string };
      if (!path) return { success: false, error: "path is required" };

      const exists = existsSync(path);
      const type = exists ? (statSync(path).isDirectory() ? "directory" : "file") : "none";
      return { success: true, content: `${type}: ${path}` };
    },
  };
}

/**
 * Get all available tools
 */
export function getTools(): Tool[] {
  return [
    createReadTool(),
    createWriteTool(),
    createExecTool(),
    createFetchTool(),
    createListTool(),
    createExistsTool(),
  ];
}

/**
 * Get tool by name
 */
export function getToolByName(name: string): Tool | undefined {
  return getTools().find((t) => t.name === name);
}
