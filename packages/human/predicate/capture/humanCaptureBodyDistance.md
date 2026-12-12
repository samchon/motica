# src/capture/humanCaptureBodyDistance.ts#humanCaptureBodyDistance

## @evidence contracts/development/common.md#meaningful-documentation

The function identifies the model-space centre, neutral box diagonal in metres, input pose sweep and result in metres. The whole-body view uses the same distance for every direction and for both figures. Regional close-ups keep their own distances.

## @evidence contracts/development/implementation.md#principled-implementation

The former distance of 1.8 times the neutral box diagonal cropped overhead hands. A point at radius R from the frame centre subtends at most asin(R / d) from a camera at distance d. Applying the established 1.8 times diagonal margin to the larger of the neutral box sphere and the articulated joint sphere gives d = 3.6 R. The resulting half angle of about 16.13 degrees is inside the 17.5 degree half field of every square view. A synthetic half-turn moves the hand above the neutral sphere and verifies that bound. The joint envelope does not bound skin beyond the endpoints. Inspect the outer rows of the resulting captures on both figures.

## @evidence contracts/development/implementation.md#efficient-algorithms

The frame list groups consecutive views by pose. One prepared forward kinematic walk per distinct entry updates the largest squared distance without retaining resolved poses or allocating a posed mesh. The last entry index handles the other views. The whole sweep uses one final square root and the viewer reuses the result across seeks.
