const HEX_COLOR = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i;

function linearChannel(channel: number): number {
  const srgb = channel / 255;
  return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
}

function channels(color: string): number[] {
  const match = HEX_COLOR.exec(color);
  if (!match) throw new Error(`cor inválida: ${color}`);
  return match.slice(1).map((hex) => parseInt(hex, 16));
}

function relativeLuminance(color: string): number {
  const [red, green, blue] = channels(color).map(linearChannel);
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

export function blend(color: string, background: string, opacity: number): string {
  const backgroundChannels = channels(background);
  const mixed = channels(color).map((channel, index) => Math.round(channel * opacity + backgroundChannels[index] * (1 - opacity)));
  return `#${mixed.map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
}

export function contrastRatio(foreground: string, background: string): number {
  const [lighter, darker] = [relativeLuminance(foreground), relativeLuminance(background)].sort((a, b) => b - a);
  return (lighter + 0.05) / (darker + 0.05);
}

export function readableTextOn(color: string): "#000000" | "#FFFFFF" {
  return contrastRatio("#000000", color) >= contrastRatio("#FFFFFF", color) ? "#000000" : "#FFFFFF";
}
