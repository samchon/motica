# src/capture/requireHumanCaptureJoint.ts#requireHumanCaptureJoint

## @evidence contracts/development/common.md#meaningful-documentation

A closeup names the joint that sets its centre. An absent joint stops the view and identifies the missing bone or helper.

## @evidence contracts/development/implementation.md#principled-implementation

A frame labelled for a joint must show that joint. The neutral body centre and the preceding frame's focus are both unrelated to a missing joint. The contact test removes the hips after a successful seek and checks that the next draw reports the missing anchor.

## @evidence contracts/development/implementation.md#efficient-algorithms

The renderer already indexes bones and helpers by name. One lookup returns the live scene object whose world position follows the applied pose.
