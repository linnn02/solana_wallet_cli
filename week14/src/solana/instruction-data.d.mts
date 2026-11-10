export type AnchorArgument =
  | { type: 'bool'; value: boolean }
  | { type: 'i32' | 'u8'; value: number }
  | { type: 'u64' | 'u128'; value: bigint | number | string };
export function encodeInstructionData(discriminator: number[], args?: AnchorArgument[]): Buffer;
