declare global {
  interface BigInt {
    toJSON(): string;
  }
}

BigInt.prototype.toJSON = function toJSON() {
  return this.toString();
};

export function bigIntToNumber(value: bigint | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  return Number(value);
}

export function microsToAmount(value: bigint | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  return Number(value) / 1_000_000;
}

export {};
