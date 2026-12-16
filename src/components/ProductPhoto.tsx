import { X, ZoomIn } from 'lucide-react';
import { useRef, useState } from 'react';
import type { ProductDTO } from '../lib/types';

export default function ProductPhoto({ product }: { product: ProductDTO }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const photos = [{ url: product.imageUrl, label: product.name }];
  if (product.imageUrl === '/products/flour.webp') {
    photos.push({ url: '/products/flour-example.webp', label: 'Пшеничная мука крупным планом' });
  }
  const current = photos[active] ?? photos[0];

  return (
    <>
      <button
        type="button"
        className="product-photo relative h-48 w-full border-b border-line bg-white p-3 hover:bg-slate-50"
        aria-label={`Увеличить фото — ${product.name}`}
        aria-haspopup="dialog"
        onClick={() => {
          setActive(0);
          setOpen(true);
          dialog.current?.showModal();
        }}
      >
        <img src={product.imageUrl} alt="" className="h-full w-full object-contain mix-blend-multiply" loading="lazy" decoding="async" />
        <span className="absolute right-0 bottom-0 flex size-5 items-center justify-center rounded-full bg-ice text-tide sm:right-3 sm:bottom-3 sm:size-9">
          <ZoomIn className="size-3 sm:size-[18px]" aria-hidden="true" />
        </span>
      </button>
      <dialog
        ref={dialog}
        aria-label={product.name}
        className="m-auto max-h-[92dvh] w-[min(540px,92vw)] rounded-2xl bg-white p-4 text-ink shadow-xl backdrop:bg-black/60"
        onClose={() => setOpen(false)}
        onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close(); }}
      >
        <div className="flex items-center justify-between gap-3">
          <strong className="font-display text-lg">{product.name}</strong>
          <button type="button" className="grid size-11 shrink-0 place-items-center rounded-full bg-ice" aria-label="Закрыть фото" onClick={() => dialog.current?.close()}>
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        {open && <img className="my-3 h-[min(48dvh,420px)] w-full object-contain" src={current.url} alt={current.label} />}
        {photos.length > 1 && (
          <div className="mb-3 flex justify-center gap-2">
            {photos.map((photo, index) => (
              <button
                type="button" key={photo.url} aria-label={`Фото ${index + 1}`} aria-pressed={active === index}
                className="size-14 overflow-hidden rounded-xl border-2 border-line p-1 aria-pressed:border-tide"
                onClick={() => setActive(index)}
              >
                {open && <img className="h-full w-full object-contain" src={photo.url} alt="" />}
              </button>
            ))}
          </div>
        )}
        <p className="text-sm leading-relaxed text-muted">{product.summary}</p>
      </dialog>
    </>
  );
}
