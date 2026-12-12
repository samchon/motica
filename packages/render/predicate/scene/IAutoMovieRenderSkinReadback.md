# src/scene/IAutoMovieRenderSkinReadback.ts#IAutoMovieRenderSkinReadback

## @evidence contracts/development/common.md#meaningful-documentation

The reader describes when it can draw, the required renderer capability, its borrowed positions and their lifetime, and the errors raised by incomplete or retired readers.

## @evidence contracts/development/design.md#principled-representation

Each visit identifies the original part and the exact Three.js mesh whose GPU positions it receives. The reader prepares one array of three float32 metre coordinates per vertex in that mesh's local frame. A coverage channel confirms the GPU wrote every triple before delivery.

## @evidence contracts/development/design.md#minimal-and-owned-surface

Capture diagnostics need the posed coordinates, part identity and local piece index order to compare a split skin to its source. A visitor exposes the mesh for that mapping without retaining a copy per sample. The caller supplies the current renderer and controls retirement separately from the live model.
