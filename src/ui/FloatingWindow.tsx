import { tr } from '../i18n';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';

interface Size {
  width: number;
  height: number;
}

interface Box extends Size {
  x: number;
  y: number;
}

const MARGIN = 8;
const MIN_WIDTH = 300;
const MIN_HEIGHT = 220;
const between = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

/** Keeps the whole window reachable, whatever the size of the page. */
function fit(box: Box): Box {
  const width = between(box.width, Math.min(MIN_WIDTH, innerWidth - 2 * MARGIN), innerWidth - 2 * MARGIN);
  const height = between(box.height, MIN_HEIGHT, Math.max(MIN_HEIGHT, innerHeight - 2 * MARGIN));
  return {
    width,
    height,
    x: between(box.x, MARGIN, innerWidth - width - MARGIN),
    y: between(box.y, MARGIN, Math.max(MARGIN, innerHeight - height - MARGIN)),
  };
}

/** Windows always open in the middle of the page. */
function centered(size: Size): Box {
  const { width, height } = fit({ ...size, x: 0, y: 0 });
  return fit({ width, height, x: (innerWidth - width) / 2, y: (innerHeight - height) / 2 });
}

function load(key: string): Size | null {
  try {
    const size = JSON.parse(localStorage.getItem(key) ?? 'null');
    return size && [size.width, size.height].every(Number.isFinite) ? size : null;
  } catch {
    return null;
  }
}

interface Props {
  label: string;
  /** The size is remembered under this key. */
  storageKey: string;
  title: ReactNode;
  /** The size when the window opens the first time. */
  size?: Size;
  children: ReactNode;
  onClose: () => void;
}

/** The window used last lies on top. */
let topLayer = 20;

/** A window inside the page. The rest of the page stays usable while it is open. */
export function FloatingWindow({ label, storageKey, title, size, children, onClose }: Props) {
  const [box, setBox] = useState<Box>(() =>
    centered(load(storageKey) ?? size ?? { width: 350, height: innerHeight * 0.54 - 64 }));
  const { width, height } = box;
  const [layer, setLayer] = useState(() => ++topLayer);
  const raise = () => setLayer((own) => (own === topLayer ? own : ++topLayer));
  const element = useRef<HTMLElement>(null);

  useLayoutEffect(() => element.current?.focus({ preventScroll: true }), []);
  useEffect(() => {
    const refit = () => setBox(fit);
    window.addEventListener('resize', refit);
    return () => window.removeEventListener('resize', refit);
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify({ width, height }));
    } catch {
      // Then the window opens in its default size next time.
    }
  }, [width, height, storageKey]);

  const drag = (event: React.PointerEvent, apply: (start: Box, dx: number, dy: number) => Box) => {
    if (event.button !== 0 || (event.target as Element).closest('button, select, input')) return;
    event.preventDefault();
    element.current?.focus({ preventScroll: true });
    const handle = event.currentTarget;
    const { clientX, clientY, pointerId } = event;
    handle.setPointerCapture(pointerId);
    const onMove = (e: Event) => {
      const { clientX: x, clientY: y } = e as PointerEvent;
      setBox(fit(apply(box, x - clientX, y - clientY)));
    };
    handle.addEventListener('pointermove', onMove);
    handle.addEventListener('lostpointercapture', () => handle.removeEventListener('pointermove', onMove), { once: true });
  };
  const moveBy = (dx: number, dy: number) => setBox((b) => fit({ ...b, x: b.x + dx, y: b.y + dy }));

  return (
    <section
      ref={element} className="window" role="dialog" aria-label={label} tabIndex={-1}
      style={{ left: box.x, top: box.y, width: box.width, height: box.height, zIndex: layer }}
      onPointerDownCapture={raise} onFocusCapture={raise}
      onKeyDown={(event) => {
        if (event.key === 'Escape') onClose();
        const arrow = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }[event.key];
        if (arrow && event.target === element.current) {
          event.preventDefault();
          moveBy(arrow[0], arrow[1]);
        }
      }}
    >
      <header onPointerDown={(e) => drag(e, (b, dx, dy) => ({ ...b, x: b.x + dx, y: b.y + dy }))}>
        {title}
        <button type="button" className="icon" aria-label={tr('{name} schließen', { name: label })} onClick={onClose}>×</button>
      </header>
      {children}
      <div
        className="window-resize" aria-hidden="true"
        onPointerDown={(e) => drag(e, (b, dx, dy) => ({
          ...b,
          width: Math.min(b.width + dx, innerWidth - b.x - MARGIN),
          height: Math.min(b.height + dy, innerHeight - b.y - MARGIN),
        }))}
      />
    </section>
  );
}
