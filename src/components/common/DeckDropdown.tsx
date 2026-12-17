import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronDown } from 'lucide-react';

export interface DeckDropdownOption {
  value: string;
  label: string;
  hint?: string;
}

interface DeckDropdownProps {
  id?: string;
  ariaLabel: string;
  value: string;
  options: readonly DeckDropdownOption[];
  onChange: (value: string) => void;
  icon?: React.ReactNode;
  prefix?: string;
  variant?: 'default' | 'brand';
  tabularNums?: boolean;
  align?: 'left' | 'right';
  placement?: 'bottom' | 'top';
  menuMinWidthClass?: string;
  compact?: boolean;
}

export function DeckDropdown({
  id,
  ariaLabel,
  value,
  options,
  onChange,
  icon,
  prefix,
  variant = 'default',
  tabularNums = false,
  align = 'left',
  placement = 'bottom',
  menuMinWidthClass = 'min-w-[184px]',
  compact = false,
}: DeckDropdownProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!open || !menuRef.current) return;

    const clampMenu = () => {
      const el = menuRef.current;
      if (!el) return;
      el.style.marginLeft = '0px';
      const rect = el.getBoundingClientRect();
      const gutter = 12;
      const vw = window.innerWidth;
      let shift = 0;

      if (rect.right > vw - gutter) {
        shift = vw - gutter - rect.right;
      }
      if (rect.left + shift < gutter) {
        shift += gutter - (rect.left + shift);
      }

      if (shift !== 0) {
        el.style.marginLeft = `${Math.round(shift)}px`;
      }
    };

    clampMenu();
    window.addEventListener('resize', clampMenu);
    return () => {
      window.removeEventListener('resize', clampMenu);
    };
  }, [open, align]);

  const selectedOption =
    options.find((option) => option.value === value) ?? options[0];

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const handleTriggerKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!open) {
        setOpen(true);
        return;
      }
      const currentIndex = options.findIndex((o) => o.value === value);
      const delta = event.key === 'ArrowDown' ? 1 : -1;
      const nextIndex = (currentIndex + delta + options.length) % options.length;
      onChange(options[nextIndex].value);
    }
  };

  const triggerBaseClass =
    variant === 'brand'
      ? open
        ? 'bg-pastel-blue border-light-primary text-light-on-surface'
        : 'bg-pastel-blue/60 border-light-outline-variant text-light-on-surface hover:bg-pastel-blue'
      : open
        ? 'bg-light-surface-container border-light-primary text-light-on-surface'
        : 'bg-light-surface border-light-outline-variant text-light-on-surface hover:bg-light-surface-container/70 hover:border-light-outline';

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        id={id}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={handleTriggerKeyDown}
        className={`inline-flex items-center gap-1.5 rounded-full border font-body whitespace-nowrap transition-colors duration-state-change focus:outline-none focus:border-light-primary ${
          compact ? 'px-3 py-1.5 text-label-sm sm:text-label-md' : 'px-3.5 py-2 text-label-md'
        } ${tabularNums ? 'tabular-nums' : ''} ${triggerBaseClass}`}
      >
        {icon && <span className="shrink-0 flex items-center">{icon}</span>}
        <span>
          {prefix ? `${prefix}${selectedOption?.label ?? value}` : (selectedOption?.label ?? value)}
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-light-on-surface-variant shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180 text-light-on-surface' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            ref={menuRef}
            role="listbox"
            aria-label={ariaLabel}
            initial={{ opacity: 0, y: placement === 'top' ? 4 : -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: placement === 'top' ? 4 : -4, scale: 0.98 }}
            transition={{ duration: 0.14, ease: [0.2, 0, 0, 1] }}
            className={`absolute ${
              placement === 'top' ? 'bottom-full mb-2' : 'top-full mt-2'
            } ${
              align === 'right' ? 'right-0' : 'left-0'
            } ${menuMinWidthClass} max-w-[calc(100vw-24px)] z-50 rounded-[16px] bg-light-surface-card border border-light-outline-variant p-1.5 shadow-lg flex flex-col gap-0.5`}
          >
            {options.map((option) => {
              const isSelected = option.value === value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    onChange(option.value);
                    setOpen(false);
                  }}
                  className={`w-full rounded-[10px] px-3 py-2 flex items-center justify-between gap-3 text-left transition-colors duration-state-change ${
                    isSelected
                      ? 'bg-pastel-yellow text-light-on-surface dark:text-[#FFE27A]'
                      : 'text-light-on-surface-variant hover:bg-light-surface-container hover:text-light-on-surface'
                  }`}
                >
                  <span className="flex flex-col min-w-0">
                    <span
                      className={`font-body text-label-md leading-snug truncate ${
                        tabularNums ? 'tabular-nums' : ''
                      } ${isSelected ? 'text-light-on-surface dark:text-[#FFE27A]' : 'text-light-on-surface'}`}
                    >
                      {option.label}
                    </span>
                    {option.hint && (
                      <span
                        className={`font-body text-label-sm leading-tight truncate ${
                          isSelected
                            ? 'text-light-on-surface/75 dark:text-light-on-surface-variant'
                            : 'text-light-on-surface-variant'
                        }`}
                      >
                        {option.hint}
                      </span>
                    )}
                  </span>
                  {isSelected && (
                    <Check
                      className="w-3.5 h-3.5 shrink-0 text-light-on-surface dark:text-[#FFE27A]"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
