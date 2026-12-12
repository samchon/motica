# src/capture/listHumanCaptureBodyFrames.ts#listHumanCaptureBodyFrames

## @evidence contracts/development/common.md#meaningful-documentation

The function identifies the skeleton supplying joint limits, the two subjects, frame order and seek interval. It documents the supplemental neutral and oblique frames and why their placement preserves the earlier comparison.

## @evidence contracts/development/implementation.md#principled-implementation

Whole-body frames take every listed entry through all ten views. Regional frames retain the ordered views of each moving joint. An empty joint list gives a neutral image at each regional camera. The oblique directions reach the axilla and foot from the side as well as below and above, avoiding the original rays along the torso and shin. The rear three-quarter view complements rear views in which a folded arm or leg lies in front of the torso. Both renderers read the same frame list. An unresolved named view raises an error before any frames are returned.

## @evidence contracts/development/implementation.md#efficient-algorithms

The function prepares one pose sequence per call. It passes that sequence and the configured regions to `listHumanBodyCloseups`, which resolves each region's named cameras once and checks membership before emitting a frame. Multiple moving bones in the same region produce one frame per camera. The neutral and oblique lists hold references until concatenation. The returned frames share the original pose and camera records.
