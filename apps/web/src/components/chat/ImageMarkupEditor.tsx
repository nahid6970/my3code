import { type PointerEvent, useEffect, useRef, useState } from "react";
import { PencilIcon, Undo2Icon } from "lucide-react";
import { useGT } from "gt-react";
import { Button } from "../ui/button";
import { Dialog, DialogPopup, DialogTitle } from "../ui/dialog";
import type { ComposerImageAttachment } from "../../composerDraftStore";

export function ImageMarkupEditor({
  image,
  onClose,
  onSave,
}: {
  image: ComposerImageAttachment | null;
  onClose: () => void;
  onSave: (file: File) => void;
}) {
  const gt = useGT();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [ready, setReady] = useState(false);
  const [undoCount, setUndoCount] = useState(0);
  const history = useRef<ImageData[]>([]);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- loads the selected file into the canvas and enables drawing once the bitmap is ready
  useEffect(() => {
    if (!image) return;
    let active = true;
    const bitmap = new Image();
    bitmap.onload = () => {
      if (!active || !canvasRef.current) return;
      const canvas = canvasRef.current;
      const scale = Math.min(1, 1800 / Math.max(bitmap.naturalWidth, bitmap.naturalHeight));
      canvas.width = Math.max(1, Math.round(bitmap.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(bitmap.naturalHeight * scale));
      canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      history.current = [];
      setUndoCount(0);
      setReady(true);
    };
    bitmap.src = image.previewUrl;
    return () => { active = false; bitmap.onload = null; };
  }, [image]);

  const point = (event: PointerEvent<HTMLCanvasElement>) => {
    const canvas = event.currentTarget;
    const bounds = canvas.getBoundingClientRect();
    return { x: (event.clientX - bounds.left) * canvas.width / bounds.width, y: (event.clientY - bounds.top) * canvas.height / bounds.height };
  };
  const start = (event: PointerEvent<HTMLCanvasElement>) => {
    if (!ready) return;
    const canvas = event.currentTarget;
    const context = canvas.getContext("2d");
    if (!context) return;
    history.current.push(context.getImageData(0, 0, canvas.width, canvas.height));
    setUndoCount(history.current.length);
    drawing.current = true;
    canvas.setPointerCapture(event.pointerId);
    const p = point(event);
    context.beginPath(); context.moveTo(p.x, p.y);
  };
  const move = (event: PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return;
    const context = event.currentTarget.getContext("2d");
    if (!context) return;
    const p = point(event);
    context.strokeStyle = "#ef4444"; context.lineWidth = Math.max(3, event.currentTarget.width / 240);
    context.lineCap = "round"; context.lineJoin = "round"; context.lineTo(p.x, p.y); context.stroke();
  };
  const undo = () => {
    const canvas = canvasRef.current;
    const previous = history.current.pop();
    if (canvas && previous) canvas.getContext("2d")?.putImageData(previous, 0, 0);
    setUndoCount(history.current.length);
  };
  const save = () => {
    const canvas = canvasRef.current;
    if (!canvas || !image) return;
    canvas.toBlob((blob) => {
      if (blob) onSave(new File([blob], image.name.replace(/\.[^.]+$/, "") + "-marked.png", { type: "image/png" }));
    }, "image/png");
  };

  return (
    <Dialog open={image !== null} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogPopup className="max-w-4xl">
        <div className="flex items-center justify-between gap-3">
          <DialogTitle>{gt("Mark up image")}</DialogTitle>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={undo} disabled={undoCount === 0}><Undo2Icon />{gt("Undo")}</Button>
            <Button size="sm" onClick={save} disabled={!ready}><PencilIcon />{gt("Save markup")}</Button>
          </div>
        </div>
        <p className="text-sm text-muted-foreground">{gt("Draw on the image with your pointer or finger.")}</p>
        <div className="max-h-[70vh] overflow-auto scrollbar-gutter-both rounded-lg bg-muted p-2">
          <canvas ref={canvasRef} onPointerDown={start} onPointerMove={move} onPointerUp={() => { drawing.current = false; }} onPointerCancel={() => { drawing.current = false; }} className="mx-auto max-h-[65vh] max-w-full touch-none cursor-crosshair object-contain" />
        </div>
      </DialogPopup>
    </Dialog>
  );
}
