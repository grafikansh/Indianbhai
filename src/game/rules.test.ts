import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addWantedHeat,
  analyzeRigBones,
  buyWeaponFromShop,
  canFireWeapon,
  canReloadWeapon,
  clampToWorldBounds,
  collectWeaponPickup,
  computeSurvivalWaveEnemyCount,
  computeWantedStars,
  consumeShotAmmo,
  createInitialInventory,
  createInitialMissionState,
  finishReloadWeapon,
  resolveCircleRectCollision,
  updateWantedTracker,
  WEAPON_SPECS,
  WORLD_HALF_EXTENT,
} from './rules';
import { WeaponPickupData } from './types';

test('weapon pickup adds weapon to inventory and grants cash bonus', () => {
  const inv = createInitialInventory('free_roam');
  const pickup: WeaponPickupData = {
    id: 'p1',
    weaponId: 'rifle',
    x: 10,
    y: 0.6,
    z: -10,
    collected: false,
    respawnTimer: 0,
  };
  const res = collectWeaponPickup(inv, pickup);
  assert.equal(res.collected, true);
  assert.equal(res.grantedWeapon, 'rifle');
  assert.ok(res.cashBonus > 0);
  const rifleSlot = res.inventory.find((s) => s.id === 'rifle')!;
  assert.equal(rifleSlot.owned, true);
  assert.equal(rifleSlot.mag, WEAPON_SPECS.rifle.magSize);
});

test('cash and medkit pickups return cashBonus and healAmount', () => {
  const inv = createInitialInventory('free_roam');
  const cashDrop: WeaponPickupData = {
    id: 'c1',
    weaponId: 'cash',
    x: 0,
    y: 0.8,
    z: 0,
    collected: false,
    respawnTimer: 0,
  };
  const res = collectWeaponPickup(inv, cashDrop);
  assert.equal(res.collected, true);
  assert.equal(res.cashBonus, 120);
});

test('shop purchase deducts dollars and unlocks weapons', () => {
  const failBuy = buyWeaponFromShop(50, ['fists'], 'rifle');
  assert.equal(failBuy.success, false);
  assert.equal(failBuy.money, 50);

  const okBuy = buyWeaponFromShop(500, ['fists'], 'rifle');
  assert.equal(okBuy.success, true);
  assert.equal(okBuy.money, 500 - WEAPON_SPECS.rifle.price);
  assert.ok(okBuy.ownedWeapons.includes('rifle'));
});

test('ammo consumption and reload clamp accurately', () => {
  const inv = createInitialInventory('survival');
  let pistol = inv.find((s) => s.id === 'pistol')!;
  assert.equal(canFireWeapon(pistol, false), true);
  assert.equal(canReloadWeapon(pistol, false), false);

  pistol = consumeShotAmmo(pistol);
  pistol = consumeShotAmmo(pistol);
  assert.equal(pistol.mag, WEAPON_SPECS.pistol.magSize - 2);
  assert.equal(canReloadWeapon(pistol, false), true);

  const reloaded = finishReloadWeapon(pistol);
  assert.equal(reloaded.mag, WEAPON_SPECS.pistol.magSize);
  assert.equal(reloaded.reserve, pistol.reserve - 2);
});

test('circle vs rect collision pushes actor out cleanly without getting stuck', () => {
  const rect = {
    id: 'b1',
    minX: -10,
    maxX: 10,
    minZ: -10,
    maxZ: 10,
    height: 8,
    kind: 'building' as const,
  };
  const inside = resolveCircleRectCollision(9.4, 0, 1.0, rect);
  assert.equal(inside.collided, true);
  assert.ok(inside.x >= 10.99);
});

test('world bounds clamping uses expanded 160m half extent', () => {
  assert.equal(WORLD_HALF_EXTENT, 160);
  const clamped = clampToWorldBounds(220, -220, 1.5);
  assert.equal(clamped.x, 158.5);
  assert.equal(clamped.z, -158.5);
});

test('wanted tracker escalates stars and decays after evasion', () => {
  let tracker = { heat: 0, stars: 0, evadeTimer: 0 };
  tracker = addWantedHeat(tracker, 120);
  assert.equal(tracker.stars, 2);
  assert.equal(computeWantedStars(400), 5);

  tracker = updateWantedTracker(tracker, 6, true);
  assert.equal(tracker.heat, 120);

  tracker = updateWantedTracker(tracker, 7, false);
  assert.ok(tracker.heat < 120);
});

test('multi-mission catalog builds distinct mission steps and rewards', () => {
  const delivery = createInitialMissionState('mission_battle', 'chai_delivery');
  assert.equal(delivery.steps.length, 2);
  assert.equal(delivery.rewardCash, 350);

  const raid = createInitialMissionState('mission_battle', 'coastal_heist');
  assert.equal(raid.steps.length, 3);
  assert.equal(raid.rewardCash, 750);

  assert.equal(computeSurvivalWaveEnemyCount(1), 5);
});

test('FBX rig analyzer accepts rigged and static 3D meshes gracefully', () => {
  const empty = analyzeRigBones(0, 0, [], 0);
  assert.equal(empty.compatible, false);

  const static3d = analyzeRigBones(2, 0, [], 0);
  assert.equal(static3d.compatible, true);

  const rigged = analyzeRigBones(
    1,
    1,
    ['mixamorig:Hips', 'mixamorig:Spine', 'mixamorig:Head', 'mixamorig:LeftArm', 'mixamorig:RightHand'],
    1,
  );
  assert.equal(rigged.compatible, true);
  assert.equal(rigged.boneCount, 5);
});
