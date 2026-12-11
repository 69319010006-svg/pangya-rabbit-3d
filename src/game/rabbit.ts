import * as THREE from 'three';

export interface RabbitCharacter {
  group: THREE.Group;
  setPose: (pose: 'idle' | 'power' | 'swing' | 'celebrate', t?: number) => void;
}

export function createRabbitCharacter(): RabbitCharacter {
  const group = new THREE.Group();

  const furMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 });
  const pinkMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.5 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 });
  const shortsMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.7 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });

  // Torso (White Tee)
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.95, 16), shirtMat);
  torso.position.y = 1.25;
  torso.castShadow = true;
  group.add(torso);

  // Shorts (Red)
  const shorts = new THREE.Mesh(new THREE.CylinderGeometry(0.49, 0.52, 0.45, 16), shortsMat);
  shorts.position.y = 0.65;
  shorts.castShadow = true;
  group.add(shorts);

  // Fluffy Rabbit Tail
  const tail = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 12), furMat);
  tail.position.set(0, 0.7, 0.48);
  group.add(tail);

  // Legs & Cute Feet
  const legGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.55, 12);
  const legL = new THREE.Mesh(legGeo, furMat);
  legL.position.set(-0.22, 0.28, 0);
  legL.castShadow = true;
  group.add(legL);

  const legR = new THREE.Mesh(legGeo, furMat);
  legR.position.set(0.22, 0.28, 0);
  legR.castShadow = true;
  group.add(legR);

  // Head
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 2.05, 0);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.5, 20, 20), furMat);
  head.castShadow = true;
  headGroup.add(head);

  // Cute Eyes
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), eyeMat);
  eyeL.position.set(-0.18, 0.08, -0.44);
  headGroup.add(eyeL);

  const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), eyeMat);
  eyeR.position.set(0.18, 0.08, -0.44);
  headGroup.add(eyeR);

  // Pink Cheeks
  const cheekGeo = new THREE.SphereGeometry(0.09, 10, 10);
  const cheekL = new THREE.Mesh(cheekGeo, pinkMat);
  cheekL.scale.set(1.2, 0.7, 0.5);
  cheekL.position.set(-0.28, -0.05, -0.42);
  headGroup.add(cheekL);

  const cheekR = new THREE.Mesh(cheekGeo, pinkMat);
  cheekR.scale.set(1.2, 0.7, 0.5);
  cheekR.position.set(0.28, -0.05, -0.42);
  headGroup.add(cheekR);

  // Little Pink Nose
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), pinkMat);
  nose.position.set(0, -0.02, -0.5);
  headGroup.add(nose);

  // Long Rabbit Ears
  const earL = createRabbitEar(furMat, pinkMat);
  earL.position.set(-0.2, 0.45, 0);
  earL.rotation.z = 0.18;
  headGroup.add(earL);

  const earR = createRabbitEar(furMat, pinkMat);
  earR.position.set(0.2, 0.45, 0);
  earR.rotation.z = -0.18;
  headGroup.add(earR);

  group.add(headGroup);

  // Arms + Golf Club Pivot
  const clubPivot = new THREE.Group();
  clubPivot.position.set(0, 1.45, -0.2);

  const armGeo = new THREE.CylinderGeometry(0.1, 0.1, 0.7, 10);
  const armL = new THREE.Mesh(armGeo, furMat);
  armL.position.set(-0.32, -0.25, -0.2);
  armL.rotation.z = -0.35;
  armL.rotation.x = 0.4;
  clubPivot.add(armL);

  const armR = new THREE.Mesh(armGeo, furMat);
  armR.position.set(0.32, -0.25, -0.2);
  armR.rotation.z = 0.35;
  armR.rotation.x = 0.4;
  clubPivot.add(armR);

  // Golf Club
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.025, 1.5, 8),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.7, roughness: 0.2 })
  );
  shaft.position.set(0, -0.85, -0.35);
  shaft.rotation.x = 0.35;
  clubPivot.add(shaft);

  const clubHead = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.14, 0.35),
    new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8, roughness: 0.3 })
  );
  clubHead.position.set(0, -1.52, -0.62);
  clubPivot.add(clubHead);

  group.add(clubPivot);

  function setPose(pose: 'idle' | 'power' | 'swing' | 'celebrate', t = 0) {
    if (pose === 'idle') {
      group.position.y = 0;
      earL.rotation.x = Math.sin(t * 2.5) * 0.08;
      earR.rotation.x = Math.cos(t * 2.5) * 0.08;
      clubPivot.rotation.z = 0;
      clubPivot.rotation.x = 0;
    } else if (pose === 'power') {
      // Backswing
      clubPivot.rotation.z = -1.1;
      earL.rotation.x = -0.25;
      earR.rotation.x = -0.25;
    } else if (pose === 'swing') {
      // Follow-through
      clubPivot.rotation.z = 1.3;
      earL.rotation.x = 0.3;
      earR.rotation.x = 0.3;
    } else if (pose === 'celebrate') {
      group.position.y = Math.abs(Math.sin(t * 7)) * 0.6;
      earL.rotation.z = 0.3 + Math.sin(t * 10) * 0.15;
      earR.rotation.z = -0.3 - Math.sin(t * 10) * 0.15;
    }
  }

  return { group, setPose };
}

function createRabbitEar(furMat: THREE.Material, pinkMat: THREE.Material): THREE.Group {
  const ear = new THREE.Group();
  const outer = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.55, 6, 12), furMat);
  outer.position.y = 0.35;
  outer.castShadow = true;
  ear.add(outer);

  const inner = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.42, 4, 8), pinkMat);
  inner.position.set(0, 0.35, -0.07);
  ear.add(inner);
  return ear;
}
