import { join } from "node:path";

import { describe, expect, it } from "vite-plus/test";

import {
  RULESYNC_COMMANDS_RELATIVE_DIR_PATH,
  RULESYNC_SKILLS_RELATIVE_DIR_PATH,
  RULESYNC_SUBAGENTS_RELATIVE_DIR_PATH,
} from "../constants/rulesync-paths.js";
import { ensureDir, fileExists, readFileContent, writeFileContent } from "../utils/file.js";
import { runGenerate, useGlobalTestDirectories } from "./e2e-helper.js";

const writeSources = async (projectDir: string): Promise<void> => {
  await writeFileContent(
    join(projectDir, RULESYNC_SKILLS_RELATIVE_DIR_PATH, "generated-skill", "SKILL.md"),
    [
      "---",
      "name: generated-skill",
      'description: "Generated skill"',
      'targets: ["*"]',
      "disable-model-invocation: true",
      "user-invocable: false",
      "---",
      "Generated Trae skill.",
    ].join("\n"),
  );
  await writeFileContent(
    join(projectDir, RULESYNC_COMMANDS_RELATIVE_DIR_PATH, "generated-command.md"),
    [
      "---",
      'targets: ["*"]',
      'description: "Generated command"',
      "---",
      "Generated Trae command.",
    ].join("\n"),
  );
};

const writeSubagentSource = async (projectDir: string): Promise<void> => {
  await writeFileContent(
    join(projectDir, RULESYNC_SUBAGENTS_RELATIVE_DIR_PATH, "planner.md"),
    [
      "---",
      "name: planner",
      'description: "Plans implementation tasks"',
      'targets: ["trae"]',
      "---",
      "Generated Trae subagent.",
    ].join("\n"),
  );
};

describe("E2E: Trae CN user directory", () => {
  const { getProjectDir, getHomeDir } = useGlobalTestDirectories();

  it("should write global skills and commands under ~/.trae-cn when it exists", async () => {
    const projectDir = getProjectDir();
    const homeDir = getHomeDir();
    await ensureDir(join(homeDir, ".trae-cn"));
    await writeSources(projectDir);

    await runGenerate({
      target: "trae",
      features: "skills,commands",
      global: true,
      env: { HOME_DIR: homeDir },
    });

    const skillContent = await readFileContent(
      join(homeDir, ".trae-cn", "skills", "generated-skill", "SKILL.md"),
    );
    expect(skillContent).toContain("Generated Trae skill");
    expect(skillContent).toContain("disable-model-invocation: true");
    expect(skillContent).toContain("user-invocable: false");
    expect(
      await readFileContent(join(homeDir, ".trae-cn", "commands", "generated-command.md")),
    ).toContain("Generated Trae command");
    expect(await fileExists(join(homeDir, ".trae", "skills"))).toBe(false);
    expect(await fileExists(join(homeDir, ".trae", "commands"))).toBe(false);
  });

  it("should fall back to ~/.trae when ~/.trae-cn does not exist", async () => {
    const projectDir = getProjectDir();
    const homeDir = getHomeDir();
    await writeSources(projectDir);

    await runGenerate({
      target: "trae",
      features: "skills,commands",
      global: true,
      env: { HOME_DIR: homeDir },
    });

    const skillContent = await readFileContent(
      join(homeDir, ".trae", "skills", "generated-skill", "SKILL.md"),
    );
    expect(skillContent).toContain("Generated Trae skill");
    expect(skillContent).toContain("disable-model-invocation: true");
    expect(skillContent).toContain("user-invocable: false");
    expect(
      await readFileContent(join(homeDir, ".trae", "commands", "generated-command.md")),
    ).toContain("Generated Trae command");
    expect(await fileExists(join(homeDir, ".trae-cn"))).toBe(false);
  });

  it("should write global subagents under ~/.trae-cn/agents when it exists", async () => {
    const projectDir = getProjectDir();
    const homeDir = getHomeDir();
    await ensureDir(join(homeDir, ".trae-cn"));
    await writeSubagentSource(projectDir);

    await runGenerate({
      target: "trae",
      features: "subagents",
      global: true,
      env: { HOME_DIR: homeDir },
    });

    expect(await readFileContent(join(homeDir, ".trae-cn", "agents", "planner.md"))).toContain(
      "Generated Trae subagent",
    );
    expect(await fileExists(join(homeDir, ".trae", "agents"))).toBe(false);
  });

  it("should fall back to ~/.trae/agents when ~/.trae-cn does not exist", async () => {
    const projectDir = getProjectDir();
    const homeDir = getHomeDir();
    await writeSubagentSource(projectDir);

    await runGenerate({
      target: "trae",
      features: "subagents",
      global: true,
      env: { HOME_DIR: homeDir },
    });

    expect(await readFileContent(join(homeDir, ".trae", "agents", "planner.md"))).toContain(
      "Generated Trae subagent",
    );
    expect(await fileExists(join(homeDir, ".trae-cn"))).toBe(false);
  });
});
