import { useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { client } from "@/api";
import { meQueryOptions, profileQueryOptions } from "@/api/me";
import { apiLangOf, localeOfLang, setLocale, type Locale } from "@/i18n";
import { AVATAR_COLORS, PROFILE_NAME_MAX, type AvatarColor, type Lang } from "@socrates/contract";

export { AVATAR_COLORS, PROFILE_NAME_MAX };

export type Avatar = AvatarColor;

export const AVATARS = AVATAR_COLORS;

export interface Profile {
  name: string;
  avatar: Avatar;
  image: string | null;
}

export const AVATAR_IMAGE_SIZE = 128;

export const AVATAR_CLASS: Record<Avatar, string> = {
  ink: "bg-ink text-paper",
  ochre: "bg-comic-ochre text-comic-ink",
  moss: "bg-moss text-comic-paper",
  vermilion: "bg-vermilion text-comic-paper",
  graphite: "bg-comic-graphite text-comic-paper",
};

const colorOf = (token: string | null | undefined): Avatar => {
  if (!token?.startsWith("color:")) return "ink";
  const found = AVATARS.find((entry) => entry === token.slice("color:".length));
  return found ?? "ink";
};

const imageOf = (token: string | null | undefined): string | null =>
  token?.startsWith("image:") && /^[0-9a-f]{16}$/.test(token.slice("image:".length))
    ? token.slice("image:".length)
    : null;

export function avatarUrl(userId: string, version: string): string {
  return `/api/avatars/${userId}/${version}`;
}

export function profileFrom(userId: string, data: { name: string; avatar: string | null }): Profile {
  const version = imageOf(data.avatar);
  return { name: data.name, avatar: colorOf(data.avatar), image: version ? avatarUrl(userId, version) : null };
}

export function useProfile(user: { id: string; name: string } | null | undefined): Profile {
  const query = useQuery({ ...profileQueryOptions, enabled: user !== null && user !== undefined });
  const fallback = useMemo<Profile>(() => ({ name: user?.name ?? "", avatar: "ink", image: null }), [user?.name]);
  const data = query.data;
  const userId = user?.id;
  const derived = useMemo(() => (data && userId ? profileFrom(userId, data) : null), [data, userId]);
  return derived ?? fallback;
}

let adoptedLocaleFor: string | null = null;
let localeSwitchedManually = false;
let languageWrites: Promise<unknown> = Promise.resolve();

export function adoptAccountLocale(userId: string, lang: Lang): void {
  if (localeSwitchedManually || adoptedLocaleFor === userId) return;
  adoptedLocaleFor = userId;
  setLocale(localeOfLang(lang));
}

export function resetAccountLocaleAdoption(): void {
  adoptedLocaleFor = null;
  localeSwitchedManually = false;
  languageWrites = Promise.resolve();
}

export function useChooseLocale(): (locale: Locale) => void {
  const queryClient = useQueryClient();
  return (locale) => {
    localeSwitchedManually = true;
    setLocale(locale);
    if (!queryClient.getQueryData(meQueryOptions.queryKey)) return;
    const lang = apiLangOf(locale);
    languageWrites = languageWrites
      .then(() => client.me.update({ lang }))
      .then((profile) => queryClient.setQueryData(profileQueryOptions.queryKey, profile))
      .catch(() => {});
  };
}

export interface CropWindow {
  focusX: number;
  focusY: number;
  zoom: number;
}

export const DEFAULT_CROP: CropWindow = { focusX: 0.5, focusY: 0.5, zoom: 1 };

export function squareCrop(width: number, height: number): { x: number; y: number; side: number } {
  const side = Math.min(width, height);
  return { x: Math.round((width - side) / 2), y: Math.round((height - side) / 2), side };
}

const cropOffset = (start: number, extent: number, side: number) =>
  Math.max(0, Math.min(Math.round(start), extent - side));

export function focusCrop(width: number, height: number, crop: CropWindow): { x: number; y: number; side: number } {
  const base = Math.min(width, height);
  const side = Math.max(1, Math.round(base / crop.zoom));
  return {
    x: cropOffset(crop.focusX * width - side / 2, width, side),
    y: cropOffset(crop.focusY * height - side / 2, height, side),
    side,
  };
}

export function panCrop(
  { width, height }: Pick<ImageBitmap, "width" | "height">,
  origin: CropWindow,
  { dx, dy, previewSize }: { dx: number; dy: number; previewSize: number },
): CropWindow {
  const { x, y, side } = focusCrop(width, height, origin);
  const scale = side / previewSize;
  return {
    focusX: (cropOffset(x - dx * scale, width, side) + side / 2) / width,
    focusY: (cropOffset(y - dy * scale, height, side) + side / 2) / height,
    zoom: origin.zoom,
  };
}

export interface AvatarImage {
  dataUrl: string;
  blob: Blob;
}

export function drawAvatarCrop(context: CanvasRenderingContext2D, bitmap: ImageBitmap, crop: CropWindow) {
  const { x, y, side } = focusCrop(bitmap.width, bitmap.height, crop);
  const { width, height } = context.canvas;
  context.fillStyle = "white";
  context.fillRect(0, 0, width, height);
  context.drawImage(bitmap, x, y, side, side, 0, 0, width, height);
}

export async function avatarBitmap(source: File | string): Promise<ImageBitmap> {
  if (typeof source !== "string") return createImageBitmap(source);
  const image = new Image();
  image.src = source;
  await image.decode();
  return createImageBitmap(image);
}

export async function avatarImageFrom(bitmap: ImageBitmap, crop: CropWindow): Promise<AvatarImage> {
  const canvas = document.createElement("canvas");
  canvas.width = AVATAR_IMAGE_SIZE;
  canvas.height = AVATAR_IMAGE_SIZE;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("canvas unavailable");
  drawAvatarCrop(context, bitmap, crop);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.86));
  if (!blob) throw new Error("canvas encode failed");
  return { dataUrl: canvas.toDataURL("image/jpeg", 0.86), blob };
}
