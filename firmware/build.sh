#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-2.0-or-later
set -euo pipefail
out="$(cd "$(dirname "$0")" && pwd)"
tmp="$(mktemp -d)"
echo "Building in $tmp"
cd "$tmp"
git clone -q --depth=1 --branch 0.22.14 https://github.com/qmk/qmk_firmware.git qmk
git clone -q --no-checkout --filter=blob:none https://github.com/Yowkees/keyball.git kb
git -C kb checkout 4841aed9caedf47c891af7622199f021bbe8bd65 -- qmk_firmware/keyboards/keyball
cp -r kb/qmk_firmware/keyboards/keyball qmk/keyboards/
cd qmk
git submodule update --init --recursive --depth 1
cp -r "$out/studio" keyboards/keyball/keyball39/keymaps/
# This isolated checkout uses RAM-backed combo lists. Never apply to PROGMEM lists.
sed -i 's/pgm_read_word(\(&[^)]*\))/(*\1)/g' quantum/process_keycode/process_combo.c
sed -i 's/static const char BL = .*/#define BL ((char)0xB0)/' keyboards/keyball/lib/keyball/keyball.c
sed -i 's/return combo_count_raw();/extern uint8_t studio_count; return studio_count;/' quantum/keymap_introspection.c

if grep -q pgm_read_word quantum/process_keycode/process_combo.c; then exit 1; fi
# Neither variant needs the stock six-character key history.
sed -i '/^static void pressing_keys_update(/,/^}/d; /store last keycode, row, and col for OLED/,/pressing_keys_update(keycode, record);/d' keyboards/keyball/lib/keyball/keyball.c
cp -rT keyboards/keyball/keyball39/keymaps/studio keyboards/keyball/keyball39/keymaps/orbitlite
sed -i 's/OLED_ENABLE = yes/OLED_ENABLE = no/' keyboards/keyball/keyball39/keymaps/orbitlite/rules.mk
for target in orbitlite studio; do
 make SKIP_GIT=yes -j6 keyball/keyball39:$target
 avr-size .build/keyball_keyball39_$target.elf
 cp keyball_keyball39_$target.hex "$out/"
done
