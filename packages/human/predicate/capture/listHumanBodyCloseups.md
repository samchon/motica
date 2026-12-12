# src/capture/listHumanBodyCloseups.ts#listHumanBodyCloseups

## @evidence contracts/development/common.md#meaningful-documentation

The function documents the ordering of both inputs and the resulting frames. It explains the original pose indices, the supplemental views and rejection of unknown camera names.

## @evidence contracts/development/implementation.md#principled-implementation

A pose selects a region when any posed joint belongs to that region. A second matching joint cannot select the same region twice. The frame retains the pose's original index so the whole-body and regional subjects seek the same articulation. A camera lookup that fails names the region and the missing view. The elbow and knee receive a rear three-quarter check, the axilla a view from below and the foot a view from above. These views and neutral frames follow the existing moving views to preserve their seek times.

## @evidence contracts/development/implementation.md#efficient-algorithms

Each region resolves its cameras once before scanning the pose list. Membership checks stop at the first matching joint. The frame lists hold references to the same entries, regions and cameras, with one record per requested frame.
