import React from 'react';
import { ShieldCheck, Terminal, Trash2 } from 'lucide-react';
import { CountermeasureRule, DefenseEvent } from '../types/security';

interface CountermeasuresViewProps {
  rules: CountermeasureRule[];
  events: DefenseEvent[];
  onToggleRule: (id: string) => void;
  onExecuteActiveSweep: () => void;
  onClearLog: () => void;
}

export const CountermeasuresView: React.FC<CountermeasuresViewProps> = ({
  rules,
  events,
  onToggleRule,
  onExecuteActiveSweep,
  onClearLog,
}) => {
  const activeCount = rules.filter((r) => r.enabled).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border border-zinc-800 bg-[#0D1211] rounded-lg p-4">
        <div>
          <h2 className="text-base font-semibold text-zinc-100">
            Active Countermeasures & Defensive Deception
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5 tabular-nums">
            {activeCount} of {rules.length} containment and deception policies armed
            <span className="mx-1.5 text-zinc-600" aria-hidden="true">·</span>
            Authorized local endpoint defense
          </p>
        </div>

        <button
          type="button"
          onClick={onExecuteActiveSweep}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-emerald-500 text-zinc-950 hover:bg-emerald-400 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer font-semibold"
        >
          <ShieldCheck className="w-4 h-4" />
          Verify & Enforce All Defenses
        </button>
      </div>

      {/* Rules Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {rules.map((rule) => (
          <div
            key={rule.id}
            className="border border-zinc-800 bg-[#0D1211] rounded-lg p-4 flex flex-col justify-between gap-4"
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-zinc-100">{rule.name}</h3>
                  <div className="text-xs text-zinc-500 mt-0.5 tabular-nums">
                    {rule.category} · {rule.triggeredCount} interventions logged
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={rule.enabled}
                  onClick={() => onToggleRule(rule.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    rule.enabled
                      ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                      : 'border-zinc-700 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {rule.enabled ? 'Armed' : 'Disabled'}
                </button>
              </div>
              <p className="text-xs text-zinc-400 leading-relaxed mt-3">
                {rule.description}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Live Countermeasure Engagement Console */}
      <div className="border border-zinc-800 bg-[#0D1211] rounded-lg overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-800 bg-[#090D0C]">
          <div className="flex items-center gap-2 text-xs font-medium text-zinc-200">
            <Terminal className="w-4 h-4 text-emerald-400" />
            <span>Defensive Engagement & Firewall Audit Log</span>
          </div>
          <button
            type="button"
            onClick={onClearLog}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs text-zinc-400 hover:text-zinc-200 border border-zinc-800 rounded transition-colors cursor-pointer"
          >
            <Trash2 className="w-3 h-3" />
            Clear Log
          </button>
        </div>

        <div className="max-h-72 overflow-y-auto divide-y divide-zinc-800/70 font-mono text-xs">
          {events.length === 0 ? (
            <div className="p-8 text-center text-zinc-500">
              No active defensive interventions recorded in current session.
            </div>
          ) : (
            events.map((ev) => (
              <div
                key={ev.id}
                className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 hover:bg-zinc-900/40"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-zinc-500 tabular-nums shrink-0">
                    {ev.timestamp}
                  </span>
                  <span
                    className={`font-semibold shrink-0 ${
                      ev.severity === 'Critical'
                        ? 'text-rose-400'
                        : ev.severity === 'Warning'
                        ? 'text-amber-400'
                        : 'text-emerald-400'
                    }`}
                  >
                    [{ev.severity.toUpperCase()}]
                  </span>
                  <span className="text-zinc-200 truncate">{ev.vector}</span>
                </div>
                <div className="text-zinc-400">
                  {ev.action} · {ev.source}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
