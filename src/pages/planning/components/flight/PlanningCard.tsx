import React from 'react';

interface PlanningCardProps {
  title: string;
  defaultOpen?: boolean;
  /** 制御モード（開閉を親で持つとき） */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  id?: string;
  headerRight?: React.ReactNode;
  children: React.ReactNode;
  /**
   * false のとき、カードが閉じている間は children をマウントしない。
   * Cesium など重い Viewer の 0×0 初期化を避ける用途。
   */
  mountChildrenWhenClosed?: boolean;
}

export function PlanningCard({
  title,
  defaultOpen = true,
  open: openProp,
  onOpenChange,
  id,
  headerRight,
  children,
  mountChildrenWhenClosed = true,
}: PlanningCardProps) {
  const [internalOpen, setInternalOpen] = React.useState(defaultOpen);
  const isControlled = openProp !== undefined;
  const open = isControlled ? openProp : internalOpen;

  const handleToggle = (event: React.SyntheticEvent<HTMLDetailsElement>) => {
    const next = event.currentTarget.open;
    if (isControlled) {
      event.preventDefault();
      onOpenChange?.(!open);
      return;
    }
    setInternalOpen(next);
    onOpenChange?.(next);
  };

  return (
    <details
      id={id}
      className="rounded-lg border border-whiskyPapa-yellow/20 bg-whiskyPapa-black-dark"
      open={open}
      onToggle={handleToggle}
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 text-sm font-semibold text-whiskyPapa-yellow sm:px-4">
        <span>{title}</span>
        {headerRight ? <span className="font-normal">{headerRight}</span> : null}
      </summary>
      <div className="border-t border-whiskyPapa-yellow/10 p-3 sm:p-4 md:p-5">
        {mountChildrenWhenClosed || open ? children : null}
      </div>
    </details>
  );
}
