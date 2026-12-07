import * as THREE from 'three';
import { STAGE_LENGTH_METERS, WORLDS } from '../../config/catalog';
import type { PowerUpType, WorldId } from '../../types/game';
import type { ProceduralTextureSet } from '../textures';

export const LANE_WIDTH = 2.9;
export const LANE_X = [-LANE_WIDTH, 0, LANE_WIDTH] as const;
export const SEGMENT_LEN = 24;
export const POOL_SEGMENT_COUNT = 14;

export type ObstacleKind =
  | 'bus'
  | 'ambulance'
  | 'hydrant'
  | 'cactus'
  | 'barrier_jump'
  | 'arch_slide'
  | 'ramp'
  | 'finish_gate';

export type CollectibleKind = 'coin' | 'diamond' | 'mystery_box' | PowerUpType;

export interface PooledObstacle {
  active: boolean;
  kind: ObstacleKind;
  lane: number; // 0, 1, 2 or -1 for full-width arch/finish
  worldZ: number;
  width: number;
  height: number;
  depth: number;
  triggered: boolean;
  mesh: THREE.Group;
}

export interface PooledCollectible {
  active: boolean;
  kind: CollectibleKind;
  lane: number;
  worldX: number;
  worldY: number;
  worldZ: number;
  collected: boolean;
  mesh: THREE.Group;
}

interface TrackSegment {
  index: number;
  worldZ: number;
  floorMesh: THREE.Mesh;
  leftRail: THREE.Mesh;
  rightRail: THREE.Mesh;
  chuteWalls: THREE.Group;
  cityProps: THREE.Group;
  townProps: THREE.Group;
  canyonProps: THREE.Group;
  windmills: THREE.Group[];
  worldId: WorldId;
}

export class TrackPool {
  public readonly group = new THREE.Group();
  public readonly segments: TrackSegment[] = [];
  public readonly obstacles: PooledObstacle[] = [];
  public readonly collectibles: PooledCollectible[] = [];

  private textures: ProceduralTextureSet;
  private isSoftwareGl: boolean;
  private floorMaterials: Record<WorldId, THREE.MeshStandardMaterial>;
  private nextSpawnZ = -38;
  private nextFinishDistance = STAGE_LENGTH_METERS;
  private spawnCounter = 0;

  // Shared geometries & materials for pooled obstacles/collectibles
  private sharedGeos: THREE.BufferGeometry[] = [];
  private sharedMats: THREE.Material[] = [];

  constructor(textures: ProceduralTextureSet, isSoftwareGl: boolean) {
    this.textures = textures;
    this.isSoftwareGl = isSoftwareGl;

    this.floorMaterials = {
      icy_city: new THREE.MeshStandardMaterial({ map: textures.icyTrack, roughness: 0.3, metalness: 0.08 }),
      water_chute: new THREE.MeshStandardMaterial({ map: textures.waterSlide, roughness: 0.16, metalness: 0.15 }),
      snowy_town: new THREE.MeshStandardMaterial({ map: textures.snowyTrail, roughness: 0.72, metalness: 0.02 }),
      sandstone_canyon: new THREE.MeshStandardMaterial({ map: textures.canyonTrail, roughness: 0.65, metalness: 0.04 }),
      elevated_skyline: new THREE.MeshStandardMaterial({ map: textures.skylineTrack, roughness: 0.28, metalness: 0.18 }),
    };

    Object.values(this.floorMaterials).forEach((m) => this.sharedMats.push(m));

    this.initSegmentPool();
    this.initObstaclePool();
    this.initCollectiblePool();
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.sharedGeos.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.sharedMats.push(m);
    return m;
  }

