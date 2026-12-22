// metin.mjs türleri. Kaynak: ysfdurak.com/sablonlar/ortak-cati/metin.d.mts
export const SURUM: string;
export function adAnahtari(s: unknown): string;
export function katla(s: unknown): string;
export function ara(sorgu: unknown, ...alanlar: unknown[]): boolean;
export function adBul(yazilan: unknown, adlar: string[]): { indeks: number; oneriler: string[] };
export function bulunamadi(konu: string, yazilan: unknown, oneriler: string[], secenekler?: string[], dil?: 'tr' | 'en'): string;
