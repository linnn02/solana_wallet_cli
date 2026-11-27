import Phaser from "phaser";

/**
 * TextureGenerator: процедурная генерация аутентичных pixel-art ассетов
 * в единой палитре референса (Stardew Valley / Eastward стиль).
 */
export class TextureGenerator {
  static generateAll(scene: Phaser.Scene) {
    this.createGrassTile(scene);
    this.createStonePath(scene);
    this.createFarmerSpriteSheet(scene);
    this.createFarmhouse(scene);
    this.createVaultBuilding(scene);
    this.createSwapBuilding(scene);
    this.createSakuraTree(scene);
    this.createPondAndWaterfall(scene);
    this.createGardenBeds(scene);
    this.createCropsSpriteSheet(scene);
    this.createLanternAndFence(scene);
    this.createSleepingCat(scene);
    this.createKoiFish(scene);
    this.createParticles(scene);
  }

  // ─── 1. Трава и земля ───────────────────────────────────────────────────────
  private static createGrassTile(scene: Phaser.Scene) {
    if (scene.textures.exists("tile_grass")) return;
    const canvas = scene.textures.createCanvas("tile_grass", 32, 32);
    if (!canvas) return;
    const ctx = canvas.getContext();

    // Базовый цвет травы
    ctx.fillStyle = "#3d713e";
    ctx.fillRect(0, 0, 32, 32);

    // Текстура и оттенки травинок
    ctx.fillStyle = "#346135";
    for (let i = 0; i < 20; i++) {
      const rx = (i * 7) % 32;
      const ry = (i * 13) % 32;
      ctx.fillRect(rx, ry, 2, 2);
    }

    ctx.fillStyle = "#4a8a4b";
    for (let i = 0; i < 15; i++) {
      const rx = (i * 11) % 32;
      const ry = (i * 17) % 32;
      ctx.fillRect(rx, ry, 1, 2);
    }

    // Розовые и белые цветочки на траве
    ctx.fillStyle = "#ffb6c1";
    ctx.fillRect(6, 8, 2, 2);
    ctx.fillRect(22, 24, 2, 2);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(18, 12, 1, 1);
    ctx.fillRect(10, 26, 1, 1);

    canvas.refresh();
  }

  // ─── 2. Каменная дорожка ───────────────────────────────────────────────────
  private static createStonePath(scene: Phaser.Scene) {
    if (scene.textures.exists("tile_path")) return;
    const canvas = scene.textures.createCanvas("tile_path", 32, 32);
    if (!canvas) return;
    const ctx = canvas.getContext();

    // Земляная основа
    ctx.fillStyle = "#4a6b43";
    ctx.fillRect(0, 0, 32, 32);

    // Округлые камни мостовой
    const stones = [
      { x: 4, y: 4, w: 10, h: 9, c: "#958c83", sh: "#6c635b" },
      { x: 17, y: 3, w: 11, h: 10, c: "#a89e95", sh: "#7a7169" },
      { x: 3, y: 16, w: 12, h: 12, c: "#8b8279", sh: "#5d554e" },
      { x: 18, y: 16, w: 11, h: 11, c: "#9c9288", sh: "#6e665d" },
    ];

    stones.forEach((s) => {
      // Тень камня
      ctx.fillStyle = s.sh;
      ctx.fillRect(s.x, s.y + 1, s.w, s.h);
      // Верх камня
      ctx.fillStyle = s.c;
      ctx.fillRect(s.x + 1, s.y, s.w - 2, s.h - 1);
      // Блик
      ctx.fillStyle = "#c2b8ae";
      ctx.fillRect(s.x + 2, s.y + 1, 2, 2);
    });

    canvas.refresh();
  }

