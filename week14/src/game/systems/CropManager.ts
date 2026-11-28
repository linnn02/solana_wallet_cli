export interface CropPlot {
  id: number;
  x: number;
  y: number;
  cropType: number;
  stage: number;
  watered: boolean;
  waterLevel: number;
  growthProgress: number;
  planted?: boolean;
  /** Unix timestamp when watering started this crop's growth cycle. */
  growthStartedAt?: number;
}

const STORAGE_KEY = "cryptogarden_plots_v3";
const STAGE_DURATION_MS = 30_000;
const PLOT_POSITIONS = [
  { x: 860, y: 397 }, { x: 930, y: 397 }, { x: 1000, y: 397 },
  { x: 1130, y: 397 }, { x: 1200, y: 397 }, { x: 1270, y: 397 },
  { x: 830, y: 548 }, { x: 900, y: 548 }, { x: 970, y: 548 },
  { x: 880, y: 700 }, { x: 950, y: 700 }, { x: 1020, y: 700 },
  { x: 1130, y: 548 }, { x: 1200, y: 548 },
];

const isValidPlot = (plot: unknown): plot is CropPlot => {
  if (!plot || typeof plot !== "object") return false;
  const candidate = plot as Partial<CropPlot>;
  return Number.isInteger(candidate.id)
    && Number(candidate.id) >= 1
    && Number(candidate.id) <= PLOT_POSITIONS.length
    && Number.isInteger(candidate.cropType)
    && Number(candidate.cropType) >= 0
    && Number(candidate.cropType) <= 2
    && Number.isInteger(candidate.stage)
    && Number(candidate.stage) >= 0
    && Number(candidate.stage) <= 3
    && Number.isFinite(candidate.growthProgress)
    && Number(candidate.growthProgress) >= 0
    && Number(candidate.growthProgress) <= 100;
};

export class CropManager {
  public plots: CropPlot[] = [];
  private onStateChangeCallback: ((plots: CropPlot[]) => void) | null = null;

  constructor() {
    this.loadState();
  }

