import React from 'react';
import { AlertTriangle, AlertCircle, Info, X } from 'lucide-react';

const severityConfig = {
  Critical: {
    bg: 'bg-red-50',
    border: 'border-red-400',
    text: 'text-red-700',
    icon: AlertCircle,
    iconColor: 'text-red-500',
  },
  High: {
    bg: 'bg-orange-50',
    border: 'border-orange-400',
    text: 'text-orange-700',
    icon: AlertTriangle,
    iconColor: 'text-orange-500',
  },
  Medium: {
    bg: 'bg-amber-50',
    border: 'border-amber-400',
    text: 'text-amber-700',
    icon: AlertTriangle,
    iconColor: 'text-amber-500',
  },
  Low: {
    bg: 'bg-blue-50',
    border: 'border-blue-400',
    text: 'text-blue-700',
    icon: Info,
    iconColor: 'text-blue-500',
  },
};

export default function AlertBanner({ alerts, onDismiss }) {
  if (!alerts || alerts.length === 0) return null;

  return (
    <div className="space-y-2">
      {alerts.filter(a => !a.is_read).slice(0, 5).map((alert) => {
        const cfg = severityConfig[alert.severity] || severityConfig.Low;
        const Icon = cfg.icon;
        return (
          <div
            key={alert.id}
            className={`alert-banner ${cfg.bg} ${cfg.border} ${cfg.text} animate-fade-in`}
          >
            <Icon size={16} className={cfg.iconColor} />
            <span className="flex-1 text-sm">{alert.message}</span>
            <span className="text-xs opacity-60 flex-shrink-0">
              {new Date(alert.created_at).toLocaleTimeString()}
            </span>
            {onDismiss && (
              <button
                onClick={() => onDismiss(alert.id)}
                className="hover:opacity-70 transition-opacity"
              >
                <X size={14} />
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
