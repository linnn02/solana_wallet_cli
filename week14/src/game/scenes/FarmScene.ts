import Phaser from "phaser";
import { TextureGenerator } from "../systems/TextureGenerator";
import { cropManager, CropPlot } from "../systems/CropManager";
import { sound } from "../systems/SoundSystem";
import { questManager } from "../systems/QuestManager";

export class FarmScene extends Phaser.Scene {
  private player!: Phaser.Physics.Arcade.Sprite;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd!: {
    W: Phaser.Input.Keyboard.Key;
    A: Phaser.Input.Keyboard.Key;
    S: Phaser.Input.Keyboard.Key;
    D: Phaser.Input.Keyboard.Key;
    E: Phaser.Input.Keyboard.Key;
    I: Phaser.Input.Keyboard.Key;
    M: Phaser.Input.Keyboard.Key;
  };
  private playerVisual!: Phaser.GameObjects.Image;

  private targetPoint: Phaser.Math.Vector2 | null = null;
  private isMovingToTarget = false;
  private lastStepTime = 0;
  private selectedCropType = 0;

  // Интерактивные объекты и подсказки
  private interactPromptContainer!: Phaser.GameObjects.Container;
  private promptBg!: Phaser.GameObjects.Graphics;
  private promptKeyBg!: Phaser.GameObjects.Graphics;
  private promptKeyText!: Phaser.GameObjects.Text;
  private promptLabelText!: Phaser.GameObjects.Text;
  private selectionBox!: Phaser.GameObjects.Graphics;
  private activeTarget: {
    type: "crop" | "vault" | "swap" | "cat" | "house";
    id?: number;
    x: number;
    y: number;
    label: string;
  } | null = null;

  // Визуальные элементы растений
  private cropSprites: Map<number, Phaser.GameObjects.Sprite> = new Map();
  private koiFish: Phaser.GameObjects.Image[] = [];
  private catSprite!: Phaser.GameObjects.Image;

  constructor() {
    super({ key: "FarmScene" });
  }

  preload() {
    try {
      this.load.image("garden_world", "/crypto-garden-world.png");
      this.load.image("farmer_portrait", "/farmer-portrait.png");
      this.load.image("garden_cat", "/garden-cat.png");
      this.load.image("koi_sprite", "/koi-sprite.png");
      this.load.image("sakura_branch", "/sakura-branch.png");
      TextureGenerator.generateAll(this);
    } catch (e) {
      console.error("TextureGenerator failed:", e);
    }
  }

  create() {
    try {
      this.game.events.on("hotbar-slot-changed", (slot: number) => {
        const cropTypeBySlot: Record<number, number> = { 2: 0, 3: 0, 4: 1, 5: 2 };
        if (cropTypeBySlot[slot] !== undefined) this.selectedCropType = cropTypeBySlot[slot];
      });
      this.createAnimations();
      this.buildWorld();
      this.createPlayer();
      this.setupControls();
      this.createInteractiveUI();
      this.createAtmosphereEffects();

      // Слушатель обновления роста культур
      this.time.addEvent({
        delay: 3000,
        callback: () => {
          cropManager.updateGrowth();
          this.syncCropSprites();
        },
        loop: true,
      });

      // Слушатель клика мыши по карте для Click-to-Move
      this.input.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
        // Игнорируем клик, если нажата кнопка в UI
        if (pointer.rightButtonDown()) return;
        this.targetPoint = new Phaser.Math.Vector2(pointer.worldX, pointer.worldY);
        this.isMovingToTarget = true;
      });

