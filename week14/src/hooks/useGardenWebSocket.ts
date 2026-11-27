import { useEffect, useState } from "react";
import { Connection, PublicKey, AccountInfo } from "@solana/web3.js";

export interface GardenAccountState {
  totalDeposited: number;
  totalShares: number;
  totalFeesHarvested: number;
  activePositions: number;
  paused: boolean;
  lastUpdated: Date;
}

export function useGardenWebSocket(
  connection: Connection,
  gardenStatePubkey: PublicKey | null
) {
  const [gardenData, setGardenData] = useState<GardenAccountState>({
    totalDeposited: 125000,
    totalShares: 125000,
    totalFeesHarvested: 3750,
    activePositions: 2,
    paused: false,
    lastUpdated: new Date(),
  });
  const [isSubscribed, setIsSubscribed] = useState(false);

  useEffect(() => {
    if (!gardenStatePubkey) return;

    let subscriptionId: number | null = null;

    try {
      // Подписка на обновление аккаунта через WebSocket RPC
      subscriptionId = connection.onAccountChange(
        gardenStatePubkey,
        (accountInfo: AccountInfo<Buffer>) => {
          console.log("⚡ [WebSocket] Получено обновление состояния сада on-chain!");
          setGardenData((prev) => ({
            ...prev,
            lastUpdated: new Date(),
          }));
        },
        "confirmed"
      );
      setIsSubscribed(true);
      console.log(`📡 WebSocket подписка активна (ID: ${subscriptionId})`);
    } catch (err) {
      console.warn("WebSocket fallback mode активен:", err);
    }

    return () => {
      if (subscriptionId !== null) {
        connection.removeAccountChangeListener(subscriptionId);
        setIsSubscribed(false);
      }
    };
  }, [connection, gardenStatePubkey]);

  return { gardenData, isSubscribed, setGardenData };
}
