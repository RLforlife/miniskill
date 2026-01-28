#!/usr/bin/env node
import { MiniskillAgent } from "./agent.js";

async function main() {
  const args = process.argv.slice(2);
  const command = args[0] || "chat";

  // Load config from environment
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    console.error("Error: ANTHROPIC_API_KEY environment variable is required");
    process.exit(1);
  }

  const skillsDir = process.env.SKILLS_DIR || "./skills";
  const model = process.env.MODEL || "claude-sonnet-4-20250514";

  const agent = new MiniskillAgent({ apiKey, skillsDir, model });

  // Load skills
  const result = agent.loadSkills();
  console.log(`Loaded ${result.loaded} skills`);
  if (result.warnings.length > 0) {
    result.warnings.forEach((w) => console.warn(`Warning: ${w}`));
  }

  if (command === "chat") {
    // Interactive chat mode
    console.log("\nMiniskill Agent - Interactive Chat");
    console.log("Type 'exit' or Ctrl+C to quit.\n");

    const readline = await import("readline");
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });

    const askQuestion = () => {
      rl.question("You: ", async (input) => {
        if (input.toLowerCase() === "exit") {
          rl.close();
          return;
        }

        const response = await agent.chat(input);
        console.log(`\nAssistant: ${response}\n`);
        askQuestion();
      });
    };

    askQuestion();
  } else if (command === "skills") {
    // List available skills
    const skills = agent.getSkills();
    console.log("\nAvailable Skills:");
    console.log("==================");
    for (const skill of skills) {
      console.log(`\n${skill.name}`);
      console.log(`  Description: ${skill.description}`);
      console.log(`  Location: ${skill.filePath}`);
    }
  } else if (command === "run") {
    // Run a skill script
    const skillName = args[1];
    const scriptName = args[2];
    const scriptArgs = args.slice(3);

    if (!skillName || !scriptName) {
      console.error("Usage: miniskill run <skill-name> <script-name> [args...]");
      process.exit(1);
    }

    const result = await agent.runSkillScript(skillName, scriptName, scriptArgs);
    if (result.success) {
      console.log(result.output);
    } else {
      console.error(`Error: ${result.error}`);
      process.exit(1);
    }
  } else if (command === "read") {
    // Read a skill file
    const skillName = args[1];
    if (!skillName) {
      console.error("Usage: miniskill read <skill-name>");
      process.exit(1);
    }

    const content = agent.readSkill(skillName);
    if (content) {
      console.log(content);
    } else {
      console.error(`Skill "${skillName}" not found`);
      process.exit(1);
    }
  } else if (command === "info") {
    // Get skill info
    const skillName = args[1];
    if (!skillName) {
      console.error("Usage: miniskill info <skill-name>");
      process.exit(1);
    }

    const resources = agent.getSkillResources(skillName);
    if (!resources) {
      console.error(`Skill "${skillName}" not found`);
      process.exit(1);
    }

    console.log(`\n${skillName} Resources:`);
    console.log(`  Scripts: ${resources.scripts.join(", ") || "(none)"}`);
    console.log(`  References: ${resources.references.join(", ") || "(none)"}`);
    console.log(`  Assets: ${resources.assets.join(", ") || "(none)"}`);
  } else {
    console.log(`Miniskill - Minimal Skill Agent`);
    console.log(`\nUsage: miniskill <command> [args]`);
    console.log(`\nCommands:`);
    console.log(`  chat         - Start interactive chat`);
    console.log(`  skills       - List available skills`);
    console.log(`  read <name>  - Read a skill file`);
    console.log(`  run <name> <script> [args] - Run a skill script`);
    console.log(`  info <name>  - Show skill resource info`);
  }
}

main().catch(console.error);
