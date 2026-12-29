import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ImageUp, Trash2 } from "lucide-react";
import { meQueryOptions, profileQueryOptions } from "@/api/me";
import { client } from "@/api";
import { Button, Card, Field, Initial, Input, cn } from "@/components/ui";
import { useT, type MessageKey } from "@/i18n";
import {
  AVATARS,
  AVATAR_CLASS,
  PROFILE_NAME_MAX,
  DEFAULT_CROP,
  avatarImageFrom,
  useProfile,
  type Avatar,
  type CropWindow,
  type Profile,
} from "@/lib/profile";

const AVATAR_LABELS: Record<Avatar, MessageKey> = {
  ink: "profile_avatar_ink",
  ochre: "profile_avatar_ochre",
  moss: "profile_avatar_moss",
  vermilion: "profile_avatar_vermilion",
  graphite: "profile_avatar_graphite",
};

const CROP_PREVIEW_SIZE = 160;

const clamp01 = (value: number): number => Math.min(Math.max(value, 0), 1);

export function ProfileAvatar({ profile, className }: { profile: Profile; className?: string }) {
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const { image } = profile;
  if (image && image !== failedImage) {
    return (
      <img
        src={image}
        alt=""
        onError={() => setFailedImage(image)}
        className={cn("size-9 shrink-0 rounded-full object-cover", className)}
      />
    );
  }
  return <Initial name={profile.name} className={cn(AVATAR_CLASS[profile.avatar], className)} />;
}

interface ChosenImage {
  src: string;
  blob: Blob | null;
}

