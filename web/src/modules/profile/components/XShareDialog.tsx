import { useState } from "react";
import { Button, Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger, XIcon } from "@/shared/design-system";
import { DialogFooter, DialogHeader } from "@/shared/design-system/ui/dialog";
import { xIntent } from "../lib/profile";

function bannerData(title: string, subtitle: string, url: string) {
  const safe = (value: string) => value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[char]!);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><defs><linearGradient id="g"><stop stop-color="#16251f"/><stop offset="1" stop-color="#102d26"/></linearGradient></defs><rect width="1200" height="630" fill="url(#g)"/><circle cx="1020" cy="100" r="260" fill="#b9f34a" opacity=".12"/><text x="80" y="110" fill="#b9f34a" font-family="Arial" font-size="28" font-weight="700">PROBLEMS OF LIFE</text><text x="80" y="310" fill="white" font-family="Arial" font-size="64" font-weight="700">${safe(title)}</text><text x="80" y="390" fill="#d4e1db" font-family="Arial" font-size="32">${safe(subtitle)}</text><text x="80" y="560" fill="#a6b5ae" font-family="Arial" font-size="24">${safe(url)}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

interface XShareDialogProps { text: string; url: string; title: string; trigger: React.ReactNode; labels: { title: string; description: string; preview: string; characters: string } }

/** Shows a generated share banner and opens X with the post text ready to publish. */
export function XShareDialog({ text, url, title, trigger, labels }: XShareDialogProps) {
  const [open, setOpen] = useState(false);
  const image = bannerData(title, text, url);
  const postText = `${text} ${url}`;
  const share = () => {
    // Open synchronously during the click so popup blockers allow the X composer.
    window.open(xIntent(text, url), "_blank", "noopener,noreferrer");
    void copyImage().catch(() => undefined);
  };
  const copyImage = async () => {
    const source = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Could not load share image"));
      img.src = image;
    });
    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 630;
    canvas.getContext("2d")?.drawImage(source, 0, 0);
    const png = await new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("Could not render share image")), "image/png"));
    if (navigator.clipboard?.write && typeof ClipboardItem !== "undefined") {
      try {
        await navigator.clipboard.write([new ClipboardItem({ "image/png": png })]);
      } catch {
        // X can still open if clipboard access is unavailable in this browser.
      }
    }
  };
  return <Dialog open={open} onOpenChange={setOpen}>
    <DialogTrigger asChild>{trigger}</DialogTrigger>
    <DialogContent className="max-w-3xl">
      <DialogHeader><DialogTitle>{labels.title}</DialogTitle><DialogDescription>{labels.description}</DialogDescription></DialogHeader>
      <img src={image} alt={`Share banner: ${title}`} className="w-full rounded-lg border border-line" />
      <section className="rounded-lg border border-line bg-surface p-4" aria-label={labels.preview}>
        <p className="whitespace-pre-wrap break-words">{postText}</p>
        <p className="mt-3 text-end text-xs text-muted-foreground">{labels.characters.replace("{count}", String(postText.length))}</p>
      </section>
      <DialogFooter><Button onClick={share}><XIcon className="size-4" /> Share on X</Button></DialogFooter>
    </DialogContent>
  </Dialog>;
}
