import React from 'react';
import { Bell, Settings, RefreshCw } from 'lucide-react';

export default function Header({ title, subtitle, alertCount = 0, onRefresh }) {
  return (
    <header className="h-16 bg-white border-b border-slate-100 flex items-center justify-between px-6 sticky top-0 z-20 shadow-sm">
      <div>
        <h2 className="text-base font-bold text-slate-800">{title}</h2>
        {subtitle && <p className="text-xs text-slate-400">{subtitle}</p>}
      </div>
      <div className="flex items-center gap-3">
        {onRefresh && (
          <button
            onClick={onRefresh}
            className="w-9 h-9 flex items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-primary-500 transition-colors"
            title="Refresh data"
          >
            <RefreshCw size={16} />
          </button>
        )}
        <button className="w-9 h-9 flex items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50 relative transition-colors">
          <Bell size={16} />
          {alertCount > 0 && (
            <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 text-white text-xs rounded-full flex items-center justify-center font-bold">
              {alertCount > 9 ? '9+' : alertCount}
            </span>
          )}
        </button>
        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary-400 to-sky-400 flex items-center justify-center text-white font-bold text-sm shadow-sm">
          AI
        </div>
      </div>
    </header>
  );
}
