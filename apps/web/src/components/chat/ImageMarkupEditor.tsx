import { type PointerEvent, useEffect, useRef, useState } from "react";
import {
  CircleIcon,
  MinusIcon,
  PaletteIcon,
  PencilIcon,
  RectangleHorizontalIcon,
  TriangleIcon,
  Undo2Icon,
  XIcon,
} from "lucide-react";
import { useGT } from "gt-react";
import { Button } from "../ui/button";
import { Dialog, DialogPopup, DialogTitle } from "../ui/dialog";
import { Menu, MenuItem, MenuPopup, MenuTrigger } from "../ui/menu";
import type { ComposerImageAttachment } from "../../composerDraftStore";

const MARKUP_COLORS = [
  { name: "Red", value: "#ef4444" },
  { name: "Orange", value: "#f97316" },
  { name: "Yellow", value: "#eab308" },
  { name: "Green", value: "#22c55e" },
  { name: "Blue", value: "#3b82f6" },
  { name: "Purple", value: "#a855f7" },
  { name: "White", value: "#ffffff" },
  { name: "Black", value: "#000000" },
] as const;

type MarkupTool = "freehand" | "line" | "rectangle" | "ellipse" | "triangle";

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
  const startPoint = useRef<{ x: number; y: number } | null>(null);
  const beforeShape = useRef<ImageData | null>(null);
  const [ready, setReady] = useState(false);
  const [undoCount, setUndoCount] = useState(0);
  const [color, setColor] = useState<string>(MARKUP_COLORS[0].value);
  const [penWidth, setPenWidth] = useState(4);
  const [tool, setTool] = useState<MarkupTool>("freehand");
  const history = useRef<ImageData[]>([]);

  const colorName = (name: (typeof MARKUP_COLORS)[number]["name"]) => {
    switch (name) {
      case "Red": return gt("Red");
      case "Orange": return gt("Orange");
      case "Yellow": return gt("Yellow");
      case "Green": return gt("Green");
      case "Blue": return gt("Blue");
      case "Purple": return gt("Purple");
      case "White": return gt("White");
      case "Black": return gt("Black");
    }
  };

  const toolName = (name: MarkupTool) => {
    switch (name) {
      case "freehand": return gt("Pen");
      case "line": return gt("Line");
      case "rectangle": return gt("Rectangle");
      case "ellipse": return gt("Ellipse");
      case "triangle": return gt("Triangle");
    }
  };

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
    return () => {
      active = false;
      bitmap.onload = null;
    };
  }, [image]);

  const point = (event: PointerEvent<HTMLCanvasElement>) => {
    const canvas = event.currentTarget;
    const bounds = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - bounds.left) * canvas.width) / bounds.width,
      y: ((event.clientY - bounds.top) * canvas.height) / bounds.height,
    };
  };

  const configureStroke = (context: CanvasRenderingContext2D, canvas: HTMLCanvasElement) => {
    context.strokeStyle = color;
    context.lineWidth = Math.max(1, (canvas.width / 600) * penWidth);
    context.lineCap = "round";
    context.lineJoin = "round";
  };

  const start = (event: PointerEvent<HTMLCanvasElement>) => {
    if (!ready) return;
    const canvas = event.currentTarget;
    const context = canvas.getContext("2d");
    if (!context) return;
    const p = point(event);
    history.current.push(context.getImageData(0, 0, canvas.width, canvas.height));
    setUndoCount(history.current.length);
    drawing.current = true;
    startPoint.current = p;
    beforeShape.current = context.getImageData(0, 0, canvas.width, canvas.height);
    canvas.setPointerCapture(event.pointerId);
    configureStroke(context, canvas);
    context.beginPath();
    context.moveTo(p.x, p.y);
  };

  const drawShape = (
    context: CanvasRenderingContext2D,
    toolToDraw: MarkupTool,
    from: { x: number; y: number },
    to: { x: number; y: number },
  ) => {
    context.beginPath();
    if (toolToDraw === "line") {
      context.moveTo(from.x, from.y);
      context.lineTo(to.x, to.y);
    } else if (toolToDraw === "rectangle") {
      context.rect(from.x, from.y, to.x - from.x, to.y - from.y);
    } else if (toolToDraw === "ellipse") {
      const radiusX = Math.abs(to.x - from.x) / 2;
      const radiusY = Math.abs(to.y - from.y) / 2;
      if (radiusX === 0 || radiusY === 0) return;
      context.ellipse(
        (from.x + to.x) / 2,
        (from.y + to.y) / 2,
        radiusX,
        radiusY,
        0,
        0,
        Math.PI * 2,
      );
    } else {
      const left = Math.min(from.x, to.x);
      const right = Math.max(from.x, to.x);
      const top = Math.min(from.y, to.y);
      const bottom = Math.max(from.y, to.y);
      context.moveTo((left + right) / 2, top);
      context.lineTo(right, bottom);
      context.lineTo(left, bottom);
      context.closePath();
    }
    context.stroke();
  };

  const move = (event: PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current || !startPoint.current) return;
    const canvas = event.currentTarget;
    const context = canvas.getContext("2d");
    if (!context) return;
    const p = point(event);
    configureStroke(context, canvas);
    if (tool === "freehand") {
      context.lineTo(p.x, p.y);
      context.stroke();
      return;
    }
    if (!beforeShape.current) return;
    context.putImageData(beforeShape.current, 0, 0);
    configureStroke(context, canvas);
    drawShape(context, tool, startPoint.current, p);
  };

  const finish = () => {
    drawing.current = false;
    startPoint.current = null;
    beforeShape.current = null;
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
      if (blob) {
        onSave(
          new File([blob], `${image.name.replace(/\.[^.]+$/, "")}-marked.png`, {
            type: "image/png",
          }),
        );
      }
    }, "image/png");
  };

  return (
    <Dialog open={image !== null} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogPopup showCloseButton={false} className="max-w-5xl">
        <div className="flex items-center justify-between gap-3">
          <DialogTitle>{gt("Mark up image")}</DialogTitle>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={undo} disabled={undoCount === 0}>
              <Undo2Icon />{gt("Undo")}
            </Button>
            <Menu>
              <MenuTrigger
                render={
                  <Button variant="outline" size="icon-sm" aria-label={gt("Markup color")}>
                    <PaletteIcon />
                  </Button>
                }
              />
              <MenuPopup align="end" side="bottom">
                {MARKUP_COLORS.map((choice) => (
                  <MenuItem key={choice.value} onClick={() => setColor(choice.value)}>
                    <span
                      aria-hidden="true"
                      className="size-3.5 rounded-full border border-border"
                      style={{ backgroundColor: choice.value }}
                    />
                    {colorName(choice.name)}
                    {color === choice.value ? <span className="ms-auto">✓</span> : null}
                  </MenuItem>
                ))}
              </MenuPopup>
            </Menu>
            <Menu>
              <MenuTrigger
                render={
                  <Button variant="outline" size="sm" aria-label={gt("Pen width")}>
                    <CircleIcon style={{ width: 8 + penWidth, height: 8 + penWidth }} />{penWidth}
                  </Button>
                }
              />
              <MenuPopup align="end" side="bottom">
                {[2, 4, 8].map((width) => (
                  <MenuItem key={width} onClick={() => setPenWidth(width)}>
                    <CircleIcon style={{ width: 6 + width, height: 6 + width }} />
                    {gt("{width}px", { width })}
                    {penWidth === width ? <span className="ms-auto">✓</span> : null}
                  </MenuItem>
                ))}
              </MenuPopup>
            </Menu>
            <Menu>
              <MenuTrigger
                render={
                  <Button variant="outline" size="sm" aria-label={gt("Drawing tool")}>
                    {tool === "freehand" ? <PencilIcon /> : tool === "line" ? <MinusIcon /> : tool === "rectangle" ? <RectangleHorizontalIcon /> : tool === "triangle" ? <TriangleIcon /> : <CircleIcon />}
                    {toolName(tool)}
                  </Button>
                }
              />
              <MenuPopup align="end" side="bottom">
                {(["freehand", "line", "rectangle", "ellipse", "triangle"] as const).map((item) => (
                  <MenuItem key={item} onClick={() => setTool(item)}>
                    {item === "freehand" ? <PencilIcon /> : item === "line" ? <MinusIcon /> : item === "rectangle" ? <RectangleHorizontalIcon /> : item === "triangle" ? <TriangleIcon /> : <CircleIcon />}
                    {toolName(item)}
                    {tool === item ? <span className="ms-auto">✓</span> : null}
                  </MenuItem>
                ))}
              </MenuPopup>
            </Menu>
            <Button size="sm" onClick={save} disabled={!ready}>
              <PencilIcon />{gt("Save markup")}
            </Button>
            <Button variant="outline" size="icon-sm" onClick={onClose} aria-label={gt("Close")}>
              <XIcon />
            </Button>
          </div>
        </div>
        <p className="text-sm text-muted-foreground">
          {gt("Draw on the image with your pointer or finger.")}
        </p>
        <div className="max-h-[70vh] overflow-auto scrollbar-gutter-both rounded-lg bg-muted p-2">
          <canvas
            ref={canvasRef}
            onPointerDown={start}
            onPointerMove={move}
            onPointerUp={finish}
            onPointerCancel={finish}
            className="mx-auto max-h-[65vh] max-w-full touch-none cursor-crosshair object-contain"
          />
        </div>
      </DialogPopup>
    </Dialog>
  );
}
