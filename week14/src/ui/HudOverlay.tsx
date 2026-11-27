import React, { useEffect, useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import {
  Backpack,
  Check,
  ChevronDown,
  Circle,
  CircleAlert,
  ExternalLink,
  Flower2,
  Leaf,
  ListChecks,
  LoaderCircle,
  Map,
  Pause,
  Play,
  Shield,
  Sparkles,
  Sprout,
  Sun,
  Wallet,
} from "lucide-react";
import { questManager, Quest } from "../game/systems/QuestManager";
import { cropManager } from "../game/systems/CropManager";
import { WalletGardenState } from "../solana/useSolanaGarden";

interface HudOverlayProps {
  walletData: WalletGardenState;
  onOpenVault: () => void;
  onOpenSwap: () => void;
  onOpenInventory: () => void;
  onOpenMap: () => void;
  onOpenAdmin: () => void;
  activeHotbarSlot: number;
  setActiveHotbarSlot: (slot: number) => void;
}

interface BalanceCardProps {
  label: string;
  value: string;
  icon: React.ReactNode;
  tone: "bloom" | "berry" | "sol";
  onClick: () => void;
}

const hotbarItems = [
  { name: "Мотыга", icon: "⛏️", count: null },
  { name: "Лейка", icon: "🫖", count: null },
  { name: "Семена Bloom", icon: "🌱", count: 12 },
  { name: "Magic Bloom", icon: "🌸", count: 8 },
  { name: "Sol-Berry", icon: "🍒", count: 5 },
  { name: "Golden Bloom", icon: "🌼", count: 3 },
  { name: "Пусто", icon: null, count: null },
  { name: "Пусто", icon: null, count: null },
  { name: "Пусто", icon: null, count: null },
];

const getFarmStats = () => ({
  ready: cropManager.plots.filter((plot) => plot.planted && plot.stage >= 3).length,
  growing: cropManager.plots.filter((plot) => plot.planted && plot.stage < 3).length,
  empty: cropManager.plots.filter((plot) => !plot.planted).length,
});

const formatTokens = (value: number) => value.toLocaleString("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const BalanceCard: React.FC<BalanceCardProps> = ({ label, value, icon, tone, onClick }) => (
  <button type="button" className={`cg-balance cg-balance--${tone}`} onClick={onClick}>
    <span className="cg-balance__icon" aria-hidden="true">{icon}</span>
    <span className="cg-balance__copy">
      <span className="cg-balance__label">{label}</span>
      <span className="cg-balance__value">{value}</span>
    </span>
  </button>
);

export const HudOverlay: React.FC<HudOverlayProps> = ({
  walletData,
  onOpenVault,
  onOpenSwap,
  onOpenInventory,
  onOpenMap,
  onOpenAdmin,
  activeHotbarSlot,
  setActiveHotbarSlot,
}) => {
  const { connected, publicKey } = useWallet();
  const [quests, setQuests] = useState<Quest[]>(questManager.quests);
  const [farmStats, setFarmStats] = useState(getFarmStats);
  const [questsOpen, setQuestsOpen] = useState(true);
  const completedQuests = quests.filter((quest) => quest.completed).length;
  const questProgress = quests.length ? (completedQuests / quests.length) * 100 : 0;
  const shortAddress = publicKey
    ? `${publicKey.toBase58().slice(0, 4)}…${publicKey.toBase58().slice(-4)}`
    : "Кошелёк не подключён";

  useEffect(() => {
    const interval = window.setInterval(() => {
      setQuests([...questManager.quests]);
      setFarmStats(getFarmStats());
    }, 800);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))) return;
      const slot = Number(event.key);
      if (slot >= 1 && slot <= 9) setActiveHotbarSlot(slot - 1);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [setActiveHotbarSlot]);

  const transactionTone = walletData.txState === "error"
    ? "error"
    : walletData.txState === "success"
      ? "success"
      : "pending";

  return (
    <div className="cg-hud pointer-events-none absolute inset-0 select-none font-sans">
      <div className="cg-brand cg-panel pointer-events-auto" aria-label="CryptoGarden">
        <div className="cg-brand__mark"><Leaf size={22} strokeWidth={2.7} /></div>
        <div className="cg-brand__text">
          <strong>CryptoGarden</strong>
          <span>Сад на Solana Devnet</span>
        </div>
        <span className="cg-brand__sparkle" aria-hidden="true">✦</span>
      </div>

      <section className={`cg-quests cg-panel pointer-events-auto ${questsOpen ? "is-open" : "is-closed"}`} aria-label="Игровые задания">
        <button
          type="button"
          className="cg-section-heading"
          onClick={() => setQuestsOpen((open) => !open)}
          aria-expanded={questsOpen}
        >
          <span className="cg-section-heading__icon"><ListChecks size={18} /></span>
          <span className="cg-section-heading__copy"><strong>Задания</strong><small>{completedQuests} из {quests.length} выполнено</small></span>
          <span className={`cg-chevron ${questsOpen ? "is-open" : ""}`}><ChevronDown size={16} /></span>
        </button>
        {questsOpen && (
          <>
            <div className="cg-progress-track" aria-label={`Выполнено ${Math.round(questProgress)} процентов`}>
              <span style={{ width: `${questProgress}%` }} />
            </div>
            <div className="cg-quest-list">
              {quests.map((quest) => (
                <div className={`cg-quest ${quest.completed ? "is-complete" : ""}`} key={quest.id}>
                  <span className="cg-quest__check" aria-hidden="true">
                    {quest.completed ? <Check size={13} /> : <Circle size={13} />}
                  </span>
                  <span className="cg-quest__title">{quest.title}</span>
                  <span className="cg-quest__count">{quest.current}<i>/</i>{quest.target}</span>
                </div>
              ))}
            </div>
          </>
        )}
      </section>

      <div className="cg-top-right pointer-events-auto">
        <div className="cg-topbar cg-panel">
          <div className="cg-network"><span className="cg-network__dot" /><span>Devnet</span><span className="cg-network__sub">Solana</span></div>
          <div className="cg-wallet">
            <span className={`cg-wallet__state ${connected ? "is-connected" : ""}`}><Wallet size={15} /></span>
            <WalletMultiButton className="cg-wallet__button" />
          </div>
          {walletData.isAdmin && walletData.isConfigured && (
            <>
              <span className="cg-topbar__divider" />
              <button type="button" className="cg-admin-button" onClick={onOpenAdmin} aria-label="Открыть панель администратора" title="Админка">
                <Shield size={15} /> <span>Админка</span>
              </button>
              <button
                type="button"
                className={`cg-pause-button ${walletData.paused ? "is-paused" : ""}`}
                onClick={() => void walletData.setVaultPaused(!walletData.paused)}
                disabled={walletData.txState === "signing" || walletData.txState === "confirming"}
                aria-label={walletData.paused ? "Возобновить Vault" : "Поставить Vault на паузу"}
                title={walletData.paused ? "Возобновить Vault" : "Поставить Vault на паузу"}
              >
                {walletData.paused ? <Play size={15} /> : <Pause size={15} />}
              </button>
            </>
          )}
        </div>
        <div className="cg-balances">
          <BalanceCard label="BLOOM" value={formatTokens(walletData.bloomBalance)} icon={<Flower2 size={20} />} tone="bloom" onClick={onOpenVault} />
          <BalanceCard label="SOLBERRY" value={formatTokens(walletData.solberryBalance)} icon={<span>🍒</span>} tone="berry" onClick={onOpenSwap} />
          <BalanceCard label="SOL" value={walletData.solBalance.toFixed(2)} icon={<span className="cg-solana-mark">◎</span>} tone="sol" onClick={onOpenSwap} />
        </div>
        {connected && <div className="cg-wallet-address"><span className="cg-wallet-address__dot" />{shortAddress}</div>}
      </div>

      <div className="cg-controls cg-panel pointer-events-auto" aria-label="Управление">
        <div className="cg-control"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd><span>Движение</span></div>
        <div className="cg-control"><kbd>E</kbd><span>Действие</span></div>
        <button type="button" className="cg-control cg-control--button" onClick={onOpenInventory}><kbd>I</kbd><span>Рюкзак</span><Backpack size={14} /></button>
        <button type="button" className="cg-control cg-control--button" onClick={onOpenMap}><kbd>M</kbd><span>Карта</span><Map size={14} /></button>
      </div>

      <nav className="cg-hotbar pointer-events-auto" aria-label="Панель предметов">
        {hotbarItems.map((item, index) => {
          const selected = activeHotbarSlot === index;
          return (
            <button
              key={index}
              type="button"
              className={`cg-hotbar-slot ${selected ? "is-selected" : ""}`}
              onClick={() => setActiveHotbarSlot(index)}
              title={item.name}
              aria-label={`${index + 1}: ${item.name}${item.count === null ? "" : `, ${item.count} шт.`}`}
              aria-pressed={selected}
            >
              <span className="cg-hotbar-slot__number">{index + 1}</span>
              {item.icon && <span className="cg-hotbar-slot__icon">{item.icon}</span>}
              {item.count !== null && <span className="cg-hotbar-slot__count">{item.count}</span>}
            </button>
          );
        })}
      </nav>

      <aside className="cg-garden-status cg-panel pointer-events-auto" aria-label="Состояние сада">
        <div className="cg-garden-status__heading"><Sun size={17} /><span>Мой сад</span><span className="cg-garden-status__live"><i /> В игре</span></div>
        <div className="cg-garden-stat"><span><Sparkles size={14} />Готово к сбору</span><strong>{farmStats.ready}<small> гряд.</small></strong></div>
        <div className="cg-garden-stat"><span><Sprout size={14} />Растёт</span><strong>{farmStats.growing}<small> гряд.</small></strong></div>
        <div className="cg-garden-status__harvest"><span>Игровой урожай</span><strong><Flower2 size={14} />{walletData.harvestedBloom.toFixed(0)} BLOOM</strong></div>
      </aside>

      {walletData.txMessage && (
        <div className={`cg-toast cg-toast--${transactionTone} pointer-events-auto`} role={walletData.txState === "error" ? "alert" : "status"}>
          <span className="cg-toast__icon">
            {walletData.txState === "signing" || walletData.txState === "confirming"
              ? <LoaderCircle className="cg-spin" size={18} />
              : walletData.txState === "success"
                ? <Check size={18} />
                : <CircleAlert size={18} />}
          </span>
          <span className="cg-toast__message">{walletData.txMessage}</span>
          {walletData.lastTxSignature && walletData.txState === "success" && (
            <a href={`https://explorer.solana.com/tx/${walletData.lastTxSignature}?cluster=devnet`} target="_blank" rel="noreferrer" className="cg-toast__link">
              <span>Explorer</span><ExternalLink size={13} />
            </a>
          )}
        </div>
      )}

    </div>
  );
};
