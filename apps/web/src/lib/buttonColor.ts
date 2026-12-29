import { ButtonColorSchema, DEFAULT_BUTTON_COLOR, type ButtonColor } from "@socrates/contract";
import type { MessageKey } from "@/i18n";

export const BUTTON_COLOR_PRESETS = [
  { value: DEFAULT_BUTTON_COLOR, label: "settings_button_color_gold" },
  { value: ButtonColorSchema.parse("#e6e6e3"), label: "settings_button_color_gray" },
  { value: ButtonColorSchema.parse("#f2efe8"), label: "settings_button_color_white" },
  { value: ButtonColorSchema.parse("#8fa3b5"), label: "settings_button_color_slate" },
  { value: ButtonColorSchema.parse("#a3b08c"), label: "settings_button_color_sage" },
  { value: ButtonColorSchema.parse("#c98b7a"), label: "settings_button_color_clay" },
] as const satisfies ReadonlyArray<{ value: ButtonColor; label: MessageKey }>;

const CHANNEL = /^\d{1,3}$/;

function hexOf(red: number, green: number, blue: number): string {
  return `#${[red, green, blue].map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
}

export function parseButtonColor(input: string): ButtonColor | null {
  const text = input.trim().toLowerCase();
  const hex = text.startsWith("#") ? text.slice(1) : text;
  if (/^[0-9a-f]{3}$/.test(hex)) return ButtonColorSchema.parse(`#${[...hex].map((digit) => digit + digit).join("")}`);
  if (/^[0-9a-f]{6}$/.test(hex)) return ButtonColorSchema.parse(`#${hex}`);
  const channels = text
    .replace(/^rgb\s*\(/, "")
    .replace(/\)$/, "")
    .split(/[\s,]+/)
    .filter(Boolean);
  if (channels.length !== 3 || !channels.every((channel) => CHANNEL.test(channel))) return null;
  const [red, green, blue] = channels.map(Number);
  if (red === undefined || green === undefined || blue === undefined) return null;
  if ([red, green, blue].some((channel) => channel > 255)) return null;
  return ButtonColorSchema.parse(hexOf(red, green, blue));
}

function linear(channel: number): number {
  const value = channel / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

export function inkOn(color: ButtonColor): "#111111" | "#ffffff" {
  const red = Number.parseInt(color.slice(1, 3), 16);
  const green = Number.parseInt(color.slice(3, 5), 16);
  const blue = Number.parseInt(color.slice(5, 7), 16);
  const luminance = 0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue);
  return luminance > 0.179 ? "#111111" : "#ffffff";
}
