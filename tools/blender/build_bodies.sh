#!/bin/sh
# Rebuild from the owner's originals and the normalized first/second proxy reference scenes.
# tools/blender/build_bodies.sh <cache containing first.blend, second.blend>
# Override HERO, FIRST, SECOND, ONI or SOURCE_DIR when the supplied downloads live elsewhere.
set -eu
S=$1
SOURCE_DIR=${SOURCE_DIR:-"$HOME/Downloads"}
HERO=${HERO:-"$SOURCE_DIR/newplayer.glb"}
FIRST=${FIRST:-"$SOURCE_DIR/first.glb"}
SECOND=${SECOND:-"$SOURCE_DIR/second.glb"}
ONI=${ONI:-"$SOURCE_DIR/newsamuraiwithrig.glb"}
if [ ! -f "$ONI" ] && [ -f "$S/rig/newsamuraiwithrig.glb" ]; then ONI="$S/rig/newsamuraiwithrig.glb"; fi
for source in "$HERO" "$FIRST" "$SECOND" "$ONI"; do
  if [ ! -f "$source" ]; then echo "Missing original supplied model: $source" >&2; exit 1; fi
done
for n in first second; do
  case "$n" in first) source=$FIRST ;; second) source=$SECOND ;; esac
  blender -b --factory-startup --python-exit-code 1 --python tools/blender/rig_tripo.py -- "$S/$n.blend" "$S/${n}_proxy.glb" "$n"
  blender -b --factory-startup --python-exit-code 1 --python tools/blender/wrap_detail.py -- "$source" "$S/${n}_proxy.glb" "$S/$n.blend" "$S/${n}_rig.glb" "$n"
  blender -b --factory-startup --python-exit-code 1 --python tools/blender/seal_contacts.py -- "$S/${n}_rig.glb" "$S/${n}_sealed.glb"
done
blender -b --factory-startup --python-exit-code 1 --python tools/blender/from_rig.py -- "$HERO" "$S/player_rig.glb" player
blender -b --factory-startup --python-exit-code 1 --python tools/blender/seal_contacts.py -- "$S/player_rig.glb" "$S/player_sealed.glb"
blender -b --factory-startup --python-exit-code 1 --python tools/blender/from_rig.py -- "$ONI" "$S/onikage_rig.glb" onikage
node tools/retarget_hero.mjs "$S/player_sealed.glb" public/assets/chars/player.glb --textures-from "$HERO"
node tools/retarget_hero.mjs "$S/first_sealed.glb" public/assets/chars/boss_jinpachi.glb --boss --textures-from "$FIRST"
node tools/retarget_hero.mjs "$S/second_sealed.glb" public/assets/chars/boss_kagemaru.glb --boss --textures-from "$SECOND"
node tools/retarget_hero.mjs "$S/onikage_rig.glb" public/assets/chars/boss_masatora.glb --boss --textures-from "$ONI"

# Regularize transferred weights across UV splits without joining separated limbs.
for name in jinpachi kagemaru; do
  node tools/smooth-skin.mjs "public/assets/chars/boss_${name}.glb" "public/assets/chars/boss_${name}.glb" 12
done
