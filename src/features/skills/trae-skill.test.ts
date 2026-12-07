import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { RULESYNC_SKILLS_RELATIVE_DIR_PATH } from "../../constants/rulesync-paths.js";
import { setupTestDirectory } from "../../test-utils/test-directories.js";
import { ensureDir, writeFileContent } from "../../utils/file.js";
import { AgentsSkillsSkill } from "./agentsskills-skill.js";
import { QoderSkill } from "./qoder-skill.js";
import { RulesyncSkill, RulesyncSkillFrontmatterInput } from "./rulesync-skill.js";
import { TraeSkill } from "./trae-skill.js";

describe("TraeSkill", () => {
  let testDir: string;
  let cleanup: () => Promise<void>;

  beforeEach(async () => {
    ({ testDir, cleanup } = await setupTestDirectory());
    vi.spyOn(process, "cwd").mockReturnValue(testDir);
    vi.stubEnv("HOME_DIR", testDir);
  });

  afterEach(async () => {
    await cleanup();
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  const makeRulesyncSkill = (
    targets: RulesyncSkillFrontmatterInput["targets"],
    frontmatter: Partial<RulesyncSkillFrontmatterInput> = {},
  ) =>
    new RulesyncSkill({
      outputRoot: testDir,
      relativeDirPath: RULESYNC_SKILLS_RELATIVE_DIR_PATH,
      dirName: "daily-report",
      frontmatter: {
        name: "daily-report",
        description: "Prepare a daily report",
        targets,
        ...frontmatter,
      },
      body: "Summarize my TODO items.",
      validate: true,
    });

  it("should resolve .trae/skills for both scopes without Trae CN", () => {
    expect(TraeSkill.getSettablePaths().relativeDirPath).toBe(join(".trae", "skills"));
    expect(TraeSkill.getSettablePaths({ global: true }).relativeDirPath).toBe(
      join(".trae", "skills"),
    );
  });

  it("should resolve .trae-cn/skills for global scope when Trae CN is present", async () => {
    await ensureDir(join(testDir, ".trae-cn"));

    expect(TraeSkill.getSettablePaths().relativeDirPath).toBe(join(".trae", "skills"));
    expect(TraeSkill.getSettablePaths({ global: true }).relativeDirPath).toBe(
      join(".trae-cn", "skills"),
    );
  });

  it("should be targeted by trae and wildcard skills only", () => {
    expect(TraeSkill.isTargetedByRulesyncSkill(makeRulesyncSkill(["trae"]))).toBe(true);
    expect(TraeSkill.isTargetedByRulesyncSkill(makeRulesyncSkill(["*"]))).toBe(true);
    expect(TraeSkill.isTargetedByRulesyncSkill(makeRulesyncSkill(["cursor"]))).toBe(false);
  });

  it("should write a SKILL.md with name and description into .trae/skills", () => {
    const skill = TraeSkill.fromRulesyncSkill({
      outputRoot: testDir,
      rulesyncSkill: makeRulesyncSkill(["trae"]),
    });

    expect(skill).toBeInstanceOf(TraeSkill);
    expect(skill.getDirPath()).toBe(join(testDir, ".trae", "skills", "daily-report"));
    expect(skill.getFrontmatter()).toMatchObject({
      name: "daily-report",
      description: "Prepare a daily report",
    });
    expect(skill.getBody()).toBe("Summarize my TODO items.");
  });

  it("should carry the root invocation flags into project SKILL.md", () => {
    const rulesyncSkill = makeRulesyncSkill(["trae"], {
      "disable-model-invocation": true,
      "user-invocable": false,
    });

    const skill = TraeSkill.fromRulesyncSkill({ outputRoot: testDir, rulesyncSkill });

    expect(skill.getDirPath()).toBe(join(testDir, ".trae", "skills", "daily-report"));
    expect(skill.getFrontmatter()).toMatchObject({
      name: "daily-report",
      description: "Prepare a daily report",
      "disable-model-invocation": true,
      "user-invocable": false,
    });
  });

  it("should carry the root invocation flags into global SKILL.md", async () => {
    await ensureDir(join(testDir, ".trae-cn"));
    const rulesyncSkill = makeRulesyncSkill(["trae"], {
      "disable-model-invocation": true,
      "user-invocable": false,
    });

    const skill = TraeSkill.fromRulesyncSkill({ outputRoot: testDir, rulesyncSkill, global: true });

    expect(skill.getDirPath()).toBe(join(testDir, ".trae-cn", "skills", "daily-report"));
    expect(skill.getFrontmatter()).toMatchObject({
      "disable-model-invocation": true,
      "user-invocable": false,
    });
  });

  it("should omit the invocation flags when the root does not define them", () => {
    const skill = TraeSkill.fromRulesyncSkill({
      outputRoot: testDir,
      rulesyncSkill: makeRulesyncSkill(["trae"]),
    });

    expect(skill.getFrontmatter()).not.toHaveProperty("disable-model-invocation");
    expect(skill.getFrontmatter()).not.toHaveProperty("user-invocable");
  });

  it("should not consume the agentsskills invocation opt-in", () => {
    const rulesyncSkill = makeRulesyncSkill(["trae"], {
      agentsskills: { "disable-model-invocation": true },
    });

    const skill = TraeSkill.fromRulesyncSkill({ outputRoot: testDir, rulesyncSkill });

    expect(skill.getFrontmatter()).not.toHaveProperty("disable-model-invocation");
  });

  it("should import the invocation flags back into the rulesync root", async () => {
    await writeFileContent(
      join(testDir, ".trae", "skills", "daily-report", "SKILL.md"),
      [
        "---",
        "name: daily-report",
        "description: Prepare a daily report",
        "disable-model-invocation: true",
        "user-invocable: false",
        "---",
        "",
        "Summarize my TODO items.",
        "",
      ].join("\n"),
    );

    const skill = await TraeSkill.fromDir({ outputRoot: testDir, dirName: "daily-report" });
    const rulesyncSkill = skill.toRulesyncSkill();

    expect(rulesyncSkill.getFrontmatter()).toMatchObject({
      name: "daily-report",
      description: "Prepare a daily report",
      "disable-model-invocation": true,
      "user-invocable": false,
    });
    expect(rulesyncSkill.getFrontmatter().agentsskills).toBeUndefined();

    // generate → import → generate is stable: the flags come back out.
    const regenerated = TraeSkill.fromRulesyncSkill({ outputRoot: testDir, rulesyncSkill });
    expect(regenerated.getFrontmatter()).toMatchObject({
      "disable-model-invocation": true,
      "user-invocable": false,
    });
  });

  it("should leave .agents/skills and other targets untouched", () => {
    const rulesyncSkill = makeRulesyncSkill(["*"], {
      "disable-model-invocation": true,
      "user-invocable": false,
    });

    const shared = AgentsSkillsSkill.fromRulesyncSkill({
      outputRoot: testDir,
      rulesyncSkill,
    });
    expect(shared.getFrontmatter()).not.toHaveProperty("disable-model-invocation");
    expect(shared.getFrontmatter()).not.toHaveProperty("user-invocable");

    const qoder = QoderSkill.fromRulesyncSkill({ outputRoot: testDir, rulesyncSkill });
    expect(qoder.getFrontmatter()).not.toHaveProperty("disable-model-invocation");
    expect(qoder.getFrontmatter()).not.toHaveProperty("user-invocable");
  });

  it("should import a skill from .trae/skills back into rulesync", async () => {
    await writeFileContent(
      join(testDir, ".trae", "skills", "daily-report", "SKILL.md"),
      "---\nname: daily-report\ndescription: Prepare a daily report\n---\n\nSummarize my TODO items.\n",
    );

    const skill = await TraeSkill.fromDir({ outputRoot: testDir, dirName: "daily-report" });
    const rulesyncSkill = skill.toRulesyncSkill();

    expect(skill).toBeInstanceOf(TraeSkill);
    expect(rulesyncSkill.getFrontmatter()).toMatchObject({
      name: "daily-report",
      description: "Prepare a daily report",
    });
    expect(rulesyncSkill.getBody()).toBe("Summarize my TODO items.");
  });
});
