import Phaser from "phaser";

/**
 * TextureGenerator: Высокодетализированная процедурная генерация 2D Pixel-Art ассетов
 * в палитре и стиле утвержденного референса (Stardew Valley / Eastward).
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

  // ─── 1. Трава и земля (Богатая органическая текстура) ────────────────────────
  private static createGrassTile(scene: Phaser.Scene) {
    if (scene.textures.exists("tile_grass")) return;
    const canvas = scene.textures.createCanvas("tile_grass", 32, 32);
    if (!canvas) return;
    const ctx = canvas.getContext();

    // 1. Базовый лесной зеленый с теплыми переливами
    ctx.fillStyle = "#345c33";
    ctx.fillRect(0, 0, 32, 32);

    // 2. Фоновые темные участки почвы и теней
    ctx.fillStyle = "#2b4c2a";
    const darkTufts = [
      [2, 3], [7, 18], [14, 8], [22, 2], [28, 14], [5, 27], [18, 22], [25, 28]
    ];
    darkTufts.forEach(([x, y]) => {
      ctx.fillRect(x, y, 3, 2);
      ctx.fillRect(x + 1, y + 2, 2, 2);
    });

    // 3. Светлые сочные травинки
    ctx.fillStyle = "#4a7e44";
    const lightTufts = [
      [4, 6], [12, 14], [19, 5], [26, 10], [9, 23], [16, 27], [23, 19], [30, 24]
    ];
    lightTufts.forEach(([x, y]) => {
      ctx.fillRect(x, y, 1, 3);
      ctx.fillRect(x + 1, y + 1, 1, 2);
    });

    ctx.fillStyle = "#5d9954";
    const brightBlades = [
      [5, 5], [13, 13], [20, 4], [27, 9], [10, 22], [17, 26], [24, 18]
    ];
    brightBlades.forEach(([x, y]) => {
      ctx.fillRect(x, y, 1, 2);
    });

    // 4. Опавшие лепестки сакуры на траве (как на референсе)
    ctx.fillStyle = "#f2a0ba";
    ctx.fillRect(8, 11, 2, 2);
    ctx.fillRect(24, 7, 2, 2);
    ctx.fillRect(15, 29, 2, 1);
    ctx.fillStyle = "#d87595";
    ctx.fillRect(9, 12, 1, 1);
    ctx.fillRect(25, 8, 1, 1);

    // 5. Маленькие белые ромашки с желтой серединкой
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(18, 16, 3, 1);
    ctx.fillRect(19, 15, 1, 3);
    ctx.fillStyle = "#ffea00";
    ctx.fillRect(19, 16, 1, 1);

    canvas.refresh();
  }

  // ─── 2. Каменная дорожка (Округлые речные булыжники) ─────────────────────────
  private static createStonePath(scene: Phaser.Scene) {
    if (scene.textures.exists("tile_path")) return;
    const canvas = scene.textures.createCanvas("tile_path", 32, 32);
    if (!canvas) return;
    const ctx = canvas.getContext();

    // Земляная основа с пробивающейся травой
    ctx.fillStyle = "#33472c";
    ctx.fillRect(0, 0, 32, 32);
    ctx.fillStyle = "#263520";
    ctx.fillRect(2, 8, 28, 16);

    // Натуральные скругленные камни мостовой
    const stones = [
      { x: 2, y: 3, w: 12, h: 10, c: "#9c9184", sh: "#595046", hi: "#c4b9ac" },
      { x: 16, y: 2, w: 14, h: 11, c: "#a69b8e", sh: "#5f564b", hi: "#cec3b6" },
      { x: 3, y: 15, w: 13, h: 13, c: "#8f8477", sh: "#4d453c", hi: "#b8ada0" },
      { x: 18, y: 15, w: 12, h: 13, c: "#9e9386", sh: "#574e45", hi: "#c7bcaf" },
    ];

    stones.forEach((s) => {
      // Глубокая тень камня
      ctx.fillStyle = "#221c17";
      ctx.fillRect(s.x, s.y + 1, s.w, s.h);
      ctx.fillStyle = s.sh;
      ctx.fillRect(s.x, s.y, s.w, s.h);
      // Тело камня со скруглением углов
      ctx.fillStyle = s.c;
      ctx.fillRect(s.x + 1, s.y + 1, s.w - 2, s.h - 2);
      // Верхний солнечный блик
      ctx.fillStyle = s.hi;
      ctx.fillRect(s.x + 2, s.y + 1, s.w - 4, 2);
      ctx.fillRect(s.x + 2, s.y + 3, 2, 2);
    });

    // Мелкие камешки и песчинки в швах
    ctx.fillStyle = "#aba093";
    ctx.fillRect(15, 13, 2, 2);
    ctx.fillRect(1, 14, 1, 1);
    ctx.fillRect(30, 14, 1, 1);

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

        // 1. Обувь (коричневые кожаные ботинки)
        ctx.fillStyle = "#2b1c11";
        if (dir === 0 || dir === 3) {
          ctx.fillRect(ox + 10 + legShift, oy + 26 + bob, 4, 4);
          ctx.fillRect(ox + 17 - legShift, oy + 26 + bob, 4, 4);
          ctx.fillStyle = "#4a3220";
          ctx.fillRect(ox + 10 + legShift, oy + 26 + bob, 4, 1);
          ctx.fillRect(ox + 17 - legShift, oy + 26 + bob, 4, 1);
        } else if (dir === 1) { // Влево
          ctx.fillRect(ox + 12 + legShift, oy + 26 + bob, 6, 4);
        } else { // Вправо
          ctx.fillRect(ox + 14 + legShift, oy + 26 + bob, 6, 4);
        }

        // 2. Коричневый комбинезон
        ctx.fillStyle = "#5c3d26";
        ctx.fillRect(ox + 10, oy + 18 + bob, 12, 9);
        ctx.fillStyle = "#432a18"; // складки и тень
        ctx.fillRect(ox + 10, oy + 24 + bob, 12, 3);
        ctx.fillRect(ox + 15, oy + 21 + bob, 2, 6);

        // 3. Светлая рубашка под комбинезоном
        ctx.fillStyle = "#f2ede4";
        ctx.fillRect(ox + 10, oy + 13 + bob, 12, 6);

        // 4. Лямки комбинезона с латунными пуговицами
        ctx.fillStyle = "#5c3d26";
        if (dir !== 3) {
          ctx.fillRect(ox + 11, oy + 13 + bob, 2, 6);
          ctx.fillRect(ox + 19, oy + 13 + bob, 2, 6);
          ctx.fillStyle = "#f39c12"; // пуговицы
          ctx.fillRect(ox + 11, oy + 17 + bob, 2, 2);
          ctx.fillRect(ox + 19, oy + 17 + bob, 2, 2);
        }

        // 5. Рюкзак за спиной
        if (dir === 3 || dir === 1 || dir === 2) {
          ctx.fillStyle = "#331f13";
          if (dir === 3) ctx.fillRect(ox + 11, oy + 14 + bob, 10, 7);
          if (dir === 1) ctx.fillRect(ox + 18, oy + 14 + bob, 4, 7);
          if (dir === 2) ctx.fillRect(ox + 10, oy + 14 + bob, 4, 7);
        }

        // 6. Лицо и кожа
        ctx.fillStyle = "#ffdfba";
        ctx.fillRect(ox + 11, oy + 8 + bob, 10, 6);

        // Румянец и глаза
        if (dir === 0) { // Смотрит прямо
          ctx.fillStyle = "#1e1424"; // Глаза
          ctx.fillRect(ox + 13, oy + 10 + bob, 2, 3);
          ctx.fillRect(ox + 17, oy + 10 + bob, 2, 3);
          ctx.fillStyle = "#ffffff"; // Блики в глазах
          ctx.fillRect(ox + 13, oy + 10 + bob, 1, 1);
          ctx.fillRect(ox + 17, oy + 10 + bob, 1, 1);
          ctx.fillStyle = "#f39595"; // Румяные щечки
          ctx.fillRect(ox + 11, oy + 12 + bob, 2, 1);
          ctx.fillRect(ox + 19, oy + 12 + bob, 2, 1);
        } else if (dir === 1) { // Влево
          ctx.fillStyle = "#1e1424";
          ctx.fillRect(ox + 12, oy + 10 + bob, 2, 3);
          ctx.fillStyle = "#f39595";
          ctx.fillRect(ox + 11, oy + 12 + bob, 2, 1);
        } else if (dir === 2) { // Вправо
          ctx.fillStyle = "#1e1424";
          ctx.fillRect(ox + 18, oy + 10 + bob, 2, 3);
          ctx.fillStyle = "#f39595";
          ctx.fillRect(ox + 19, oy + 12 + bob, 2, 1);
        }

        // 7. Темно-фиолетовые волосы
        ctx.fillStyle = "#291b35";
        if (dir === 0) {
          ctx.fillRect(ox + 10, oy + 7 + bob, 12, 3);
          ctx.fillRect(ox + 9, oy + 9 + bob, 2, 5);
          ctx.fillRect(ox + 21, oy + 9 + bob, 2, 5);
          ctx.fillRect(ox + 14, oy + 8 + bob, 4, 2);
        } else if (dir === 3) {
          ctx.fillRect(ox + 10, oy + 7 + bob, 12, 7);
        } else {
          ctx.fillRect(ox + 11, oy + 7 + bob, 10, 6);
        }

        // 8. Плетеная соломенная шляпа (как на референсе)
        ctx.fillStyle = "#d4a055"; // поля шляпы
        ctx.fillRect(ox + 5, oy + 5 + bob, 22, 3);
        ctx.fillStyle = "#f0be73"; // верх тульи
        ctx.fillRect(ox + 9, oy + 1 + bob, 14, 4);
        ctx.fillStyle = "#a87532"; // тень под полями
        ctx.fillRect(ox + 5, oy + 7 + bob, 22, 1);
        ctx.fillStyle = "#3e2412"; // лента на шляпе
        ctx.fillRect(ox + 9, oy + 4 + bob, 14, 1);
      }
    }

    canvas.refresh();

    // Добавляем кадры в спрайтшит для анимаций
    for (let dir = 0; dir < rows; dir++) {
      for (let frame = 0; frame < cols; frame++) {
        const frameIndex = dir * cols + frame;
        canvas.add(frameIndex, 0, frame * w, dir * h, w, h);
      }
    }
  }

  // ─── 4. Уютный домик игрока (Высокая детализация по референсу) ──────────────
  private static createFarmhouse(scene: Phaser.Scene) {
    if (scene.textures.exists("farmhouse")) return;
    const canvas = scene.textures.createCanvas("farmhouse", 144, 144);
    if (!canvas) return;
    const ctx = canvas.getContext();

    // 1. Каменный булыжниковый фундамент
    ctx.fillStyle = "#3e3732";
    ctx.fillRect(16, 120, 112, 16);
    ctx.fillStyle = "#615750";
    for (let x = 18; x < 124; x += 12) {
      ctx.fillRect(x, 122, 10, 12);
      ctx.fillStyle = "#7d736a";
      ctx.fillRect(x + 1, 122, 8, 3);
      ctx.fillStyle = "#615750";
    }

    // 2. Фахверковые белые стены с темными дубовыми балками
    ctx.fillStyle = "#f0e6d6";
    ctx.fillRect(20, 52, 104, 70);

    // Темные деревянные каркасные балки
    ctx.fillStyle = "#4a2d18";
    // Горизонтальные обвязки
    ctx.fillRect(20, 52, 104, 4);
    ctx.fillRect(20, 84, 104, 3);
    ctx.fillRect(20, 118, 104, 4);
    // Вертикальные столбы
    ctx.fillRect(20, 52, 5, 70);
    ctx.fillRect(48, 52, 4, 70);
    ctx.fillRect(88, 52, 4, 70);
    ctx.fillRect(120, 52, 4, 70);

    // Диагональные фахверковые раскосы
    ctx.fillStyle = "#3b2210";
    for (let i = 0; i < 28; i++) {
      ctx.fillRect(25 + i * 0.8, 56 + i, 2, 2);
      ctx.fillRect(92 + i * 0.8, 56 + i, 2, 2);
    }

    // 3. Скатная крыша из фиолетовой черепицы (как на картинке)
    ctx.fillStyle = "#361b47";
    ctx.beginPath();
    ctx.moveTo(8, 56);
    ctx.lineTo(72, 10);
    ctx.lineTo(136, 56);
    ctx.fill();

    // Черепичные фактурные ряды
    const roofTones = ["#4d2a63", "#5e3478", "#6f3e8c"];
    for (let y = 14; y < 54; y += 5) {
      const w = ((y - 10) / 46) * 64;
      ctx.fillStyle = roofTones[(y / 5) % 3];
      ctx.fillRect(72 - w, y, w * 2, 4);
      ctx.fillStyle = "#2a1538";
      ctx.fillRect(72 - w, y + 3, w * 2, 1);
    }

    // Деревянные резные карнизы крыши
    ctx.fillStyle = "#633c1f";
    ctx.fillRect(6, 54, 132, 4);
    ctx.fillStyle = "#3e2411";
    ctx.fillRect(6, 57, 132, 2);

    // 4. Каменная дымоходная труба с завитком дыма
    ctx.fillStyle = "#5c524a";
    ctx.fillRect(28, 14, 16, 28);
    ctx.fillStyle = "#7a6e64";
    ctx.fillRect(26, 12, 20, 4);
    // Дым из трубы
    ctx.fillStyle = "rgba(240, 235, 245, 0.65)";
    ctx.beginPath();
    ctx.arc(36, 6, 5, 0, Math.PI * 2);
    ctx.arc(42, 2, 4, 0, Math.PI * 2);
    ctx.fill();

    // 5. Дверь с арочным наличником и латунной ручкой
    ctx.fillStyle = "#3a2012";
    ctx.fillRect(56, 82, 28, 40);
    ctx.fillStyle = "#57321c";
    ctx.fillRect(58, 84, 24, 38);
    ctx.fillStyle = "#2b170c";
    ctx.fillRect(70, 84, 1, 38); // филенка
    ctx.fillStyle = "#ffcc00"; // латунная ручка
    ctx.fillRect(77, 102, 3, 3);

    // 6. Окна с теплым золотистым светом
    const drawLitWindow = (wx: number, wy: number) => {
      // Наличник
      ctx.fillStyle = "#2b170c";
      ctx.fillRect(wx - 2, wy - 2, 22, 24);
      // Золотистое сияние
      ctx.fillStyle = "#ffa600";
      ctx.fillRect(wx, wy, 18, 20);
      ctx.fillStyle = "#ffeb60";
      ctx.fillRect(wx + 2, wy + 2, 14, 8);
      // Рама
      ctx.fillStyle = "#3a2012";
      ctx.fillRect(wx + 8, wy, 2, 20);
      ctx.fillRect(wx, wy + 9, 18, 2);
    };

    drawLitWindow(25, 76);
    drawLitWindow(95, 76);

    // 7. Свисающие цветущие ветви глицинии (Wisteria)
    const wisteriaColors = ["#6b2c80", "#9b45bd", "#ca7ded", "#f1c4fc"];
    for (let c = 0; c < 12; c++) {
      const wx = 14 + c * 10;
      const len = 12 + (c % 4) * 6;
      for (let j = 0; j < len; j += 3) {
        ctx.fillStyle = wisteriaColors[(c + j) % 4];
        ctx.fillRect(wx + (j % 2), 54 + j, 5 - (j / len) * 2, 3);
      }
    }

    // 8. Фонарь возле двери с теплым ореолом
    ctx.fillStyle = "#221105";
    ctx.fillRect(49, 86, 5, 10);
    ctx.fillStyle = "#ffbb00";
    ctx.fillRect(50, 89, 4, 6);

    // 9. Коврик перед дверью
    ctx.fillStyle = "#b8476b";
    ctx.fillRect(56, 122, 28, 4);
    ctx.fillStyle = "#e07094";
    ctx.fillRect(58, 123, 24, 2);

    canvas.refresh();
  }

  // ─── 5. Амбар Granary Vault (Полноценное детализированное здание) ────────────
  private static createVaultBuilding(scene: Phaser.Scene) {
    if (scene.textures.exists("vault_building")) return;
    const canvas = scene.textures.createCanvas("vault_building", 112, 112);
    if (!canvas) return;
    const ctx = canvas.getContext();

    // Каменное основание
    ctx.fillStyle = "#4a423b";
    ctx.fillRect(10, 88, 92, 16);
    ctx.fillStyle = "#63584e";
    ctx.fillRect(12, 90, 88, 4);

    // Стены из темных бревен
    ctx.fillStyle = "#5c3a21";
    ctx.fillRect(14, 38, 84, 52);
    ctx.fillStyle = "#432915";
    for (let y = 38; y < 90; y += 6) {
      ctx.fillRect(14, y, 84, 2);
    }

    // Массивные угловые балки
    ctx.fillStyle = "#331f10";
    ctx.fillRect(14, 38, 7, 52);
    ctx.fillRect(91, 38, 7, 52);

    // Фиолетовая скатная крыша с деревянными фронтонами
    ctx.fillStyle = "#311840";
    ctx.beginPath();
    ctx.moveTo(6, 44);
    ctx.lineTo(56, 8);
    ctx.lineTo(106, 44);
    ctx.fill();

    // Черепичные полосы крыши
    ctx.fillStyle = "#4e2863";
    for (let y = 14; y < 42; y += 6) {
      const w = ((y - 8) / 36) * 50;
      ctx.fillRect(56 - w, y, w * 2, 4);
    }

    // Огромный фиолетовый штандарт Solana
    ctx.fillStyle = "#1e0f2d";
    ctx.fillRect(40, 36, 32, 38);
    ctx.fillStyle = "#5e2d80";
    ctx.fillRect(40, 72, 32, 2); // кайма

    // Светящийся градиентный логотип Solana
    ctx.fillStyle = "#00ffa3";
    ctx.fillRect(45, 44, 22, 4);
    ctx.fillStyle = "#9945ff";
    ctx.fillRect(45, 52, 22, 4);
    ctx.fillStyle = "#14f195";
    ctx.fillRect(45, 60, 22, 4);

    // Резной деревянный козырек над вывеской
    ctx.fillStyle = "#331f10";
    ctx.fillRect(32, 76, 48, 4);

    // Настенный фонарь
    ctx.fillStyle = "#26150a";
    ctx.fillRect(23, 50, 5, 12);
    ctx.fillStyle = "#ffaa00";
    ctx.fillRect(24, 54, 4, 7);

    canvas.refresh();
  }

  // ─── 6. Торговая лавка Raydium Swap (Ярмарочный павильон) ────────────────────
  private static createSwapBuilding(scene: Phaser.Scene) {
    if (scene.textures.exists("swap_building")) return;
    const canvas = scene.textures.createCanvas("swap_building", 112, 112);
    if (!canvas) return;
    const ctx = canvas.getContext();

    // 1. Деревянные опорные столбы лавки
    ctx.fillStyle = "#432613";
    ctx.fillRect(14, 38, 7, 66);
    ctx.fillRect(91, 38, 7, 66);

    // 2. Деревянный прилавок
    ctx.fillStyle = "#693d20";
    ctx.fillRect(16, 68, 80, 34);
    ctx.fillStyle = "#4d2b14";
    ctx.fillRect(16, 68, 80, 4);
    for (let x = 16; x < 96; x += 16) {
      ctx.fillRect(x, 72, 2, 30);
    }

    // 3. Полосатый фиолетово-белый навес с фестонами
    const stripeColors = ["#5e2d78", "#f4ecf7", "#5e2d78", "#f4ecf7", "#5e2d78", "#f4ecf7", "#5e2d78"];
    stripeColors.forEach((color, i) => {
      ctx.fillStyle = color;
      ctx.fillRect(10 + i * 13, 20, 14, 28);
      // Округлый край фестона
      ctx.beginPath();
      ctx.arc(17 + i * 13, 48, 7, 0, Math.PI);
      ctx.fill();
    });

    // Тень под навесом
    ctx.fillStyle = "rgba(25, 10, 35, 0.4)";
    ctx.fillRect(10, 54, 92, 4);

    // 4. Полочки с зельями и эликсирами
    ctx.fillStyle = "#3a1e0d";
    ctx.fillRect(22, 58, 68, 4);

    // Колбы зелий (Мана, Здоровье, Семена)
    ctx.fillStyle = "#00e5ff"; // Голубое
    ctx.fillRect(26, 50, 6, 8);
    ctx.fillStyle = "#ff2a6d"; // Рубиновое
    ctx.fillRect(36, 49, 6, 9);
    ctx.fillStyle = "#ffd600"; // Золотое
    ctx.fillRect(70, 50, 6, 8);
    ctx.fillStyle = "#05ffa1"; // Изумрудное
    ctx.fillRect(80, 49, 6, 9);
    // Пробки колб
    ctx.fillStyle = "#bd8c53";
    ctx.fillRect(27, 48, 4, 2);
    ctx.fillRect(37, 47, 4, 2);
    ctx.fillRect(71, 48, 4, 2);
    ctx.fillRect(81, 47, 4, 2);

    // 5. Деревянные ящики с урожаем под прилавком
    ctx.fillStyle = "#804c26";
    ctx.fillRect(22, 82, 24, 18);
    ctx.fillRect(66, 82, 24, 18);
    ctx.fillStyle = "#4a2a12";
    ctx.fillRect(22, 82, 24, 2);
    ctx.fillRect(66, 82, 24, 2);

    canvas.refresh();
  }

  // ─── 7. Пышная цветущая сакура (Многослойная крона) ──────────────────────────
  private static createSakuraTree(scene: Phaser.Scene) {
    if (scene.textures.exists("sakura_tree")) return;
    const canvas = scene.textures.createCanvas("sakura_tree", 112, 128);
    if (!canvas) return;
    const ctx = canvas.getContext();

    // 1. Мощный ствол и ветви с текстурой коры
    ctx.fillStyle = "#3d2215";
    ctx.fillRect(48, 64, 18, 56);
    ctx.fillStyle = "#27140b"; // глубокая тень
    ctx.fillRect(48, 64, 6, 56);
    // Корни
    ctx.beginPath();
    ctx.moveTo(48, 110);
    ctx.lineTo(40, 124);
    ctx.lineTo(54, 120);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(66, 110);
    ctx.lineTo(76, 124);
    ctx.lineTo(62, 120);
    ctx.fill();

    // Ветви, уходящие в крону
    ctx.fillRect(36, 56, 18, 10);
    ctx.fillRect(60, 52, 20, 10);

    // 2. Функция рисования пушистых объемных облаков лепестков
    const drawBlossomPuff = (cx: number, cy: number, r: number) => {
      // Теневой фиолетово-розовый
      ctx.fillStyle = "#692657";
      ctx.beginPath();
      ctx.arc(cx, cy + 3, r, 0, Math.PI * 2);
      ctx.fill();

      // Насыщенный розовый
      ctx.fillStyle = "#b84784";
      ctx.beginPath();
      ctx.arc(cx, cy, r - 1, 0, Math.PI * 2);
      ctx.fill();

      // Нежно-розовый
      ctx.fillStyle = "#f080b0";
      ctx.beginPath();
      ctx.arc(cx - 2, cy - 2, r - 3, 0, Math.PI * 2);
      ctx.fill();

      // Солнечные блики лепестков
      ctx.fillStyle = "#ffcae0";
      ctx.beginPath();
      ctx.arc(cx - 3, cy - 4, r * 0.5, 0, Math.PI * 2);
      ctx.fill();
    };

    // Нижний ярус кроны
    drawBlossomPuff(36, 56, 26);
    drawBlossomPuff(76, 56, 26);
    drawBlossomPuff(56, 46, 30);

    // Средний ярус кроны
    drawBlossomPuff(26, 40, 22);
    drawBlossomPuff(86, 40, 22);
    drawBlossomPuff(56, 32, 28);

    // Верхняя верхушка
    drawBlossomPuff(44, 22, 20);
    drawBlossomPuff(68, 22, 20);
    drawBlossomPuff(56, 16, 18);

    // Отдельные парящие соцветия вокруг
    ctx.fillStyle = "#ffd4e5";
    ctx.fillRect(16, 34, 4, 4);
    ctx.fillRect(94, 28, 4, 4);
    ctx.fillRect(78, 10, 4, 3);
    ctx.fillRect(32, 14, 3, 3);

    canvas.refresh();
  }

  // ─── 8. Водоем, водопад и деревянный пирс ────────────────────────────────────
  private static createPondAndWaterfall(scene: Phaser.Scene) {
    if (scene.textures.exists("pond_view")) return;
    const canvas = scene.textures.createCanvas("pond_view", 144, 144);
    if (!canvas) return;
    const ctx = canvas.getContext();

    // 1. Скалистый утес слева
    ctx.fillStyle = "#4a443f";
    ctx.fillRect(4, 4, 32, 70);
    ctx.fillStyle = "#665d56";
    ctx.fillRect(6, 6, 26, 64);
    ctx.fillStyle = "#82776e";
    ctx.fillRect(8, 8, 12, 20);

    // 2. Пенящийся водопад
    ctx.fillStyle = "#5ba5db";
    ctx.fillRect(12, 12, 18, 54);
    ctx.fillStyle = "#9ad3f5";
    ctx.fillRect(15, 14, 6, 52);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(22, 18, 4, 48);

    // Белая пена и брызги у подножия
    ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
    ctx.beginPath();
    ctx.arc(21, 68, 14, 0, Math.PI * 2);
    ctx.fill();

    // 3. Водная гладь пруда с градиентом глубины
    ctx.fillStyle = "#1e4366"; // темная глубина
    ctx.beginPath();
    ctx.ellipse(78, 86, 60, 44, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#2c6491"; // прозрачная лазурь
    ctx.beginPath();
    ctx.ellipse(78, 84, 52, 36, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#4987b8"; // светлая вода
    ctx.beginPath();
    ctx.ellipse(78, 82, 40, 26, 0, 0, Math.PI * 2);
    ctx.fill();

    // 4. Окатанные речные валуны вокруг берега
    const riverRock = (rx: number, ry: number, rw: number, rh: number) => {
      ctx.fillStyle = "#3b342e";
      ctx.beginPath();
      ctx.ellipse(rx, ry + 1, rw, rh, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#6b625b";
      ctx.beginPath();
      ctx.ellipse(rx, ry, rw, rh, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#948a82";
      ctx.beginPath();
      ctx.ellipse(rx - 1, ry - 1, rw * 0.6, rh * 0.6, 0, 0, Math.PI * 2);
      ctx.fill();
    };

    riverRock(38, 70, 10, 8);
    riverRock(54, 116, 12, 9);
    riverRock(118, 108, 11, 8);
    riverRock(132, 82, 9, 7);

    // 5. Деревянный пирс на сваях
    // Сваи в воде
    ctx.fillStyle = "#331f13";
    ctx.fillRect(80, 106, 5, 24);
    ctx.fillRect(115, 106, 5, 24);

    // Дощатый настил пирса
    ctx.fillStyle = "#6e4426";
    ctx.fillRect(76, 96, 48, 22);
    ctx.fillStyle = "#8a5834";
    ctx.fillRect(76, 96, 48, 4); // свет сверху
    ctx.fillStyle = "#472a15";
    for (let x = 76; x < 124; x += 8) {
      ctx.fillRect(x, 96, 1, 22); // щели между досками
    }

    // 6. Зеленые кувшинки на воде
    ctx.fillStyle = "#2e7d32";
    ctx.beginPath();
    ctx.arc(62, 78, 6, 0, Math.PI * 1.8);
    ctx.fill();
    ctx.fillStyle = "#ff80ab"; // розовый цветок лилии
    ctx.fillRect(63, 76, 3, 3);

    ctx.fillStyle = "#2e7d32";
    ctx.beginPath();
    ctx.arc(102, 72, 5, 0, Math.PI * 1.8);
    ctx.fill();

    canvas.refresh();
  }

  // ─── 9. Грядки с ограждением и вспаханной почвой ─────────────────────────────
  private static createGardenBeds(scene: Phaser.Scene) {
    if (scene.textures.exists("garden_bed")) return;
    const canvas = scene.textures.createCanvas("garden_bed", 96, 56);
    if (!canvas) return;
    const ctx = canvas.getContext();

    // 1. Темный плодородный чернозем с бороздами
    ctx.fillStyle = "#24130a";
    ctx.fillRect(4, 4, 88, 48);

    ctx.fillStyle = "#3d2112";
    for (let y = 6; y < 50; y += 6) {
      ctx.fillRect(6, y, 84, 4);
      ctx.fillStyle = "#4a2a18";
      ctx.fillRect(6, y, 84, 1);
      ctx.fillStyle = "#3d2112";
    }

    // 2. Деревянные бортики грядки (доски)
    ctx.fillStyle = "#693d20";
    ctx.fillRect(2, 2, 92, 4); // верх
    ctx.fillRect(2, 50, 92, 4); // низ
    ctx.fillRect(2, 2, 4, 52); // лево
    ctx.fillRect(90, 2, 4, 52); // право

    // Блики на досках
    ctx.fillStyle = "#87532f";
    ctx.fillRect(3, 2, 90, 1);
    ctx.fillRect(2, 2, 1, 50);

    // 3. Угловые деревянные колышки
    const drawStake = (sx: number, sy: number) => {
      ctx.fillStyle = "#422411";
      ctx.fillRect(sx, sy, 6, 6);
      ctx.fillStyle = "#693d20";
      ctx.fillRect(sx + 1, sy + 1, 4, 4);
    };

    drawStake(0, 0);
    drawStake(90, 0);
    drawStake(0, 50);
    drawStake(90, 50);

    canvas.refresh();
  }

  // ─── 10. Стадии растений (Crops SpriteSheet: 3 вида x 4 стадии) ─────────────
  private static createCropsSpriteSheet(scene: Phaser.Scene) {
    if (scene.textures.exists("crops_sheet")) return;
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
          // Стадия 0: Бугорок рыхлой земли с семенами
          ctx.fillStyle = "#4a2713";
          ctx.fillRect(ox + 10, oy + 22, 12, 5);
          ctx.fillStyle = type === 0 ? "#8e44ad" : type === 1 ? "#e74c3c" : "#f1c40f";
          ctx.fillRect(ox + 13, oy + 23, 2, 2);
          ctx.fillRect(ox + 17, oy + 23, 2, 2);
        } else if (stage === 1) {
          // Стадия 1: Нежный зеленый росток
          ctx.fillStyle = "#3e8e41";
          ctx.fillRect(ox + 15, oy + 18, 2, 9);
          // Листочки
          ctx.fillStyle = "#5cb85f";
          ctx.fillRect(ox + 12, oy + 16, 3, 3);
          ctx.fillRect(ox + 17, oy + 16, 3, 3);
        } else if (stage === 2) {
          // Стадия 2: Пышный кустик с бутоном
          ctx.fillStyle = "#2d6930";
          ctx.fillRect(ox + 15, oy + 12, 2, 15);
          ctx.fillStyle = "#43a047";
          ctx.fillRect(ox + 10, oy + 16, 5, 4);
          ctx.fillRect(ox + 17, oy + 15, 5, 4);
          ctx.fillRect(ox + 11, oy + 20, 4, 3);
          ctx.fillRect(ox + 17, oy + 19, 4, 3);

          // Бутон будущего цветка
          ctx.fillStyle = type === 0 ? "#9b45bd" : type === 1 ? "#c0392b" : "#f39c12";
          ctx.fillRect(ox + 14, oy + 9, 4, 5);
        } else if (stage === 3) {
          // Стадия 3: Расцветший зрелый урожай со сиянием (как на референсе)
          ctx.fillStyle = "#255c28";
          ctx.fillRect(ox + 15, oy + 13, 2, 15);
          ctx.fillStyle = "#388e3c";
          ctx.fillRect(ox + 9, oy + 18, 6, 4);
          ctx.fillRect(ox + 17, oy + 17, 6, 4);

          if (type === 0) {
            // Magic Bloom: фиолетовые лепестки со светящейся золотой сердцевинкой
            ctx.fillStyle = "#692682";
            ctx.fillRect(ox + 11, oy + 7, 10, 10);
            ctx.fillStyle = "#a845cf";
            ctx.fillRect(ox + 13, oy + 5, 6, 3);
            ctx.fillRect(ox + 13, oy + 16, 6, 3);
            ctx.fillRect(ox + 8, oy + 9, 3, 6);
            ctx.fillRect(ox + 21, oy + 9, 3, 6);

            // Блики лепестков
            ctx.fillStyle = "#de9ef7";
            ctx.fillRect(ox + 14, oy + 6, 4, 2);
            ctx.fillRect(ox + 9, oy + 10, 2, 4);

            // Яркая сияющая сердцевина
            ctx.fillStyle = "#ffea00";
            ctx.fillRect(ox + 14, oy + 10, 4, 4);
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(ox + 15, oy + 11, 2, 2);
          } else if (type === 1) {
            // Sol-Berry: рубиновые спелые ягоды на ветках
            ctx.fillStyle = "#1e4f21";
            ctx.fillRect(ox + 9, oy + 11, 14, 13);
            ctx.fillStyle = "#2e7d32";
            ctx.fillRect(ox + 11, oy + 10, 10, 10);

            // Красные сочные ягоды с белым бликом
            const drawBerry = (bx: number, by: number) => {
              ctx.fillStyle = "#b71c1c";
              ctx.fillRect(bx, by, 4, 4);
              ctx.fillStyle = "#e53935";
              ctx.fillRect(bx, by, 3, 3);
              ctx.fillStyle = "#ffffff";
              ctx.fillRect(bx + 1, by + 1, 1, 1);
            };

            drawBerry(ox + 10, oy + 13);
            drawBerry(ox + 18, oy + 12);
            drawBerry(ox + 14, oy + 18);
          } else {
            // Golden Bloom: солнечные золотые лепестки
            ctx.fillStyle = "#b57304";
            ctx.fillRect(ox + 11, oy + 7, 10, 10);
            ctx.fillStyle = "#f59e0b";
            ctx.fillRect(ox + 13, oy + 5, 6, 3);
            ctx.fillRect(ox + 13, oy + 16, 6, 3);
            ctx.fillRect(ox + 8, oy + 9, 3, 6);
            ctx.fillRect(ox + 21, oy + 9, 3, 6);

            ctx.fillStyle = "#fde68a";
            ctx.fillRect(ox + 14, oy + 6, 4, 2);
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(ox + 14, oy + 10, 4, 4);
          }
        }
      }
    }

    canvas.refresh();

    // Добавляем кадры в текстуру
    for (let type = 0; type < 3; type++) {
      for (let stage = 0; stage < 4; stage++) {
        const frameIndex = type * 4 + stage;
        canvas.add(frameIndex, 0, stage * w, type * h, w, h);
      }
    }
  }

  // ─── 11. Фонарный столб и деревянный забор ──────────────────────────────────
  private static createLanternAndFence(scene: Phaser.Scene) {
    if (!scene.textures.exists("lantern_post")) {
      const c = scene.textures.createCanvas("lantern_post", 16, 32);
      if (c) {
        const ctx = c.getContext();
        // Деревянный резной столб
        ctx.fillStyle = "#3d2313";
        ctx.fillRect(6, 12, 4, 20);
        ctx.fillStyle = "#5c371e";
        ctx.fillRect(7, 12, 2, 20);

        // Кованый черный фонарь
        ctx.fillStyle = "#1c1410";
        ctx.fillRect(3, 4, 10, 9);
        ctx.fillStyle = "#ffaa00"; // теплое стекло
        ctx.fillRect(5, 6, 6, 6);
        ctx.fillStyle = "#ffffff"; // нить накала
        ctx.fillRect(7, 8, 2, 2);
        c.refresh();
      }
    }

    if (!scene.textures.exists("fence_wood")) {
      const c = scene.textures.createCanvas("fence_wood", 32, 24);
      if (c) {
        const ctx = c.getContext();
        // Поперечные перекладины
        ctx.fillStyle = "#4a2d19";
        ctx.fillRect(0, 8, 32, 3);
        ctx.fillRect(0, 16, 32, 3);
        ctx.fillStyle = "#694025";
        ctx.fillRect(0, 8, 32, 1);
        ctx.fillRect(0, 16, 32, 1);

        // Вертикальные заборные колья
        const posts = [4, 18];
        posts.forEach((px) => {
          ctx.fillStyle = "#3d2212";
          ctx.fillRect(px, 2, 6, 22);
          ctx.fillStyle = "#5e371d";
          ctx.fillRect(px + 1, 2, 4, 22);
          // Заостренный верх
          ctx.beginPath();
          ctx.moveTo(px, 2);
          ctx.lineTo(px + 3, 0);
          ctx.lineTo(px + 6, 2);
          ctx.fill();
        });
        c.refresh();
      }
    }
  }

  // ─── 12. Спящий котик (Черно-белый смокинг) ──────────────────────────────────
  private static createSleepingCat(scene: Phaser.Scene) {
    if (scene.textures.exists("sleeping_cat")) return;
    const canvas = scene.textures.createCanvas("sleeping_cat", 28, 18);
    if (!canvas) return;
    const ctx = canvas.getContext();

    // Черное свернувшееся тело
    ctx.fillStyle = "#1c1822";
    ctx.beginPath();
    ctx.ellipse(14, 10, 11, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Белое пузико и лапки
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.ellipse(15, 12, 7, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Мордочка и носик
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(6, 7, 5, 4);
    ctx.fillStyle = "#ff8fa3";
    ctx.fillRect(5, 8, 2, 2); // розовый носик

    // Ушки
    ctx.fillStyle = "#1c1822";
    ctx.beginPath();
    ctx.moveTo(6, 4);
    ctx.lineTo(9, 1);
    ctx.lineTo(11, 5);
    ctx.fill();
    ctx.fillStyle = "#ffb3c1";
    ctx.fillRect(8, 3, 2, 2);

    // Свернутый хвостик
    ctx.strokeStyle = "#1c1822";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(22, 10, 4, 0, Math.PI);
    ctx.stroke();

    canvas.refresh();
  }

  // ─── 13. Карп кои в пруду ────────────────────────────────────────────────────
  private static createKoiFish(scene: Phaser.Scene) {
    if (scene.textures.exists("koi_fish")) return;
    const canvas = scene.textures.createCanvas("koi_fish", 24, 12);
    if (!canvas) return;
    const ctx = canvas.getContext();

    // Красно-оранжевое веретенообразное тело
    ctx.fillStyle = "#f05d23";
    ctx.beginPath();
    ctx.ellipse(12, 6, 9, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Белые узоры карпа кои
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(9, 4, 5, 4);
    ctx.fillRect(17, 5, 3, 2);

    // Черный глазик
    ctx.fillStyle = "#111111";
    ctx.fillRect(18, 5, 1, 1);

    // Прозрачные белые плавнички и раздвоенный хвост
    ctx.fillStyle = "rgba(255, 255, 255, 0.7)";
    ctx.fillRect(3, 4, 4, 4);
    ctx.fillRect(1, 2, 3, 3);
    ctx.fillRect(1, 7, 3, 3);

    canvas.refresh();
  }

  // ─── 14. Частицы (лепестки сакуры и искры урожая) ────────────────────────────
  private static createParticles(scene: Phaser.Scene) {
    if (!scene.textures.exists("petal_particle")) {
      const c = scene.textures.createCanvas("petal_particle", 6, 6);
      if (c) {
        const ctx = c.getContext();
        ctx.fillStyle = "#ffb8d1";
        ctx.beginPath();
        ctx.ellipse(3, 3, 3, 1.5, Math.PI / 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#f58fb3";
        ctx.fillRect(2, 2, 2, 2);
        c.refresh();
      }
    }

    if (!scene.textures.exists("sparkle_particle")) {
      const c = scene.textures.createCanvas("sparkle_particle", 8, 8);
      if (c) {
        const ctx = c.getContext();
        ctx.fillStyle = "#ffea00";
        ctx.fillRect(3, 0, 2, 8);
        ctx.fillRect(0, 3, 8, 2);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(2, 2, 4, 4);
        c.refresh();
      }
    }
  }
}