  // ─── 3. Персонаж Садовода (Спрайтшит 4 направления x 4 кадра) ───────────────
  private static createFarmerSpriteSheet(scene: Phaser.Scene) {
    if (scene.textures.exists("farmer_sheet")) return;
    const w = 32;
    const h = 32;
    const cols = 4;
    const rows = 4; // 0: Down, 1: Left, 2: Right, 3: Up
    const canvas = scene.textures.createCanvas("farmer_sheet", w * cols, h * rows);
    if (!canvas) return;
    const ctx = canvas.getContext();

    for (let dir = 0; dir < 4; dir++) {
      for (let frame = 0; frame < 4; frame++) {
        const ox = frame * w;
        const oy = dir * h;
        const bob = frame % 2 === 1 ? -1 : 0;
        const legShift = frame === 1 ? -2 : frame === 3 ? 2 : 0;

        // Тело / Ноги
        ctx.fillStyle = "#2b1e15"; // ботинки
        if (dir === 0 || dir === 3) {
          ctx.fillRect(ox + 11 + legShift, oy + 26 + bob, 4, 4);
          ctx.fillRect(ox + 17 - legShift, oy + 26 + bob, 4, 4);
        } else if (dir === 1) { // Left
          ctx.fillRect(ox + 12 + legShift, oy + 26 + bob, 5, 4);
        } else { // Right
          ctx.fillRect(ox + 15 + legShift, oy + 26 + bob, 5, 4);
        }

        // Штаны / Комбинезон
        ctx.fillStyle = "#6d4e38";
        ctx.fillRect(ox + 11, oy + 19 + bob, 10, 8);
        ctx.fillStyle = "#553b28";
        ctx.fillRect(ox + 11, oy + 24 + bob, 10, 2); // тень

        // Рубашка
        ctx.fillStyle = "#f4ebd9";
        ctx.fillRect(ox + 10, oy + 13 + bob, 12, 7);

        // Лямки комбинезона
        ctx.fillStyle = "#6d4e38";
        if (dir !== 3) {
          ctx.fillRect(ox + 12, oy + 13 + bob, 2, 7);
          ctx.fillRect(ox + 18, oy + 13 + bob, 2, 7);
          ctx.fillStyle = "#d4af37"; // медные пуговицы
          ctx.fillRect(ox + 12, oy + 17 + bob, 2, 2);
          ctx.fillRect(ox + 18, oy + 17 + bob, 2, 2);
        }

        // Рюкзак на спине
        if (dir === 3 || dir === 1 || dir === 2) {
          ctx.fillStyle = "#3f2d1e";
          if (dir === 3) ctx.fillRect(ox + 11, oy + 14 + bob, 10, 7);
          if (dir === 1) ctx.fillRect(ox + 18, oy + 14 + bob, 4, 7);
          if (dir === 2) ctx.fillRect(ox + 10, oy + 14 + bob, 4, 7);
        }

        // Голова / Лицо
        ctx.fillStyle = "#ffd5a5";
        ctx.fillRect(ox + 11, oy + 8 + bob, 10, 7);

        // Глаза (если смотрим вниз или вбок)
        if (dir === 0) {
          ctx.fillStyle = "#221626";
          ctx.fillRect(ox + 13, oy + 11 + bob, 2, 2);
          ctx.fillRect(ox + 17, oy + 11 + bob, 2, 2);
          ctx.fillStyle = "#f59e9e"; // румянец
          ctx.fillRect(ox + 12, oy + 13 + bob, 2, 1);
          ctx.fillRect(ox + 18, oy + 13 + bob, 2, 1);
        } else if (dir === 1) { // Left
          ctx.fillStyle = "#221626";
          ctx.fillRect(ox + 12, oy + 11 + bob, 2, 2);
          ctx.fillStyle = "#f59e9e";
          ctx.fillRect(ox + 11, oy + 13 + bob, 2, 1);
        } else if (dir === 2) { // Right
          ctx.fillStyle = "#221626";
          ctx.fillRect(ox + 18, oy + 11 + bob, 2, 2);
          ctx.fillStyle = "#f59e9e";
          ctx.fillRect(ox + 19, oy + 13 + bob, 2, 1);
        }

        // Волосы
        ctx.fillStyle = "#2b2038";
        if (dir === 0) {
          ctx.fillRect(ox + 10, oy + 7 + bob, 12, 3);
          ctx.fillRect(ox + 10, oy + 10 + bob, 2, 4);
          ctx.fillRect(ox + 20, oy + 10 + bob, 2, 4);
        } else if (dir === 3) { // Back
          ctx.fillRect(ox + 10, oy + 7 + bob, 12, 8);
        } else {
          ctx.fillRect(ox + 11, oy + 7 + bob, 10, 7);
        }

        // Соломенная шляпа фермера с широкими полями
        ctx.fillStyle = "#d4a359";
        ctx.fillRect(ox + 6, oy + 5 + bob, 20, 3); // поля
        ctx.fillRect(ox + 9, oy + 1 + bob, 14, 4); // тулья
        ctx.fillStyle = "#a87734";
        ctx.fillRect(ox + 6, oy + 7 + bob, 20, 1); // тень полей
        ctx.fillStyle = "#4a3020"; // лента на шляпе
        ctx.fillRect(ox + 9, oy + 4 + bob, 14, 1);
      }
    }

    canvas.refresh();

    // Добавляем кадры в спрайтшит для анимаций персонажа
    for (let dir = 0; dir < rows; dir++) {
      for (let frame = 0; frame < cols; frame++) {
        const frameIndex = dir * cols + frame;
        canvas.add(frameIndex, 0, frame * w, dir * h, w, h);
      }
    }
  }

