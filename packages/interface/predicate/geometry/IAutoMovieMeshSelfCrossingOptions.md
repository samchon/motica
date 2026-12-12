# src/geometry/IAutoMovieMeshSelfCrossingOptions.ts#IAutoMovieMeshSelfCrossingOptions

## @evidence contracts/development/common.md#meaningful-documentation

The interior tolerance is dimensionless. The distance margin is in metres. With a positive margin the caller can receive each opposing pair during traversal. The lower source ordinal comes first. The visitor receives each distance in metres and the returned facing list is empty.

## @evidence contracts/development/design.md#principled-representation

The optional visitor accepts the same triangle ordinals and separation as a collected pair. The margin controls the geometry in both modes. As in [three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh/blob/6b3a1aaff80b1a84c2f06f7a2ec3cae0160b1425/src/core/MeshBVH.js#L679-L696), traversal may dispatch each triangle pair directly to a consumer.

## @evidence contracts/development/design.md#minimal-and-owned-surface

Human reduces the facing stream to sets of touched triangles by region. It needs neither traversal state nor a list of every encounter. Callers that omit the visitor retain sorted results.
