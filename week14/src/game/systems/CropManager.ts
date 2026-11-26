export interface CropPlot {
  id: number;
  x: number; // grid world position
  y: number;
  cropType: number; // 0: Magic Bloom (Purple), 1: Sol-Berry (Red), 2: Golden Bloom (Yellow)
  stage: number; // 0: Seeds, 1: Sprout, 2: Growing, 3: Ripe (Ready to Harvest!)
  watered: boolean;
  waterLevel: number; // 0 to 100
  growthProgress: number; // 0 to 100
  planted?: boolean;
}

export class CropManager {
  public plots: CropPlot[] = [];
  private onStateChangeCallback: ((plots: CropPlot[]) => void) | null = null;

  constructor() {
    this.loadState();
  }

  private loadState() {
    const saved = localStorage.getItem("cryptogarden_plots_v3");
    if (saved) {
      try {
        this.plots = JSON.parse(saved).map((plot: CropPlot) => ({
          ...plot,
          planted: plot.planted ?? (plot.stage > 0 || plot.watered || plot.growthProgress > 0),
        }));
        return;
      } catch (e) {
        console.warn("Could not load saved plots, resetting to default", e);
      }
    }

    // Дефолтная раскладка грядок точно как на референсе (строго внутри бортиков)
    this.plots = [
      // Грядка 1 (Верхняя левая, центр 530, 310): Зеленые ростки
      { id: 1, x: 506, y: 310, cropType: 0, stage: 1, watered: true, waterLevel: 80, growthProgress: 35 },
      { id: 2, x: 530, y: 310, cropType: 0, stage: 1, watered: true, waterLevel: 75, growthProgress: 40 },
      { id: 3, x: 554, y: 310, cropType: 0, stage: 1, watered: false, waterLevel: 50, growthProgress: 30 },

      // Грядка 2 (Верхняя правая, центр 700, 310): Кустики ягод
      { id: 4, x: 676, y: 310, cropType: 1, stage: 3, watered: true, waterLevel: 90, growthProgress: 100 },
      { id: 5, x: 700, y: 310, cropType: 1, stage: 3, watered: true, waterLevel: 85, growthProgress: 100 },
      { id: 6, x: 724, y: 310, cropType: 1, stage: 2, watered: false, waterLevel: 40, growthProgress: 70 },

      // Грядка 3 (Центральная, центр 530, 400): Фиолетовые созревшие цветы BLOOM (с фокусом на сбор!)
      { id: 7, x: 506, y: 400, cropType: 0, stage: 3, watered: true, waterLevel: 95, growthProgress: 100 },
      { id: 8, x: 530, y: 400, cropType: 0, stage: 3, watered: true, waterLevel: 90, growthProgress: 100 },
      { id: 9, x: 554, y: 400, cropType: 0, stage: 3, watered: true, waterLevel: 95, growthProgress: 100 },

      // Грядка 4 (Нижняя левая, центр 530, 490): Золотые цветы Sol-Bloom
      { id: 10, x: 506, y: 490, cropType: 2, stage: 3, watered: true, waterLevel: 100, growthProgress: 100 },
      { id: 11, x: 530, y: 490, cropType: 2, stage: 3, watered: true, waterLevel: 85, growthProgress: 100 },
      { id: 12, x: 554, y: 490, cropType: 2, stage: 3, watered: true, waterLevel: 90, growthProgress: 100 },

      // Грядка 5 (Нижняя правая, центр 700, 490): Подросшие ростки
      { id: 13, x: 676, y: 490, cropType: 0, stage: 2, watered: false, waterLevel: 60, growthProgress: 65 },
      { id: 14, x: 700, y: 490, cropType: 0, stage: 2, watered: true, waterLevel: 80, growthProgress: 75 },
    ].map((plot) => ({ ...plot, planted: true }));
  }

  saveState() {
    localStorage.setItem("cryptogarden_plots_v3", JSON.stringify(this.plots));
    if (this.onStateChangeCallback) {
      this.onStateChangeCallback([...this.plots]);
    }
  }

  onStateChange(cb: (plots: CropPlot[]) => void) {
    this.onStateChangeCallback = cb;
  }

  waterPlot(id: number): boolean {
    const plot = this.plots.find((p) => p.id === id);
    if (!plot || !plot.planted) return false;
    plot.watered = true;
    plot.waterLevel = 100;
    this.saveState();
    return true;
  }

  plantSeed(id: number, cropType = 0): boolean {
    const plot = this.plots.find((p) => p.id === id);
    if (!plot || plot.planted || plot.stage !== 0) return false;
    plot.planted = true;
    plot.cropType = cropType;
    plot.stage = 0;
    plot.growthProgress = 0;
    plot.watered = false;
    plot.waterLevel = 50;
    this.saveState();
    return true;
  }

  harvestPlot(id: number): { success: boolean; cropType: number; rewardAmount: number } {
    const plot = this.plots.find((p) => p.id === id);
    if (!plot || plot.stage < 3) {
      return { success: false, cropType: 0, rewardAmount: 0 };
    }

    const harvestedType = plot.cropType;
    // Собранная грядка становится пустой и готовой к новой посадке.
    plot.stage = 0;
    plot.planted = false;
    plot.growthProgress = 0;
    plot.watered = false;
    plot.waterLevel = 40;

    this.saveState();
    return { success: true, cropType: harvestedType, rewardAmount: 5 };
  }

  // Обновление роста со временем
  updateGrowth() {
    let changed = false;
    this.plots.forEach((p) => {
      if (p.planted && p.stage < 3) {
        const speed = p.watered ? 2 : 0.5;
        p.growthProgress = Math.min(100, p.growthProgress + speed);
        if (p.growthProgress >= 100) {
          p.stage++;
          p.growthProgress = 0;
          p.watered = false;
          changed = true;
        }
      }
    });

    if (changed) {
      this.saveState();
    }
  }
}

export const cropManager = new CropManager();
