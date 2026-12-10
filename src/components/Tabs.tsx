import type { LucideIcon } from 'lucide-react';

interface Tab<T extends string> {
  id: T;
  label: string;
  icon?: LucideIcon;
  count?: number;
}

interface Props<T extends string> {
  tabs: readonly Tab<T>[];
  active: T;
  onChange: (id: T) => void;
}

export function Tabs<T extends string>({ tabs, active, onChange }: Props<T>) {
  return (
    <div className="border-base-300 mb-6 overflow-x-auto border-b print:hidden">
      <div role="tablist" className="tabs tabs-border flex-nowrap">
        {tabs.map(({ id, label, icon: Icon, count }) => (
          <button
            key={id}
            role="tab"
            aria-selected={id === active}
            className={`tab h-12 gap-2 px-4 text-base whitespace-nowrap ${id === active ? 'tab-active font-semibold' : ''}`}
            onClick={() => onChange(id)}
          >
            {Icon && <Icon size={18} aria-hidden="true" />}
            {label}
            {count !== undefined && count > 0 && <span className="badge badge-sm badge-primary tabular-nums">{count}</span>}
          </button>
        ))}
      </div>
    </div>
  );
}
