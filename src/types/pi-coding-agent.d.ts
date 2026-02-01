import "@mariozechner/pi-coding-agent";
import type { SkillEntry } from "../agents/skills/types.js";

declare module "@mariozechner/pi-coding-agent" {
  interface CreateAgentSessionOptions {
    /** Extra extension paths merged with settings-based discovery. */
    additionalExtensionPaths?: string[];
    /** Optional system prompt to apply during session creation. */
    systemPrompt?: string;
    /** Optional skills list passed to the session. */
    skills?: SkillEntry[];
  }
}
