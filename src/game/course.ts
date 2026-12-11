import * as THREE from 'three';
import { SurfaceType } from './types';

export const TEE_POS = new THREE.Vector3(0, 0, 0);
export const HOLE_POS = new THREE.Vector3(0, 0, -230);
export const HOLE_RADIUS = 0.65;

export interface CourseScene {
  group: THREE.Group;
  getSurfaceAt: (x: number, z: number) => SurfaceType;
  getHeightAt: (x: number, z: number) => number;
  update: (time: number) => void;
}

export function createCourse(): CourseScene {
  const group = new THREE.Group();

  // 1. Ocean Water surrounding the island
  const waterGeo = new THREE.PlaneGeometry(1600, 1600);
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    roughness: 0.25,
    metalness: 0.1,
  });
  const water = new THREE.Mesh(waterGeo, waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.y = -1.2;
  group.add(water);

  // 2. Island Base (Rough / Grass)
  const islandGeo = new THREE.PlaneGeometry(180, 340, 32, 32);
  const islandMat = new THREE.MeshStandardMaterial({
    color: 0x16a34a,
    roughness: 0.9,
  });
  const island = new THREE.Mesh(islandGeo, islandMat);
  island.rotation.x = -Math.PI / 2;
  island.position.set(0, -0.05, -120);
  island.receiveShadow = true;
  group.add(island);

  // 3. Fairway with Pangya-style alternating green stripes
  const fairwayGroup = new THREE.Group();
  const stripeCount = 24;
  const stripeLen = 10;
  for (let i = 0; i < stripeCount; i++) {
    const isLight = i % 2 === 0;
    const stripeGeo = new THREE.PlaneGeometry(34, stripeLen);
    const stripeMat = new THREE.MeshStandardMaterial({
      color: isLight ? 0x22c55e : 0x16a34a,
      roughness: 0.85,
    });
    const stripe = new THREE.Mesh(stripeGeo, stripeMat);
    stripe.rotation.x = -Math.PI / 2;
    stripe.position.set(0, 0.01, -15 - i * stripeLen);
    stripe.receiveShadow = true;
    fairwayGroup.add(stripe);
  }
  group.add(fairwayGroup);

  // 4. Tee-off Circle (Blue & Yellow Pangya ring)
  const teeRingOuter = new THREE.Mesh(
    new THREE.RingGeometry(4.2, 5.0, 48),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })
  );
  teeRingOuter.rotation.x = -Math.PI / 2;
  teeRingOuter.position.set(0, 0.03, 0);
  group.add(teeRingOuter);

  const teeInner = new THREE.Mesh(
    new THREE.CircleGeometry(4.2, 48),
    new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.7 })
  );
  teeInner.rotation.x = -Math.PI / 2;
  teeInner.position.set(0, 0.025, 0);
  teeInner.receiveShadow = true;
  group.add(teeInner);

  // 5. Dirt Path on the left (like in the screenshot)
  const pathGeo = new THREE.PlaneGeometry(4.5, 220);
  const pathMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.95 });
  const dirtPath = new THREE.Mesh(pathGeo, pathMat);
  dirtPath.rotation.x = -Math.PI / 2;
  dirtPath.rotation.z = 0.08;
  dirtPath.position.set(-22, 0.02, -100);
  dirtPath.receiveShadow = true;
  group.add(dirtPath);

  // 6. Putting Green
  const greenGeo = new THREE.CircleGeometry(18, 48);
  const greenMat = new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.7 });
  const green = new THREE.Mesh(greenGeo, greenMat);
  green.rotation.x = -Math.PI / 2;
  green.position.set(HOLE_POS.x, 0.03, HOLE_POS.z);
  green.receiveShadow = true;
  group.add(green);

  // 7. Sand Bunker near the green
  const bunkerGeo = new THREE.CircleGeometry(7.5, 32);
  const bunkerMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 1.0 });
  const bunker = new THREE.Mesh(bunkerGeo, bunkerMat);
  bunker.rotation.x = -Math.PI / 2;
  bunker.scale.set(1.3, 0.8, 1);
  bunker.position.set(16, 0.025, -218);
  bunker.receiveShadow = true;
  group.add(bunker);

  // 8. Golf Cup & Tall Flagpole
  const cup = new THREE.Mesh(
    new THREE.CircleGeometry(HOLE_RADIUS, 24),
    new THREE.MeshBasicMaterial({ color: 0x111827 })
  );
  cup.rotation.x = -Math.PI / 2;
  cup.position.set(HOLE_POS.x, 0.04, HOLE_POS.z);
  group.add(cup);

  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.12, 16, 12),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc })
  );
  pole.position.set(HOLE_POS.x, 8, HOLE_POS.z);
  pole.castShadow = true;
  group.add(pole);

  const flag = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 1.8, 0.1),
    new THREE.MeshStandardMaterial({ color: 0xef4444 })
  );
  flag.position.set(HOLE_POS.x + 1.6, 14.8, HOLE_POS.z);
  group.add(flag);

  // 9. Giant Red-Orange Spotted Mushrooms on the Right (Signature Pangya prop!)
  const mushroomSpots = [
    { x: 14, z: -12, scale: 1.3 },
    { x: 19, z: -18, scale: 1.7 },
    { x: 11, z: -22, scale: 1.0 },
    { x: 22, z: -28, scale: 1.4 },
    { x: 16, z: -34, scale: 0.9 },
  ];
  mushroomSpots.forEach((m) => {
    group.add(createGiantMushroom(m.x, m.z, m.scale));
  });

  // 10. Cute Cat-Bag Mascot on the right of Tee-off (like in screenshot)
  const catBag = createCatBagMascot();
  catBag.position.set(8.5, 0, -6);
  catBag.rotation.y = -0.35;
  group.add(catBag);

  // 11. Big Green Trees on the Left
  const treeSpots = [
    { x: -16, z: -12, scale: 1.4 },
    { x: -24, z: -24, scale: 1.8 },
    { x: -18, z: -42, scale: 1.3 },
    { x: -28, z: -70, scale: 1.6 },
    { x: -25, z: -120, scale: 1.5 },
  ];
  treeSpots.forEach((t) => {
    group.add(createTree(t.x, t.z, t.scale));
  });

  // 12. Lighthouse in the distance (right of green)
  const lighthouse = createLighthouse();
  lighthouse.position.set(28, 0, -245);
  group.add(lighthouse);

  // 13. Palm Trees near the green & lighthouse
  const palmSpots = [
    { x: -22, z: -215 },
    { x: -27, z: -228 },
    { x: 24, z: -235 },
    { x: 34, z: -240 },
  ];
  palmSpots.forEach((p) => {
    group.add(createPalmTree(p.x, p.z));
  });

  // 14. Fluffy Clouds in the Sky
  const clouds: THREE.Group[] = [];
  for (let i = 0; i < 10; i++) {
    const cloud = createCloud();
    cloud.position.set(
      (Math.random() - 0.5) * 260,
      45 + Math.random() * 25,
      -50 - Math.random() * 260
    );
    clouds.push(cloud);
    group.add(cloud);
  }

  function getSurfaceAt(x: number, z: number): SurfaceType {
    // Check water bounds
    if (Math.abs(x) > 88 || z > 45 || z < -285) {
      return 'water';
    }
    // Check tee
    if (Math.hypot(x - TEE_POS.x, z - TEE_POS.z) <= 5.0) {
      return 'tee';
    }
    // Check green
    if (Math.hypot(x - HOLE_POS.x, z - HOLE_POS.z) <= 18) {
      return 'green';
    }
    // Check bunker
    const bx = (x - 16) / (7.5 * 1.3);
    const bz = (z - -218) / (7.5 * 0.8);
    if (bx * bx + bz * bz <= 1) {
      return 'bunker';
    }
    // Check fairway
    if (Math.abs(x) <= 17 && z <= -10 && z >= -255) {
      return 'fairway';
    }
    return 'rough';
  }

  function getHeightAt(_x: number, _z: number): number {
    return 0;
  }

  function update(time: number) {
    clouds.forEach((c, idx) => {
      c.position.x += Math.sin(time * 0.1 + idx) * 0.01;
    });
    // Gentle flag wave
    flag.rotation.y = Math.sin(time * 4) * 0.15;
  }

  return { group, getSurfaceAt, getHeightAt, update };
}

