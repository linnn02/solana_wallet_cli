import Decimal from "decimal.js";
import { TickUtil } from "@raydium-io/raydium-sdk-v2";

export interface TickRangeInput {
  lowerPrice: number;
  upperPrice: number;
  mintADecimals: number;
  mintBDecimals: number;
  tickSpacing: number;
}

export interface TickRange {
  tickLower: number;
  tickUpper: number;
  priceLower: number;
  priceUpper: number;
}

export function computeRangeTicks(input: TickRangeInput): TickRange {
  const { lowerPrice, upperPrice, mintADecimals, mintBDecimals, tickSpacing } = input;
  if (!Number.isFinite(lowerPrice) || !Number.isFinite(upperPrice) || lowerPrice <= 0 || upperPrice <= lowerPrice) {
    throw new Error("CLMM requires finite positive prices with lowerPrice < upperPrice");
  }
  if (!Number.isInteger(tickSpacing) || tickSpacing <= 0) {
    throw new Error("CLMM requires positive tick spacing");
  }
  if (![mintADecimals, mintBDecimals].every((value) => Number.isInteger(value) && value >= 0 && value <= 18)) {
    throw new Error("Mint decimals must be integers between 0 and 18");
  }

  const lowerTickUnaligned = TickUtil.priceToTick(new Decimal(lowerPrice), mintADecimals, mintBDecimals);
  const upperTickUnaligned = TickUtil.priceToTick(new Decimal(upperPrice), mintADecimals, mintBDecimals);
  const tickLower = Math.floor(lowerTickUnaligned / tickSpacing) * tickSpacing;
  const tickUpper = Math.ceil(upperTickUnaligned / tickSpacing) * tickSpacing;
  if (tickUpper <= tickLower) {
    throw new Error("Price range is too narrow for the configured tick spacing");
  }
  TickUtil.checkTick(tickLower);
  TickUtil.checkTick(tickUpper);

  return {
    tickLower,
    tickUpper,
    priceLower: TickUtil.tickToPrice(tickLower, mintADecimals, mintBDecimals).toNumber(),
    priceUpper: TickUtil.tickToPrice(tickUpper, mintADecimals, mintBDecimals).toNumber(),
  };
}
