import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addWantedHeat,
  analyzeRigBones,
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
} from './rules';
import { WeaponPickupData } from './types';

test('weapon pickup adds weapon to inventory and marks pickup collected', () => {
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
  const rifleSlot = res.inventory.find((s) => s.id === 'rifle')!;
  assert.equal(rifleSlot.owned, true);
  assert.equal(rifleSlot.mag, WEAPON_SPECS.rifle.magSize);
  assert.ok(rifleSlot.reserve > 0);
});

test('ammo consumption and reload clamp accurately', () => {
  let inv = createInitialInventory('survival');
  let pistol = inv.find((s) => s.id === 'pistol')!;
  assert.equal(canFireWeapon(pistol, false), true);
  assert.equal(canReloadWeapon(pistol, false), false); // full mag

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

  const outside = resolveCircleRectCollision(15, 0, 1.0, rect);
  assert.equal(outside.collided, false);
  assert.equal(outside.x, 15);
});

test('world bounds clamping keeps entities inside playable extent', () => {
  const clamped = clampToWorldBounds(150, -150, 1.5, 88);
  assert.equal(clamped.x, 86.5);
  assert.equal(clamped.z, -86.5);
});

test('wanted tracker escalates stars and decays after evasion', () => {
  let tracker = { heat: 0, stars: 0, evadeTimer: 0 };
  tracker = addWantedHeat(tracker, 120);
  assert.equal(tracker.stars, 2);
  assert.equal(computeWantedStars(400), 5);

  // Still detected -> no decay
  tracker = updateWantedTracker(tracker, 6, true);
  assert.equal(tracker.heat, 120);

  // Evading for 4s -> still waiting
  tracker = updateWantedTracker(tracker, 4, false);
  assert.equal(tracker.heat, 120);

  // Evading past 5s -> decays
  tracker = updateWantedTracker(tracker, 3, false);
  assert.ok(tracker.heat < 120);
});

test('battle modes initialize distinct objectives and survival wave scales', () => {
  const mission = createInitialMissionState('mission_battle');
  assert.equal(mission.steps.length, 4);
  assert.equal(mission.steps[0].kind, 'interact');

  assert.equal(computeSurvivalWaveEnemyCount(1), 5);
  assert.equal(computeSurvivalWaveEnemyCount(4), 11);
});

test('FBX rig analyzer detects rigged vs unrigged models accurately', () => {
  const unrigged = analyzeRigBones(2, 0, [], 0);
  assert.equal(unrigged.compatible, false);
  assert.match(unrigged.statusMessage, /Unrigged/i);

  const rigged = analyzeRigBones(
    1,
    1,
    ['mixamorigHips', 'mixamorigSpine', 'mixamorigHead', 'mixamorigLeftArm', 'mixamorigRightHand'],
    1,
  );
  assert.equal(rigged.compatible, true);
  assert.equal(rigged.boneCount, 5);
});