function createGiantMushroom(x: number, z: number, scale: number): THREE.Group {
  const g = new THREE.Group();
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.4 * scale, 0.55 * scale, 5.5 * scale, 12),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.8 })
  );
  stem.position.y = 2.75 * scale;
  stem.castShadow = true;
  g.add(stem);

  const cap = new THREE.Mesh(
    new THREE.ConeGeometry(2.6 * scale, 1.5 * scale, 16),
    new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.6 })
  );
  cap.position.y = 5.6 * scale;
  cap.castShadow = true;
  g.add(cap);

  // Yellow spots
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2;
    const spot = new THREE.Mesh(
      new THREE.SphereGeometry(0.35 * scale, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xfde047 })
    );
    spot.position.set(
      Math.cos(angle) * 1.2 * scale,
      5.5 * scale,
      Math.sin(angle) * 1.2 * scale
    );
    g.add(spot);
  }

  g.position.set(x, 0, z);
  return g;
}

function createCatBagMascot(): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 2.4, 1.4),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.7 })
  );
  body.position.y = 1.2;
  body.castShadow = true;
  g.add(body);

  // Cat ears
  const earGeo = new THREE.ConeGeometry(0.45, 0.8, 4);
  const earMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7 });
  const earL = new THREE.Mesh(earGeo, earMat);
  earL.position.set(-0.65, 2.7, 0);
  earL.rotation.y = Math.PI / 4;
  g.add(earL);

  const earR = new THREE.Mesh(earGeo, earMat);
  earR.position.set(0.65, 2.7, 0);
  earR.rotation.y = Math.PI / 4;
  g.add(earR);

  // Eyes
  const eyeGeo = new THREE.SphereGeometry(0.14, 8, 8);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1e293b });
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(-0.45, 1.5, 0.71);
  g.add(eyeL);

  const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
  eyeR.position.set(0.45, 1.5, 0.71);
  g.add(eyeR);

  return g;
}

