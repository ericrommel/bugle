export const ICON_SIZES: number[];
export const MARK: Record<string, unknown>;
export function iconSvg(): string;
export function generateIcons(directory: string): Promise<void>;
export function encodePng(size: number, rgba: Buffer): Buffer;
