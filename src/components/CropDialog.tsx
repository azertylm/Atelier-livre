/** Recadrage simple d'une image au format 3:4, dans le navigateur. */
import { useEffect, useRef, useState } from 'react';

export function CropDialog({ src, onCancel, onDone }: { src: string; onCancel: () => void; onDone: (jpeg: string) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [x, setX] = useState(50);
  const [y, setY] = useState(50);

  useEffect(() => {
    const i = new Image();
    i.onload = () => setImg(i);
    i.src = src;
  }, [src]);

  useEffect(() => {
    const c = canvas.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx || !img) return;
    const scale = Math.max(c.width / img.width, c.height / img.height) * zoom;
    const w = img.width * scale;
    const h = img.height * scale;
    ctx.fillStyle = '#f4e8cf';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, (c.width - w) * (x / 100), (c.height - h) * (y / 100), w, h);
  }, [img, zoom, x, y]);

  const slider = (label: string, value: number, set: (n: number) => void, min: number, max: number, step: number) => (
    <label className="block text-sm font-semibold">
      {label}
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => set(Number(e.target.value))} className="w-full min-h-8" />
    </label>
  );

  return (
    <div role="dialog" aria-modal="true" aria-label="Recadrer l'image" className="fixed inset-0 z-[2000] bg-black/70 overflow-y-auto p-4 flex items-start justify-center">
      <div className="w-full max-w-sm bg-[#f4e8cf] text-[#2c1a0e] rounded-2xl p-4 space-y-3">
        <canvas ref={canvas} width={900} height={1200} className="w-48 mx-auto rounded shadow" />
        {slider('Zoom', zoom, setZoom, 1, 3, 0.05)}
        {slider('Gauche ↔ droite', x, setX, 0, 100, 1)}
        {slider('Haut ↔ bas', y, setY, 0, 100, 1)}
        <p className="text-xs">N’utilisez qu’une image dont vous avez les droits. Elle reste sur votre appareil.</p>
        <div className="flex gap-2">
          <button type="button" disabled={!img} onClick={() => onDone(canvas.current!.toDataURL('image/jpeg', 0.9))} className="flex-1 min-h-11 rounded-xl bg-[#7a2e22] text-white font-semibold cursor-pointer">
            Garder ce cadrage
          </button>
          <button type="button" onClick={onCancel} className="min-h-11 px-4 rounded-xl border border-[#2c1a0e]/30 font-semibold cursor-pointer">
            Annuler
          </button>
        </div>
      </div>
    </div>
  );
}
