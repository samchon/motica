# src/model/IAutoMovieMeshContact.ts#IAutoMovieMeshContact

## @evidence contracts/development/common.md#meaningful-documentation

The rest field and carrier share a region index. Pairs reference those indices. A vertex has one region or the sentinel -1. Clearance is a one-sided distance in metres. The projection applies a rest-space displacement to reproduce the posed correction.

## @evidence contracts/development/design.md#principled-representation

Human preparation assigns each participating vertex to its dominant joint's region. It preserves the region numbering and excludes unfitted pairs. Engine preparation rejects missing carrier bones, negative clearance and pairs with identical or out-of-range endpoints. The per-vertex map and the parallel arrays must agree with the mesh and field count before preparation.

## @evidence contracts/development/design.md#minimal-and-owned-surface

The engine derives rest field differences, membership lists and overlap bounds from the mesh, carriers and fitted fields. The posed members supply tighter bounds along both sets of carrier axes. Render and Human share the same preparation function and instantiate separate workspaces. The archive needs only the fields, carriers, membership, pairs and clearance.
