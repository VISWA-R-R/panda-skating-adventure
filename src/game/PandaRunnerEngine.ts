import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { STAGE_LENGTH_METERS, UPGRADES, WORLDS, getPowerUpDuration } from '../config/catalog';
import type { GamePhase, HudSnapshot, PlayerProfile, PowerUpType, WorldId } from '../types/game';
import { soundEngine } from './audio';
import { createPandaRig, type PandaRig } from './models/pandaBuilder';
import { LANE_X, TrackPool } from './models/trackPool';
import { createProceduralTextures, type ProceduralTextureSet } from './textures';

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onRunEnd: (result: {
    score: number;
    distance: number;
    coinsCollected: number;
    diamondsCollected: number;
    boxesCollected: number;
    worldReached: string;
    durationSec: number;
  }) => void;
  onPauseRequest: () => void;
  onWebGLContextIssue: (message: string | null) => void;
}

interface BurstParticle {
  active: boolean;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  sprite: THREE.Sprite;
}

const _skyColor = new THREE.Color();
const _targetSkyColor = new THREE.Color();
const _fogColor = new THREE.Color();
const _targetFogColor = new THREE.Color();

export class PandaRunnerEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private textures: ProceduralTextureSet;
  private panda: PandaRig;
  private trackPool: TrackPool;
  private dirLight: THREE.DirectionalLight;
  private clock = new THREE.Clock();

  private frameId = 0;
  private disposed = false;
  private phase: GamePhase = 'auth';
  private reducedMotion = false;
  private profile: PlayerProfile;

  // Particle pools (wake + ambient snow + bursts)
  private wakeSprites: THREE.Sprite[] = [];
  private wakeIndex = 0;
  private wakeAccum = 0;
  private snowPoints!: THREE.Points;
  private snowGeo!: THREE.BufferGeometry;
  private burstPool: BurstParticle[] = [];

  // Gameplay state
  private lane = 1; // 0, 1, 2
  private pandaX = 0;
  private pandaY = 0;
  private jumpVel = 0;
  private isJumping = false;
  private isSliding = false;
  private slideTimer = 0;
  private airFlipTimer = 0;
  private airFlipDuration = 0;
  private airStartTime = 0;
  private wasRampJump = false;

  private distance = 0;
  private score = 0;
  private runCoins = 0;
  private runDiamonds = 0;
  private runBoxes = 0;
  private runElapsedSec = 0;
  private speed = 22;
  private invulnTimer = 0;
  private cameraShake = 0;
  private collisionFlashTimer = 0;
  private airTimeBanner: string | null = null;
  private airTimeBannerTimer = 0;
  private lastStageCleared = 0;

  private magnetRemaining = 0;
  private magnetTotal = 8;
  private shieldActive = false;
  private shieldRemaining = 0;
  private shieldTotal = 8;
  private multiplierRemaining = 0;
  private multiplierTotal = 8;

  private hudEmitAccum = 0;
  private swipeStartX = 0;
  private swipeStartY = 0;
  private swipeActive = false;

  constructor(container: HTMLElement, initialProfile: PlayerProfile, callbacks: EngineCallbacks) {
    this.container = container;
    this.profile = initialProfile;
    this.callbacks = callbacks;

    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

    container.appendChild(this.renderer.domElement);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';

    this.scene = new THREE.Scene();
    const initialWorld = WORLDS[0];
    _skyColor.setHex(initialWorld.skyHex);
    _fogColor.setHex(initialWorld.fogHex);
    this.scene.background = _skyColor.clone();
    this.scene.fog = new THREE.Fog(_fogColor.getHex(), 45, 220);

    const aspect = (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(60, aspect, 0.1, 320);
    this.camera.position.set(0, 4.2, 7.6);
    this.camera.lookAt(0, 1.4, -12);

    // Studio environment reflection
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // 3-point outdoor daylight rig
    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x94a3b8, 0.95);
    this.scene.add(hemi);

    this.dirLight = new THREE.DirectionalLight(0xfffbeb, 1.45);
    this.dirLight.position.set(16, 26, 14);
    this.dirLight.castShadow = !this.isSoftwareGl;
    this.dirLight.shadow.mapSize.width = 1024;
    this.dirLight.shadow.mapSize.height = 1024;
    this.dirLight.shadow.camera.near = 1;
    this.dirLight.shadow.camera.far = 90;
    const d = 18;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    this.dirLight.shadow.bias = -0.0005;
    this.dirLight.shadow.normalBias = 0.02;
    this.scene.add(this.dirLight);

    const rimLight = new THREE.DirectionalLight(0xbae6fd, 0.45);
    rimLight.position.set(-10, 8, -16);
    this.scene.add(rimLight);

    // Procedural textures, Panda, and Pooled Track
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);
    this.panda = createPandaRig(this.textures.contactShadow, this.isSoftwareGl);
    this.panda.setSled(initialProfile.equippedSled);
    this.panda.setCosmetic(initialProfile.equippedCosmetic);
    this.scene.add(this.panda.root);

    this.trackPool = new TrackPool(this.textures, this.isSoftwareGl);
    this.scene.add(this.trackPool.group);
    this.trackPool.reset(0);

    // Wake trail & snow particles
    this.initParticles();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind events
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    const canvas = this.renderer.domElement;
    canvas.addEventListener('pointerdown', this.handlePointerDown);
    canvas.addEventListener('pointerup', this.handlePointerUp);
    canvas.addEventListener('webglcontextlost', this.handleContextLost);
    canvas.addEventListener('webglcontextrestored', this.handleContextRestored);

    this.clock.start();
    this.tick();
  }

  private initParticles() {
    // Sled wake sprites (pooled 24)
    for (let i = 0; i < 24; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.textures.particleGlow,
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(mat);
      sp.scale.set(0.65, 0.65, 0.65);
      sp.visible = false;
      this.scene.add(sp);
      this.wakeSprites.push(sp);
    }

    // Ambient falling snow
    const snowCount = 220;
    const positions = new Float32Array(snowCount * 3);
    for (let i = 0; i < snowCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 26;
      positions[i * 3 + 1] = Math.random() * 14;
      positions[i * 3 + 2] = -Math.random() * 50 + 8;
    }
    this.snowGeo = new THREE.BufferGeometry();
    this.snowGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const snowMat = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.22,
      map: this.textures.particleGlow,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    this.snowPoints = new THREE.Points(this.snowGeo, snowMat);
    this.scene.add(this.snowPoints);

    // Burst pool (18)
    for (let i = 0; i < 18; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.textures.particleGlow,
        color: 0xfacc15,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      this.scene.add(sprite);
      this.burstPool.push({ active: false, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.5, sprite });
    }
  }

  private spawnBurst(x: number, y: number, z: number, colorHex: number, count = 6) {
    if (this.reducedMotion) return;
    let spawned = 0;
    for (const p of this.burstPool) {
      if (p.active) continue;
      p.active = true;
      p.life = 0;
      p.maxLife = 0.42 + Math.random() * 0.18;
      p.vx = (Math.random() - 0.5) * 5.5;
      p.vy = 2.2 + Math.random() * 3.8;
      p.vz = (Math.random() - 0.5) * 3.5;
      p.sprite.position.set(x, y, z);
      p.sprite.scale.setScalar(0.55);
      (p.sprite.material as THREE.SpriteMaterial).color.setHex(colorHex);
      (p.sprite.material as THREE.SpriteMaterial).opacity = 1;
      p.sprite.visible = true;
      spawned++;
      if (spawned >= count) break;
    }
  }

  public syncProfile(profile: PlayerProfile) {
    this.profile = profile;
    this.panda.setSled(profile.equippedSled);
    this.panda.setCosmetic(profile.equippedCosmetic);
  }

  public setReducedMotion(reduced: boolean) {
    this.reducedMotion = reduced;
    this.snowPoints.visible = !reduced;
  }

  public setPhase(phase: GamePhase) {
    this.phase = phase;
    if (phase === 'playing') {
      this.clock.getDelta();
    }
  }

  public startNewRun() {
    this.lane = 1;
    this.pandaX = 0;
    this.pandaY = 0;
    this.jumpVel = 0;
    this.isJumping = false;
    this.isSliding = false;
    this.slideTimer = 0;
    this.airFlipTimer = 0;
    this.airFlipDuration = 0;
    this.wasRampJump = false;

    this.distance = 0;
    this.score = 0;
    this.runCoins = 0;
    this.runDiamonds = 0;
    this.runBoxes = 0;
    this.runElapsedSec = 0;
    this.speed = 23;
    this.invulnTimer = 0;
    this.cameraShake = 0;
    this.collisionFlashTimer = 0;
    this.airTimeBanner = null;
    this.airTimeBannerTimer = 0;
    this.lastStageCleared = 0;

    this.magnetRemaining = 0;
    this.shieldActive = false;
    this.shieldRemaining = 0;
    this.multiplierRemaining = 0;

    this.panda.root.position.set(0, 0, 0);
    this.trackPool.reset(0);
    this.phase = 'playing';
    this.emitHud();
  }

  public triggerAction(action: 'left' | 'right' | 'jump' | 'slide') {
    if (this.phase !== 'playing') return;
    if (action === 'left') {
      if (this.lane > 0) {
        this.lane--;
        soundEngine.playLaneSwitch();
      }
    } else if (action === 'right') {
      if (this.lane < 2) {
        this.lane++;
        soundEngine.playLaneSwitch();
      }
    } else if (action === 'jump') {
      if (!this.isJumping) {
        this.isJumping = true;
        this.isSliding = false;
        this.slideTimer = 0;
        this.jumpVel = 13.8;
        this.wasRampJump = false;
        this.airStartTime = performance.now();
        soundEngine.playJump(false);
      }
    } else if (action === 'slide') {
      if (this.isJumping && this.pandaY > 0.35) {
        // Fast drop into slide
        this.jumpVel = Math.min(this.jumpVel, -18);
      }
      this.isSliding = true;
      this.slideTimer = 0.72;
      soundEngine.playSlide();
    }
  }

  private handleKeyDown = (e: KeyboardEvent) => {
    if (this.phase === 'playing') {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        this.triggerAction('left');
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        this.triggerAction('right');
      } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === ' ') {
        e.preventDefault();
        this.triggerAction('jump');
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        this.triggerAction('slide');
      } else if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        this.callbacks.onPauseRequest();
      }
    } else if (this.phase === 'paused' && (e.key === 'Escape' || e.key === 'p' || e.key === 'P')) {
      e.preventDefault();
      this.callbacks.onPauseRequest();
    }
  };

  private handlePointerDown = (e: PointerEvent) => {
    if (this.phase !== 'playing') return;
    this.swipeActive = true;
    this.swipeStartX = e.clientX;
    this.swipeStartY = e.clientY;
  };

  private handlePointerUp = (e: PointerEvent) => {
    if (!this.swipeActive || this.phase !== 'playing') return;
    this.swipeActive = false;
    const dx = e.clientX - this.swipeStartX;
    const dy = e.clientY - this.swipeStartY;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);
    if (Math.max(absX, absY) < 22) return;
    if (absX > absY) {
      this.triggerAction(dx < 0 ? 'left' : 'right');
    } else {
      this.triggerAction(dy < 0 ? 'jump' : 'slide');
    }
  };

  private handleResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  };

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onWebGLContextIssue('3D graphics context paused. Restoring view...');
  };

  private handleContextRestored = () => {
    this.callbacks.onWebGLContextIssue(null);
  };

  private activatePowerUp(kind: PowerUpType) {
    soundEngine.playPowerUp();
    if (kind === 'magnet') {
      const dur = getPowerUpDuration(UPGRADES[0], this.profile.magnetLevel);
      this.magnetTotal = dur;
      this.magnetRemaining = dur;
      this.spawnBurst(this.pandaX, this.pandaY + 0.8, 0, 0xf43f5e, 7);
    } else if (kind === 'shield') {
      const dur = getPowerUpDuration(UPGRADES[1], this.profile.shieldLevel);
      this.shieldTotal = dur;
      this.shieldRemaining = dur;
      this.shieldActive = true;
      this.spawnBurst(this.pandaX, this.pandaY + 0.8, 0, 0x38bdf8, 7);
    } else {
      const dur = getPowerUpDuration(UPGRADES[2], this.profile.multiplierLevel);
      this.multiplierTotal = dur;
      this.multiplierRemaining = dur;
      this.spawnBurst(this.pandaX, this.pandaY + 0.8, 0, 0xfacc15, 7);
    }
  }

  private getCurrentWorldId(): WorldId {
    return this.trackPool.getWorldForDistance(this.distance);
  }

  private emitHud() {
    const worldId = this.getCurrentWorldId();
    const worldTheme = WORLDS.find((w) => w.id === worldId) ?? WORLDS[0];
    const stageNumber = Math.floor(this.distance / STAGE_LENGTH_METERS) + 1;
    const stageProgressPct = Math.min(100, Math.floor(((this.distance % STAGE_LENGTH_METERS) / STAGE_LENGTH_METERS) * 100));

    this.callbacks.onHudUpdate({
      score: Math.floor(this.score),
      distance: Math.floor(this.distance),
      coins: this.runCoins,
      diamonds: this.runDiamonds,
      boxes: this.runBoxes,
      speedKmh: Math.round(this.speed * 3.1),
      worldId,
      worldName: worldTheme.name,
      stageProgressPct,
      stageNumber,
      airTimeCoins: 0,
      airTimeBanner: this.airTimeBanner,
      powerUps: {
        magnetRemaining: this.magnetRemaining,
        magnetTotal: this.magnetTotal,
        shieldActive: this.shieldActive,
        shieldRemaining: this.shieldRemaining,
        shieldTotal: this.shieldTotal,
        multiplierRemaining: this.multiplierRemaining,
        multiplierTotal: this.multiplierTotal,
      },
      collisionFlash: this.collisionFlashTimer > 0,
    });
  }

  private stepGameplay(dt: number, elapsed: number) {
    this.runElapsedSec += dt;
    // Gradual speed ramp from 23 up to 48
    const targetSpeed = Math.min(48, 23 + this.distance * 0.0065);
    this.speed = THREE.MathUtils.damp(this.speed, targetSpeed, 2.5, dt);

    const forwardDelta = this.speed * dt;
    this.distance += forwardDelta;

    const multFactor = this.multiplierRemaining > 0 ? 2 : 1;
    this.score += forwardDelta * 12 * multFactor;

    // Power-up countdowns
    if (this.magnetRemaining > 0) this.magnetRemaining = Math.max(0, this.magnetRemaining - dt);
    if (this.multiplierRemaining > 0) this.multiplierRemaining = Math.max(0, this.multiplierRemaining - dt);
    if (this.shieldActive) {
      this.shieldRemaining = Math.max(0, this.shieldRemaining - dt);
      if (this.shieldRemaining <= 0) this.shieldActive = false;
    }
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.collisionFlashTimer > 0) this.collisionFlashTimer = Math.max(0, this.collisionFlashTimer - dt);
    if (this.cameraShake > 0) this.cameraShake = Math.max(0, this.cameraShake - dt * 2.8);
    if (this.airTimeBannerTimer > 0) {
      this.airTimeBannerTimer -= dt;
      if (this.airTimeBannerTimer <= 0) this.airTimeBanner = null;
    }

    // Smooth lane movement
    const targetX = LANE_X[this.lane];
    const prevX = this.pandaX;
    this.pandaX = THREE.MathUtils.damp(this.pandaX, targetX, 15, dt);
    const laneLean = THREE.MathUtils.clamp((this.pandaX - prevX) / Math.max(0.001, dt * 12), -1, 1);

    // Jump & gravity
    if (this.isJumping) {
      this.pandaY += this.jumpVel * dt;
      this.jumpVel -= 33 * dt;
      if (this.airFlipTimer > 0) {
        this.airFlipTimer = Math.max(0, this.airFlipTimer - dt);
      }
      if (this.pandaY <= 0) {
        this.pandaY = 0;
        this.jumpVel = 0;
        this.isJumping = false;
        this.airFlipTimer = 0;
        if (this.wasRampJump) {
          const airSec = Math.max(0.4, (performance.now() - this.airStartTime) / 1000);
          const airBonusCoins = Math.round(airSec * 12);
          this.runCoins += airBonusCoins;
          this.score += airBonusCoins * 20 * multFactor;
          this.airTimeBanner = `Air time: +${airBonusCoins} Coins`;
          this.airTimeBannerTimer = 1.6;
          this.wasRampJump = false;
        }
      }
    }

    // Slide timer
    if (this.isSliding) {
      this.slideTimer -= dt;
      if (this.slideTimer <= 0) {
        this.isSliding = false;
      }
    }

    this.panda.root.position.set(this.pandaX, this.pandaY, 0);
    const flipProg = this.airFlipDuration > 0 && this.airFlipTimer > 0 ? 1 - this.airFlipTimer / this.airFlipDuration : 0;

    this.panda.updateAnimation({
      time: elapsed,
      dt,
      laneLean,
      isJumping: this.isJumping,
      isSliding: this.isSliding,
      airFlipProgress: flipProg,
      speedRatio: (this.speed - 23) / 25,
      shieldActive: this.shieldActive,
      magnetActive: this.magnetRemaining > 0,
      multiplierActive: this.multiplierRemaining > 0,
      groundY: 0,
      pandaY: this.pandaY,
    });

    // Update track & objects
    this.trackPool.update(dt, forwardDelta, this.distance, elapsed);

    // Collectibles collision & magnet attraction
    const magnetOn = this.magnetRemaining > 0;
    for (const col of this.trackPool.collectibles) {
      if (!col.active || col.collected) continue;
      if (magnetOn && col.worldZ > -16 && col.worldZ < 2.5 && (col.kind === 'coin' || col.kind === 'diamond')) {
        col.worldX = THREE.MathUtils.damp(col.worldX, this.pandaX, 12, dt);
        col.worldY = THREE.MathUtils.damp(col.worldY, this.pandaY + 0.7, 12, dt);
        col.worldZ = THREE.MathUtils.damp(col.worldZ, 0, 12, dt);
      }

      const dx = Math.abs(col.worldX - this.pandaX);
      const dy = Math.abs(col.worldY - (this.pandaY + 0.65));
      const dz = Math.abs(col.worldZ);
      if (dx < 1.15 && dy < 1.3 && dz < 1.35) {
        col.collected = true;
        col.active = false;
        col.mesh.visible = false;
        if (col.kind === 'coin') {
          this.runCoins += 1;
          this.score += 30 * multFactor;
          soundEngine.playCoin();
          this.spawnBurst(col.worldX, col.worldY, 0, 0xfacc15, 4);
        } else if (col.kind === 'diamond') {
          this.runDiamonds += 1;
          this.score += 250 * multFactor;
          soundEngine.playDiamond();
          this.spawnBurst(col.worldX, col.worldY, 0, 0x38bdf8, 6);
        } else if (col.kind === 'mystery_box') {
          this.runBoxes += 1;
          this.score += 400 * multFactor;
          soundEngine.playPowerUp();
          this.spawnBurst(col.worldX, col.worldY, 0, 0xa855f7, 8);
        } else {
          this.activatePowerUp(col.kind);
        }
      }
    }

    // Obstacles collision
    const pandaHalfW = 0.56;
    const pandaHeight = this.isSliding ? 0.68 : 1.45;
    for (const obs of this.trackPool.obstacles) {
      if (!obs.active) continue;
      const obsX = obs.lane < 0 ? 0 : LANE_X[obs.lane];
      const dz = Math.abs(obs.worldZ);
      const dx = Math.abs(obsX - this.pandaX);

      if (obs.kind === 'finish_gate') {
        if (!obs.triggered && dz < 1.2) {
          obs.triggered = true;
          this.lastStageCleared++;
          this.runCoins += 50;
          this.score += 600 * multFactor;
          this.airTimeBanner = `Stage ${this.lastStageCleared} Clear! +50 Coins`;
          this.airTimeBannerTimer = 2.0;
          soundEngine.playStageClear();
          this.spawnBurst(this.pandaX, 1.4, -1, 0x22c55e, 10);
        }
        continue;
      }

      if (obs.kind === 'ramp') {
        if (!obs.triggered && dz < obs.depth * 0.52 && dx < obs.width * 0.55 && this.pandaY < 0.7) {
          obs.triggered = true;
          this.isJumping = true;
          this.isSliding = false;
          this.jumpVel = 17.5;
          this.wasRampJump = true;
          this.airStartTime = performance.now();
          this.airFlipDuration = 0.75;
          this.airFlipTimer = 0.75;
          soundEngine.playJump(true);
        }
        continue;
      }

      if (dx < obs.width * 0.45 + pandaHalfW && dz < obs.depth * 0.45 + 0.55) {
        if (obs.kind === 'arch_slide') {
          // Safe if sliding (pandaHeight <= 0.75), hit if standing/jumping into beam
          if (this.pandaY + pandaHeight > 1.25 && this.invulnTimer <= 0) {
            this.handleObstacleHit(obs);
            if (this.phase !== 'playing') return;
          }
        } else {
          // Standard or jumpable obstacle
          if (this.pandaY < obs.height - 0.12 && this.invulnTimer <= 0) {
            this.handleObstacleHit(obs);
            if (this.phase !== 'playing') return;
          }
        }
      }
    }

    // Wake spray behind sled when grounded
    if (!this.reducedMotion && this.pandaY < 0.15) {
      this.wakeAccum += dt;
      if (this.wakeAccum > 0.045) {
        this.wakeAccum = 0;
        const sp = this.wakeSprites[this.wakeIndex % this.wakeSprites.length];
        this.wakeIndex++;
        sp.position.set(this.pandaX + (Math.random() - 0.5) * 0.45, 0.18, 0.9);
        sp.scale.setScalar(0.55);
        (sp.material as THREE.SpriteMaterial).opacity = 0.65;
        sp.visible = true;
      }
    }

    // Camera chase follow + subtle FOV speed cue
    const targetCamX = this.pandaX * 0.58;
    const targetCamY = 4.1 + this.pandaY * 0.45;
    const shakeX = !this.reducedMotion && this.cameraShake > 0 ? (Math.random() - 0.5) * this.cameraShake : 0;
    const shakeY = !this.reducedMotion && this.cameraShake > 0 ? (Math.random() - 0.5) * this.cameraShake : 0;
    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, targetCamX, 10, dt) + shakeX;
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, targetCamY, 10, dt) + shakeY;
    this.camera.position.z = 7.4;
    this.camera.lookAt(this.pandaX * 0.4, 1.3 + this.pandaY * 0.35, -14);

    const targetFov = this.reducedMotion ? 60 : 59 + ((this.speed - 23) / 25) * 9 + (this.wasRampJump ? 4 : 0);
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 6, dt);
    this.camera.updateProjectionMatrix();

    // Update sky/fog color smoothly per world
    const worldTheme = WORLDS.find((w) => w.id === this.getCurrentWorldId()) ?? WORLDS[0];
    _targetSkyColor.setHex(worldTheme.skyHex);
    _targetFogColor.setHex(worldTheme.fogHex);
    _skyColor.lerp(_targetSkyColor, dt * 1.5);
    _fogColor.lerp(_targetFogColor, dt * 1.5);
    (this.scene.background as THREE.Color).copy(_skyColor);
    (this.scene.fog as THREE.Fog).color.copy(_fogColor);

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.08) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private handleObstacleHit(obs: { active: boolean; mesh: THREE.Group }) {
    if (this.shieldActive) {
      this.shieldActive = false;
      this.shieldRemaining = 0;
      this.invulnTimer = 1.25;
      this.cameraShake = 0.45;
      obs.active = false;
      obs.mesh.visible = false;
      soundEngine.playShieldBreak();
      this.spawnBurst(this.pandaX, this.pandaY + 0.8, 0, 0x38bdf8, 10);
      this.emitHud();
      return;
    }

    this.collisionFlashTimer = 0.45;
    this.cameraShake = 0.7;
    soundEngine.playCrash();
    this.spawnBurst(this.pandaX, this.pandaY + 0.8, 0, 0xf43f5e, 10);
    this.phase = 'summary';
    this.emitHud();

    const worldTheme = WORLDS.find((w) => w.id === this.getCurrentWorldId()) ?? WORLDS[0];
    this.callbacks.onRunEnd({
      score: Math.floor(this.score),
      distance: Math.floor(this.distance),
      coinsCollected: this.runCoins,
      diamondsCollected: this.runDiamonds,
      boxesCollected: this.runBoxes,
      worldReached: worldTheme.name,
      durationSec: Math.max(1, Math.round(this.runElapsedSec)),
    });
  }

  private updateParticlesAndShowcase(dt: number, elapsed: number) {
    // Wake sprite fade
    for (const sp of this.wakeSprites) {
      if (!sp.visible) continue;
      sp.position.z += dt * 18;
      sp.scale.addScalar(dt * 1.8);
      const mat = sp.material as THREE.SpriteMaterial;
      mat.opacity -= dt * 1.65;
      if (mat.opacity <= 0) sp.visible = false;
    }

    // Burst particles
    for (const p of this.burstPool) {
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        p.sprite.visible = false;
        continue;
      }
      p.sprite.position.x += p.vx * dt;
      p.sprite.position.y += p.vy * dt;
      p.sprite.position.z += p.vz * dt;
      p.vy -= 12 * dt;
      (p.sprite.material as THREE.SpriteMaterial).opacity = 1 - p.life / p.maxLife;
    }

    // Ambient snow
    if (this.snowPoints.visible) {
      const posAttr = this.snowGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        let y = posAttr.getY(i) - dt * 3.2;
        let z = posAttr.getZ(i) + dt * (this.phase === 'playing' ? 14 : 2);
        if (y < 0) y = 14;
        if (z > 10) z = -48;
        posAttr.setY(i, y);
        posAttr.setZ(i, z);
      }
      posAttr.needsUpdate = true;
    }

    // Menu / Auth showcase camera orbit (see Panda face & sled!)
    if (this.phase === 'auth' || this.phase === 'menu') {
      this.panda.root.position.set(0, Math.sin(elapsed * 2.4) * 0.05, 0);
      this.panda.updateAnimation({
        time: elapsed,
        dt,
        laneLean: 0,
        isJumping: false,
        isSliding: false,
        airFlipProgress: 0,
        speedRatio: 0.25,
        shieldActive: false,
        magnetActive: false,
        multiplierActive: false,
        groundY: 0,
        pandaY: 0,
      });
      const orbitAngle = this.reducedMotion ? 0.55 : Math.sin(elapsed * 0.45) * 0.65;
      const radius = 4.6;
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, Math.sin(orbitAngle) * radius, 4, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, 2.3, 4, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, -Math.cos(orbitAngle) * radius, 4, dt);
      this.camera.lookAt(0, 0.85, 0);
    }
  }

  private tick = () => {
    if (this.disposed) return;
    const rawDt = this.clock.getDelta();
    const dt = Math.min(0.05, Math.max(0.001, rawDt));
    const elapsed = this.clock.elapsedTime;

    if (this.phase === 'playing') {
      this.stepGameplay(dt, elapsed);
    }
    this.updateParticlesAndShowcase(dt, elapsed);

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    const canvas = this.renderer.domElement;
    canvas.removeEventListener('pointerdown', this.handlePointerDown);
    canvas.removeEventListener('pointerup', this.handlePointerUp);
    canvas.removeEventListener('webglcontextlost', this.handleContextLost);
    canvas.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.panda.dispose();
    this.trackPool.dispose();
    this.textures.dispose();
    this.snowGeo.dispose();
    (this.snowPoints.material as THREE.Material).dispose();
    this.wakeSprites.forEach((s) => (s.material as THREE.Material).dispose());
    this.burstPool.forEach((b) => (b.sprite.material as THREE.Material).dispose());

    if (this.scene.environment) {
      this.scene.environment.dispose();
    }
    this.renderer.dispose();
    if (canvas.parentElement) {
      canvas.parentElement.removeChild(canvas);
    }
  }
}
