import * as THREE from 'three';
import { SLEDS } from '../../config/catalog';
import type { SledDefinition } from '../../types/game';

export interface PandaRig {
  root: THREE.Group;
  sledGroup: THREE.Group;
  pandaGroup: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftEar: THREE.Mesh;
  rightEar: THREE.Mesh;
  scarfGroup: THREE.Group;
  scarfTail: THREE.Mesh;
  gogglesGroup: THREE.Group;
  crownGroup: THREE.Group;
  propellerMesh: THREE.Group | null;
  jetFlames: THREE.Mesh[];
  shieldBubble: THREE.Mesh;
  magnetRing: THREE.Mesh;
  multiplierHalo: THREE.Mesh;
  contactShadow: THREE.Mesh;
  setSled: (sledId: string) => void;
  setCosmetic: (cosmeticId: string) => void;
  updateAnimation: (params: {
    time: number;
    dt: number;
    laneLean: number;
    isJumping: boolean;
    isSliding: boolean;
    airFlipProgress: number;
    speedRatio: number;
    shieldActive: boolean;
    magnetActive: boolean;
    multiplierActive: boolean;
    groundY: number;
    pandaY: number;
  }) => void;
  dispose: () => void;
}

export function createPandaRig(shadowTexture: THREE.Texture, isSoftwareGl: boolean): PandaRig {
  const root = new THREE.Group();
  const sledGroup = new THREE.Group();
  const pandaGroup = new THREE.Group();
  root.add(sledGroup);
  root.add(pandaGroup);

  // Materials
  const whiteFurMat = new THREE.MeshStandardMaterial({
    color: 0xfafaf9,
    roughness: 0.84,
    metalness: 0.02,
  });
  const blackFurMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.72,
    metalness: 0.04,
  });
  const blushMat = new THREE.MeshStandardMaterial({
    color: 0xfda4af,
    roughness: 0.7,
  });
  const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const scarfMat = new THREE.MeshStandardMaterial({
    color: 0xe11d48,
    roughness: 0.75,
    metalness: 0.05,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.25,
    metalness: 0.85,
  });
  const goggleFrameMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.35,
    metalness: 0.5,
  });
  const goggleLensMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.15,
    metalness: 0.65,
    emissive: 0x78350f,
    emissiveIntensity: 0.25,
  });

  // --- Panda Primary Body (sitting / crouching on sled facing -Z) ---
  const torsoGeo = new THREE.SphereGeometry(0.52, 20, 16);
  torsoGeo.scale(1.05, 0.96, 1.0);
  const torso = new THREE.Mesh(torsoGeo, whiteFurMat);
  torso.position.set(0, 0.54, 0);
  torso.castShadow = !isSoftwareGl;
  pandaGroup.add(torso);

  // Iconic black shoulder saddle across upper back & chest
  const saddleGeo = new THREE.TorusGeometry(0.41, 0.14, 12, 24);
  saddleGeo.rotateX(Math.PI / 2);
  saddleGeo.scale(1.05, 1.0, 0.96);
  const saddle = new THREE.Mesh(saddleGeo, blackFurMat);
  saddle.position.set(0, 0.76, 0.02);
  saddle.castShadow = !isSoftwareGl;
  pandaGroup.add(saddle);

  // Cute round black tail nub facing the chase camera (+Z)
  const tailGeo = new THREE.SphereGeometry(0.14, 12, 10);
  const tail = new THREE.Mesh(tailGeo, blackFurMat);
  tail.position.set(0, 0.36, 0.48);
  pandaGroup.add(tail);

  // Stubby hind paws tucked forward-sides on sled
  const footGeo = new THREE.SphereGeometry(0.19, 12, 10);
  footGeo.scale(0.95, 0.75, 1.25);
  const leftFoot = new THREE.Mesh(footGeo, blackFurMat);
  leftFoot.position.set(-0.34, 0.22, -0.26);
  const rightFoot = new THREE.Mesh(footGeo, blackFurMat);
  rightFoot.position.set(0.34, 0.22, -0.26);
  pandaGroup.add(leftFoot, rightFoot);

  // Arms (pivoted at shoulders for lively balance flaps)
  const armGeo = new THREE.CapsuleGeometry(0.14, 0.28, 6, 10);
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.46, 0.72, -0.02);
  const leftArmMesh = new THREE.Mesh(armGeo, blackFurMat);
  leftArmMesh.position.set(-0.14, -0.14, -0.06);
  leftArmMesh.rotation.z = -0.65;
  leftArmMesh.castShadow = !isSoftwareGl;
  leftArm.add(leftArmMesh);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.46, 0.72, -0.02);
  const rightArmMesh = new THREE.Mesh(armGeo, blackFurMat);
  rightArmMesh.position.set(0.14, -0.14, -0.06);
  rightArmMesh.rotation.z = 0.65;
  rightArmMesh.castShadow = !isSoftwareGl;
  rightArm.add(rightArmMesh);
  pandaGroup.add(leftArm, rightArm);

  // --- Panda Head Group ---
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.16, -0.04);
  pandaGroup.add(headGroup);

  const headGeo = new THREE.SphereGeometry(0.42, 22, 18);
  headGeo.scale(1.08, 0.96, 1.0);
  const headMesh = new THREE.Mesh(headGeo, whiteFurMat);
  headMesh.castShadow = !isSoftwareGl;
  headGroup.add(headMesh);

  // Iconic Black Ears (very clear from behind!)
  const earGeo = new THREE.SphereGeometry(0.16, 14, 12);
  earGeo.scale(1.0, 1.0, 0.68);
  const leftEar = new THREE.Mesh(earGeo, blackFurMat);
  leftEar.position.set(-0.34, 0.34, 0.02);
  leftEar.rotation.z = 0.45;
  leftEar.castShadow = !isSoftwareGl;
  const rightEar = new THREE.Mesh(earGeo, blackFurMat);
  rightEar.position.set(0.34, 0.34, 0.02);
  rightEar.rotation.z = -0.45;
  rightEar.castShadow = !isSoftwareGl;
  headGroup.add(leftEar, rightEar);

  // Cute Face (facing -Z forward, visible in menu orbit & jumps)
  const patchGeo = new THREE.SphereGeometry(0.11, 10, 10);
  patchGeo.scale(1.1, 1.35, 0.55);
  const leftPatch = new THREE.Mesh(patchGeo, blackFurMat);
  leftPatch.position.set(-0.16, 0.03, -0.37);
  leftPatch.rotation.z = 0.25;
  const rightPatch = new THREE.Mesh(patchGeo, blackFurMat);
  rightPatch.position.set(0.16, 0.03, -0.37);
  rightPatch.rotation.z = -0.25;
  headGroup.add(leftPatch, rightPatch);

  const eyeSparkGeo = new THREE.SphereGeometry(0.034, 8, 8);
  const leftSpark = new THREE.Mesh(eyeSparkGeo, eyeWhiteMat);
  leftSpark.position.set(-0.145, 0.06, -0.42);
  const rightSpark = new THREE.Mesh(eyeSparkGeo, eyeWhiteMat);
  rightSpark.position.set(0.145, 0.06, -0.42);
  headGroup.add(leftSpark, rightSpark);

  const noseGeo = new THREE.SphereGeometry(0.065, 10, 8);
  noseGeo.scale(1.3, 0.85, 0.8);
  const nose = new THREE.Mesh(noseGeo, blackFurMat);
  nose.position.set(0, -0.05, -0.42);
  headGroup.add(nose);

  const cheekGeo = new THREE.SphereGeometry(0.06, 8, 8);
  cheekGeo.scale(1.2, 0.75, 0.5);
  const leftCheek = new THREE.Mesh(cheekGeo, blushMat);
  leftCheek.position.set(-0.26, -0.07, -0.34);
  const rightCheek = new THREE.Mesh(cheekGeo, blushMat);
  rightCheek.position.set(0.26, -0.07, -0.34);
  headGroup.add(leftCheek, rightCheek);

  // --- Unlockable Cosmetics ---
  // 1. Crimson Scarf
  const scarfGroup = new THREE.Group();
  const scarfCollar = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.08, 10, 20), scarfMat);
  scarfCollar.rotation.x = Math.PI / 2;
  scarfCollar.position.set(0, 0.88, -0.02);
  const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.56), scarfMat);
  scarfTail.position.set(0.12, 0.86, 0.34);
  scarfGroup.add(scarfCollar, scarfTail);
  scarfGroup.visible = false;
  pandaGroup.add(scarfGroup);

  // 2. Alpine Goggles (on head)
  const gogglesGroup = new THREE.Group();
  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.04, 8, 24), goggleFrameMat);
  strap.rotation.x = Math.PI / 2;
  strap.position.set(0, 0.14, 0.0);
  const lensVisor = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.15, 0.12), goggleLensMat);
  lensVisor.position.set(0, 0.15, -0.39);
  gogglesGroup.add(strap, lensVisor);
  gogglesGroup.visible = false;
  headGroup.add(gogglesGroup);

  // 3. Glacier Crown
  const crownGroup = new THREE.Group();
  const crownBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.16, 0.12, 8), goldMat);
  crownGroup.add(crownBase);
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.12, 4), goldMat);
    spike.position.set(Math.cos(angle) * 0.14, 0.1, Math.sin(angle) * 0.14);
    crownGroup.add(spike);
  }
  crownGroup.position.set(0, 0.43, 0);
  crownGroup.visible = false;
  headGroup.add(crownGroup);

  // --- Power-Up Visual Auras ---
  const shieldBubble = new THREE.Mesh(
    new THREE.SphereGeometry(1.12, 24, 18),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.32,
      roughness: 0.1,
      metalness: 0.1,
      depthWrite: false,
    })
  );
  shieldBubble.position.set(0, 0.72, 0);
  shieldBubble.visible = false;
  root.add(shieldBubble);

  const magnetRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.95, 0.045, 10, 32),
    new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xe11d48,
      emissiveIntensity: 0.75,
      roughness: 0.3,
    })
  );
  magnetRing.rotation.x = Math.PI / 2;
  magnetRing.position.set(0, 0.25, 0);
  magnetRing.visible = false;
  root.add(magnetRing);

  const multiplierHalo = new THREE.Mesh(
    new THREE.TorusGeometry(0.55, 0.04, 10, 28),
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xeab308,
      emissiveIntensity: 0.9,
      roughness: 0.2,
    })
  );
  multiplierHalo.rotation.x = Math.PI / 2;
  multiplierHalo.position.set(0, 1.72, -0.04);
  multiplierHalo.visible = false;
  root.add(multiplierHalo);

  // --- Contact Shadow (grounded at track surface) ---
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.1, 2.3),
    new THREE.MeshBasicMaterial({
      map: shadowTexture,
      transparent: true,
      depthWrite: false,
      opacity: 0.45,
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(0, 0.02, 0);
  root.add(contactShadow);

  // --- Sled Builder ---
  let propellerMesh: THREE.Group | null = null;
  let jetFlames: THREE.Mesh[] = [];

  const clearSled = () => {
    while (sledGroup.children.length > 0) {
      const child = sledGroup.children[0];
      sledGroup.remove(child);
      child.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material.dispose();
        }
      });
    }
    propellerMesh = null;
    jetFlames = [];
  };

  const buildSled = (def: SledDefinition) => {
    clearSled();
    const hullMat = new THREE.MeshStandardMaterial({
      color: def.primaryColor,
      roughness: 0.28,
      metalness: 0.22,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: def.accentColor,
      roughness: 0.42,
      metalness: 0.4,
    });

    if (def.style === 'disc') {
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.72, 0.14, 24), hullMat);
      disc.position.y = 0.09;
      disc.castShadow = !isSoftwareGl;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.055, 10, 28), trimMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.13;
      sledGroup.add(disc, rim);
    } else if (def.style === 'surf') {
      const boardGeo = new THREE.CapsuleGeometry(0.54, 1.1, 8, 16);
      boardGeo.rotateX(Math.PI / 2);
      boardGeo.scale(1.18, 0.2, 1.0);
      const board = new THREE.Mesh(boardGeo, hullMat);
      board.position.y = 0.1;
      board.castShadow = !isSoftwareGl;
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 1.5), trimMat);
      stripe.position.y = 0.19;
      sledGroup.add(board, stripe);
    } else if (def.style === 'propeller') {
      const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.7, 0.16, 22), hullMat);
      hull.position.y = 0.1;
      hull.castShadow = !isSoftwareGl;
      const wingGeo = new THREE.BoxGeometry(2.1, 0.08, 0.5);
      const wings = new THREE.Mesh(wingGeo, hullMat);
      wings.position.set(0, 0.16, 0.05);
      const podGeo = new THREE.CapsuleGeometry(0.14, 0.35, 6, 10);
      podGeo.rotateX(Math.PI / 2);
      const leftPod = new THREE.Mesh(podGeo, trimMat);
      leftPod.position.set(-1.02, 0.2, 0.05);
      const rightPod = new THREE.Mesh(podGeo, trimMat);
      rightPod.position.set(1.02, 0.2, 0.05);

      propellerMesh = new THREE.Group();
      propellerMesh.position.set(0, 0.22, 0.85);
      const hub = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 10), trimMat);
      const blade1 = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.08, 0.03), trimMat);
      const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.65, 0.03), trimMat);
      propellerMesh.add(hub, blade1, blade2);
      sledGroup.add(hull, wings, leftPod, rightPod, propellerMesh);
    } else {
      // twin_jet
      const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.68, 0.16, 24), hullMat);
      hull.position.y = 0.1;
      hull.castShadow = !isSoftwareGl;
      const wing = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.08, 0.56), trimMat);
      wing.position.set(0, 0.15, 0.08);
      sledGroup.add(hull, wing);

      const flameMat = new THREE.MeshBasicMaterial({
        color: 0xf97316,
        transparent: true,
        opacity: 0.85,
      });
      [-0.86, 0.86].forEach((xOffset) => {
        const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.58, 12), trimMat);
        pod.rotation.x = Math.PI / 2;
        pod.position.set(xOffset, 0.2, 0.16);
        const flame = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.72, 10), flameMat);
        flame.rotation.x = Math.PI / 2;
        flame.position.set(xOffset, 0.2, 0.76);
        sledGroup.add(pod, flame);
        jetFlames.push(flame);
      });
    }
  };

  buildSled(SLEDS[0]);

  const setSled = (sledId: string) => {
    const def = SLEDS.find((s) => s.id === sledId) ?? SLEDS[0];
    buildSled(def);
  };

  const setCosmetic = (cosmeticId: string) => {
    scarfGroup.visible = cosmeticId === 'cosmetic_scarf';
    gogglesGroup.visible = cosmeticId === 'cosmetic_goggles';
    crownGroup.visible = cosmeticId === 'cosmetic_crown';
  };

  const updateAnimation: PandaRig['updateAnimation'] = ({
    time,
    dt,
    laneLean,
    isJumping,
    isSliding,
    airFlipProgress,
    speedRatio,
    shieldActive,
    magnetActive,
    multiplierActive,
    groundY,
    pandaY,
  }) => {
    // Tilt sled & panda smoothly when changing lanes
    root.rotation.z = THREE.MathUtils.damp(root.rotation.z, -laneLean * 0.42, 12, dt);
    root.rotation.y = THREE.MathUtils.damp(root.rotation.y, -laneLean * 0.16, 12, dt);

    // Slide squash vs normal posture
    const targetScaleY = isSliding ? 0.56 : 1.0;
    const targetScaleXZ = isSliding ? 1.14 : 1.0;
    pandaGroup.scale.y = THREE.MathUtils.damp(pandaGroup.scale.y, targetScaleY, 16, dt);
    pandaGroup.scale.x = THREE.MathUtils.damp(pandaGroup.scale.x, targetScaleXZ, 16, dt);
    pandaGroup.scale.z = THREE.MathUtils.damp(pandaGroup.scale.z, targetScaleXZ, 16, dt);

    // Pitch on jump / ramp flip / slide lean forward
    const targetPitch = isSliding
      ? -0.35
      : airFlipProgress > 0
      ? -airFlipProgress * Math.PI * 2
      : isJumping
      ? 0.14
      : Math.sin(time * 8) * 0.025;
    if (airFlipProgress > 0) {
      pandaGroup.rotation.x = targetPitch;
    } else {
      pandaGroup.rotation.x = THREE.MathUtils.damp(pandaGroup.rotation.x, targetPitch, 14, dt);
    }

    // Lively arm flaps & ear bounce
    const flap = isJumping ? Math.sin(time * 16) * 0.45 + 0.55 : Math.sin(time * 7 * (0.7 + speedRatio)) * 0.12;
    leftArm.rotation.z = flap;
    rightArm.rotation.z = -flap;
    leftEar.rotation.x = Math.sin(time * 10) * 0.08;
    rightEar.rotation.x = -Math.sin(time * 10) * 0.08;
    headGroup.rotation.z = Math.sin(time * 4.5) * 0.04;

    if (scarfGroup.visible) {
      scarfTail.rotation.y = Math.sin(time * 14) * 0.25;
      scarfTail.rotation.x = Math.cos(time * 12) * 0.12;
    }

    if (propellerMesh) {
      propellerMesh.rotation.z += dt * (18 + speedRatio * 14);
    }
    for (let i = 0; i < jetFlames.length; i++) {
      const f = jetFlames[i];
      const pulse = 0.85 + Math.sin(time * 32 + i) * 0.25;
      f.scale.set(1, pulse * (0.85 + speedRatio * 0.5), 1);
    }

    // Power-up visuals
    shieldBubble.visible = shieldActive;
    if (shieldActive) {
      shieldBubble.rotation.y += dt * 1.4;
      const s = 1 + Math.sin(time * 6) * 0.035;
      shieldBubble.scale.setScalar(s);
    }

    magnetRing.visible = magnetActive;
    if (magnetActive) {
      magnetRing.rotation.z -= dt * 3.2;
      const s = 1 + Math.sin(time * 8) * 0.08;
      magnetRing.scale.setScalar(s);
    }

    multiplierHalo.visible = multiplierActive;
    if (multiplierActive) {
      multiplierHalo.position.y = 1.72 + Math.sin(time * 5) * 0.06;
      multiplierHalo.rotation.z += dt * 2.5;
    }

    // Grounded contact shadow follows ground below jump height
    const heightAboveGround = Math.max(0, pandaY - groundY);
    contactShadow.position.y = -heightAboveGround + 0.03;
    const shadowScale = Math.max(0.42, 1 - heightAboveGround * 0.11);
    contactShadow.scale.setScalar(shadowScale);
    (contactShadow.material as THREE.MeshBasicMaterial).opacity = Math.max(0.12, 0.45 - heightAboveGround * 0.06);
  };

  const dispose = () => {
    clearSled();
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
        else m.material.dispose();
      }
    });
  };

  return {
    root,
    sledGroup,
    pandaGroup,
    headGroup,
    leftArm,
    rightArm,
    leftEar,
    rightEar,
    scarfGroup,
    scarfTail,
    gogglesGroup,
    crownGroup,
    propellerMesh,
    jetFlames,
    shieldBubble,
    magnetRing,
    multiplierHalo,
    contactShadow,
    setSled,
    setCosmetic,
    updateAnimation,
    dispose,
  };
}
