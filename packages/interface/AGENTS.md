# Interface

`@automovie/interface` owns the authoring AST and the shared TypeScript contracts. Implementation and frontend types belong to their consumers, and typia schema metadata to `human`. [Package boundaries](../../.agents/skills/project/SKILL.md#packages)

## Contracts

Keep all source type-only, with zero runtime dependencies, every import inside `src/` and `export type *` in every barrel. Put a contract in `src/<topic>/IAutoMovie<Name>.ts` and a named tag in `AutoMovie<Name>.ts`, with no package name in either prefix. Keep existing `kind` discriminants when adding `type` ones. Stage motion operation contracts so only live inputs appear in the sampling stage. [Pose by time](../../.agents/skills/motion/laws/law-design.md#pose-by-time) · [Time](../../.agents/skills/motion/laws/time.md) · [Authorable capability](../../.agents/skills/project/SKILL.md#authorable-capability) · [Declarations](../../.agents/skills/development/convention.md#declarations)

## Verify

Check changed contracts with the type-check watch and the affected consumers' unit suites. Use the shared checklists for review. [Contracts](../../.agents/skills/contracts/SKILL.md) · [Testing](../../.agents/skills/development/testing/SKILL.md)
