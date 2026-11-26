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
  private koiFish!: Phaser.GameObjects.Sprite;
  private catSprite!: Phaser.GameObjects.Sprite;

  constructor() {
    super({ key: "FarmScene" });
  }

  preload() {
    try {
      TextureGenerator.generateAll(this);
    } catch (e) {
      console.error("TextureGenerator failed:", e);
    }
  }

  create() {
    try {
      this.game.events.on("hotbar-slot-changed", (slot: number) => {
        if (slot >= 2 && slot <= 5) this.selectedCropType = slot - 2;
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
    const mapW = 1600;
    const mapH = 1100;

    // 1. Зеленый фон травы на всю область экрана
    for (let x = 0; x < mapW; x += 32) {
      for (let y = 0; y < mapH; y += 32) {
        this.add.image(x + 16, y + 16, "tile_grass").setDepth(0);
      }
    }

    // 2. Сеть каменных дорожек
    const pathCoords = [
      // Дорожка от дома к центру
      [220, 360], [250, 360], [280, 370], [310, 390], [340, 410], [370, 420], [400, 420],
      // Вверх к Vault и Swap
      [420, 380], [440, 340], [460, 290], [500, 250], [540, 220], [580, 210], [620, 210], [660, 210],
      [700, 210], [740, 210], [780, 220], [820, 230],
      // Вниз к пруду и причалу
      [220, 390], [220, 420], [230, 450], [240, 480], [240, 510],
    ];

    pathCoords.forEach(([px, py]) => {
      this.add.image(px, py, "tile_path").setDepth(1);
    });

    // 3. Водоем, водопад и мостик (слева)
    const pond = this.add.image(110, 480, "pond_view").setDepth(2);
    this.physics.add.existing(pond, true);

    // Плавающий карп кои (строго внутри синей воды пруда)
    this.koiFish = this.add.sprite(95, 490, "koi_fish").setDepth(3);
    this.tweens.add({
      targets: this.koiFish,
      x: 122,
      y: 496,
      duration: 3200,
      yoyo: true,
      repeat: -1,
      ease: "Sine.easeInOut",
      onYoyo: () => {
        this.koiFish.flipX = !this.koiFish.flipX;
      },
    });

    // 4. Уютный домик игрока (слева сверху)
    const house = this.add.image(170, 230, "farmhouse").setDepth(170);
    this.physics.add.existing(house, true);
    const houseBody = house.body as Phaser.Physics.Arcade.StaticBody;
    houseBody.setSize(96, 60);
    houseBody.setOffset(16, 50);

    // Спящий котик на крыльце
    this.catSprite = this.add.sprite(250, 335, "sleeping_cat").setDepth(335).setInteractive({ cursor: "pointer" });
    this.tweens.add({
      targets: this.catSprite,
      scaleY: 1.08,
      duration: 1200,
      yoyo: true,
      repeat: -1,
      ease: "Sine.easeInOut",
    });

    // 5. Здания: Granary Vault и Raydium Swap (справа сверху)
    const vault = this.add.image(660, 160, "vault_building").setDepth(160);
    this.physics.add.existing(vault, true);
    const vaultBody = vault.body as Phaser.Physics.Arcade.StaticBody;
    vaultBody.setSize(72, 48);
    vaultBody.setOffset(12, 38);

    const swap = this.add.image(850, 165, "swap_building").setDepth(165);
    this.physics.add.existing(swap, true);
    const swapBody = swap.body as Phaser.Physics.Arcade.StaticBody;
    swapBody.setSize(72, 48);
    swapBody.setOffset(12, 38);

    // ─── Вывеска Granary Vault (Четкий HD текст с иконкой по референсу) ───
    const vaultSignContainer = this.add.container(660, 184).setDepth(161);
    const vsBg = this.add.graphics();
    vsBg.fillStyle(0xf8f4eb, 0.98);
    vsBg.lineStyle(1.5, 0x5a3b22, 1);
    vsBg.fillRoundedRect(-32, -10, 64, 20, 4);
    vsBg.strokeRoundedRect(-32, -10, 64, 20, 4);

    const vsIcon = this.add.text(-22, 0, "◎", {
      fontFamily: "Inter, 'Segoe UI', system-ui, sans-serif",
      fontSize: "18px",
      color: "#5a3b22",
      fontStyle: "bold",
      resolution: 3,
    }).setOrigin(0.5, 0.5).setScale(0.5);

    const vsText = this.add.text(-12, 0, "Vault", {
      fontFamily: "Inter, 'Segoe UI', system-ui, sans-serif",
      fontSize: "20px",
      color: "#2e1a0e",
      fontStyle: "bold",
      resolution: 3,
    }).setOrigin(0, 0.5).setScale(0.5);

    vaultSignContainer.add([vsBg, vsIcon, vsText]);

    // ─── Вывеска Swap (Четкий HD текст с иконкой по референсу) ────────────
    const swapSignContainer = this.add.container(850, 168).setDepth(166);
    const swBg = this.add.graphics();
    swBg.fillStyle(0xf8f4eb, 0.98);
    swBg.lineStyle(1.5, 0x5a3b22, 1);
    swBg.fillRoundedRect(-32, -10, 64, 20, 4);
    swBg.strokeRoundedRect(-32, -10, 64, 20, 4);

    const swIcon = this.add.text(-22, 0, "⇄", {
      fontFamily: "Inter, 'Segoe UI', system-ui, sans-serif",
      fontSize: "18px",
      color: "#5a3b22",
      fontStyle: "bold",
      resolution: 3,
    }).setOrigin(0.5, 0.5).setScale(0.5);

    const swText = this.add.text(-12, 0, "Swap", {
      fontFamily: "Inter, 'Segoe UI', system-ui, sans-serif",
      fontSize: "20px",
      color: "#2e1a0e",
      fontStyle: "bold",
      resolution: 3,
    }).setOrigin(0, 0.5).setScale(0.5);

    swapSignContainer.add([swBg, swIcon, swText]);

    // 6. Деревья сакуры (розовые цветущие кроны)
    const trees = [
      { x: 380, y: 120 },
      { x: 960, y: 150 },
      { x: 970, y: 390 },
      { x: 980, y: 560 },
      { x: 340, y: 570 },
    ];
    trees.forEach((t) => {
      const tree = this.add.image(t.x, t.y, "sakura_tree").setDepth(t.y + 40);
      this.physics.add.existing(tree, true);
      const tb = tree.body as Phaser.Physics.Arcade.StaticBody;
      tb.setSize(24, 24);
      tb.setOffset(36, 80);
    });

    // 7. Фонари с теплым свечением
    const lanterns = [
      { x: 215, y: 470 }, // у пирса
      { x: 505, y: 220 }, // у дороги к саду
      { x: 585, y: 160 }, // у Vault
      { x: 760, y: 420 }, // у грядок
      { x: 740, y: 550 },
    ];
    lanterns.forEach((l) => {
      this.add.image(l.x, l.y, "lantern_post").setDepth(l.y);
      // Мягкое теплое свечение фонаря
      const glow = this.add.circle(l.x, l.y - 12, 28, 0xffbb33, 0.15).setDepth(l.y - 1);
      this.tweens.add({
        targets: glow,
        alpha: 0.25,
        scale: 1.1,
        duration: 1500 + Math.random() * 800,
        yoyo: true,
        repeat: -1,
      });
    });

    // 8. Деревянные заборы
    const fences = [
      { x: 440, y: 330 },
      { x: 610, y: 330 },
      { x: 440, y: 430 },
      { x: 440, y: 530 },
      { x: 760, y: 480 },
      { x: 760, y: 530 },
      { x: 860, y: 540 },
    ];
    fences.forEach((f) => {
      this.add.image(f.x, f.y, "fence_wood").setDepth(f.y);
    });

    // 9. Грядки с культурами
    this.createGardenBedsLayout();
  }

  // ─── Размещение грядок и растений ─────────────────────────────────────────
  private createGardenBedsLayout() {
    // 5 больших грядок (размер 96x56, ровно центрированы под 3 растения)
    const bedLocations = [
      { x: 530, y: 310 },
      { x: 700, y: 310 },
      { x: 530, y: 400 },
      { x: 530, y: 490 },
      { x: 700, y: 490 },
    ];

    bedLocations.forEach((b) => {
      this.add.image(b.x, b.y, "garden_bed").setDepth(b.y - 10);
    });

    // Синхронизация растений из CropManager
    this.syncCropSprites();
  }

  private syncCropSprites() {
    cropManager.plots.forEach((plot) => {
      let sprite = this.cropSprites.get(plot.id);
      const frameIdx = plot.cropType * 4 + plot.stage;

      if (!sprite) {
        sprite = this.add.sprite(plot.x, plot.y - 4, "crops_sheet", frameIdx);
        sprite.setDepth(plot.y);
        sprite.setInteractive({ cursor: "pointer" });
        sprite.on("pointerdown", () => {
          this.handleInteraction(plot);
        });
        this.cropSprites.set(plot.id, sprite);

        // Для зрелых цветов добавляем покачивание и магическое сияние
        if (plot.stage === 3) {
          this.tweens.add({
            targets: sprite,
            angle: { from: -2, to: 2 },
            duration: 1800 + (plot.id % 4) * 200,
            yoyo: true,
            repeat: -1,
            ease: "Sine.easeInOut",
          });

          // Мягкое фиолетовое сияние над созревшими цветами Magic Bloom (как на референсе)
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
    this.player = this.physics.add.sprite(445, 365, "farmer_sheet", 0);
    this.player.setDepth(370);
    this.player.setSize(18, 14);
    this.player.setOffset(7, 18);
    this.player.setCollideWorldBounds(true);

    // Камера плавно следует за персонажем (полноэкранный режим)
    this.cameras.main.startFollow(this.player, true, 0.08, 0.08);
    this.cameras.main.setBounds(0, 0, 1600, 1100);
    this.cameras.main.setZoom(2.2); // zoomed in for tighter framing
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
          if (plot) this.handleInteraction(plot);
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
      x: { min: 0, max: 1024 },
      y: -20,
      lifespan: 8000,
      speedX: { min: -25, max: -10 },
      speedY: { min: 25, max: 45 },
      rotate: { min: 0, max: 360 },
      scale: { start: 1, end: 0.8 },
      alpha: { start: 0.8, end: 0.4 },
      quantity: 1,
      frequency: 350,
    });
    emitter.setDepth(600);

    // Теплое вечернее освещение в золотисто-фиолетовой гамме (как на референсе)
    const ambientLight = this.add.rectangle(512, 340, 1024, 680, 0x4a2561, 0.07);
    ambientLight.setDepth(700);
    ambientLight.setScrollFactor(0);
  }

  // ─── Обработка взаимодействий (Сбор урожая, полив, котик) ────────────────────
  private handleInteraction(plot: CropPlot) {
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
    const vaultDist = Phaser.Math.Distance.Between(px, py, 660, 200);
    if (vaultDist < 60 && vaultDist < closestDist) {
      closestDist = vaultDist;
      targetObj = { type: "vault", x: 660, y: 190, label: "Открыть Vault" };
    }

    // Проверяем Swap
    const swapDist = Phaser.Math.Distance.Between(px, py, 840, 210);
    if (swapDist < 60 && swapDist < closestDist) {
      closestDist = swapDist;
      targetObj = { type: "swap", x: 840, y: 200, label: "Открыть Swap" };
    }

    // Проверяем Котика
    const catDist = Phaser.Math.Distance.Between(px, py, 250, 335);
    if (catDist < 45 && catDist < closestDist) {
      closestDist = catDist;
      targetObj = { type: "cat", x: 250, y: 325, label: "Погладить котика" };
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