  private loadState() {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        const parsed: unknown = JSON.parse(saved);
        if (!Array.isArray(parsed) || !parsed.every(isValidPlot)) throw new Error("Invalid saved crop state");
        const now = Date.now();
        this.plots = parsed.map((plot) => {
          const planted = plot.planted ?? (plot.stage > 0 || plot.watered || plot.growthProgress > 0);
          const position = PLOT_POSITIONS[plot.id - 1];
          const legacyStartedAt = plot.watered && planted
            ? now - ((plot.stage + plot.growthProgress / 100) * STAGE_DURATION_MS)
            : undefined;
          return {
            ...plot,
            ...position,
            planted,
            watered: planted && plot.stage < 3 && plot.watered,
            growthStartedAt: planted && plot.stage < 3
              ? (Number.isFinite(plot.growthStartedAt) ? plot.growthStartedAt : legacyStartedAt)
              : undefined,
          };
        });
        this.saveState();
        return;
      } catch (error) {
        console.warn("Could not load saved plots, resetting to the garden layout", error);
      }
    }

    // Keep the reference garden populated, while tracking each crop's actual growth clock.
    const now = Date.now();
    const initial: Array<Omit<CropPlot, "x" | "y">> = [
      { id: 1, cropType: 0, stage: 1, watered: true, waterLevel: 80, growthProgress: 35 },
      { id: 2, cropType: 0, stage: 1, watered: true, waterLevel: 75, growthProgress: 40 },
      { id: 3, cropType: 0, stage: 1, watered: false, waterLevel: 50, growthProgress: 30 },
      { id: 4, cropType: 1, stage: 3, watered: false, waterLevel: 90, growthProgress: 100 },
      { id: 5, cropType: 1, stage: 3, watered: false, waterLevel: 85, growthProgress: 100 },
      { id: 6, cropType: 1, stage: 2, watered: false, waterLevel: 40, growthProgress: 70 },
      { id: 7, cropType: 0, stage: 3, watered: false, waterLevel: 95, growthProgress: 100 },
      { id: 8, cropType: 0, stage: 3, watered: false, waterLevel: 90, growthProgress: 100 },
      { id: 9, cropType: 0, stage: 3, watered: false, waterLevel: 95, growthProgress: 100 },
      { id: 10, cropType: 2, stage: 3, watered: false, waterLevel: 100, growthProgress: 100 },
      { id: 11, cropType: 2, stage: 3, watered: false, waterLevel: 85, growthProgress: 100 },
      { id: 12, cropType: 2, stage: 3, watered: false, waterLevel: 90, growthProgress: 100 },
      { id: 13, cropType: 0, stage: 2, watered: false, waterLevel: 60, growthProgress: 65 },
      { id: 14, cropType: 0, stage: 2, watered: true, waterLevel: 80, growthProgress: 75 },
    ];
    this.plots = initial.map((plot) => ({
      ...plot,
      ...PLOT_POSITIONS[plot.id - 1],
      planted: true,
      growthStartedAt: plot.watered && plot.stage < 3
        ? now - ((plot.stage + plot.growthProgress / 100) * STAGE_DURATION_MS)
        : undefined,
    }));
    this.saveState();
  }

  saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(this.plots));
    this.onStateChangeCallback?.(this.plots.map((plot) => ({ ...plot })));
  }

  onStateChange(cb: (plots: CropPlot[]) => void) {
    this.onStateChangeCallback = cb;
  }

  waterPlot(id: number): boolean {
    const plot = this.plots.find((candidate) => candidate.id === id);
    if (!plot || !plot.planted || plot.stage >= 3 || plot.watered) return false;
    const now = Date.now();
    this.plots = this.plots.map((candidate) => candidate.id === id
      ? { ...candidate, watered: true, waterLevel: 100, growthStartedAt: now - ((candidate.stage + candidate.growthProgress / 100) * STAGE_DURATION_MS) }
      : candidate);
    this.saveState();
    return true;
  }

  plantSeed(id: number, cropType = 0): boolean {
    if (!Number.isInteger(cropType) || cropType < 0 || cropType > 2) return false;
    const plot = this.plots.find((candidate) => candidate.id === id);
    if (!plot || plot.planted) return false;
    this.plots = this.plots.map((candidate) => candidate.id === id
      ? { ...candidate, planted: true, cropType, stage: 0, growthProgress: 0, watered: false, waterLevel: 50, growthStartedAt: undefined }
      : candidate);
    this.saveState();
    return true;
  }

  harvestPlot(id: number): { success: boolean; cropType: number; rewardAmount: number } {
    const plot = this.plots.find((candidate) => candidate.id === id);
    if (!plot?.planted || plot.stage < 3) {
      return { success: false, cropType: 0, rewardAmount: 0 };
    }
    const harvestedType = plot.cropType;
    this.plots = this.plots.map((candidate) => candidate.id === id
      ? { ...candidate, stage: 0, planted: false, growthProgress: 0, watered: false, waterLevel: 40, growthStartedAt: undefined }
      : candidate);
    this.saveState();
    return { success: true, cropType: harvestedType, rewardAmount: 5 };
  }

  /** Growth starts only after watering and survives reloads via its persisted timestamp. */
  updateGrowth(now = Date.now()) {
    let changed = false;
    this.plots = this.plots.map((plot) => {
      if (!plot.planted || plot.stage >= 3 || !plot.watered || !plot.growthStartedAt) return plot;
      const elapsed = Math.max(0, now - plot.growthStartedAt);
      const completedStages = Math.min(3, Math.floor(elapsed / STAGE_DURATION_MS));
      const growthProgress = completedStages >= 3
        ? 100
        : Math.floor(((elapsed % STAGE_DURATION_MS) / STAGE_DURATION_MS) * 100);
      if (completedStages === plot.stage && growthProgress === plot.growthProgress) return plot;
      changed = true;
      return {
        ...plot,
        stage: completedStages,
        growthProgress,
        watered: completedStages < 3,
        waterLevel: completedStages >= 3 ? plot.waterLevel : Math.max(0, 100 - Math.floor(elapsed / 60_000) * 10),
        growthStartedAt: completedStages >= 3 ? undefined : plot.growthStartedAt,
      };
    });
    if (changed) this.saveState();
  }
}

export const cropManager = new CropManager();
