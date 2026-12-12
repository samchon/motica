---
name: contracts
description: Defines review checklists for declarations, implementation and tests.
---

# Contracts

Until the user explicitly directs otherwise, evidence statements are prohibited throughout this repository. Do not create, regenerate or update `predicate/` documents, `@evidence` or `@evidenceExclude` annotations, or equivalent checklist claims in source, tests, JSDoc or documentation. Do not add authoring steps for them to workflows or skills.

Use the checklists for source review and verification. Record actual check results and reproduction details in work reports. Write normal API documentation and cite primary sources when the implementation depends on them.

| Checklist | Selected declarations |
| --- | --- |
| [Common](development/common.md) | Package declarations and tests |
| [Design](development/design.md) | Types, interfaces, aliases and classes |
| [Implementation](development/implementation.md) | Functions and methods |
| [Testing](development/testing.md) | Test functions |

## Editing the checklists

When the user authorizes a checklist heading change, check the existing review links that name its anchor.

The common, design and implementation checklists also ship to productions. Word each item so it holds in any codebase.
