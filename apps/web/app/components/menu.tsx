'use client';

import type { Icon as TIcon } from '@phosphor-icons/react';
import { DotsThreeIcon } from '@phosphor-icons/react/ssr';
import { KeyboardEvent, useEffect, useId, useRef, useState } from 'react';

type TMenuItem = { danger?: boolean; Icon: TIcon; label: string; onClick: () => void };

// An icon button opening a list of actions, keyboard included (WAI-ARIA menu button)
export function Menu({ items, label }: { items: TMenuItem[]; label: string }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;

    rootRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();

    function handlePointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }

    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [open]);

  function close() {
    setOpen(false);
    buttonRef.current?.focus();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLUListElement>) {
    const menuItems = [
      ...(rootRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []),
    ];
    const index = menuItems.indexOf(document.activeElement as HTMLElement);
    const focus = (next: number) =>
      menuItems[(next + menuItems.length) % menuItems.length]?.focus();

    if (event.key === 'ArrowDown') focus(index + 1);
    else if (event.key === 'ArrowUp') focus(index - 1);
    else if (event.key === 'Home') focus(0);
    else if (event.key === 'End') focus(-1);
    else if (event.key === 'Escape') close();
    else if (event.key === 'Tab') setOpen(false);
    else return;

    if (event.key !== 'Tab') event.preventDefault();
  }

  return (
    <div className="relative" ref={rootRef}>
      <button
        aria-controls={open ? menuId : undefined}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={label}
        className="flex size-control cursor-pointer items-center justify-center rounded-full outline-offset-2 outline-accent hover:bg-subtle focus:bg-subtle focus-visible:outline-2"
        onClick={() => setOpen(!open)}
        ref={buttonRef}
        type="button"
      >
        <DotsThreeIcon className="size-5 text-foreground" weight="bold" />
      </button>
      {open && (
        <ul
          aria-label={label}
          className="absolute right-0 top-full z-100 mt-1 flex min-w-44 flex-col rounded-md border border-line bg-surface py-1 shadow-lg"
          id={menuId}
          onKeyDown={handleKeyDown}
          role="menu"
        >
          {items.map(({ danger, Icon, label, onClick }) => (
            <li key={label} role="none">
              <button
                className={`flex w-full cursor-pointer items-center gap-3 px-4 py-2 pointer-coarse:min-h-11 text-left whitespace-nowrap outline-none hover:bg-subtle focus:bg-subtle ${danger ? 'text-red-700 dark:text-red-300' : ''}`}
                onClick={() => {
                  close();
                  onClick();
                }}
                role="menuitem"
                tabIndex={-1}
                type="button"
              >
                <Icon aria-hidden="true" className="size-4" />
                {label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
