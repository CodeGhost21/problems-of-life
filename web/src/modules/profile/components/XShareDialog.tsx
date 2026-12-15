import { Download, ImageDown, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger, Skeleton, XIcon } from "@/shared/design-system";
import { drawBanner, type BannerSpec } from "../lib/banner";
import { xIntent } from "../lib/profile";

interface Labels {
  title: string;
  description: string;
  preview: string;
  characters: string;
  share: string;
  download: string;
  copyImage: string;
  copied: string;
  failed: string;
  loading: string;
}

interface XShareDialogProps {
  text: string;
  url: string;
  banner: BannerSpec;
  trigger: React.ReactNode;
  labels: Labels;
}

/** Shows the share banner, large, and opens X with the post text ready to publish. */
export function XShareDialog({ text, url, banner, trigger, labels }: XShareDialogProps) {
  const [open, setOpen] = useState(false);
  const [image, setImage] = useState<{ blob: Blob; src: string } | null>(null);
  const [note, setNote] = useState<"copied" | "failed" | null>(null);
  const postText = `${text} ${url}`;

  // Draws the banner each time the dialog opens, so the theme and the numbers are current.
  useEffect(() => {
    if (!open) return;
    let live = true;
    let src = "";
    drawBanner(banner)
      .then((blob) => {
        if (!live) return;
        src = URL.createObjectURL(blob);
        setImage({ blob, src });
      })
      .catch(() => undefined);
    return () => {
      live = false;
      if (src) URL.revokeObjectURL(src);
      setImage(null);
      setNote(null);
    };
  }, [open, banner]);

  const copyImage = async (): Promise<boolean> => {
    if (!image || !navigator.clipboard?.write || typeof ClipboardItem === "undefined") return false;
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": image.blob })]);
      return true;
    } catch {
      return false;
    }
  };

  const share = () => {
    // Open synchronously during the click so popup blockers allow the X composer.
    window.open(xIntent(text, url), "_blank", "noopener,noreferrer");
    void copyImage().then((ok) => setNote(ok ? "copied" : "failed"));
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display text-2xl font-bold">
            <Sparkles aria-hidden className="size-6 text-litmus" />
            {labels.title}
          </DialogTitle>
          <DialogDescription className="text-base">{labels.description}</DialogDescription>
        </DialogHeader>
        <div className="aspect-[1200/630] w-full overflow-hidden rounded-xl border border-litmus shadow-[0_0_48px_-12px_var(--glow-open)]">
          {image ? (
            <img src={image.src} alt={`${banner.headline}, @${banner.handle}`} className="size-full" />
          ) : (
            <Skeleton className="size-full rounded-none" aria-label={labels.loading} />
          )}
        </div>
        <section className="rounded-lg border border-line bg-surface p-4" aria-label={labels.preview}>
          <p className="whitespace-pre-wrap break-words">{postText}</p>
          <p className="mt-3 text-end text-xs text-muted-foreground">{labels.characters.replace("{count}", String(postText.length))}</p>
        </section>
        <DialogFooter className="items-center gap-2 sm:justify-between">
          <p role="status" className="text-sm text-muted-foreground">{note ? labels[note] : ""}</p>
          <div className="flex flex-wrap gap-2">
            {image && (
              <Button variant="outline" asChild>
                <a href={image.src} download={`problems-of-life-${banner.handle}.png`}><Download className="size-4" />{labels.download}</a>
              </Button>
            )}
            <Button variant="outline" disabled={!image} onClick={() => void copyImage().then((ok) => setNote(ok ? "copied" : "failed"))}>
              <ImageDown className="size-4" />{labels.copyImage}
            </Button>
            <Button onClick={share}><XIcon className="size-4" />{labels.share}</Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
