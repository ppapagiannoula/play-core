export const pickRandom = <T>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)];