export function ProfileCard() {
  const t = useT();
  const queryClient = useQueryClient();
  const me = useQuery(meQueryOptions);
  const profile = useProfile(me.data);
  const picker = useRef<HTMLInputElement>(null);
  const cropCanvas = useRef<HTMLCanvasElement>(null);
  const [name, setName] = useState(profile.name);
  const [avatar, setAvatar] = useState<Avatar>(profile.avatar);
  const [chosen, setChosen] = useState<ChosenImage | null>(profile.image ? { src: profile.image, blob: null } : null);
  const [seed, setSeed] = useState<Profile>(profile);
  const [pending, setPending] = useState<{ file: File; bitmap: ImageBitmap; crop: CropWindow } | null>(null);
  const drag = useRef<{ pointer: number; focusX: number; focusY: number } | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [imageError, setImageError] = useState(false);
  if (!me.data) return null;
  const trimmed = name.trim();
  const changed =
    trimmed !== profile.name ||
    avatar !== profile.avatar ||
    (chosen?.blob ?? null) !== null ||
    (chosen === null) !== (profile.image === null);
  const dirty =
    trimmed !== seed.name ||
    avatar !== seed.avatar ||
    (chosen?.blob ?? null) !== null ||
    (chosen === null) !== (seed.image === null);
  if (profile !== seed && !dirty) {
    setSeed(profile);
    setName(profile.name);
    setAvatar(profile.avatar);
    setChosen(profile.image ? { src: profile.image, blob: null } : null);
    setSaved(false);
  }

  const drawPreview = (bitmap: ImageBitmap, crop: CropWindow) => {
    const canvas = cropCanvas.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    const side = Math.max(1, Math.round(Math.min(bitmap.width, bitmap.height) / crop.zoom));
    const x = Math.min(
      Math.max(Math.round(crop.focusX * bitmap.width - side / 2), 0),
      Math.max(0, bitmap.width - side),
    );
    const y = Math.min(
      Math.max(Math.round(crop.focusY * bitmap.height - side / 2), 0),
      Math.max(0, bitmap.height - side),
    );
    context.fillStyle = "white";
    context.fillRect(0, 0, CROP_PREVIEW_SIZE, CROP_PREVIEW_SIZE);
    context.drawImage(bitmap, x, y, side, side, 0, 0, CROP_PREVIEW_SIZE, CROP_PREVIEW_SIZE);
  };

  const pickImage = async (file: File | undefined) => {
    if (!file) return;
    try {
      const bitmap = await createImageBitmap(file);
      setPending({ file, bitmap, crop: { ...DEFAULT_CROP } });
      setImageError(false);
      setSaved(false);
      requestAnimationFrame(() => drawPreview(bitmap, DEFAULT_CROP));
    } catch {
      setImageError(true);
    }
  };

  const applyCrop = async () => {
    if (!pending) return;
    try {
      const image = await avatarImageFrom(pending.file, pending.crop);
      setChosen({ src: image.dataUrl, blob: image.blob });
      setPending(null);
      setSaved(false);
    } catch {
      setImageError(true);
      setPending(null);
    }
  };

  const save = async () => {
    if (!trimmed || !changed || busy) return;
    setBusy(true);
    setError(false);
    try {
      if (chosen?.blob) {
        await client.me.avatar.upload(new File([chosen.blob], "avatar.jpg", { type: "image/jpeg" }));
      } else if (!chosen && profile.image) {
        await client.me.avatar.remove();
      }
      await client.me.update({ name: trimmed, avatar: chosen ? undefined : `color:${avatar}` });
      await queryClient.invalidateQueries({ queryKey: profileQueryOptions.queryKey });
      await queryClient.invalidateQueries({ queryKey: meQueryOptions.queryKey });
      setName(trimmed);
      setChosen((current) => (current ? { src: current.src, blob: null } : null));
      setSaved(true);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="flex flex-col gap-stack">
      <div className="flex flex-col gap-1">
        <h3 className="font-serif text-[17px] font-semibold text-ink">{t("profile_title")}</h3>
        <p className="text-[13px] leading-relaxed text-ink-soft">{t("profile_desc")}</p>
      </div>
      <form
        className="flex flex-col gap-section"
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        {pending ? (
          <div className="flex flex-col gap-stack">
            <div className="flex flex-wrap items-center gap-stack">
              <canvas
                ref={cropCanvas}
                width={CROP_PREVIEW_SIZE}
                height={CROP_PREVIEW_SIZE}
                aria-label={t("profile_avatar_preview")}
                className="size-40 shrink-0 touch-none rounded-full bg-paper"
                style={{ width: CROP_PREVIEW_SIZE, height: CROP_PREVIEW_SIZE }}
                onPointerDown={(event) => {
                  event.currentTarget.setPointerCapture(event.pointerId);
                  drag.current = {
                    pointer: event.pointerId,
                    focusX: pending.crop.focusX,
                    focusY: pending.crop.focusY,
                  };
                }}
                onPointerMove={(event) => {
                  const origin = drag.current;
                  if (!origin || origin.pointer !== event.pointerId) return;
                  const scale = CROP_PREVIEW_SIZE * pending.crop.zoom;
                  const next = {
                    ...pending.crop,
                    focusX: clamp01(origin.focusX - event.movementX / scale),
                    focusY: clamp01(origin.focusY - event.movementY / scale),
                  };
                  setPending({ ...pending, crop: next });
                  drawPreview(pending.bitmap, next);
                }}
                onPointerUp={(event) => {
                  if (drag.current?.pointer === event.pointerId) drag.current = null;
                }}
              />
              <div className="flex min-w-0 flex-[1_1_10rem] flex-col gap-inline">
                <label className="text-xs text-ink-soft" htmlFor="avatar-zoom">
                  {t("profile_avatar_zoom")}
                </label>
                <input
                  id="avatar-zoom"
                  type="range"
                  className="touch-target min-w-0"
                  min={1}
                  max={4}
                  step={0.05}
                  defaultValue={pending.crop.zoom}
                  onChange={(event) => {
                    const next = { ...pending.crop, zoom: Number(event.target.value) };
                    setPending({ ...pending, crop: next });
                    drawPreview(pending.bitmap, next);
                  }}
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-inline">
              <Button type="button" size="sm" onClick={() => void applyCrop()}>
                {t("profile_avatar_apply")}
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => setPending(null)}>
                {t("profile_avatar_discard")}
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-start gap-stack">
            <ProfileAvatar
              profile={{ name: trimmed || profile.name, avatar, image: chosen?.src ?? null }}
              className="size-16 text-[26px]"
            />
            <div className="flex min-w-0 flex-1 flex-col gap-stack">
              <div className="flex flex-wrap items-center gap-inline">
                <input
                  ref={picker}
                  type="file"
                  accept="image/*"
                  hidden
                  aria-label={t("profile_avatar_upload")}
                  onChange={(event) => {
                    void pickImage(event.target.files?.[0]);
                    event.target.value = "";
                  }}
                />
                <Button type="button" variant="outline" size="sm" onClick={() => picker.current?.click()}>
                  <ImageUp className="size-4" aria-hidden />
                  {t("profile_avatar_upload")}
                </Button>
                {chosen && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setChosen(null);
                      setSaved(false);
                    }}
                  >
                    <Trash2 className="size-4" aria-hidden />
                    {t("profile_avatar_remove")}
                  </Button>
                )}
              </div>
              {imageError && (
                <p role="alert" className="text-[13px] text-flag">
                  {t("profile_avatar_error")}
                </p>
              )}
              {!chosen && (
                <fieldset className="m-0 flex min-w-0 flex-col border-0 p-0">
                  <legend className="mb-2 p-0 text-xs text-ink-soft">{t("profile_avatar")}</legend>
                  <div className="flex flex-wrap gap-inline">
                    {AVATARS.map((option) => (
                      <button
                        key={option}
                        type="button"
                        aria-label={t(AVATAR_LABELS[option])}
                        aria-pressed={avatar === option}
                        title={t(AVATAR_LABELS[option])}
                        onClick={() => {
                          setAvatar(option);
                          setSaved(false);
                        }}
                        className={cn(
                          "flex size-9 cursor-pointer items-center justify-center rounded-full outline-offset-2 focus-visible:outline-2 focus-visible:outline-ember",
                          AVATAR_CLASS[option],
                          avatar === option && "outline-2 outline-ink",
                        )}
                      >
                        {avatar === option && <Check aria-hidden className="size-4" />}
                      </button>
                    ))}
                  </div>
                </fieldset>
              )}
            </div>
          </div>
        )}
        <Field label={t("profile_name")}>
          <Input
            value={name}
            maxLength={PROFILE_NAME_MAX}
            required
            autoComplete="nickname"
            onChange={(event) => {
              setName(event.target.value);
              setSaved(false);
            }}
          />
        </Field>
        <div className="flex items-center gap-stack">
          <Button type="submit" disabled={!trimmed || !changed || busy} aria-busy={busy}>
            {busy ? t("common_busy") : t("common_save")}
          </Button>
          {saved && !changed && (
            <p role="status" className="text-[13px] text-ink-soft">
              {t("profile_saved")}
            </p>
          )}
          {error && (
            <p role="alert" className="text-[13px] text-flag">
              {t("profile_error")}
            </p>
          )}
        </div>
      </form>
    </Card>
  );
}