  // ─── 4. Уютный домик игрока (Farmhouse) ─────────────────────────────────────
  private static createFarmhouse(scene: Phaser.Scene) {
    if (scene.textures.exists("farmhouse")) return;
    const canvas = scene.textures.createCanvas("farmhouse", 128, 128);
    if (!canvas) return;
    const ctx = canvas.getContext();

    // 1. Деревянные стены
    ctx.fillStyle = "#6e472e";
    ctx.fillRect(16, 44, 96, 70);

    // Доски с текстурой
    ctx.fillStyle = "#553621";
    for (let y = 44; y < 114; y += 8) {
      ctx.fillRect(16, y, 96, 1);
    }

    // Фундамент из серого булыжника
    ctx.fillStyle = "#6a6560";
    ctx.fillRect(14, 112, 100, 8);
    ctx.fillStyle = "#4d4844";
    ctx.fillRect(14, 118, 100, 2);

    // 2. Крыша из фиолетовой черепицы (как на референсе)
    ctx.fillStyle = "#4b2d63";
    ctx.beginPath();
    ctx.moveTo(8, 48);
    ctx.lineTo(64, 8);
    ctx.lineTo(120, 48);
    ctx.fill();

    // Черепичные полосы
    ctx.strokeStyle = "#371e4a";
    ctx.lineWidth = 2;
    for (let r = 16; r < 50; r += 7) {
      ctx.beginPath();
      ctx.moveTo(8 + r, 48 - (r * 0.7));
      ctx.lineTo(120 - r, 48 - (r * 0.7));
      ctx.stroke();
    }

    // 3. Каменный дымоход с дымом
    ctx.fillStyle = "#7d746d";
    ctx.fillRect(24, 14, 14, 24);
    ctx.fillStyle = "#58504a";
    ctx.fillRect(22, 12, 18, 3);
    // Дымок
    ctx.fillStyle = "rgba(230, 230, 240, 0.6)";
    ctx.fillRect(28, 6, 6, 4);
    ctx.fillRect(32, 2, 8, 4);

    // 4. Дверь
    ctx.fillStyle = "#462917";
    ctx.fillRect(52, 74, 24, 38);
    ctx.fillStyle = "#d4af37"; // ручка
    ctx.fillRect(70, 92, 2, 3);

    // 5. Окна с теплым светом
    const drawWindow = (x: number, y: number) => {
      ctx.fillStyle = "#2d1a0d";
      ctx.fillRect(x - 2, y - 2, 20, 22);
      ctx.fillStyle = "#ffcc00"; // теплый свет
      ctx.fillRect(x, y, 16, 18);
      ctx.fillStyle = "#ff9900";
      ctx.fillRect(x, y + 9, 16, 9);
      // Рама
      ctx.fillStyle = "#2d1a0d";
      ctx.fillRect(x + 7, y, 2, 18);
      ctx.fillRect(x, y + 8, 16, 2);
    };

    drawWindow(24, 68);
    drawWindow(86, 68);

    // 6. Фонарь возле двери
    ctx.fillStyle = "#221105";
    ctx.fillRect(44, 76, 4, 8);
    ctx.fillStyle = "#ffaa00";
    ctx.fillRect(43, 79, 6, 6);

    // 7. Свисающие глицинии (Wisteria)
    ctx.fillStyle = "#9b51ad";
    for (let i = 0; i < 8; i++) {
      const wx = 16 + i * 13;
      ctx.fillRect(wx, 46, 5, 8 + (i % 3) * 4);
      ctx.fillStyle = "#c77ddb";
      ctx.fillRect(wx + 1, 48, 3, 5 + (i % 2) * 3);
      ctx.fillStyle = "#9b51ad";
    }

    canvas.refresh();
  }

