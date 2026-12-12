# src/geometry/IAutoMovieMeshSelfContact.ts#IAutoMovieMeshSelfContact

## @evidence contracts/development/common.md#meaningful-documentation

The result distinguishes strict crossings from opposing surfaces within the caller's margin. Collected pairs are sorted by the two source ordinals. Pairs delivered to the facing visitor leave the corresponding list empty.

## @evidence contracts/development/design.md#principled-representation

Each unordered pair has one lower and one higher triangle ordinal. A crossing records whether the triangles are coplanar. A facing pair records a separation in metres. Two lists preserve these distinct witnesses.

## @evidence contracts/development/design.md#minimal-and-owned-surface

The query owns the geometry and hierarchy. Only the two result lists escape. The consumer can retain just the crossings and aggregate nearby faces incrementally.
