import React from 'react';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

export default function StatCard({ title, value, subtitle, icon: Icon, color, trend, trendLabel }) {
  const colorMap = {
    blue: { bg: 'bg-primary-50', icon: 'text-primary-500', ring: 'bg-primary-400', glow: 'rgba(96,165,250,0.15)' },
    green: { bg: 'bg-emerald-50', icon: 'text-emerald-500', ring: 'bg-emerald-400', glow: 'rgba(52,211,153,0.15)' },
    red: { bg: 'bg-red-50', icon: 'text-red-500', ring: 'bg-red-400', glow: 'rgba(248,113,113,0.15)' },
    yellow: { bg: 'bg-amber-50', icon: 'text-amber-500', ring: 'bg-amber-400', glow: 'rgba(251,191,36,0.15)' },
    purple: { bg: 'bg-purple-50', icon: 'text-purple-500', ring: 'bg-purple-400', glow: 'rgba(167,139,250,0.15)' },
    sky: { bg: 'bg-sky-50', icon: 'text-sky-500', ring: 'bg-sky-400', glow: 'rgba(56,189,248,0.15)' },
  };
  const c = colorMap[color] || colorMap.blue;

  const TrendIcon = trend === 'up' ? TrendingUp : trend === 'down' ? TrendingDown : Minus;
  const trendColor = trend === 'up' ? 'text-emerald-500' : trend === 'down' ? 'text-red-500' : 'text-slate-400';

  return (
    <div className="stat-card">
      {/* Background glow */}
      <div
        className="absolute inset-0 rounded-2xl opacity-50 pointer-events-none"
        style={{ background: `radial-gradient(ellipse at top right, ${c.glow} 0%, transparent 70%)` }}
      />

      <div className="relative flex items-start justify-between">
        <div>
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">{title}</p>
          <p className="text-3xl font-bold text-slate-800 leading-none mb-1">
            {typeof value === 'number' ? value.toLocaleString() : value}
          </p>
          {subtitle && <p className="text-xs text-slate-400 mt-1">{subtitle}</p>}
          {trend && (
            <div className={`flex items-center gap-1 mt-2 text-xs font-medium ${trendColor}`}>
              <TrendIcon size={12} />
              <span>{trendLabel}</span>
            </div>
          )}
        </div>
        <div className={`w-11 h-11 rounded-xl ${c.bg} flex items-center justify-center flex-shrink-0`}>
          {Icon && <Icon size={20} className={c.icon} />}
        </div>
      </div>
    </div>
  );
}
