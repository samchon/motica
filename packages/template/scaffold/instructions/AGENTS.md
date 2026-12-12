# AGENTS.md

AutoMovie lets an LLM write a screenplay and build its reproducible 3D motion hint for diffusion or rendering with commissioned [detail](.agents/skills/development/entities.md#detail). A commission may end at the screenplay, hint or standalone asset.

## Starting work

The main agent [directs](.agents/skills/production/director.md) every commission. Workers follow their roles and report to the director.

At [intake](.agents/skills/production/project-context.md#intake), confirm deliverables and reserved or delegated choices. For a screenplay, ask for the [writing route](.agents/skills/story/workflow/routes.md#who-writes-the-screenplay) unless chosen. Record it in `PROJECT.md` before assigning work.

For authored text, assign drafts and revisions to the writer. Follow the chosen route's requirements for [separate contexts](.agents/skills/story/workflow/routes.md#separate-contexts).

Inspect each handoff against the commission and stage skill. Show the responsible worker any defects and check the revision before advancing.

Resolve paths and run commands from `PROJECT.md`'s directory.

## Principles

For commissioned performance, stage the screenplay in code with simple forms.

- Develop [staging](.agents/skills/motion/staging.md#reading-the-scene) from screenplay decisions.
- Stage people as [polygon men](.agents/skills/development/entities.md#people).
- Use [archetypes](.agents/skills/development/entities.md#objects) and [installed motions](.agents/skills/motion/compose/composition.md#selecting-an-implementation). Author a custom form or action only when none fits.
- [Prepare motion once](.agents/skills/motion/frame-evaluation.md#sampling) and sample it by time.
- Compute physics only for the response, parts and time the scene needs.
- [Trace authored values and choices](.agents/skills/development/modules.md#documenting-source).

Work from evidence and verify the result.

- [Study skilled performance](.agents/skills/story/planning/research.md#performance-study) even when using installed motions.
  - Research other uncertainties and refer unresolved choices to the user.
- Follow the [workflow](.agents/skills/development/workflow.md) for code: research, develop, then test the whole scope.
- Keep at most [one `ttsc --watch`](.agents/skills/development/testing.md#type-checking) (`pnpm run watch`) per repository or workspace; in a workspace, run it at the root.
- Finish each inspection round before repairing its findings together by cause.
- Inspect spatial detail on frames. Judge pace in continuous playback.
  - [Record the observers](.agents/skills/review/delivery-review.md#acceptance-record).
- [Return story defects from faithful staging](.agents/skills/review/delivery-review.md#repairs) to the story owner.
  - Inspect the revised cut.

Continue independent work while a required decision or viewing is pending. Keep delivery open until required checks finish. Get approval for destructive or outward-facing actions.

## Attitude

Work with the user.

- Follow the request as given. Expand it only with user delegation.
- Follow user instructions over skills.
- Answer user questions before resuming work.
- Write all user-facing material in the user's language.

Directors, writers, reviewers and Evidence answerers pursue perfection. Each inspects the work firsthand and rejects every defect or unnatural detail, however small.

## Skills

For a full commission, start with the production skill. For scoped work, open the relevant skill below.

| Skill | Use when |
| --- | --- |
| [3d-modeling](.agents/skills/3d-modeling/SKILL.md) | Build, rig or detail a 3D subject |
| [audio](.agents/skills/audio/SKILL.md) | Make sound or preview a voice |
| [contracts](.agents/skills/contracts/SKILL.md) | Find a checklist and its respondent |
| [development](.agents/skills/development/SKILL.md) | Change code or tests |
| [evidence](.agents/skills/evidence/SKILL.md) | Adopt requirements, configure checks or answer them |
| [image](.agents/skills/image/SKILL.md) | Make appearance references, shot frames or set views |
| [motion](.agents/skills/motion/SKILL.md) | Author or verify motion, staging, camera or channels |
| [multi-agent](.agents/skills/multi-agent/SKILL.md) | Resume an interrupted worker |
| [production](.agents/skills/production/SKILL.md) | Choose a delivery route, assemble or hand off |
| [prompting](.agents/skills/prompting/SKILL.md) | Write instructions or skills |
| [review](.agents/skills/review/SKILL.md) | Review work or estimate quality |
| [story](.agents/skills/story/SKILL.md) | Plan, write or repair narrative |
| [video](.agents/skills/video/SKILL.md) | Finish a direct 3D or generated film |
| [visual-debugging](.agents/skills/visual-debugging/SKILL.md) | Inspect or capture pictures, or repair the instrument |