  private initSegmentPool() {
    const floorGeo = this.trackGeo(new THREE.PlaneGeometry(10.2, SEGMENT_LEN));
    floorGeo.rotateX(-Math.PI / 2);

    const railMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4, metalness: 0.25 }));
    const railGeo = this.trackGeo(new THREE.BoxGeometry(0.22, 0.78, SEGMENT_LEN));

    // Curved half-pipe chute wall geometry
    const chuteWallGeo = this.trackGeo(
      new THREE.CylinderGeometry(5.6, 5.6, SEGMENT_LEN, 12, 1, true, Math.PI * 0.12, Math.PI * 0.28)
    );
    chuteWallGeo.rotateX(Math.PI / 2);
    const chuteMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: this.textures.waterSlide,
        roughness: 0.15,
        metalness: 0.1,
        side: THREE.DoubleSide,
      })
    );

    const bldgPalette = [0x94a3b8, 0x64748b, 0x38bdf8, 0xfb7185, 0xfbbf24, 0x34d399];
    const bldgMats = bldgPalette.map((c) => this.trackMat(new THREE.MeshStandardMaterial({ color: c, roughness: 0.55 })));
    const glassMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xbae6fd, roughness: 0.18, metalness: 0.45 }));
    const snowCapMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }));
    const trunkMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 }));
    const pineMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.8 }));
    const canyonMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.85 }));
    const canyonDarkMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.9 }));
    const woodMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.85 }));
    const tentMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.78 }));

    const bldgGeo = this.trackGeo(new THREE.BoxGeometry(1, 1, 1));
    const coneGeo = this.trackGeo(new THREE.ConeGeometry(1, 1, 7));
    const cylGeo = this.trackGeo(new THREE.CylinderGeometry(1, 1, 1, 8));

    for (let i = 0; i < POOL_SEGMENT_COUNT; i++) {
      const segGroup = new THREE.Group();
      const floorMesh = new THREE.Mesh(floorGeo, this.floorMaterials.icy_city);
      floorMesh.receiveShadow = !this.isSoftwareGl;
      segGroup.add(floorMesh);

      const leftRail = new THREE.Mesh(railGeo, railMat);
      leftRail.position.set(-5.1, 0.39, 0);
      const rightRail = new THREE.Mesh(railGeo, railMat);
      rightRail.position.set(5.1, 0.39, 0);
      segGroup.add(leftRail, rightRail);

      // Chute walls (visible in water_chute)
      const chuteWalls = new THREE.Group();
      const leftWall = new THREE.Mesh(chuteWallGeo, chuteMat);
      leftWall.position.set(-0.2, 4.6, 0);
      leftWall.rotation.z = Math.PI * 0.52;
      const rightWall = new THREE.Mesh(chuteWallGeo, chuteMat);
      rightWall.position.set(0.2, 4.6, 0);
      rightWall.rotation.z = -Math.PI * 0.52;
      chuteWalls.add(leftWall, rightWall);
      chuteWalls.visible = false;
      segGroup.add(chuteWalls);

      // City buildings & trees (icy_city + elevated_skyline)
      const cityProps = new THREE.Group();
      [-1, 1].forEach((side, sideIdx) => {
        for (let b = 0; b < 2; b++) {
          const h = 10 + ((i * 7 + b * 5 + sideIdx * 3) % 14);
          const w = 4.4 + ((i + b) % 2) * 1.4;
          const d = 8.5;
          const mat = bldgMats[(i + b + sideIdx * 2) % bldgMats.length];
          const bldg = new THREE.Mesh(bldgGeo, mat);
          bldg.scale.set(w, h, d);
          bldg.position.set(side * (8.6 + w * 0.5), h * 0.5 - 1, -6 + b * 12);
          cityProps.add(bldg);

          const windowBand = new THREE.Mesh(bldgGeo, glassMat);
          windowBand.scale.set(w * 0.82, h * 0.65, d * 0.86);
          windowBand.position.copy(bldg.position);
          windowBand.position.x -= side * 0.35;
          cityProps.add(windowBand);

          const roof = new THREE.Mesh(bldgGeo, snowCapMat);
          roof.scale.set(w + 0.2, 0.45, d + 0.2);
          roof.position.set(bldg.position.x, h - 0.8, bldg.position.z);
          cityProps.add(roof);
        }

        // Snow tree by railing
        const trunk = new THREE.Mesh(cylGeo, trunkMat);
        trunk.scale.set(0.24, 1.5, 0.24);
        trunk.position.set(side * 6.2, 0.75, 0);
        const foliage = new THREE.Mesh(coneGeo, pineMat);
        foliage.scale.set(1.3, 2.4, 1.3);
        foliage.position.set(side * 6.2, 2.5, 0);
        const cap = new THREE.Mesh(coneGeo, snowCapMat);
        cap.scale.set(0.9, 1.0, 0.9);
        cap.position.set(side * 6.2, 3.2, 0);
        cityProps.add(trunk, foliage, cap);
      });
      segGroup.add(cityProps);

      // Snowy Town props (cabins + windmills + string lights)
      const townProps = new THREE.Group();
      const windmills: THREE.Group[] = [];
      [-1, 1].forEach((side, sideIdx) => {
        const cabin = new THREE.Mesh(bldgGeo, woodMat);
        cabin.scale.set(4.5, 3.4, 5.2);
        cabin.position.set(side * 9.5, 1.7, -4);
        const cabinRoof = new THREE.Mesh(coneGeo, snowCapMat);
        cabinRoof.scale.set(3.8, 2.4, 3.8);
        cabinRoof.rotation.y = Math.PI / 4;
        cabinRoof.position.set(side * 9.5, 4.5, -4);
        townProps.add(cabin, cabinRoof);

        if ((i + sideIdx) % 2 === 0) {
          const tower = new THREE.Mesh(cylGeo, canyonMat);
          tower.scale.set(1.2, 7.5, 1.2);
          tower.position.set(side * 10.2, 3.75, 6);
          const rotor = new THREE.Group();
          rotor.position.set(side * 10.2, 6.4, 4.6);
          const bladeA = new THREE.Mesh(bldgGeo, woodMat);
          bladeA.scale.set(5.4, 0.35, 0.12);
          const bladeB = new THREE.Mesh(bldgGeo, woodMat);
          bladeB.scale.set(0.35, 5.4, 0.12);
          rotor.add(bladeA, bladeB);
          townProps.add(tower, rotor);
          windmills.push(rotor);
        }

        // Snowy evergreen
        const tree = new THREE.Mesh(coneGeo, pineMat);
        tree.scale.set(1.4, 3.0, 1.4);
        tree.position.set(side * 6.4, 1.5, 5);
        const treeTop = new THREE.Mesh(coneGeo, snowCapMat);
        treeTop.scale.set(0.95, 1.3, 0.95);
        treeTop.position.set(side * 6.4, 2.5, 5);
        townProps.add(tree, treeTop);
      });
      townProps.visible = false;
      segGroup.add(townProps);

      // Canyon props (sandstone mesas + saguaro cacti + camp tents)
      const canyonProps = new THREE.Group();
      [-1, 1].forEach((side, sideIdx) => {
        const cliff = new THREE.Mesh(bldgGeo, sideIdx === 0 ? canyonMat : canyonDarkMat);
        cliff.scale.set(8.0, 14 + (i % 3) * 4, 14);
        cliff.position.set(side * 11.2, 6.5, 0);
        canyonProps.add(cliff);

        // Saguaro cactus
        const cStem = new THREE.Mesh(cylGeo, pineMat);
        cStem.scale.set(0.28, 2.6, 0.28);
        cStem.position.set(side * 6.1, 1.3, -5);
        const cArm = new THREE.Mesh(cylGeo, pineMat);
        cArm.scale.set(0.2, 1.1, 0.2);
        cArm.position.set(side * 5.65, 1.8, -5);
        canyonProps.add(cStem, cArm);

        if (i % 2 === sideIdx) {
          const tent = new THREE.Mesh(coneGeo, tentMat);
          tent.scale.set(1.6, 1.9, 1.6);
          tent.position.set(side * 6.8, 0.95, 5);
          canyonProps.add(tent);
        }
      });
      canyonProps.visible = false;
      segGroup.add(canyonProps);

      const worldZ = -i * SEGMENT_LEN;
      segGroup.position.set(0, 0, worldZ);
      this.group.add(segGroup);

      this.segments.push({
        index: i,
        worldZ,
        floorMesh,
        leftRail,
        rightRail,
        chuteWalls,
        cityProps,
        townProps,
        canyonProps,
        windmills,
        worldId: 'icy_city',
      });
      this.applySegmentWorld(this.segments[i], 'icy_city');
    }
  }

  private applySegmentWorld(seg: TrackSegment, worldId: WorldId) {
    seg.worldId = worldId;
    seg.floorMesh.material = this.floorMaterials[worldId];
    seg.chuteWalls.visible = worldId === 'water_chute';
    seg.cityProps.visible = worldId === 'icy_city' || worldId === 'elevated_skyline';
    seg.townProps.visible = worldId === 'snowy_town';
    seg.canyonProps.visible = worldId === 'sandstone_canyon';
    const showRails = worldId === 'icy_city' || worldId === 'elevated_skyline';
    seg.leftRail.visible = showRails;
    seg.rightRail.visible = showRails;
  }

  private initObstaclePool() {
    const counts: Record<ObstacleKind, number> = {
      bus: 8,
      ambulance: 6,
      hydrant: 10,
      cactus: 8,
      barrier_jump: 10,
      arch_slide: 6,
      ramp: 6,
      finish_gate: 2,
    };

    const redMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 }));
    const whiteMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 }));
    const glassMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2, metalness: 0.6 }));
    const wheelMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 }));
    const greenMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.78 }));
    const rampMat = this.trackMat(new THREE.MeshStandardMaterial({ map: this.textures.rampStripes, roughness: 0.45 }));
    const barrierMat = this.trackMat(new THREE.MeshStandardMaterial({ map: this.textures.barrierStripes, roughness: 0.5 }));
    const woodMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.85 }));
    const ribbonMat = this.trackMat(new THREE.MeshStandardMaterial({ map: this.textures.finishRibbon, roughness: 0.5, side: THREE.DoubleSide }));

    (Object.keys(counts) as ObstacleKind[]).forEach((kind) => {
      for (let i = 0; i < counts[kind]; i++) {
        const g = new THREE.Group();
        let width = 1.8;
        let height = 1.8;
        let depth = 2.0;

        if (kind === 'bus') {
          width = 2.1;
          height = 2.5;
          depth = 5.4;
          const body = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.1, 2.0, 5.2)), redMat);
          body.position.y = 1.3;
          body.castShadow = !this.isSoftwareGl;
          const roof = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.95, 0.25, 5.0)), whiteMat);
          roof.position.y = 2.4;
          const wind = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.14, 0.75, 4.4)), glassMat);
          wind.position.y = 1.65;
          g.add(body, roof, wind);
          [-1.6, 1.6].forEach((wz) => {
            [-0.95, 0.95].forEach((wx) => {
              const wheel = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.38, 0.38, 0.28, 12)), wheelMat);
              wheel.rotation.z = Math.PI / 2;
              wheel.position.set(wx, 0.38, wz);
              g.add(wheel);
            });
          });
        } else if (kind === 'ambulance') {
          width = 2.0;
          height = 2.2;
          depth = 4.2;
          const body = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.0, 1.75, 4.0)), whiteMat);
          body.position.y = 1.15;
          body.castShadow = !this.isSoftwareGl;
          const stripe = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.04, 0.28, 4.02)), redMat);
          stripe.position.y = 1.1;
          const siren = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.7, 0.22, 0.35)), redMat);
          siren.position.set(0, 2.1, -0.6);
          g.add(body, stripe, siren);
        } else if (kind === 'hydrant') {
          width = 1.1;
          height = 1.5;
          depth = 1.1;
          const stem = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.32, 0.38, 1.15, 12)), redMat);
          stem.position.y = 0.58;
          stem.castShadow = !this.isSoftwareGl;
          const cap = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.34, 12, 10)), redMat);
          cap.position.y = 1.15;
          const sideNozzles = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.95, 10)), redMat);
          sideNozzles.rotation.z = Math.PI / 2;
          sideNozzles.position.y = 0.82;
          g.add(stem, cap, sideNozzles);
        } else if (kind === 'cactus') {
          width = 1.4;
          height = 2.3;
          depth = 1.2;
          const trunk = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.28, 0.32, 2.2, 10)), greenMat);
          trunk.position.y = 1.1;
          trunk.castShadow = !this.isSoftwareGl;
          const armL = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.95, 8)), greenMat);
          armL.position.set(-0.42, 1.35, 0);
          const armR = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.85, 8)), greenMat);
          armR.position.set(0.42, 1.15, 0);
          g.add(trunk, armL, armR);
        } else if (kind === 'barrier_jump') {
          width = 2.4;
          height = 1.05;
          depth = 0.85;
          const bar = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.4, 0.95, 0.65)), barrierMat);
          bar.position.y = 0.48;
          bar.castShadow = !this.isSoftwareGl;
          g.add(bar);
        } else if (kind === 'arch_slide') {
          // Overhead archway across 1 or 3 lanes with open bottom gap (< 1.15m)
          width = 8.4;
          height = 3.6;
          depth = 1.4;
          const postL = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.45, 3.6, 0.5)), woodMat);
          postL.position.set(-4.5, 1.8, 0);
          const postR = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.45, 3.6, 0.5)), woodMat);
          postR.position.set(4.5, 1.8, 0);
          const beam = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(9.4, 1.35, 1.1)), barrierMat);
          beam.position.set(0, 2.25, 0);
          beam.castShadow = !this.isSoftwareGl;
          g.add(postL, postR, beam);
        } else if (kind === 'ramp') {
          width = 2.3;
          height = 0.95;
          depth = 3.6;
          const wedge = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.3, 0.28, 3.6)), rampMat);
          wedge.rotation.x = 0.24;
          wedge.position.set(0, 0.42, 0);
          wedge.castShadow = !this.isSoftwareGl;
          g.add(wedge);
        } else if (kind === 'finish_gate') {
          width = 9.2;
          height = 4.2;
          depth = 1.0;
          const postL = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.22, 0.24, 4.2, 10)), woodMat);
          postL.position.set(-4.4, 2.1, 0);
          const postR = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.22, 0.24, 4.2, 10)), woodMat);
          postR.position.set(4.4, 2.1, 0);
          const banner = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(8.8, 1.1)), ribbonMat);
          banner.position.set(0, 3.4, 0);
          const rope = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 8.8, 8)), whiteMat);
          rope.rotation.z = Math.PI / 2;
          rope.position.set(0, 0.72, 0);
          g.add(postL, postR, banner, rope);
        }

        g.visible = false;
        this.group.add(g);
        this.obstacles.push({
          active: false,
          kind,
          lane: 1,
          worldZ: 0,
          width,
          height,
          depth,
          triggered: false,
          mesh: g,
        });
      }
    });
  }

  private initCollectiblePool() {
    const counts: Record<CollectibleKind, number> = {
      coin: 72,
      diamond: 14,
      mystery_box: 6,
      magnet: 4,
      shield: 4,
      multiplier: 4,
    };

    const coinMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xca8a04,
        emissiveIntensity: 0.35,
        roughness: 0.2,
        metalness: 0.85,
      })
    );
    const diamondMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.55,
        roughness: 0.1,
        metalness: 0.6,
      })
    );
    const boxMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x8b5cf6,
        emissive: 0x6d28d9,
        emissiveIntensity: 0.35,
        roughness: 0.3,
        metalness: 0.4,
      })
    );
    const boxTrimMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        roughness: 0.25,
        metalness: 0.85,
      })
    );
    const magMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xe11d48, emissiveIntensity: 0.65, roughness: 0.2 }));
    const shdMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x0ea5e9, emissive: 0x0284c7, emissiveIntensity: 0.65, roughness: 0.2 }));
    const mulMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.65, roughness: 0.2 }));

    (Object.keys(counts) as CollectibleKind[]).forEach((kind) => {
      for (let i = 0; i < counts[kind]; i++) {
        const g = new THREE.Group();
        if (kind === 'coin') {
          const disc = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.42, 0.42, 0.12, 16)), coinMat);
          disc.rotation.x = Math.PI / 2;
          g.add(disc);
        } else if (kind === 'diamond') {
          const gem = new THREE.Mesh(this.trackGeo(new THREE.OctahedronGeometry(0.48, 0)), diamondMat);
          gem.scale.set(0.85, 1.25, 0.85);
          g.add(gem);
        } else if (kind === 'mystery_box') {
          const cube = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.95, 0.95, 0.95)), boxMat);
          const ribbon1 = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.02, 0.18, 1.02)), boxTrimMat);
          const ribbon2 = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.18, 1.02, 1.02)), boxTrimMat);
          g.add(cube, ribbon1, ribbon2);
        } else {
          const mat = kind === 'magnet' ? magMat : kind === 'shield' ? shdMat : mulMat;
          const orb = new THREE.Mesh(this.trackGeo(new THREE.IcosahedronGeometry(0.46, 0)), mat);
          const ring = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(0.64, 0.06, 8, 20)), boxTrimMat);
          g.add(orb, ring);
        }

        g.visible = false;
        this.group.add(g);
        this.collectibles.push({
          active: false,
          kind,
          lane: 1,
          worldX: 0,
          worldY: 0.7,
          worldZ: 0,
          collected: false,
          mesh: g,
        });
      }
    });
  }

  public getWorldForDistance(distance: number): WorldId {
    const idx = Math.floor(distance / STAGE_LENGTH_METERS) % WORLDS.length;
    return WORLDS[idx].id;
  }

  public reset(startDistance = 0) {
    this.nextSpawnZ = -34;
    this.nextFinishDistance = STAGE_LENGTH_METERS;
    this.spawnCounter = 0;

    for (const obs of this.obstacles) {
      obs.active = false;
      obs.triggered = false;
      obs.mesh.visible = false;
    }
    for (const col of this.collectibles) {
      col.active = false;
      col.collected = false;
      col.mesh.visible = false;
    }

    for (let i = 0; i < this.segments.length; i++) {
      const seg = this.segments[i];
      seg.worldZ = -i * SEGMENT_LEN;
      seg.floorMesh.parent!.position.set(0, 0, seg.worldZ);
      this.applySegmentWorld(seg, this.getWorldForDistance(startDistance + i * SEGMENT_LEN));
    }

    // Pre-populate ahead
    while (this.nextSpawnZ > -260) {
      this.spawnRow(startDistance);
    }
  }

  private acquireObstacle(kind: ObstacleKind): PooledObstacle | null {
    return this.obstacles.find((o) => !o.active && o.kind === kind) ?? null;
  }

  private acquireCollectible(kind: CollectibleKind): PooledCollectible | null {
    return this.collectibles.find((c) => !c.active && c.kind === kind) ?? null;
  }

  private spawnCollectible(kind: CollectibleKind, lane: number, worldZ: number, worldY = 0.72) {
    const item = this.acquireCollectible(kind);
    if (!item) return;
    item.active = true;
    item.collected = false;
    item.lane = lane;
    item.worldX = LANE_X[lane];
    item.worldY = worldY;
    item.worldZ = worldZ;
    item.mesh.position.set(item.worldX, item.worldY, item.worldZ);
    item.mesh.visible = true;
  }

  private spawnObstacle(kind: ObstacleKind, lane: number, worldZ: number) {
    const obs = this.acquireObstacle(kind);
    if (!obs) return;
    obs.active = true;
    obs.triggered = false;
    obs.lane = lane;
    obs.worldZ = worldZ;
    const x = lane < 0 ? 0 : LANE_X[lane];
    obs.mesh.position.set(x, 0, worldZ);
    obs.mesh.visible = true;
  }

  private spawnRow(currentDistance: number) {
    const approxDistanceAtSpawn = currentDistance + Math.abs(this.nextSpawnZ);
    const worldId = this.getWorldForDistance(approxDistanceAtSpawn);
    this.spawnCounter++;

    // Spawn stage finish gate every STAGE_LENGTH_METERS
    if (approxDistanceAtSpawn >= this.nextFinishDistance) {
      this.spawnObstacle('finish_gate', -1, this.nextSpawnZ);
      // Celebration coin line leading up to the gate
      for (let c = 0; c < 4; c++) {
        this.spawnCollectible('coin', 1, this.nextSpawnZ + 6 + c * 3.2, 0.72);
      }
      this.nextFinishDistance += STAGE_LENGTH_METERS;
      this.nextSpawnZ -= 26;
      return;
    }

    const rowSpacing = Math.max(15, 22 - Math.min(6, currentDistance / 600));
    const safeLane = this.spawnCounter % 3;

    // Decide pattern deterministically with controlled variety
    const pattern = (this.spawnCounter * 7 + Math.floor(approxDistanceAtSpawn / 20)) % 10;

    if (pattern === 0 || pattern === 5) {
      // Jump ramp in one lane with a high coin + rare diamond arc!
      const rampLane = (safeLane + 1) % 3;
      this.spawnObstacle('ramp', rampLane, this.nextSpawnZ);
      for (let arc = 1; arc <= 4; arc++) {
        const arcY = 1.4 + Math.sin((arc / 5) * Math.PI) * 2.7;
        this.spawnCollectible(arc === 3 ? 'diamond' : 'coin', rampLane, this.nextSpawnZ - arc * 3.8, arcY);
      }
      // Obstacle in another lane
      const altLane = (rampLane + 1) % 3;
      this.spawnObstacle(worldId === 'sandstone_canyon' ? 'cactus' : 'hydrant', altLane, this.nextSpawnZ - 2);
    } else if (pattern === 2) {
      // Slide-under overhead arch across the track
      this.spawnObstacle('arch_slide', -1, this.nextSpawnZ);
      this.spawnCollectible('coin', safeLane, this.nextSpawnZ - 2, 0.55);
      this.spawnCollectible('coin', safeLane, this.nextSpawnZ + 2, 0.55);
    } else if (pattern === 4 || pattern === 8) {
      // Jumpable low barrier in safeLane + taller obstacles in other 2 lanes
      this.spawnObstacle('barrier_jump', safeLane, this.nextSpawnZ);
      this.spawnCollectible('coin', safeLane, this.nextSpawnZ, 2.0);
      const other1 = (safeLane + 1) % 3;
      const tallKind: ObstacleKind =
        worldId === 'sandstone_canyon'
          ? 'cactus'
          : worldId === 'icy_city' || worldId === 'elevated_skyline'
          ? (this.spawnCounter % 2 === 0 ? 'bus' : 'ambulance')
          : 'hydrant';
      this.spawnObstacle(tallKind, other1, this.nextSpawnZ);
    } else {
      // Classic 1 or 2 lane dodge obstacles, always keeping safeLane open with coins
      const blockLaneA = (safeLane + 1) % 3;
      const blockLaneB = (safeLane + 2) % 3;
      const obsPoolByWorld: ObstacleKind[] =
        worldId === 'icy_city' || worldId === 'elevated_skyline'
          ? ['bus', 'ambulance', 'hydrant', 'barrier_jump']
          : worldId === 'sandstone_canyon'
          ? ['cactus', 'barrier_jump']
          : ['hydrant', 'barrier_jump', 'ambulance'];

      this.spawnObstacle(obsPoolByWorld[this.spawnCounter % obsPoolByWorld.length], blockLaneA, this.nextSpawnZ);
      if (pattern % 2 === 1) {
        this.spawnObstacle(obsPoolByWorld[(this.spawnCounter + 1) % obsPoolByWorld.length], blockLaneB, this.nextSpawnZ - 1.5);
      }

      // Coin trail in safeLane
      for (let c = 0; c < 3; c++) {
        this.spawnCollectible('coin', safeLane, this.nextSpawnZ + 3 - c * 3.4, 0.72);
      }

      // Occasional Diamond, Mystery Box, or Power-up orb
      if (this.spawnCounter % 7 === 0) {
        this.spawnCollectible('mystery_box', safeLane, this.nextSpawnZ - 8.5, 0.85);
      } else if (this.spawnCounter % 5 === 0) {
        const powerList: PowerUpType[] = ['magnet', 'shield', 'multiplier'];
        this.spawnCollectible(powerList[this.spawnCounter % 3], safeLane, this.nextSpawnZ - 8.5, 0.85);
      } else if (this.spawnCounter % 4 === 0) {
        this.spawnCollectible('diamond', safeLane, this.nextSpawnZ - 8.5, 0.85);
      }
    }

    this.nextSpawnZ -= rowSpacing;
  }

  public update(dt: number, forwardDelta: number, currentDistance: number, time: number) {
    // Scroll procedural water & ice textures gently
    this.textures.waterSlide.offset.y -= dt * 1.4;
    this.textures.icyTrack.offset.y -= dt * 0.2;

    // Advance segments toward +Z (toward player/camera) and recycle behind camera
    let minZ = Infinity;
    for (const seg of this.segments) {
      seg.worldZ += forwardDelta;
      if (seg.worldZ < minZ) minZ = seg.worldZ;
    }

    for (const seg of this.segments) {
      if (seg.worldZ > SEGMENT_LEN * 1.5) {
        seg.worldZ = minZ - SEGMENT_LEN;
        minZ = seg.worldZ;
        const aheadDist = currentDistance + Math.abs(seg.worldZ);
        this.applySegmentWorld(seg, this.getWorldForDistance(aheadDist));
      }
      seg.floorMesh.parent!.position.set(0, 0, seg.worldZ);
      for (const rotor of seg.windmills) {
        rotor.rotation.z += dt * 1.8;
      }
    }

    // Advance obstacles
    for (const obs of this.obstacles) {
      if (!obs.active) continue;
      obs.worldZ += forwardDelta;
      if (obs.worldZ > 20) {
        obs.active = false;
        obs.mesh.visible = false;
      } else {
        obs.mesh.position.z = obs.worldZ;
      }
    }

    // Advance & spin collectibles
    for (const col of this.collectibles) {
      if (!col.active) continue;
      col.worldZ += forwardDelta;
      if (col.worldZ > 16 || col.collected) {
        col.active = false;
        col.mesh.visible = false;
      } else {
        col.mesh.position.set(col.worldX, col.worldY + Math.sin(time * 4 + col.worldZ) * 0.1, col.worldZ);
        col.mesh.rotation.y += dt * (col.kind === 'coin' ? 3.2 : 2.2);
      }
    }

    this.nextSpawnZ += forwardDelta;
    while (this.nextSpawnZ > -260) {
      this.spawnRow(currentDistance);
    }
  }

  public dispose() {
    this.sharedGeos.forEach((g) => g.dispose());
    this.sharedMats.forEach((m) => m.dispose());
  }
}