function createTree(x: number, z: number, scale: number): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.6 * scale, 0.9 * scale, 4 * scale, 10),
    new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 })
  );
  trunk.position.y = 2 * scale;
  trunk.castShadow = true;
  g.add(trunk);

  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.8 });
  const f1 = new THREE.Mesh(new THREE.SphereGeometry(2.8 * scale, 12, 12), foliageMat);
  f1.position.y = 5.2 * scale;
  f1.castShadow = true;
  g.add(f1);

  const f2 = new THREE.Mesh(new THREE.SphereGeometry(2.1 * scale, 12, 12), foliageMat);
  f2.position.set(1.4 * scale, 4.4 * scale, 0.8 * scale);
  g.add(f2);

  g.position.set(x, 0, z);
  return g;
}

function createLighthouse(): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(2.0, 3.2, 16, 16),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 })
  );
  base.position.y = 8;
  g.add(base);

  const top = new THREE.Mesh(
    new THREE.CylinderGeometry(2.2, 2.2, 2.5, 16),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xfef08a, emissiveIntensity: 0.4 })
  );
  top.position.y = 17;
  g.add(top);

  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(2.6, 2.5, 16),
    new THREE.MeshStandardMaterial({ color: 0xdc2626 })
  );
  roof.position.y = 19.5;
  g.add(roof);

  return g;
}

function createPalmTree(x: number, z: number): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.5, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0x92400e })
  );
  trunk.position.y = 4;
  g.add(trunk);

  const leafMat = new THREE.MeshStandardMaterial({ color: 0x22c55e });
  for (let i = 0; i < 5; i++) {
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.8, 3.5, 6), leafMat);
    leaf.position.y = 8;
    leaf.rotation.z = Math.PI / 3;
    leaf.rotation.y = (i / 5) * Math.PI * 2;
    g.add(leaf);
  }
  g.position.set(x, 0, z);
  return g;
}

function createCloud(): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 });
  const s1 = new THREE.Mesh(new THREE.SphereGeometry(5, 10, 10), mat);
  const s2 = new THREE.Mesh(new THREE.SphereGeometry(4, 10, 10), mat);
  s2.position.set(4.5, -0.5, 0);
  const s3 = new THREE.Mesh(new THREE.SphereGeometry(3.8, 10, 10), mat);
  s3.position.set(-4.2, -0.8, 0);
  g.add(s1, s2, s3);
  return g;
}
