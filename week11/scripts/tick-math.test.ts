import assert from "node:assert/strict";
import test from "node:test";
import { computeRangeTicks } from "./tick-math";

test("computes a tick range that brackets the requested prices", () => {
  const range = computeRangeTicks({
    lowerPrice: 0.0009,
    upperPrice: 0.0011,
    mintADecimals: 6,
    mintBDecimals: 9,
    tickSpacing: 60,
  });

  assert.ok(range.tickLower % 60 === 0);
  assert.ok(range.tickUpper % 60 === 0);
  assert.ok(range.tickLower < range.tickUpper);
  assert.ok(range.priceLower <= 0.0009);
  assert.ok(range.priceUpper >= 0.0011);
});

test("rejects invalid prices and tick spacing", () => {
  assert.throws(
    () => computeRangeTicks({ lowerPrice: 0, upperPrice: 1, mintADecimals: 6, mintBDecimals: 9, tickSpacing: 60 }),
    /finite positive prices/,
  );
  assert.throws(
    () => computeRangeTicks({ lowerPrice: 1, upperPrice: 2, mintADecimals: 6, mintBDecimals: 9, tickSpacing: 0 }),
    /positive tick spacing/,
  );
});
