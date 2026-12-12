# Composing a performance

Compose the behavior the beat calls for. Read installed JSDoc for what each template, input and default performs.

## Choosing movement

Read the performer's intent, skill, circumstances and style in the beat and subject record. Take visible cues, posture, timing, weight transfers and reactions from the [performance study](../../story/planning/research.md#performance-study).

### Selecting an implementation

Find candidates in `@automovie/motions` exports and compare each template's entry posture, support, targets, contacts and events with the beat. Do not rebuild a fitting action from stand or pose parts, because installed templates already coordinate weight transfer, contacts, timing and legal cuts.

| What the beat needs | Where to work |
| --- | --- |
| An installed template fits | Play it with the beat's parameters |
| The same fitted action recurs | Share its named playing and parameters |
| Fitted actions need coordination | [Join or overlap them](#combining-actions) |
| No installed template fits | [Compose commands](../laws/declaring.md) |
| No public mechanism fits | Follow [refusals](refusals.md#when-no-repair-holds) |

Use [scene recipes](scene-recipes.md) to find staged examples that combine supported roles and actions.

### Combining actions

<!-- @reference [Ozz partial blending](https://github.com/guillaumeblanc/ozz-animation/tree/744eb9d99f606eda849acb0b1204f7a3dc20bca1/samples/partial_blend) separates movement by body region. `AutoMovieMotionHumanChainCore` and `IAutoMovieMotionHumanInterruptRow` define AutoMovie's channel claims and cuts. -->

Join continuous movement with `until` and layer simultaneous upper-body acting with `over` where the carrier admits them rather than chaining serial `play` acts, because serial chains force repeated full stops between connected moves.

Play the fitted approach or follow-through around a custom action. To use only the start of a template, cut it within its admitted window. To enter a template partway through, use an admitted cut into the named event or share. Prepare the next occurrence from the resolved entry.

For a walk or run join that calls for its last footfall, use `until({ type: "event", event: "lastFootfall" })`. Inspect whether the next movement continues from the played plant and the intended speed.

Keep the carrier running when the local action uses channels it yields. Check the available channels across the whole overlap. If the detail changes support, travel or a held contact, join a separate action or prepare both parts together.

Inspect the custom interval with its lead-in and follow-through under [segment review](../segment-review.md#review-windows).

## Actions

### Action axes

<!-- @reference [FIBA Level 1 coaching manual](https://assets.fiba.basketball/image/upload/documents-corporate-wabc-coaching-level-manuals-level-1-eng.pdf), §2.1.1, illustrates an off-ball cut that opens space for a teammate. -->

Identify the axes that affect the staged action.

| Axis | Settle |
| --- | --- |
| Base | What carries the body |
| Travel | Whether, where, gait and spacing from partner or target |
| Action | The template and parameters that fit the behavior |
| Effector | What acts or bears weight, and what each hand already holds |
| Target | What the action reaches, with the contact site on it |
| Object | The object involved and how the body relates to it |
| Partner | The performer's role where several perform one action |
| Force | External hit, shove, load or slip, within the beat's outcome |
| Manner | Effort, pace, count and how long it is held |
| Layer | Ongoing gaze, breath, listening or mood beneath the action |
| Timing | Relation to other actions, partners, hits, cues, dialogue and beats |

Use the installed defaults where they serve the choice. Return missing story choices to [concretization](../../story/correction/repair.md#concretization).

Use layers for ongoing breath or gaze when they affect the delivered performance. When one person's move changes another's options, compose the cue and the other person's choice together. Sync reactions to their cause using the law's studied reaction time where available.

Match travel to the visible steps. Carry speed through an intermediate mark on a continuing run. Give a stop or turn the support and weight transfer it needs.

### Props and custody

<!-- @reference `AutoMovieMotionHumanPerformance`, `AutoMovieMotionHumanObject`, `AutoMovieMotionHumanHandling`, `AutoMovieMotionHumanExchange`, `AutoMovieMotionHumanPropActs` and `AutoMovieMotionHumanCustody` in `@automovie/motions`. -->

Register every interacted prop in `AutoMovieMotionHumanPerformance`. Drive it through custody, transfer or release actions rather than animating a detached mesh, because the performance couples each held prop to its gripping hand and tracks custody across transfers and releases.

### Forces and outcomes

Pass the scripted outcome and any external force to the action that owns the response. Handle infeasible outcomes under [refusals](refusals.md).

## Operators

<!-- @reference `AutoMovieMotionHumanChain.together` in `@automovie/motions`; Unreal Engine's [animation sync markers](https://dev.epicgames.com/documentation/unreal-engine/animation-sync-groups-in-unreal-engine?application_version=5.8) and [motion warping windows](https://dev.epicgames.com/documentation/en-us/unreal-engine/motion-warping-in-unreal-engine). -->

Use the operator for the relationship the beat shows.

| Operator | The beat shows |
| --- | --- |
| Chain or `next` | One action, then the next |
| `until` | End the current action at a legal interruption |
| `over` | Perform a second action on channels the carrier yields |
| Performance layer | Add breathing, gaze or another admitted layer |
| `with` | Play independent chains in parallel |
| `together` | Start explicit role templates together after their lead-ins |
| [Affordance](../../development/entities.md#objects) | Act at a named object site |
| `sync` | Align named action events or cues |

When an action needs all three operations, cut the carrier with `until`, add `over`, then apply `sync`. Use the played segment to inspect a cut, because the schedule's entry end can retain the action's full duration. Check clearance and balance after `sync`.

## Continuous joins

Check the displayed pose, speed, support and custody on both sides of a join. Measure contact against the surface that moves with it, such as the actual rung or backrest. Keep the grasp until the played release or transfer.

For a handover, verify the contact, release and new holder at the transfer and on both sides. Each role needs a prepared action that declares its part of the transfer. `together` places both starts. Confirm the prepared law itself changes custody.

Check support, clearance and any preserved gait phase. Keep intended discontinuities such as impact.

## Crowds and variation

### Groups

Use the installed group capability. Take the group's action and affected count or rate from its beat and study.

### Seed

Set proficiency and behavior through supported parameters. Use the film seed for bounded variation across takes. Check that different takes preserve the beat's timing constraints, contacts and outcome.
