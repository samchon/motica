# src/scene/IAutoMovieRenderModelInstance.ts#IAutoMovieRenderModelInstance

## @evidence contracts/development/common.md#meaningful-documentation

Each template instance has its own bones, pose reader and morph influences. Disposal retires its resources and refuses further model access or posing. An optional observer receives elapsed milliseconds, selected regions and moved vertices once per contact part.

## @evidence contracts/development/design.md#principled-representation

Instantiation binds a model to the template’s rest data. The first change to a shared piece gives the instance a private position buffer. Disposal releases that geometry after detaching attributes borrowed from the template. A zero region count identifies a pose that skipped contact skinning.

## @evidence contracts/development/design.md#minimal-and-owned-surface

Callers use the model for drawing and inspection. Pose application returns unmapped bones. Contact capture supplies the observer to measure projection and update work on the same frame. Ordinary draws skip the clock.
