import { type PointerEvent, useLayoutEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Check, Crop, ImageUp, Trash2 } from "lucide-react";
import { meQueryOptions, profileQueryOptions } from "@/api/me";
import { client } from "@/api";
import { classroomScopeOptions, classroomsScopeOptions } from "@/api/queries";
import { Button, Card, Field, Initial, Input, cn } from "@/components/ui";
import { useT, type MessageKey } from "@/i18n";
import {
  AVATARS,
  AVATAR_CLASS,
  PROFILE_NAME_MAX,
  DEFAULT_CROP,
  avatarBitmap,
  avatarImageFrom,
  drawAvatarCrop,
  focusCrop,
  panCrop,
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

interface CropDrag {
  pointerId: number;
  startX: number;
  startY: number;
  previewSize: number;
  crop: CropWindow;
}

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

interface CropSource {
  source: File | string;
  crop: CropWindow;
}

type ChosenImage = { src: string; blob: null } | ({ src: string; blob: Blob } & CropSource);

function CropArrows({
  bitmap,
  crop,
  onMove,
}: {
  bitmap: ImageBitmap;
  crop: CropWindow;
  onMove: (crop: CropWindow) => void;
}) {
  const t = useT();
  const { x, y, side } = focusCrop(bitmap.width, bitmap.height, crop);
  const step = Math.max(1, Math.round(side / 16));
  const moves = [
    { icon: ArrowLeft, label: t("profile_avatar_left"), dx: -step, dy: 0, disabled: x + side === bitmap.width },
    { icon: ArrowUp, label: t("profile_avatar_up"), dx: 0, dy: -step, disabled: y + side === bitmap.height },
    { icon: ArrowDown, label: t("profile_avatar_down"), dx: 0, dy: step, disabled: y === 0 },
    { icon: ArrowRight, label: t("profile_avatar_right"), dx: step, dy: 0, disabled: x === 0 },
  ];
  return (
    <div className="flex flex-wrap gap-1">
      {moves.map(({ icon: Icon, label, dx, dy, disabled }) => (
        <Button
          key={label}
          variant="outline"
          size="sm"
          className="size-9 p-0"
          aria-label={label}
          title={label}
          disabled={disabled}
          onClick={() => onMove(panCrop(bitmap, crop, { dx, dy, previewSize: side }))}
        >
          <Icon className="size-4" aria-hidden />
        </Button>
      ))}
    </div>
  );
}

export function ProfileCard() {
  const t = useT();
  const queryClient = useQueryClient();
  const me = useQuery(meQueryOptions);
  const profile = useProfile(me.data);
  const picker = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(profile.name);
  const [avatar, setAvatar] = useState<Avatar>(profile.avatar);
  const [chosen, setChosen] = useState<ChosenImage | null>(profile.image ? { src: profile.image, blob: null } : null);
  const [seed, setSeed] = useState<Profile>(profile);
  const [pending, setPending] = useState<(CropSource & { bitmap: ImageBitmap }) | null>(null);
  const bitmap = pending?.bitmap;
  useLayoutEffect(() => () => bitmap?.close(), [bitmap]);
  const drag = useRef<CropDrag | null>(null);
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

  const endDrag = (event: PointerEvent<HTMLCanvasElement>) => {
    if (drag.current?.pointerId === event.pointerId) drag.current = null;
  };

  const pickImage = async (source: File | string | undefined, crop = DEFAULT_CROP) => {
    if (!source) return;
    try {
      const bitmap = await avatarBitmap(source);
      drag.current = null;
      setPending({ source, bitmap, crop });
      setImageError(false);
      setSaved(false);
    } catch {
      setImageError(true);
    }
  };

  const applyCrop = async () => {
    if (!pending) return;
    try {
      const image = await avatarImageFrom(pending.bitmap, pending.crop);
      setChosen({ src: image.dataUrl, blob: image.blob, source: pending.source, crop: pending.crop });
      setPending(null);
      setSaved(false);
    } catch {
      setImageError(true);
      setPending(null);
    }
  };

  const canSave = trimmed.length > 0 && changed && !busy && !pending;
  const save = async () => {
    if (!canSave) return;
    setBusy(true);
    setError(false);
    try {
      if (chosen?.blob) {
        await client.me.avatar.upload(new File([chosen.blob], "avatar.jpg", { type: "image/jpeg" }));
      } else if (!chosen && profile.image) {
        await client.me.avatar.remove();
      }
      await client.me.update({ name: trimmed, avatar: chosen ? undefined : `color:${avatar}` });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: profileQueryOptions.queryKey }),
        queryClient.invalidateQueries({ queryKey: meQueryOptions.queryKey }),
        queryClient.invalidateQueries({ queryKey: classroomScopeOptions.queryKey }),
        queryClient.invalidateQueries({ queryKey: classroomsScopeOptions.queryKey }),
      ]);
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
                ref={(canvas) => {
                  const context = canvas?.getContext("2d");
                  if (context) drawAvatarCrop(context, pending.bitmap, pending.crop);
                }}
                width={CROP_PREVIEW_SIZE}
                height={CROP_PREVIEW_SIZE}
                aria-label={t("profile_avatar_preview")}
                className="size-40 shrink-0 cursor-grab touch-none rounded-full bg-paper select-none active:cursor-grabbing"
                style={{ width: CROP_PREVIEW_SIZE, height: CROP_PREVIEW_SIZE }}
                onPointerDown={(event) => {
                  if (event.button !== 0 || drag.current) return;
                  event.currentTarget.setPointerCapture(event.pointerId);
                  drag.current = {
                    pointerId: event.pointerId,
                    startX: event.clientX,
                    startY: event.clientY,
                    previewSize: event.currentTarget.getBoundingClientRect().width,
                    crop: pending.crop,
                  };
                }}
                onPointerMove={(event) => {
                  const origin = drag.current;
                  if (!origin || origin.pointerId !== event.pointerId) return;
                  const crop = panCrop(pending.bitmap, origin.crop, {
                    dx: event.clientX - origin.startX,
                    dy: event.clientY - origin.startY,
                    previewSize: origin.previewSize,
                  });
                  setPending({ ...pending, crop });
                }}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
                onLostPointerCapture={endDrag}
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
                  value={pending.crop.zoom}
                  onChange={(event) => {
                    drag.current = null;
                    setPending({ ...pending, crop: { ...pending.crop, zoom: event.target.valueAsNumber } });
                  }}
                />
                <p className="text-xs text-ink-soft">{t("profile_avatar_move_hint")}</p>
                <CropArrows
                  bitmap={pending.bitmap}
                  crop={pending.crop}
                  onMove={(crop) => {
                    drag.current = null;
                    setPending({ ...pending, crop });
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
                    variant="outline"
                    size="sm"
                    onClick={() => void (chosen.blob ? pickImage(chosen.source, chosen.crop) : pickImage(chosen.src))}
                  >
                    <Crop className="size-4" aria-hidden />
                    {t("profile_avatar_recrop")}
                  </Button>
                )}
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
          <Button type="submit" disabled={!canSave} aria-busy={busy}>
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
