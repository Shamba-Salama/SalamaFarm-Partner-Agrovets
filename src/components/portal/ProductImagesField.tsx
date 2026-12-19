import { useEffect, useId, useState } from "react";
import { ImagePlus, Loader2, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { ApiError } from "@/lib/api-client";
import { formatApiError } from "@/lib/format-api-error";
import { uploadImage } from "@/lib/upload-image";
import { cn } from "@/lib/utils";

const MAX_IMAGES = 8;

type Props = {
  value: string[];
  onChange: (urls: string[]) => void;
  disabled?: boolean;
  className?: string;
};

export function ProductImagesField({ value, onChange, disabled, className }: Props) {
  const inputId = useId();
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
  }, [value]);

  const onPick = async (files: FileList | null) => {
    if (!files?.length || disabled || busy) return;
    const remaining = MAX_IMAGES - value.length;
    if (remaining <= 0) {
      setError(`You can add up to ${MAX_IMAGES} photos.`);
      return;
    }

    const batch = Array.from(files).slice(0, remaining);
    setError(null);
    setBusy(true);
    setProgress(0);

    const uploaded: string[] = [];
    try {
      for (let i = 0; i < batch.length; i += 1) {
        const url = await uploadImage(batch[i], (pct) => {
          const overall = Math.round(((i + pct / 100) / batch.length) * 100);
          setProgress(overall);
        });
        uploaded.push(url);
      }
      onChange([...value, ...uploaded]);
      setProgress(null);
    } catch (e) {
      if (uploaded.length) {
        onChange([...value, ...uploaded]);
      }
      setError(
        e instanceof ApiError
          ? formatApiError(e, "Image upload failed. You can save the product without a photo.")
          : e instanceof Error
            ? e.message
            : "Image upload failed. You can save the product without a photo.",
      );
      setProgress(null);
    } finally {
      setBusy(false);
    }
  };

  const removeAt = (index: number) => {
    onChange(value.filter((_, i) => i !== index));
  };

  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={inputId}>Product images</Label>
      {value.length > 0 ? (
        <div className="grid grid-cols-3 gap-2">
          {value.map((url, index) => (
            <div
              key={`${url}-${index}`}
              className="relative overflow-hidden rounded-lg border border-border bg-muted"
            >
              <img src={url} alt="" className="aspect-square w-full object-cover" />
              {index === 0 ? (
                <span className="absolute left-1 top-1 rounded bg-background/90 px-1.5 py-0.5 text-[10px] font-medium">
                  Cover
                </span>
              ) : null}
              <Button
                type="button"
                size="icon"
                variant="secondary"
                className="absolute right-1 top-1 h-7 w-7"
                disabled={disabled || busy}
                onClick={() => removeAt(index)}
                aria-label="Remove photo"
              >
                <X className="h-3.5 w-3.5" />
              </Button>
            </div>
          ))}
        </div>
      ) : null}

      <label
        htmlFor={inputId}
        className={cn(
          "flex cursor-pointer flex-col gap-2 rounded-xl border border-dashed border-border bg-muted/40 p-4 text-sm transition-colors hover:bg-muted",
          (disabled || busy || value.length >= MAX_IMAGES) && "pointer-events-none opacity-70",
        )}
      >
        <div className="flex items-center gap-3 text-muted-foreground">
          {busy ? (
            <Loader2 className="h-5 w-5 shrink-0 animate-spin" />
          ) : (
            <ImagePlus className="h-5 w-5 shrink-0" />
          )}
          <span className="min-w-0">
            {busy
              ? "Uploading…"
              : value.length
                ? "Add more photos"
                : "Upload product photos (JPEG, PNG or WebP)"}
          </span>
        </div>
        <input
          id={inputId}
          type="file"
          accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
          className="hidden"
          multiple
          disabled={disabled || busy || value.length >= MAX_IMAGES}
          onChange={(e) => {
            void onPick(e.target.files);
            e.target.value = "";
          }}
        />
        <p className="text-xs text-muted-foreground">
          Optional. Up to {MAX_IMAGES} photos, 5 MB each. First photo is the cover.
        </p>
        {busy && progress !== null ? <Progress value={progress} className="h-2" /> : null}
      </label>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
    </div>
  );
}