  // ─── 5. Хранилище Granary Vault ─────────────────────────────────────────────
  private static createVaultBuilding(scene: Phaser.Scene) {
    if (scene.textures.exists("vault_building")) return;
    const canvas = scene.textures.createCanvas("vault_building", 96, 96);
    if (!canvas) return;
    const ctx = canvas.getContext();

    // Стены амбара
    ctx.fillStyle = "#5c3c24";
    ctx.fillRect(12, 32, 72, 56);
    ctx.fillStyle = "#432a17";
    for (let y = 32; y < 88; y += 7) ctx.fillRect(12, y, 72, 1);

    // Крыша
    ctx.fillStyle = "#3e244f";
    ctx.beginPath();
    ctx.moveTo(6, 36);
    ctx.lineTo(48, 8);
    ctx.lineTo(90, 36);
    ctx.fill();

    // Баннер Solana
    ctx.fillStyle = "#1e102d";
    ctx.fillRect(36, 36, 24, 28);
    ctx.fillStyle = "#00ffa3"; // Solana градиент
    ctx.fillRect(40, 42, 16, 3);
    ctx.fillStyle = "#9945ff";
    ctx.fillRect(40, 48, 16, 3);
    ctx.fillStyle = "#14f195";
    ctx.fillRect(40, 54, 16, 3);

    // Табличка [Vault]
    ctx.fillStyle = "#dfc38d";
    ctx.fillRect(28, 68, 40, 14);
    ctx.fillStyle = "#50391d";
    ctx.fillRect(28, 68, 40, 1);
    ctx.fillRect(28, 81, 40, 1);
    ctx.fillStyle = "#2d1f10";
    ctx.font = "bold 9px monospace";
    ctx.fillText("VAULT", 34, 79);

    // Фонарь
    ctx.fillStyle = "#ffaa00";
    ctx.fillRect(20, 44, 5, 8);

    canvas.refresh();
  }

  // ─── 6. Торговая лавка Raydium Swap ─────────────────────────────────────────
  private static createSwapBuilding(scene: Phaser.Scene) {
    if (scene.textures.exists("swap_building")) return;
    const canvas = scene.textures.createCanvas("swap_building", 96, 96);
    if (!canvas) return;
    const ctx = canvas.getContext();

    // Стол и прилавок
    ctx.fillStyle = "#613f26";
    ctx.fillRect(12, 48, 72, 40);

    // Полосатый фиолетово-белый навес (как на референсе)
    const stripes = ["#753d8c", "#ece3f0", "#753d8c", "#ece3f0", "#753d8c", "#ece3f0", "#753d8c"];
    stripes.forEach((color, i) => {
      ctx.fillStyle = color;
      ctx.fillRect(10 + i * 11, 16, 11, 26);
      // зубцы навеса
      ctx.beginPath();
      ctx.arc(15 + i * 11, 42, 5, 0, Math.PI);
      ctx.fill();
    });

    // Ящики с товарами и зельями
    ctx.fillStyle = "#8d5d36";
    ctx.fillRect(16, 60, 20, 18);
    ctx.fillRect(60, 60, 20, 18);

    // Светящиеся колбы и кристаллы
    ctx.fillStyle = "#00e5ff";
    ctx.fillRect(22, 54, 4, 6);
    ctx.fillStyle = "#ff4081";
    ctx.fillRect(30, 54, 4, 6);
    ctx.fillStyle = "#76ff03";
    ctx.fillRect(66, 54, 4, 6);

    // Табличка [Swap]
    ctx.fillStyle = "#dfc38d";
    ctx.fillRect(30, 48, 36, 14);
    ctx.fillStyle = "#2d1f10";
    ctx.font = "bold 9px monospace";
    ctx.fillText("SWAP", 36, 59);

    canvas.refresh();
  }

  // ─── 7. Сакура (Цветущее дерево) ───────────────────────────────────────────
  private static createSakuraTree(scene: Phaser.Scene) {
    if (scene.textures.exists("sakura_tree")) return;
    const canvas = scene.textures.createCanvas("sakura_tree", 96, 112);
    if (!canvas) return;
    const ctx = canvas.getContext();

    // Ствол дерева
    ctx.fillStyle = "#4a2d1d";
    ctx.fillRect(40, 54, 16, 54);
    ctx.fillStyle = "#362014";
    ctx.fillRect(40, 54, 4, 54);

    // Пышная крона сакуры (розово-лавандовые оттенки)
    const puff = (cx: number, cy: number, r: number, color: string) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    };

