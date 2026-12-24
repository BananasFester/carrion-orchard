// Packs the chosen KayKit models into the few small files in ../m. Textures are stripped (the game loads them itself).
//
// Only needed to add or remove models. First clone the five packs side by side, for example into ../../kaykit:
//   https://github.com/KayKit-Game-Assets/kaykit-character-pack-adventures-1.0
//   https://github.com/KayKit-Game-Assets/kaykit-character-pack-skeletons-1.0
//   https://github.com/KayKit-Game-Assets/kaykit-dungeon-remastered-1.0
//   https://github.com/KayKit-Game-Assets/kaykit-halloween-bits-1.0
//   https://github.com/KayKit-Game-Assets/kaykit-medieval-hexagon-pack-1.0
// Then, in this folder:  npm install && node pack.mjs ../../kaykit ../m
//
// The .png textures in ../m were recoloured by hand and are not rebuilt here. Keep them.
import {NodeIO, Document} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {mergeDocuments, unpartition, dedup, prune, resample} from '@gltf-transform/functions';
import {statSync, existsSync} from 'node:fs';
const [root, out] = process.argv.slice(2);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const SK = `${root}/kaykit-character-pack-skeletons-1.0/addons/kaykit_character_pack_skeletons`;
const AD = `${root}/kaykit-character-pack-adventures-1.0/addons/kaykit_character_pack_adventures`;
const HAL = `${root}/kaykit-halloween-bits-1.0/addons/kaykit_halloween_bits/Assets/gltf`;
const DUN = `${root}/kaykit-dungeon-remastered-1.0/addons/kaykit_dungeon_remastered/Assets/gltf`;
const HEX = `${root}/kaykit-medieval-hexagon-pack-1.0/addons/kaykit_medieval_hexagon_pack/Assets/gltf`;
const find = (dir, n, exts) => { for (const e of exts) if (existsSync(`${dir}/${n}${e}`)) return `${dir}/${n}${e}`; throw new Error('missing ' + n + ' in ' + dir); };

const halloween = `arch_gate arch bench bench_decorated bone_A bone_B bone_C candle_triple candle_melted coffin coffin_decorated crypt fence fence_broken fence_gate fence_pillar fence_pillar_broken fence_seperate fence_seperate_broken floor_dirt_grave grave_A grave_A_destroyed grave_B gravemarker_A gravemarker_B gravestone lantern_standing path_A path_B path_C path_D pillar plaque_candles post post_lantern post_skull pumpkin_orange pumpkin_orange_jackolantern pumpkin_orange_small pumpkin_yellow_small ribcage shrine shrine_candles skull skull_candle tree_dead_large tree_dead_large_decorated tree_dead_medium tree_dead_small tree_pine_orange_large tree_pine_orange_medium tree_pine_orange_small tree_pine_yellow_large tree_pine_yellow_medium lantern_hanging plaque candle candle_thin pumpkin_yellow_jackolantern`.split(' ');
const dungeon = `barrel_large barrel_small_stack box_small_decorated box_stacked crates_stacked chest chest_gold trunk_large_A trunk_medium_B trunk_small_C key coin_stack_medium coin_stack_large keg_decorated table_long_broken table_medium_decorated_A shelf_small_candles torch_lit banner_red banner_shield_brown banner_thin_brown pillar pillar_decorated column rubble_large rubble_half wall wall_broken wall_arched wall_corner wall_cracked wall_doorway wall_gated wall_half wall_window_open floor_tile_large floor_tile_large_rocks sword_shield bed_decorated stool stairs stairs_wood floor_tile_big_spikes floor_tile_big_grate barrel_large_decorated barrel_small barrier barrier_column bottle_A_green bottle_B_brown chair keg keyring_hanging shelves table_long table_long_decorated_A table_long_decorated_C table_small_decorated_A table_medium_broken torch_mounted wall_pillar wall_shelves wall_endcap wall_archedwindow_gated wall_archedwindow_open sword_shield_gold sword_shield_broken banner_white banner_green banner_blue banner_brown banner_triple_red bed_floor bed_frame box_large`.split(' ');
const hexB = `building_blacksmith building_church building_home_A building_home_B building_lumbermill building_market building_mine building_tavern building_tower_A building_tower_B building_watermill building_well building_windmill building_archeryrange building_tower_base`.split(' ');
const hexN = `building_destroyed building_scaffolding building_stage_A building_stage_B building_stage_C building_grain fence_wood_straight fence_wood_straight_gate fence_stone_straight wall_straight wall_corner_A_outside wall_straight_gate building_bridge_A building_dirt fence_stone_straight_gate`.split(' ');
const hexP = `barrel bucket_water crate_A_big crate_long_B crate_open flag_red ladder pallet resource_lumber resource_stone sack tent weaponrack wheelbarrow bucket_empty bucket_arrows crate_B_big crate_long_A crate_long_empty target`.split(' ');
const hexT = `rock_single_A rock_single_B rock_single_C rock_single_D rock_single_E tree_single_A tree_single_B trees_A_small trees_B_small mountain_A mountain_B mountain_C tree_single_A_cut tree_single_B_cut trees_A_cut trees_B_cut waterlily_A waterplant_A waterplant_B waterplant_C`.split(' ');
const weapons = `dagger sword_1handed axe_1handed axe_2handed sword_2handed sword_2handed_color spellbook_closed mug_full`.split(' ');

