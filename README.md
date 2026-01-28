# Miniskill

A minimal agent that can load and call skills, inspired by Clawdbot's skill system.

## Features

- **Skill Loading**: Load skills from a local directory
- **Skill Format**: Follows the Agent Skills specification with YAML frontmatter
- **Script Execution**: Execute skill scripts directly
- **LLM Integration**: Built-in Anthropic Claude integration
- **CLI Interface**: Interactive chat and command-line tools

## Installation

```bash
git clone https://github.com/yourusername/miniskill.git
cd miniskill
npm install
npm run build
```

## Usage

### Set environment variables

```bash
export ANTHROPIC_API_KEY="your-api-key"
export SKILLS_DIR="./skills"  # optional, defaults to ./skills
export MODEL="claude-sonnet-4-20250514"  # optional
```

### Interactive Chat

```bash
npm start chat
```

### List available skills

```bash
npm start skills
```

### Read a skill file

```bash
npm start read hello-world
```

### Run a skill script

```bash
npm start run hello-world greet.sh
npm start run hello-world greet.sh "Your Name"
```

### Show skill resources

```bash
npm start info hello-world
```

## Creating Skills

Skills are directories containing a `SKILL.md` file:

```
skill-name/
├── SKILL.md           # Required: skill metadata and instructions
├── scripts/           # Optional: executable scripts
├── references/        # Optional: reference documentation
└── assets/            # Optional: asset files
```

### SKILL.md Format

```markdown
---
name: my-skill
description: A description of when to use this skill
---

# My Skill

Instructions for using the skill...
```

### Skills Frontmatter

| Field | Required | Description |
|-------|----------|-------------|
| `name` | Yes | Skill name (lowercase, hyphens) |
| `description` | Yes | When to use this skill |

## API Usage

```typescript
import { MiniskillAgent } from "miniskill";

const agent = new MiniskillAgent({
  apiKey: process.env.ANTHROPIC_API_KEY!,
  skillsDir: "./skills",
});

// Load skills
agent.loadSkills();

// Chat
const response = await agent.chat("Use the hello-world skill to greet me");

// Execute scripts
await agent.runSkillScript("hello-world", "greet.sh", ["Alice"]);
```

## Inspired by

- [Clawdbot](https://github.com/clawdbot/clawdbot) - The inspiration for this project
- [Agent Skills Specification](https://agentskills.io) - The skill format standard

## License

MIT
