export const GROUPS: Record<string, string[] | string>;
export function join(files: Record<string, string | null>, read?: (p: string) => string): { checks: Record<string, { result: string; evidence: string; group?: string }>; problems: string[] };
export function lines(r: ReturnType<typeof join>, files: Record<string, string | null>): string[];
export function passed(r: ReturnType<typeof join>, files: Record<string, string | null>): boolean;
