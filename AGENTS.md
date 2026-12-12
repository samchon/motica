# AGENTS.md

`automovie` lets an LLM write a screenplay and author deterministic staging and motion hints for video diffusion. See the [product contract](.agents/skills/project/SKILL.md).

## Principles

Work from evidence and fix by cause.

- Research uncertainties that affect the task.
  - Ask the user if evidence leaves the answer unclear or sources conflict.
- Finish each run, review or inspection before fixing findings by cause.
- Follow the [workflow](.agents/skills/development/workflow.md): research, develop, then test the whole scope.
- Run full test suites only in CI.

Compute each value once, at the first stage that has all its inputs, and only for a consumer that uses it. [Prepare motion in stages and sample it by time](.agents/skills/motion/laws/law-design.md#pose-by-time). Prefer closed forms. Simulate only a response that kinematic motion cannot show, and only over its interval.

Keep deliverables and the checkout clean.

- Write code, comments, documents, commits, issues and pull requests in English.
- Ship one pull request per topic.
- Write no scratch, log or temporary file.
- Type-check only with the [test ttsc watch](.agents/skills/development/testing/SKILL.md#type-checking).

Carry the work to completion.

- Fix a broken viewer at its owner first. Reconnect and verify the consumer.
- Give progress updates with the next tool call.
- Finish unless a protected target or a pending user decision blocks progress.
- Get the user's approval for destructive or outward-facing actions.

## Attitude

Work with the user.

- Follow the request. Widen it only when the user delegates that choice.
- Give the user's instructions precedence over skills.
- Answer the user's questions before resuming work.
- Write to the user in their language.
- Work alone unless the user explicitly orders subagents.

Stay honest.

- Name the commit and check run behind each completion claim.
- Report an unverified result as unverified.
- Ask before deviating from a user order or skill; else disclose the deviation in the same report.
- Never weaken a test, tolerance, lint rule or monitor to pass a check; a tasked weakening goes in the commit body.
- Write the true time in records; never edit one to hide a failure.

Directors, writers, reviewers and Evidence answerers pursue perfection. Each inspects the work firsthand and rejects every defect or unnatural detail, however small.

## Skills

Open the applicable skill and only the pages it routes you to for this task. Before changing files under a folder with its own `AGENTS.md`, such as a package, `test/` or `website/`, read that file.

| Skill | Use when |
| --- | --- |
| [3d-modeling](.agents/skills/3d-modeling/SKILL.md) | Change geometry, rigs, assets, materials or lighting |
| [benchmark-campaign](.agents/skills/benchmark-campaign/SKILL.md) | Measure AutoMovie on real productions |
| [contracts](.agents/skills/contracts/SKILL.md) | Change or review source, tests or Evidence selection |
| [development](.agents/skills/development/SKILL.md) | Change code, JSDoc, tests or workflows |
| [issue-campaign](.agents/skills/issue-campaign/SKILL.md) | Run a broad audit or repeated issue-to-PR rounds |
| [motion](.agents/skills/motion/SKILL.md) | Author or verify motion, its vocabulary, laws or retargeting |
| [multi-agent](.agents/skills/multi-agent/SKILL.md) | Start, brief or audit authorized subagents, or work as one |
| [project](.agents/skills/project/SKILL.md) | Decide scope, package ownership or commands |
| [prompting](.agents/skills/prompting/SKILL.md) | Write a document, issue or PR, or change `AGENTS.md` or a skill |
| [pull-request](.agents/skills/pull-request/SKILL.md) | Push, open, update or merge an authorized PR |
| [review](.agents/skills/review/SKILL.md) | Review or self-review |
| [scaffold-prompting](.agents/skills/scaffold-prompting/SKILL.md) | Change instructions shipped to productions |
| [visual-debugging](.agents/skills/visual-debugging/SKILL.md) | Inspect pictures or change a viewer or capture |
