# Composition

Each exported function and method in `src/composition/scenes/<film>/<scene>/` answers these items and [implementation](implementation.md) in its doc comment. Use these realization items in place of [common](common.md). Screenplay films answer [films](films.md). Catalogs answer [catalog](catalog.md).

A scene cites its screenplay scene file, or each section and beat of it, as `@evidence docs/body/screenplay/<film folder>/<scene file>#<anchor> <what it realizes>`. Omit the anchor for a whole file.

Without narrative passes, scenes also cite the instructions they realize. For a fixed screenplay, tag the whole scene file. Identify the realized passage or existing heading in the answer.

Account for the action, cues and state changes of each assigned scene. For authored text, cover each section and beat. For an `OMITTED` section or beat, add an `@evidenceExclude` to the composition that would have realized it. Exclude a whole omitted scene on its film under [scene order](films.md#scene-order).

## Screenplay realization

Can each cited beat's cues, action, outcome and state be traced through the choices that realize it?

Open the scene comment with the screenplay citation and the action it realizes. Preserve tracked identities, fixed views and cues assigned to the composition.

- Cite the [sound list](films.md#sound-list) or adopted track for rendered audio.
- Identify required cues that generation or finishing must supply.

Return missing story decisions under [concretization](../../story/correction/repair.md#concretization).

### Beat annotations

<!-- @reference `AutoMovieMotionHumanChainCore.play`, `over` and `sync`, and the `stand` and `headTilt` templates in `@automovie/motions`. -->

Follow the [source comment rules](../../development/modules.md#documenting-source).

The example expects at least three `beat` events on the performance's `cues.score` track.

```ts
import {
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanEveryday,
} from "@automovie/motions";

const composition = AutoMovieMotionHumanChain.subject("mara")
  .play({
    name: "stand",
    template: AutoMovieMotionHumanEveryday.stand,
    // #s02-b03 Mara stays in place through Jun's last line.
    params: { hold: 1 },
  })
  .over((upper) =>
    upper.play({
      name: "headTilt",
      template: AutoMovieMotionHumanEveryday.headTilt,
      // #s02-b03 Her head tilt shows that she is listening.
      params: { degrees: 8, duration: 0.9 },
    }),
  )
  .sync({
    // #s02-b03 "She begins at the third beat."
    of: "score",
    event: "beat",
    index: 2,
  }).node;
```

## Composition only

Does the scene use accepted module capabilities and installed operators for its realization choices?

Follow [composition rules](../../development/modules.md#how-the-parts-work-together), [combining actions](../../motion/compose/composition.md#combining-actions), [props and custody](../../motion/compose/composition.md#props-and-custody) and [frame evaluation](../../motion/frame-evaluation.md#output-time-and-performance). [Retarget clips](../../motion/retargeting.md) to their performers and fix [refusals](../../motion/compose/refusals.md) at the named axis.

Identify the accepted capabilities, continuous joins and custody bindings the scene relies on for its body, load, support and partner conditions. Use [catalog cases](../../motion/catalog-cases.md) for separate capability checks.

## Living scene

Does the composition give each participant the actions and framing their part requires throughout the interval?

Account for each participant's cues, responses and purposeful holds across the interval, including visible background actors and physical or facial acting for spoken beats in a silent 3D pass. Locate the study's timing and responses for skilled practice. Follow [staging](../../motion/staging.md) for action and framing.