    // Темный нижний слой кроны
    puff(36, 50, 24, "#c76d9e");
    puff(60, 50, 24, "#c76d9e");
    puff(48, 36, 28, "#c76d9e");

    // Основной розовый слой
    puff(32, 44, 22, "#ff9ebb");
    puff(64, 44, 22, "#ff9ebb");
    puff(48, 28, 26, "#ff9ebb");
    puff(24, 34, 18, "#ff9ebb");
    puff(72, 34, 18, "#ff9ebb");

    // Светлые блики лепестков
    puff(42, 22, 16, "#ffc4d6");
    puff(58, 24, 14, "#ffc4d6");
    puff(30, 36, 12, "#ffc4d6");

    canvas.refresh();
  }

  // ─── 8. Пруд, водопад и мостик ─────────────────────────────────────────────
  private static createPondAndWaterfall(scene: Phaser.Scene) {
    if (scene.textures.exists("pond_view")) return;
    const canvas = scene.textures.createCanvas("pond_view", 128, 128);
    if (!canvas) return;
    const ctx = canvas.getContext();

    // Водоем
    ctx.fillStyle = "#25537d";
    ctx.beginPath();
    ctx.ellipse(64, 74, 56, 42, 0, 0, Math.PI * 2);
    ctx.fill();

    // Внутренняя глубина
    ctx.fillStyle = "#1b3e5e";
    ctx.beginPath();
    ctx.ellipse(64, 76, 44, 30, 0, 0, Math.PI * 2);
    ctx.fill();

    // Водопад слева сверху
    ctx.fillStyle = "#70b8eb";
    ctx.fillRect(8, 8, 22, 48);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(12, 10, 4, 46);
    ctx.fillRect(20, 14, 4, 42);

    // Всплески и пена у подножия
    ctx.fillStyle = "rgba(255, 255, 255, 0.75)";
    ctx.beginPath();
    ctx.arc(19, 56, 14, 0, Math.PI * 2);
    ctx.fill();

    // Каменные валуны вокруг
    const rock = (rx: number, ry: number, rw: number, rh: number) => {
      ctx.fillStyle = "#69635d";
      ctx.beginPath();
      ctx.ellipse(rx, ry, rw, rh, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#8a837c";
      ctx.beginPath();
      ctx.ellipse(rx - 2, ry - 2, rw * 0.7, rh * 0.7, 0, 0, Math.PI * 2);
      ctx.fill();
    };

    rock(12, 54, 10, 8);
    rock(28, 62, 12, 9);
    rock(42, 88, 14, 10);
    rock(96, 88, 12, 9);

    // Лилии на воде
    ctx.fillStyle = "#3f8a42";
    ctx.beginPath();
    ctx.arc(70, 70, 6, 0, Math.PI * 1.8);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(88, 60, 5, 0, Math.PI * 1.8);
    ctx.fill();

    // Деревянный пирс/мостик
    ctx.fillStyle = "#7a4e2e";
    ctx.fillRect(72, 84, 34, 18);
    ctx.fillStyle = "#4a2d18";
    for (let x = 72; x < 106; x += 6) ctx.fillRect(x, 84, 1, 18);
    // Сваи пирса в воду
    ctx.fillStyle = "#362011";
    ctx.fillRect(74, 102, 4, 14);
    ctx.fillRect(100, 102, 4, 14);

    canvas.refresh();
  }

  // ─── 9. Грядки с ограждением ───────────────────────────────────────────────
  private static createGardenBeds(scene: Phaser.Scene) {
    if (scene.textures.exists("garden_bed")) return;
    const canvas = scene.textures.createCanvas("garden_bed", 64, 48);
    if (!canvas) return;
    const ctx = canvas.getContext();

    // Вскопанная темная земля
    ctx.fillStyle = "#3b2214";
    ctx.fillRect(4, 4, 56, 40);
    ctx.fillStyle = "#4d2f1c";
    for (let y = 6; y < 42; y += 6) {
      ctx.fillRect(6, y, 52, 3);
    }

    // Деревянные бревнышки по периметру
    ctx.fillStyle = "#70482c";
    ctx.fillRect(2, 2, 60, 3);
    ctx.fillRect(2, 43, 60, 3);
    ctx.fillRect(2, 2, 3, 44);
    ctx.fillRect(59, 2, 3, 44);

    // Угловые колышки
    ctx.fillStyle = "#4c301c";
    ctx.fillRect(1, 1, 4, 5);
    ctx.fillRect(59, 1, 4, 5);
    ctx.fillRect(1, 42, 4, 5);
    ctx.fillRect(59, 42, 4, 5);

    canvas.refresh();
  }

  // ─── 10. Стадии растений (Crops SpriteSheet) ────────────────────────────────
  private static createCropsSpriteSheet(scene: Phaser.Scene) {
    if (scene.textures.exists("crops_sheet")) return;
    // 3 типа урожая x 4 стадии = сетка 4 cols x 3 rows
    // Row 0: Magic Bloom (Purple), Row 1: Sol-Berry (Red), Row 2: Golden Bloom (Yellow)
    const w = 32;
    const h = 32;
    const canvas = scene.textures.createCanvas("crops_sheet", w * 4, h * 3);
    if (!canvas) return;
    const ctx = canvas.getContext();

    for (let type = 0; type < 3; type++) {
      for (let stage = 0; stage < 4; stage++) {
        const ox = stage * w;
        const oy = type * h;

        if (stage === 0) {
          // Стадия 0: Семена в бугорке земли
          ctx.fillStyle = "#5c3822";
          ctx.fillRect(ox + 12, oy + 22, 8, 4);
          ctx.fillStyle = "#9c7847";
          ctx.fillRect(ox + 14, oy + 23, 2, 2);
          ctx.fillRect(ox + 17, oy + 23, 2, 2);
        } else if (stage === 1) {
          // Стадия 1: Маленький зеленый росток
          ctx.fillStyle = "#489e4b";
          ctx.fillRect(ox + 15, oy + 20, 2, 6);
          ctx.fillRect(ox + 13, oy + 18, 2, 2);
          ctx.fillRect(ox + 17, oy + 18, 2, 2);
        } else if (stage === 2) {
          // Стадия 2: Подросший стебель с листьями и бутоном
          ctx.fillStyle = "#3d873f";
          ctx.fillRect(ox + 15, oy + 14, 2, 12);
          ctx.fillRect(ox + 11, oy + 18, 4, 3);
          ctx.fillRect(ox + 17, oy + 16, 4, 3);
          // Бутон
          ctx.fillStyle = type === 0 ? "#8e44ad" : type === 1 ? "#c0392b" : "#f39c12";
          ctx.fillRect(ox + 14, oy + 11, 4, 4);
        } else if (stage === 3) {
          // Стадия 3: Полностью расцветший цветок / ягода со свечением!
          ctx.fillStyle = "#357737";
          ctx.fillRect(ox + 15, oy + 14, 2, 14);
          ctx.fillRect(ox + 9, oy + 19, 6, 4);
          ctx.fillRect(ox + 17, oy + 18, 6, 4);

          if (type === 0) {
            // Фиолетовый Magic Bloom (как на референсе)
            ctx.fillStyle = "#9b51ad";
            ctx.fillRect(ox + 11, oy + 8, 10, 10);
            ctx.fillStyle = "#c77ddb";
            ctx.fillRect(ox + 13, oy + 6, 6, 3);
            ctx.fillRect(ox + 13, oy + 17, 6, 3);
            ctx.fillRect(ox + 8, oy + 10, 3, 6);
            ctx.fillRect(ox + 21, oy + 10, 3, 6);
            // Яркая сердцевина
            ctx.fillStyle = "#fffa65";
            ctx.fillRect(ox + 14, oy + 11, 4, 4);
          } else if (type === 1) {
            // Ягодный кустик с красными ягодами
            ctx.fillStyle = "#2d6630";
            ctx.fillRect(ox + 10, oy + 12, 12, 12);
            ctx.fillStyle = "#e74c3c";
            ctx.fillRect(ox + 11, oy + 14, 3, 3);
            ctx.fillRect(ox + 18, oy + 13, 3, 3);
            ctx.fillRect(ox + 14, oy + 19, 3, 3);
          } else {
            // Золотой Sol-Bloom
            ctx.fillStyle = "#f1c40f";
            ctx.fillRect(ox + 11, oy + 8, 10, 10);
            ctx.fillStyle = "#f39c12";
            ctx.fillRect(ox + 13, oy + 6, 6, 3);
            ctx.fillRect(ox + 13, oy + 17, 6, 3);
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(ox + 14, oy + 11, 4, 4);
          }
        }
      }
    }

    canvas.refresh();

    // Добавляем кадры для каждого типа и стадии растения
    for (let type = 0; type < 3; type++) {
      for (let stage = 0; stage < 4; stage++) {
        const frameIndex = type * 4 + stage;
        canvas.add(frameIndex, 0, stage * w, type * h, w, h);
      }
    }
  }

  // ─── 11. Фонарь и деревянный забор ──────────────────────────────────────────
  private static createLanternAndFence(scene: Phaser.Scene) {
    // Фонарный столб
    if (!scene.textures.exists("lantern_post")) {
      const c = scene.textures.createCanvas("lantern_post", 16, 32);
      if (c) {
        const ctx = c.getContext();
        ctx.fillStyle = "#4a2d18";
        ctx.fillRect(6, 12, 4, 20); // столб
        // фонарь
        ctx.fillStyle = "#221105";
        ctx.fillRect(4, 4, 8, 8);
        ctx.fillStyle = "#ffcc00"; // свечение
        ctx.fillRect(5, 5, 6, 6);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(7, 7, 2, 2);
        c.refresh();
      }
    }

    // Забор
    if (!scene.textures.exists("fence_wood")) {
      const c = scene.textures.createCanvas("fence_wood", 32, 24);
      if (c) {
        const ctx = c.getContext();
        // Столбики
        ctx.fillStyle = "#5c3c24";
        ctx.fillRect(4, 2, 4, 20);
        ctx.fillRect(24, 2, 4, 20);
        // Перекладины
        ctx.fillStyle = "#774f32";
        ctx.fillRect(0, 6, 32, 3);
        ctx.fillRect(0, 14, 32, 3);
        c.refresh();
      }
    }
  }

  // ─── 12. Спящий котик (Cat on porch) ────────────────────────────────────────
  private static createSleepingCat(scene: Phaser.Scene) {
    if (scene.textures.exists("sleeping_cat")) return;
    const canvas = scene.textures.createCanvas("sleeping_cat", 24, 16);
    if (!canvas) return;
    const ctx = canvas.getContext();

    // Свернувшийся черно-белый кот
    ctx.fillStyle = "#1e1e24";
    ctx.beginPath();
    ctx.ellipse(12, 9, 8, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Белое пузико и мордочка
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(10, 8, 5, 4);
    ctx.fillRect(15, 6, 4, 4);

    // Ушки и хвостик
    ctx.fillStyle = "#1e1e24";
    ctx.fillRect(15, 4, 2, 2);
    ctx.fillRect(18, 5, 2, 2);
    // Хвостик
    ctx.fillRect(5, 9, 3, 2);

    canvas.refresh();
  }

  // ─── 13. Карп Кои в пруду ───────────────────────────────────────────────────
  private static createKoiFish(scene: Phaser.Scene) {
    if (scene.textures.exists("koi_fish")) return;
    const canvas = scene.textures.createCanvas("koi_fish", 20, 10);
    if (!canvas) return;
    const ctx = canvas.getContext();

    // Яркий красно-белый карп кои
    ctx.fillStyle = "#ff5722";
    ctx.beginPath();
    ctx.ellipse(10, 5, 7, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(8, 3, 4, 3);
    ctx.fillStyle = "#111111";
    ctx.fillRect(14, 4, 1, 1); // глазик

    // Плавники и хвост
    ctx.fillStyle = "rgba(255, 255, 255, 0.7)";
    ctx.fillRect(2, 4, 3, 2);

    canvas.refresh();
  }

  // ─── 14. Частицы (лепестки и искры) ────────────────────────────────────────
  private static createParticles(scene: Phaser.Scene) {
    // Падающий лепесток сакуры
    if (!scene.textures.exists("petal_particle")) {
      const c = scene.textures.createCanvas("petal_particle", 4, 4);
      if (c) {
        const ctx = c.getContext();
        ctx.fillStyle = "#ffb6c1";
        ctx.fillRect(1, 0, 2, 4);
        ctx.fillRect(0, 1, 4, 2);
        c.refresh();
      }
    }

    // Золотая искра урожая
    if (!scene.textures.exists("sparkle_particle")) {
      const c = scene.textures.createCanvas("sparkle_particle", 6, 6);
      if (c) {
        const ctx = c.getContext();
        ctx.fillStyle = "#ffe600";
        ctx.fillRect(2, 0, 2, 6);
        ctx.fillRect(0, 2, 6, 2);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(2, 2, 2, 2);
        c.refresh();
      }
    }
  }
}
