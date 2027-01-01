# Hero animation and deformation rig

The hero uses the owner's rigged mesh, retargeted clips, and a gameplay root. The gameplay root owns movement and collision; bone animation supplies the body's motion within that root.

## Forearm roll

`tools/rig_controls.mjs`, called by `tools/retarget_hero.mjs`, adds three twist joints to each forearm. It factors each captured forearm rotation into swing and axial roll. The forearm keeps the swing; the three helper joints receive one-third, two-thirds and all of the roll. The hand is parented to the last helper, preserving its captured world transform.

Forearm vertex weights blend between the two nearest twist controls along the forearm. This spreads rotation through the skin instead of putting the entire wrist correction into one forearm bone. The helpers share the forearm's bind origin and inverse bind matrix. Weights are normalized and limited to four influences; the current hero build loses no weight to this limit.

Runtime wrist easing uses the distal twist control. Render-only corrections must save and restore both the twist controls and the actual off-hand elbow/shoulder bones. Elbow placement and axial forearm roll are separate controls. Wrist easing factors rotation as `twist * swing`: moving excess twist to the parent then preserves the hand's world orientation. Reversing that order changes the blade direction whenever the wrist also bends.

## Running

`calm_run` keeps the full captured sprint: pelvis, chest, shoulders, elbows and legs belong to the same motion. Do not replace just its hands with independent targets or apply a sword grip to an unarmed clip. The previous `applyCalmRun` and trailing-arm `applySprint` overlays have been removed.

The explicit `run` state must update its playback rate from actual horizontal speed, just as automatically selected locomotion does. The current sheathed clip's measured low-foot backward speed is about 5.1 m/s. Small captured pelvis weight shifts are retained, bounded to 4.5 cm with accumulated travel removed. World travel still comes from gameplay.

## Skill 1

There are two paths, and both need testing:

- Noncinematic/bot: the short `curse` clip, 0.42 seconds.
- Normal play: `curseSurge` / `curseSurgeFast`, playing the same planted `curse_surge` clip over 2.2 / 1.1 seconds.

`beginSurge` previously replaced the cast with guard and resurrection clips. Changing only the `curse` mapping could never fix that cinematic. The new shot uses a continuous blade presentation, ignites halfway through, and returns directly to movement. It must not restart the short cast or ignite again after the camera shot. The surge camera stays on one side and limits its forward position at close range so the boss cannot cover the casting arms.

## Rebuild and check

Prepare the owner's rig with `tools/blender/from_rig.py` as described in `tools/blender/build_bodies.sh`, then:

```sh
node tools/retarget_hero.mjs /path/to/player_rig.glb public/assets/chars/player.glb
pnpm build
node tools/rig-check.mjs
node tools/wrist-check.mjs
DUEL_URL=http://127.0.0.1:5412/ node tools/body-control.mjs
DUEL_URL=http://127.0.0.1:5412/ node tools/body-playtest.mjs review
```

`rig-check` optionally accepts a pre-twist GLB to verify unchanged hand, foot and head transforms in the existing combat clips. `body-playtest` enters Duel Mode through the menu, uses keyboard controls on the live loop, then records repeatable multi-frame gameplay sheets in `shots/`. It tests the actual cinematic, not only debug scrubbing. Also run mechanics, skin smoke and combat checks; inspect motion and captures, since numerical checks alone do not establish animation quality.