async function packSet(file, list) {
  const target = new Document();
  target.createBuffer();
  const scene = target.createScene('all');
  for (const {name, path} of list) {
    const doc = await io.read(path);
    const tex = doc.getRoot().listTextures()[0];
    const texName = tex ? (tex.getName() || tex.getURI() || '').replace(/\.png$/, '').replace(/_texture$/, '') : '';
    for (const m of doc.getRoot().listMaterials()) m.setBaseColorTexture(null);
    const src = doc.getRoot().getDefaultScene() || doc.getRoot().listScenes()[0];
    const wrap = doc.createNode(name.includes('w-') ? `${name}@${texName}` : name);
    for (const child of src.listChildren()) { src.removeChild(child); wrap.addChild(child); }
    src.addChild(wrap);
    const map = mergeDocuments(target, doc);
    scene.addChild(map.get(wrap));
  }
  for (const s of target.getRoot().listScenes()) if (s !== scene) s.dispose();
  target.getRoot().setDefaultScene(scene);
  await target.transform(unpartition(), dedup(), prune({keepAttributes: true, keepLeaves: true}));
  await io.write(`${out}/${file}`, target);
  console.log(file, list.length, 'models', (statSync(`${out}/${file}`).size / 1024).toFixed(0), 'KB; materials', target.getRoot().listMaterials().length);
}
await packSet('hal.glb', halloween.map(n => ({name: 'h-' + n, path: find(HAL, n, ['.gltf', '.glb'])})));
await packSet('dun.glb', dungeon.map(n => ({name: 'd-' + n, path: find(DUN, n, ['.glb', '.gltf.glb', '.gltf'])})));
await packSet('hex.glb', [
  ...hexB.map(n => ({name: 'm-' + n, path: find(`${HEX}/buildings/blue`, n + '_blue', ['.gltf'])})),
  ...hexN.map(n => ({name: 'm-' + n, path: find(`${HEX}/buildings/neutral`, n, ['.gltf'])})),
  ...hexP.map(n => ({name: 'm-' + n, path: find(`${HEX}/decoration/props`, n, ['.gltf'])})),
  ...hexT.map(n => ({name: 'm-' + n, path: find(`${HEX}/decoration/nature`, n, ['.gltf'])})),
]);
await packSet('wpn.glb', [
  ...weapons.map(n => ({name: 'w-' + n, path: find(`${AD}/Assets/gltf`, n, ['.gltf'])})),
  {name: 'w-skeleton_axe', path: find(`${SK}/Assets/gltf`, 'Skeleton_Axe', ['.gltf'])},
  ...['Shield_Large_A', 'Shield_Large_B', 'Shield_Small_A', 'Crossbow', 'Blade'].map(n => ({name: 'w-skeleton_' + n.toLowerCase(), path: find(`${SK}/Assets/gltf`, 'Skeleton_' + n, ['.gltf'])})),
  {name: 'w-skeleton_staff', path: find(`${SK}/Assets/gltf`, 'Skeleton_Staff', ['.gltf'])},
]);