      // Запускаем фоновую музыку при первом клике пользователя
      this.input.once("pointerdown", () => {
        sound.startMusic();
      });
    } catch (e: any) {
      console.error("Error during FarmScene.create:", e);
      this.add.text(20, 20, "Scene Load Error: " + (e?.message || e), {
        fontSize: "14px",
        color: "#ff4444",
        backgroundColor: "#000000",
      }).setDepth(9999);
    }
  }

  // ─── Анимации персонажа ───────────────────────────────────────────────────
  private createAnimations() {
    if (this.anims.exists("walk_down")) return;

    // Down (row 0)
    this.anims.create({
      key: "walk_down",
      frames: this.anims.generateFrameNumbers("farmer_sheet", { start: 0, end: 3 }),
      frameRate: 8,
      repeat: -1,
    });
    this.anims.create({
      key: "idle_down",
      frames: [{ key: "farmer_sheet", frame: 0 }],
      frameRate: 1,
    });

    // Left (row 1)
    this.anims.create({
      key: "walk_left",
      frames: this.anims.generateFrameNumbers("farmer_sheet", { start: 4, end: 7 }),
      frameRate: 8,
      repeat: -1,
    });
    this.anims.create({
      key: "idle_left",
      frames: [{ key: "farmer_sheet", frame: 4 }],
      frameRate: 1,
    });

    // Right (row 2)
    this.anims.create({
      key: "walk_right",
      frames: this.anims.generateFrameNumbers("farmer_sheet", { start: 8, end: 11 }),
      frameRate: 8,
      repeat: -1,
    });
    this.anims.create({
      key: "idle_right",
      frames: [{ key: "farmer_sheet", frame: 8 }],
      frameRate: 1,
    });

    // Up (row 3)
    this.anims.create({
      key: "walk_up",
      frames: this.anims.generateFrameNumbers("farmer_sheet", { start: 12, end: 15 }),
      frameRate: 8,
      repeat: -1,
    });
    this.anims.create({
      key: "idle_up",
      frames: [{ key: "farmer_sheet", frame: 12 }],
      frameRate: 1,
    });
  }

  // ─── Построение карты мира в точности по референсу ────────────────────────
  private buildWorld() {
    const mapW = 1672;
    const mapH = 941;

    // Full-scene hand-pixeled environment; gameplay objects remain independent
    // Phaser objects so crops, movement, collisions and interactions stay live.
    this.add.image(mapW / 2, mapH / 2, "garden_world").setDisplaySize(mapW, mapH).setDepth(0);
    this.createWindFoliage();

    // Спящий кот на крыльце; дом, пруд и лавки уже нарисованы в world-арте.
    this.catSprite = this.add.image(465, 412, "garden_cat")
      .setDisplaySize(124, 75)
      .setOrigin(0.5, 0.86)
      .setDepth(373)
      .setInteractive({ cursor: "pointer" });
    const restingCatScale = this.catSprite.scaleY;
    this.tweens.add({
      targets: this.catSprite,
      scaleY: { from: restingCatScale * 0.985, to: restingCatScale * 1.015 },
      duration: 2100,
      yoyo: true,
      repeat: -1,
      ease: "Sine.easeInOut",
    });

    this.createLivingPond();

    const addBuildingSign = (x: number, y: number, title: string) => {
      const sign = this.add.container(x, y).setDepth(y + 1);
      const board = this.add.graphics();
      board.fillStyle(0x362218, 0.96);
      board.fillRoundedRect(-52, -15, 104, 30, 4);
      board.lineStyle(2, 0xc18c53, 1);
      board.strokeRoundedRect(-52, -15, 104, 30, 4);
      const text = this.add.text(0, 0, title, {
        fontFamily: "Inter, system-ui, sans-serif",
        fontSize: "22px",
        color: "#fff0d3",
        fontStyle: "bold",
        stroke: "#362218",
        strokeThickness: 3,
      }).setOrigin(0.5).setScale(0.72);
      sign.add([board, text]);
    };
    addBuildingSign(1160, 191, "Vault");
    addBuildingSign(1460, 334, "Swap");

    // Интерактивные участки располагаются поверх нарисованных на фоне грядок.
    this.createGardenBedsLayout();
  }

  // ─── Размещение грядок и растений ─────────────────────────────────────────
  private createGardenBedsLayout() {
    // Синхронизация растений из CropManager
    this.syncCropSprites();
  }

  private syncCropSprites() {
    cropManager.plots.forEach((plot) => {
      let sprite = this.cropSprites.get(plot.id);
      const frameIdx = plot.cropType * 4 + plot.stage;

      if (!sprite) {
        sprite = this.add.sprite(plot.x, plot.y - 4, "crops_sheet", frameIdx).setScale(1.65);
        sprite.setDepth(plot.y);
        sprite.setInteractive({ cursor: "pointer" });
        sprite.on("pointerdown", () => {
          this.handleInteraction(plot.id);
        });
        this.cropSprites.set(plot.id, sprite);

        // Лёгкий ветер покачивает все стадии растения, цветы сияют при созревании.
        this.tweens.add({
          targets: sprite,
          angle: { from: plot.stage === 3 ? -2.4 : -1.2, to: plot.stage === 3 ? 2.4 : 1.2 },
          duration: 1550 + (plot.id % 4) * 190,
          yoyo: true,
          repeat: -1,
          ease: "Sine.easeInOut",
          delay: (plot.id % 5) * 110,
        });

        if (plot.stage === 3) {
          // Мягкое фиолетовое сияние над созревшими цветами Magic Bloom.
          if (plot.cropType === 0) {
            const aura = this.add.circle(plot.x, plot.y - 8, 12, 0xd070ff, 0.22).setDepth(plot.y - 1);
            this.tweens.add({
              targets: aura,
              alpha: { from: 0.1, to: 0.35 },
              scale: { from: 0.9, to: 1.25 },
              duration: 1400,
              yoyo: true,
              repeat: -1,
            });
          }
        }
      } else {
        sprite.setFrame(frameIdx);
      }
    });
  }

  // ─── Персонаж фермера ──────────────────────────────────────────────────────
  private createPlayer() {
    // Начальная позиция персонажа точно как на скриншоте (перед грядкой)
    this.player = this.physics.add.sprite(750, 570, "farmer_sheet", 0).setVisible(false);
    this.player.setDepth(370);
    this.player.setSize(18, 14);
    this.player.setOffset(7, 18);
    this.player.setCollideWorldBounds(true);
    this.playerVisual = this.add.image(this.player.x, this.player.y, "farmer_portrait")
      .setDisplaySize(108, 118)
      .setOrigin(0.5, 0.94)
      .setDepth(this.player.y + 12);

    // Камера плавно следует за персонажем (полноэкранный режим)
    this.cameras.main.startFollow(this.player, true, 0.08, 0.08);
    this.cameras.main.setBounds(0, 0, 1672, 941);
    const fitScene = (gameSize: Phaser.Structs.Size) => {
      const camera = this.cameras.main;
      const fitZoom = Math.min(gameSize.width / 1672, gameSize.height / 941);
      camera.setZoom(Math.max(0.55, fitZoom));
    };
    fitScene(this.scale.gameSize);
    this.scale.on(Phaser.Scale.Events.RESIZE, fitScene);
  }

  private createLivingPond() {
    const ripples = [
      { x: 275, y: 690, delay: 0 },
      { x: 455, y: 760, delay: 650 },
      { x: 590, y: 850, delay: 1250 },
      { x: 180, y: 820, delay: 900 },
      { x: 365, y: 900, delay: 350 },
    ];
    ripples.forEach(({ x, y, delay }) => {
      const ring = this.add.ellipse(x, y, 32, 10)
        .setStrokeStyle(2, 0x9de9ff, 0.68)
        .setFillStyle(0x82d9f5, 0.05)
        .setDepth(5);
      this.tweens.add({
        targets: ring,
        scaleX: { from: 0.55, to: 2.2 },
        scaleY: { from: 0.6, to: 1.5 },
        alpha: { from: 0.7, to: 0 },
        duration: 2100,
        delay,
        repeat: -1,
        repeatDelay: 250,
        ease: "Sine.easeOut",
      });
    });

    this.koiFish = [
      { x: 230, y: 650, distance: 70, duration: 6500 },
      { x: 390, y: 755, distance: -58, duration: 7600 },
    ].map(({ x, y, distance, duration }) => {
      const fish = this.add.image(x, y, "koi_sprite").setDisplaySize(72, 36).setDepth(y + 2);
      fish.flipX = distance < 0;
      this.tweens.add({
        targets: fish,
        x: x + distance,
        y: y + (distance > 0 ? 12 : -10),
        duration,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
        onYoyo: () => { fish.flipX = !fish.flipX; },
        onRepeat: () => { fish.flipX = !fish.flipX; },
      });
      return fish;
    });

    this.add.particles(88, 410, "sparkle_particle", {
      x: { min: -25, max: 55 },
      y: { min: -8, max: 22 },
      lifespan: 1700,
      speedX: { min: -8, max: 8 },
      speedY: { min: 18, max: 50 },
      scale: { start: 0.65, end: 0 },
      alpha: { start: 0.7, end: 0 },
      tint: 0x9feaff,
      quantity: 1,
      frequency: 280,
    }).setDepth(6);
  }

  private createLanternLighting() {
    if (!this.textures.exists("lantern_glow")) {
      const texture = this.textures.createCanvas("lantern_glow", 128, 128);
      if (!texture) return;
      const context = texture.getContext();
      const gradient = context.createRadialGradient(64, 64, 2, 64, 64, 64);
      gradient.addColorStop(0, "rgba(255, 207, 105, 0.46)");
      gradient.addColorStop(0.34, "rgba(255, 173, 71, 0.2)");
      gradient.addColorStop(1, "rgba(255, 146, 48, 0)");
      context.fillStyle = gradient;
      context.fillRect(0, 0, 128, 128);
      texture.refresh();
    }

    [
      { x: 390, y: 320 }, { x: 860, y: 355 }, { x: 1130, y: 420 },
      { x: 1430, y: 720 }, { x: 780, y: 845 }, { x: 215, y: 680 },
    ].forEach(({ x, y }, index) => {
      const glow = this.add.image(x, y, "lantern_glow")
        .setDisplaySize(210, 210)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setAlpha(0.54)
        .setDepth(12);
      const glowScaleX = glow.scaleX;
      const glowScaleY = glow.scaleY;
      this.tweens.add({
        targets: glow,
        alpha: { from: 0.38, to: 0.62 },
        scaleX: { from: glowScaleX * 0.94, to: glowScaleX * 1.06 },
        scaleY: { from: glowScaleY * 0.94, to: glowScaleY * 1.06 },
        duration: 1700 + index * 240,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
      });
    });
  }

  private createWindFoliage() {
    const branches = [
      { x: 720, y: 70, scale: 0.1, delay: 0 },
      { x: 1370, y: 125, scale: 0.09, delay: 520 },
      { x: 1640, y: 430, scale: 0.085, delay: 980 },
    ];
    branches.forEach(({ x, y, scale, delay }) => {
      const branch = this.add.image(x, y, "sakura_branch")
        .setScale(scale)
        .setOrigin(0.5, 0.38)
        .setDepth(22);
      this.tweens.add({
        targets: branch,
        angle: { from: -1.1, to: 1.1 },
        scaleX: { from: scale * 0.99, to: scale * 1.01 },
        duration: 2700 + delay,
        delay,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
      });
    });

    if (!this.textures.exists("wind_grass")) {
      const texture = this.textures.createCanvas("wind_grass", 18, 28);
      if (texture) {
        const context = texture.getContext();
        context.fillStyle = "#284f30";
        context.fillRect(4, 15, 3, 11);
        context.fillRect(11, 12, 3, 14);
        context.fillRect(7, 7, 3, 19);
        context.fillStyle = "#73a95a";
        context.fillRect(5, 12, 2, 12);
        context.fillRect(12, 9, 2, 13);
        context.fillRect(8, 4, 2, 17);
        context.fillStyle = "#a1c96b";
        context.fillRect(8, 4, 2, 5);
        texture.refresh();
      }
    }

    [
      { x: 690, y: 382 }, { x: 1085, y: 450 }, { x: 1360, y: 545 },
      { x: 720, y: 830 }, { x: 1290, y: 820 }, { x: 530, y: 580 },
    ].forEach(({ x, y }, index) => {
      const grass = this.add.image(x, y, "wind_grass")
        .setScale(1.05 + (index % 3) * 0.12)
        .setOrigin(0.5, 1)
        .setAlpha(0.8)
        .setDepth(y - 1);
      const baseScaleX = grass.scaleX;
      this.tweens.add({
        targets: grass,
        angle: { from: -3.2, to: 3.2 },
        scaleX: { from: baseScaleX * 0.96, to: baseScaleX * 1.04 },
        duration: 1900 + (index % 4) * 320,
        delay: index * 145,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
      });
    });
  }

  // ─── Управление (Клавиатура + Мышь) ─────────────────────────────────────────
  private setupControls() {
    if (!this.input.keyboard) return;

    this.cursors = this.input.keyboard.createCursorKeys();
    this.wasd = {
      W: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W),
      A: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A),
      S: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S),
      D: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D),
      E: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.E),
      I: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.I),
      M: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.M),
    };

    // Клавиша [E] — взаимодействие с ближайшим объектом
    this.wasd.E.on("down", () => {
      if (this.activeTarget) {
        if (this.activeTarget.type === "crop" && this.activeTarget.id !== undefined) {
          const plot = cropManager.plots.find((p) => p.id === this.activeTarget!.id);
          if (plot) this.handleInteraction(plot.id);
        } else if (this.activeTarget.type === "vault") {
          this.game.events.emit("open-vault");
        } else if (this.activeTarget.type === "swap") {
          this.game.events.emit("open-swap");
        } else if (this.activeTarget.type === "cat") {
          this.petCat();
        }
      }
    });

    // Клавиша [I] — инвентарь
    this.wasd.I.on("down", () => {
      this.game.events.emit("toggle-inventory");
    });

    // Клавиша [M] — карта
    this.wasd.M.on("down", () => {
      this.game.events.emit("toggle-map");
    });
  }

  // ─── Интерактивный HUD: Белая рамка фокуса и подсказка [E] ──────────────────
  private createInteractiveUI() {
    // Белая рамка выделения активного растения
    this.selectionBox = this.add.graphics().setDepth(999);

    // Контейнер с контекстной подсказкой [E Собрать урожай]
    this.interactPromptContainer = this.add.container(0, 0).setDepth(1000).setVisible(false);

    this.promptBg = this.add.graphics();
    this.promptKeyBg = this.add.graphics();

    // Белая клавиша с черной буквой 'E'
    this.promptKeyText = this.add.text(0, 0, "E", {
      fontFamily: "Inter, 'Segoe UI', system-ui, -apple-system, sans-serif",
      fontSize: "20px",
      color: "#181124",
      fontStyle: "bold",
      resolution: 3,
    }).setOrigin(0.5, 0.5).setScale(0.5);

    // Четкий антиалиасинг текст действия (высокое разрешение + даунскейл)
    this.promptLabelText = this.add.text(0, 0, "Собрать урожай", {
      fontFamily: "Inter, 'Segoe UI', system-ui, -apple-system, sans-serif",
      fontSize: "22px",
      color: "#ffffff",
      fontStyle: "600",
      resolution: 3,
    }).setOrigin(0, 0.5).setScale(0.5);

    this.interactPromptContainer.add([
      this.promptBg,
      this.promptKeyBg,
      this.promptKeyText,
      this.promptLabelText,
    ]);
  }

  // ─── Атмосферные эффекты (Падающие лепестки сакуры) ─────────────────────────
  private createAtmosphereEffects() {
    // Падающие розовые лепестки сакуры, плывущие по ветру
    const emitter = this.add.particles(0, 0, "petal_particle", {
      x: { min: 0, max: 1672 },
      y: -20,
      lifespan: 8000,
      speedX: { min: -25, max: -10 },
      speedY: { min: 25, max: 45 },
      rotate: { min: 0, max: 360 },
      scale: { start: 1, end: 0.8 },
      alpha: { start: 0.8, end: 0.4 },
      quantity: 1,
      frequency: 580,
    });
    emitter.setDepth(600);

    const driftingLeaves = this.add.particles(0, 0, "petal_particle", {
      x: { min: 0, max: 1672 },
      y: { min: 0, max: 120 },
      lifespan: 9000,
      speedX: { min: -15, max: 18 },
      speedY: { min: 8, max: 22 },
      rotate: { min: 0, max: 360 },
      scale: { start: 0.85, end: 0.55 },
      alpha: { start: 0.7, end: 0.15 },
      tint: [0xb4d878, 0x8dbd62, 0xe89cb7],
      quantity: 1,
      frequency: 1100,
    }).setDepth(600);
    void driftingLeaves;

    this.createLanternLighting();

  }

  // ─── Обработка взаимодействий (Сбор урожая, полив, котик) ────────────────────
  private handleInteraction(plotId: number) {
    const plot = cropManager.plots.find((candidate) => candidate.id === plotId);
    if (!plot) return;
    if (plot.stage === 3) {
      // Сбор урожая
      const res = cropManager.harvestPlot(plot.id);
      if (res.success) {
        sound.playHarvest();
        questManager.recordHarvest();

        // Эффект взрыва искр
        this.add.particles(plot.x, plot.y - 10, "sparkle_particle", {
          speed: { min: 40, max: 90 },
          angle: { min: 0, max: 360 },
          scale: { start: 1.2, end: 0 },
          lifespan: 500,
          quantity: 12,
          emitting: false,
        }).explode();

        // Уведомление в React
        this.game.events.emit("harvest-success", {
          cropType: res.cropType,
          amount: res.rewardAmount,
        });

        this.syncCropSprites();
      }
    } else if (!plot.planted) {
      if (cropManager.plantSeed(plot.id, this.selectedCropType)) {
        sound.playHarvest();
        this.syncCropSprites();
      }
    } else if (!plot.watered) {
      cropManager.waterPlot(plot.id);
      sound.playWater();
      this.syncCropSprites();
    }
  }

  private petCat() {
    sound.playMeow();
    // Сердечко над котиком
    const heart = this.add.text(this.catSprite.x, this.catSprite.y - 15, "❤️", { fontSize: "14px" }).setDepth(1000);
    this.tweens.add({
      targets: heart,
      y: heart.y - 20,
      alpha: 0,
      duration: 1000,
      onComplete: () => heart.destroy(),
    });
  }

  // ─── Игровой цикл Update ───────────────────────────────────────────────────
  update(time: number) {
    let vx = 0;
    let vy = 0;
    const speed = 135;

    // 1. Управление с клавиатуры (WASD / Стрелки)
    if (this.wasd.A.isDown || this.cursors.left.isDown) vx = -speed;
    else if (this.wasd.D.isDown || this.cursors.right.isDown) vx = speed;

    if (this.wasd.W.isDown || this.cursors.up.isDown) vy = -speed;
    else if (this.wasd.S.isDown || this.cursors.down.isDown) vy = speed;

    // Если нажата клавиша клавиатуры — отменяем клик мыши
    if (vx !== 0 || vy !== 0) {
      this.isMovingToTarget = false;
      this.targetPoint = null;
    }

    // 2. Движение по клику мыши (Click-to-Move)
    if (this.isMovingToTarget && this.targetPoint) {
      const dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, this.targetPoint.x, this.targetPoint.y);
      if (dist < 5) {
        this.isMovingToTarget = false;
        this.targetPoint = null;
        vx = 0;
        vy = 0;
      } else {
        const angle = Phaser.Math.Angle.Between(this.player.x, this.player.y, this.targetPoint.x, this.targetPoint.y);
        vx = Math.cos(angle) * speed;
        vy = Math.sin(angle) * speed;
      }
    }

    this.player.setVelocity(vx, vy);
    const moving = vx !== 0 || vy !== 0;
    this.playerVisual.setPosition(
      this.player.x,
      this.player.y + Math.sin(time / (moving ? 65 : 420)) * (moving ? 2.5 : 0.8),
    );
    this.playerVisual.setFlipX(vx < 0);

    // 3. Анимации персонажа
    if (vx !== 0 || vy !== 0) {
      if (Math.abs(vx) > Math.abs(vy)) {
        if (vx < 0) this.player.anims.play("walk_left", true);
        else this.player.anims.play("walk_right", true);
      } else {
        if (vy < 0) this.player.anims.play("walk_up", true);
        else this.player.anims.play("walk_down", true);
      }

      // Звуки шагов
      if (time - this.lastStepTime > 320) {
        sound.playStep();
        this.lastStepTime = time;
      }
    } else {
      const curAnim = this.player.anims.currentAnim?.key;
      if (curAnim?.includes("walk")) {
        const dir = curAnim.replace("walk_", "idle_");
        this.player.anims.play(dir, true);
      }
    }

    // Y-sorting: персонаж проходит за деревьями и постройками
    this.player.setDepth(this.player.y + 12);
    this.playerVisual.setDepth(this.player.y + 13);

    // 4. Проверка ближайших интерактивных объектов
    this.checkNearbyInteractions();
  }

  // ─── Проверка контекстных подсказок ─────────────────────────────────────────
  private checkNearbyInteractions() {
    const px = this.player.x;
    const py = this.player.y;
    let closestDist = 999;
    let targetObj: typeof this.activeTarget = null;

    // Проверяем растения
    cropManager.plots.forEach((plot) => {
      const d = Phaser.Math.Distance.Between(px, py, plot.x, plot.y);
      if (d < 50 && d < closestDist) {
        closestDist = d;
        const label = plot.stage === 3 ? "Собрать урожай" : !plot.planted ? "Посадить семена" : plot.watered ? "Растет..." : "Полить";
        targetObj = { type: "crop", id: plot.id, x: plot.x, y: plot.y, label };
      }
    });

    // Проверяем Vault
    const vaultDist = Phaser.Math.Distance.Between(px, py, 1170, 235);
    if (vaultDist < 60 && vaultDist < closestDist) {
      closestDist = vaultDist;
      targetObj = { type: "vault", x: 1170, y: 205, label: "Открыть Vault" };
    }

    // Проверяем Swap
    const swapDist = Phaser.Math.Distance.Between(px, py, 1450, 305);
    if (swapDist < 60 && swapDist < closestDist) {
      closestDist = swapDist;
      targetObj = { type: "swap", x: 1450, y: 275, label: "Открыть Swap" };
    }

    // Проверяем Котика
    const catDist = Phaser.Math.Distance.Between(px, py, 470, 412);
    if (catDist < 45 && catDist < closestDist) {
      closestDist = catDist;
      targetObj = { type: "cat", x: 470, y: 402, label: "Погладить котика" };
    }

    this.activeTarget = targetObj;
    this.selectionBox.clear();

    if (this.activeTarget) {
      this.promptLabelText.setText(this.activeTarget.label);

      // Рассчитываем точную ширину плашки по размеру текста
      const labelWidth = this.promptLabelText.width * 0.5;
      const padX = 8;
      const keySize = 18;
      const spacing = 8;
      const totalWidth = padX + keySize + spacing + labelWidth + padX + 2;
      const height = 26;
      const halfW = totalWidth / 2;

      this.promptBg.clear();
      // Аутентичный темный бейдж (как на референсе)
      this.promptBg.fillStyle(0x1e1329, 0.94);
      this.promptBg.lineStyle(1.5, 0x583b70, 0.95);
      this.promptBg.fillRoundedRect(-halfW, -height / 2, totalWidth, height, 6);
      this.promptBg.strokeRoundedRect(-halfW, -height / 2, totalWidth, height, 6);

      // Белая квадратная клавиша [E] слева
      this.promptKeyBg.clear();
      this.promptKeyBg.fillStyle(0xffffff, 1);
      const keyLeft = -halfW + padX;
      this.promptKeyBg.fillRoundedRect(keyLeft, -keySize / 2, keySize, keySize, 4);

      this.promptKeyText.setPosition(keyLeft + keySize / 2, 0);

      // Четкий антиалиасинг текст действия справа
      this.promptLabelText.setPosition(keyLeft + keySize + spacing, 0);

      this.interactPromptContainer.setPosition(this.activeTarget.x, this.activeTarget.y - 30);
      this.interactPromptContainer.setVisible(true);

      // Если цель — растение, рисуем белую рамку выделения ровно как на референсе!
      if (this.activeTarget.type === "crop") {
        this.selectionBox.lineStyle(1.5, 0xffffff, 0.95);
        this.selectionBox.strokeRect(this.activeTarget.x - 14, this.activeTarget.y - 18, 28, 28);
      }
    } else {
      this.interactPromptContainer.setVisible(false);
    }
  }
}