References: [Blender IK and pole targets](https://docs.blender.org/manual/en/5.1/animation/constraints/tracking/ik_solver.html), [Blender IK and forearm twist](https://docs.blender.org/manual/en/5.0/animation/armatures/posing/bone_constraints/inverse_kinematics/introduction.html), [Three.js animation layering](https://threejs.org/manual/pages/animation-system.html).

## Source fidelity, skin wrap and speech

`build_bodies.sh` now uses the supplied original maps through `--textures-from`; the default packing path does not resize or recompress those images. `tools/asset-integrity.mjs` checks exact source-image bytes, valid weights and limb ownership. The two unrigged, roughly five-million-triangle enemies use approximately 280,000-triangle display meshes with baked nearest-surface weight transfer from the normalized rig proxies (`wrap_detail.py`). This is a baked skin wrap, not runtime cloth simulation. Disconnected islands are preserved because they include fingers and armour. `seal_contacts.py` separates fused arm/body surfaces and caps their undersides independently, rather than reconnecting limbs with stretched triangles. Asset memory and mobile performance need separate measurement with the native maps.

The hero's grip is calibrated from actual knuckle positions against the sword socket. A bounded swivel around the handle chooses a reachable wrist orientation, with elbow pole guidance and smooth transitions. Running releases the off hand. Twist-weight placement uses inverse bind matrices, including Meshopt vertex dequantization.

Speech uses a localized `speechOpen` relative morph on the supplied head surface. Exposed mouths also darken their opening; masked characters move their lower mask. The currently playing voice's analyser drives only its speaker. This is amplitude-based jaw movement, not phoneme-specific lip sync. Check with `tools/character-check.mjs`; use `tools/character-review.mjs` to inspect the actual rendered surfaces.

The final enemy pack also runs `tools/smooth-skin.mjs` for 12 iterations. It shares weights across identical positions/UV splits and regularizes neighbouring vertices within each limb family, then normalizes the four retained influences. It does not move the mesh or modify textures. This removes the abrupt proxy-weight patches that survived the baked wrap. Keep the cap/limb separation: smoothing across an arm/body boundary recreates cloth tethers.

## Commander locomotion and preset detail

`tools/commander-motion.mjs` runs after forearm-control creation for the hero. It retains the calm walking leg recipe with relaxed shoulders/arms. Running uses captured foot paths as IK targets beneath a smooth pelvis, torso and gaze, rather than carrying captured upper-body jitter into the new arm animation. Foot orientation is calibrated from the actual bind toe direction rather than adding yaw to an already turned-out shoe. Arm swing is driven at the shoulder with a consistent elbow angle; corrective roll remains bounded and distributed. Clip loops close exactly. Keep `CALM_SPEED` and the drawn run speed aligned with the offline low-foot measurements when changing these clips.

`lining.ts` fits dark inner clothing to the supplied skeleton, under the retained scan surfaces. It covers scan openings without joining arm and body armour with stretched polygons. It is an underlayer, not cloth simulation or a topology rebuild.

`render/assetQuality.ts` keeps original image references and applies reversible runtime texture budgets. Register newly loaded textured assets; do not overwrite the source GLB images to implement a preset. Low/Medium/High/Ultra use 1K/2K/4K/native-up-to-8K with hardware-capped anisotropy. Settings apply to characters and cinematic views too. GPU upload size changes; original decoded images still occupy CPU memory.

Rendered preset transitions must be tested, including changing render scale with AO enabled. N8AO's `copyQuad.material` needs `depthTest = depthWrite = false`: it copies colour across the screen and must not test against uncleared composer output depth. Reintroducing that test can blank the entire frame after resize. `tools/preset-probe.mjs` checks actual rendered pixels; `tools/commander-check.mjs` checks the gait, image-size restoration, cinematic scale and nonblank pose captures. Its canvas captures are read immediately after rendering, avoiding discarded WebGL drawing-buffer screenshots on a paused loop.

## Relaxed walk and stable story actors

The relaxed arm pass increases walking swing and clearance and bends the elbows slightly; it does not widen the walking feet. Run arm phase is fitted to the first harmonic of the captured foot separation, avoiding clipped/raw foot-motion spikes. Pelvis motion is periodic and bounded, the torso has a steady lean, shoulders use the bind posture, and neck/head orientation is stabilised. Captured foot positions are fitted with leg IK beneath that pelvis. The sheathed run is calibrated at 4.85 m/s. The drawn-sword `run` is not processed by `commander-motion`: it keeps the captured motion and plays at `runSpeed` 5.5, its earlier cadence, by owner preference (the measured foot speed is about 3.77 m/s, so the feet slide somewhat).

`FighterSlot.setCinematic` propagates story-shot context through body swaps. Story idles use `idle__cinematic`, built from the actor's own first idle pose with a small breath. Combat blade steering, guard correction and iterative off-hand grip are suspended during story shots; the explicit sword draw/sheathing action remains. Ending the scene restores ordinary locomotion and combat control. Dialogue mouth animation remains independent of this pose.

`tools/motion-stability.mjs` checks both hands and head over complete live animation cycles, four actor dialogue stances, a cinematic guard, actual C01 staging and return to gameplay. `tools/dialogue-review.mjs` renders continuous C01 dialogue/draw samples; also inspect `body-playtest` keyboard captures. These tests supplement visual review and do not replace a full human playthrough.