// characters: keep only the animations the game plays
const skelBase = ['Idle_Combat','Walking_D_Skeletons','Spawn_Ground_Skeletons','Death_C_Skeletons','Hit_A','Skeletons_Inactive_Floor_Pose','Skeletons_Awaken_Floor'];
const villagerAnims = ['Idle','Walking_A','Interact','Cheer','Sit_Floor_Idle'];
const jobs = [
  ['hero', `${AD}/Characters/gltf/Rogue_Hooded.glb`, ['Idle','Running_A','Walking_A','Interact','PickUp','1H_Melee_Attack_Slice_Horizontal','1H_Melee_Attack_Slice_Diagonal','1H_Melee_Attack_Chop','2H_Melee_Attack_Chop','2H_Melee_Attack_Slice','2H_Melee_Idle','Dualwield_Melee_Attack_Slice','Dodge_Forward','Hit_A','Death_A','Cheer','Use_Item'], ['1H_Crossbow','2H_Crossbow','Throwable']],
  ['minion', `${SK}/Characters/gltf/Skeleton_Minion.glb`, [...skelBase, 'Unarmed_Melee_Attack_Punch_A', '1H_Melee_Attack_Slice_Horizontal'], []],
  ['runner', `${SK}/Characters/gltf/Skeleton_Rogue.glb`, [...skelBase, 'Running_C', '1H_Melee_Attack_Chop', '1H_Melee_Attack_Stab'], []],
  ['brute', `${SK}/Characters/gltf/Skeleton_Warrior.glb`, [...skelBase, '2H_Melee_Attack_Chop', '2H_Melee_Attack_Spin', 'Taunt'], []],
  ['caster', `${SK}/Characters/gltf/Skeleton_Mage.glb`, [...skelBase, 'Spellcast_Shoot', 'Spellcast_Raise'], []],
  ['barbarian', `${AD}/Characters/gltf/Barbarian.glb`, villagerAnims, ['1H_Axe_Offhand','Barbarian_Round_Shield','1H_Axe','2H_Axe','Mug']],
  ['knight', `${AD}/Characters/gltf/Knight.glb`, villagerAnims, ['1H_Sword_Offhand','Badge_Shield','Rectangle_Shield','Round_Shield','Spike_Shield','1H_Sword','2H_Sword']],
  ['mage', `${AD}/Characters/gltf/Mage.glb`, villagerAnims, ['Spellbook','Spellbook_open','1H_Wand','2H_Staff']],
  ['rogue', `${AD}/Characters/gltf/Rogue.glb`, villagerAnims, ['1H_Crossbow','2H_Crossbow','Knife','Knife_Offhand','Throwable']],
];
for (const [name, src, keep, drop] of jobs) {
  const doc = await io.read(src);
  const got = new Set();
  for (const a of doc.getRoot().listAnimations()) {
    if (keep.includes(a.getName())) got.add(a.getName());
    else { for (const c of a.listChannels()) c.dispose(); for (const s of a.listSamplers()) s.dispose(); a.dispose(); }
  }
  const dropped = [];
  for (const n of doc.getRoot().listNodes()) if (drop.includes(n.getName())) { dropped.push(n.getName()); n.dispose(); }
  for (const m of doc.getRoot().listMaterials()) m.setBaseColorTexture(null);
  await doc.transform(resample(), prune({keepAttributes: true}), dedup());
  await io.write(`${out}/${name}.glb`, doc);
  console.log(name, (statSync(`${out}/${name}.glb`).size / 1024).toFixed(0), 'KB anims', got.size, '/', keep.length, keep.filter(k => !got.has(k)).join(','), 'left:', doc.getRoot().listNodes().filter(n => n.getMesh()).map(n => n.getName()).filter(n => !/Body|Head|Arm|Leg|Jaw|Eyes|Skull/.test(n)).join(' '));
}
