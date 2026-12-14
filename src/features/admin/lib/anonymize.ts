export function anonymizedEmail(userId: string): string {
  return `deleted+${userId}@anonymized.invalid`;
}

export const PERMANENT_BAN = '876000h';
export const NO_BAN = 'none';
