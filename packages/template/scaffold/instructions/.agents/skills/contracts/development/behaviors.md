# Behaviors

Each exported function and method under `src/laws/`, `src/interactions/` and `src/consequences/` answers these items beside [common](common.md) and [implementation](implementation.md).

Answer for what the declaration implements, wherever its file lives:

| Responsibility | Owns |
| --- | --- |
| Relation | Coordination of installed actions that several scenes reuse |
| Motion law | Planning a new action or moving body |
| Pure rule or table | Legality, outcome classification or variation bounds |
| Consequence | The effect of an actual outcome |

When a behavior follows a study, name its file, section and values in the studied laws answer.

## Studied laws

What facts or observations support the behavior's choices, timing and outcomes?

Identify the screenplay facts, installed actions and operators the relation uses. For skilled practice, cite the [study](../../story/planning/research.md#performance-study) passage that supports their coordination.

For a custom action, state why no installed `@automovie/motions` template fits. Follow [action authoring](../../motion/laws/declaring.md). If changing body or pace changes its timing, compare the performed timing with the practice observed. Explain deliberate stylization.

Trace a rule or table to the fact, observation or requirement it represents.

## Relational goals

Does the behavior express the required interaction and verify the part it owns?

A relation supplies the performer, counterpart, outcome and synchronization. A custom action specifies its [goals and contacts](../../motion/laws/declaring.md#goals-and-contacts), including what happens beyond reach.

Apply consequences to the computed outcome. Reactions and impact sounds from contact follow the resolved contact of the depicted pair. A miss can prompt a response to another cue.

Check reach, penetration, slip, joint range, balance and continuity where they can change the depicted result. Use the bodies, partners and props within the behavior's scope. A rule or table identifies the inputs where each result changes.

## Deterministic evaluation

Does the behavior evaluate deterministically, including on replay and seek?

Explain what the behavior prepares, how it [samples by time](../../motion/frame-evaluation.md#sampling) and what [state crosses an action boundary](../../motion/laws/declaring.md#entry-and-transitions). A pure rule or table needs only its inputs.

For [authored variation](../../motion/laws/declaring.md#parameters-and-variation), identify the seeded inputs and show what the variation preserves. If evaluation reads a transient source, identify the affected consumer.
