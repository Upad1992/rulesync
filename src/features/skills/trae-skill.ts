import { getTraeSkillsDirPath } from "../../utils/trae.js";
import { AgentsSkillsSkill } from "./agentsskills-skill.js";
import {
  RulesyncSkill,
  type RulesyncSkillFrontmatter,
  type RulesyncSkillFrontmatterInput,
} from "./rulesync-skill.js";
import { ToolSkillSettablePaths } from "./tool-skill.js";

/**
 * Trae skills follow the Agent Skills standard (a `SKILL.md` with `name` and
 * `description` frontmatter, plus optional supporting files), so this target
 * reuses {@link AgentsSkillsSkill} with Trae's locations: `.trae/skills/` in the
 * project and `~/.trae/skills/` for the user (`~/.trae-cn/skills/` on Trae CN).
 *
 * Trae also documents the invocation gates `disable-model-invocation` (default
 * `false`) and `user-invocable` (default `true`). They are written when the
 * root-level rulesync value is set and omitted otherwise, so an unset field
 * keeps Trae's default; the `agentsskills` section is not consulted because
 * Trae does not read the shared `.agents/skills/` root. On import both flags go
 * back to the root-level fields, which keeps generate → import → generate
 * stable and leaves every other target untouched.
 *
 * @see https://docs.trae.ai/ide/skills?_lang=en
 * @see https://docs.trae.cn/ide_skills
 */
export class TraeSkill extends AgentsSkillsSkill {
  static override getSettablePaths({
    global = false,
  }: {
    global?: boolean;
  } = {}): ToolSkillSettablePaths {
    return { relativeDirPath: getTraeSkillsDirPath({ global }) };
  }

  /**
   * Carry the two invocation gates from the rulesync root into Trae's own
   * `SKILL.md`. The base class writes them only for the shared
   * `.agents/skills/` root, which Trae is not.
   */
  protected static override extraFrontmatter(
    rulesyncFrontmatter: RulesyncSkillFrontmatter,
  ): Record<string, unknown> {
    return {
      ...(rulesyncFrontmatter["disable-model-invocation"] !== undefined && {
        "disable-model-invocation": rulesyncFrontmatter["disable-model-invocation"],
      }),
      ...(rulesyncFrontmatter["user-invocable"] !== undefined && {
        "user-invocable": rulesyncFrontmatter["user-invocable"],
      }),
    };
  }

  /**
   * Read the invocation gates back into the rulesync root. The base class
   * returns the shared Agent Skills fields; the two flags are Trae-specific
   * here, so they must not leak into the `agentsskills` section (where the
   * `.agents/skills/` writer would pick them up on the next generate).
   */
  override toRulesyncSkill(): RulesyncSkill {
    const base = super.toRulesyncSkill();
    const frontmatter = this.getFrontmatter();
    const disableModelInvocation = frontmatter["disable-model-invocation"];
    const userInvocable = frontmatter["user-invocable"];
    if (disableModelInvocation === undefined && userInvocable === undefined) {
      return base;
    }

    const rulesyncFrontmatter: RulesyncSkillFrontmatterInput = {
      ...base.getFrontmatter(),
      ...(disableModelInvocation !== undefined && {
        "disable-model-invocation": disableModelInvocation,
      }),
      ...(userInvocable !== undefined && { "user-invocable": userInvocable }),
    };
    return new RulesyncSkill({
      outputRoot: base.getOutputRoot(),
      relativeDirPath: base.getRelativeDirPath(),
      dirName: base.getDirName(),
      frontmatter: rulesyncFrontmatter,
      body: base.getBody(),
      otherFiles: base.getOtherFiles(),
      validate: true,
      global: this.global,
    });
  }

  protected static override readonly toolTarget = "trae";
}
