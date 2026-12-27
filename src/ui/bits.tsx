import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { RESOURCES, type Hand, type Res } from '../engine';
import { RES_ICON, UI_ICON } from '../icons';
import { RES_NAME } from '../texts';

export const Icon = ({ svg, size = 24, label }: { svg: string; size?: number; label?: string }) => (
  <span
    class="icon"
    style={{ width: `${size}px`, height: `${size}px` }}
    role={label ? 'img' : undefined}
    aria-label={label}
    aria-hidden={label ? undefined : true}
    dangerouslySetInnerHTML={{ __html: svg }}
  />
);

export const ResIcon = ({ res, size = 20 }: { res: Res; size?: number }) => (
  <Icon svg={RES_ICON[res]} size={size} label={RES_NAME[res]} />
);

/** Koszt jako rząd ikon. Brakujące surowce są przygaszone. */
export function Cost({ cost, have, size = 17 }: { cost: Hand; have?: Hand; size?: number }) {
  return (
    <span class="cost">
      {RESOURCES.flatMap((r) =>
        Array.from({ length: cost[r] }, (_, i) => (
          <span key={r + i} class={have && have[r] <= i ? 'lack' : ''}>
            <ResIcon res={r} size={size} />
          </span>
        )),
      )}
    </span>
  );
}

export function HandList({ hand, size = 22 }: { hand: Hand; size?: number }) {
  return (
    <span class="handlist">
      {RESOURCES.filter((r) => hand[r]).map((r) => (
        <span key={r}>
          {hand[r]}
          <ResIcon res={r} size={size} />
        </span>
      ))}
    </span>
  );
}

export function Dialog(props: {
  title: string;
  onClose?: () => void;
  wide?: boolean;
  children: ComponentChildren;
  foot?: JSX.Element;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    return () => before?.focus?.();
  }, []);
  return (
    <div class="veil" onPointerDown={(e) => e.target === e.currentTarget && props.onClose?.()}>
      <div ref={ref} class={`dialog ${props.wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-label={props.title} tabIndex={-1}>
        <header>
          <h2>{props.title}</h2>
          {props.onClose && (
            <button class="round" onClick={props.onClose} aria-label="Zamknij">
              <Icon svg={UI_ICON.close} size={18} />
            </button>
          )}
        </header>
        <div class="body">{props.children}</div>
        {props.foot && <footer>{props.foot}</footer>}
      </div>
    </div>
  );
}
