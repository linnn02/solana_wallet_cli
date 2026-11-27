export interface Quest {
  id: string;
  title: string;
  current: number;
  target: number;
  completed: boolean;
  rewardBloom: number;
}

export class QuestManager {
  public quests: Quest[] = [];
  private onQuestChangeCallback: ((quests: Quest[]) => void) | null = null;

  constructor() {
    this.loadQuests();
  }

  private loadQuests() {
    const saved = localStorage.getItem("cryptogarden_quests_v2");
    if (saved) {
      try {
        this.quests = JSON.parse(saved);
        return;
      } catch (e) {
        console.warn("Could not load quests", e);
      }
    }

    // Задания в точности как на референсе
    this.quests = [
      {
        id: "harvest_crops",
        title: "Собери урожай",
        current: 3,
        target: 5,
        completed: false,
        rewardBloom: 50,
      },
      {
        id: "deposit_vault",
        title: "Внеси токены в Vault",
        current: 0,
        target: 1,
        completed: false,
        rewardBloom: 100,
      },
      {
        id: "claim_reward",
        title: "Получи награду BLOOM",
        current: 0,
        target: 1,
        completed: false,
        rewardBloom: 25,
      },
    ];
  }

  saveQuests() {
    localStorage.setItem("cryptogarden_quests_v2", JSON.stringify(this.quests));
    if (this.onQuestChangeCallback) {
      this.onQuestChangeCallback([...this.quests]);
    }
  }

  onQuestChange(cb: (quests: Quest[]) => void) {
    this.onQuestChangeCallback = cb;
  }

  recordHarvest() {
    const q = this.quests.find((x) => x.id === "harvest_crops");
    if (q && !q.completed) {
      q.current = Math.min(q.target, q.current + 1);
      if (q.current >= q.target) {
        q.completed = true;
      }
      this.saveQuests();
    }
  }

  recordVaultDeposit() {
    const q = this.quests.find((x) => x.id === "deposit_vault");
    if (q && !q.completed) {
      q.current = 1;
      q.completed = true;
      this.saveQuests();
    }
  }

  recordClaimReward() {
    const q = this.quests.find((x) => x.id === "claim_reward");
    if (q && !q.completed) {
      q.current = 1;
      q.completed = true;
      this.saveQuests();
    }
  }
}

export const questManager = new QuestManager();
