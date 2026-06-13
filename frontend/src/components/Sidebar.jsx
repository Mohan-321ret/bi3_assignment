import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard, Upload, BarChart3, Brain, FileText,
  Bell, Shield, Cpu, TrendingUp, ChevronRight
} from 'lucide-react';

const navItems = [
  { to: '/', icon: LayoutDashboard, label: 'Dashboard', end: true },
  { to: '/upload', icon: Upload, label: 'File Upload' },
  { to: '/analytics', icon: BarChart3, label: 'Analytics' },
  { to: '/insights', icon: Brain, label: 'AI Insights' },
  { to: '/reports', icon: FileText, label: 'Reports' },
  { to: '/ai-log', icon: Cpu, label: 'AI Usage Log' },
];

export default function Sidebar({ alertCount = 0 }) {
  return (
    <aside className="fixed left-0 top-0 h-full w-64 bg-white border-r border-slate-100 shadow-sm z-30 flex flex-col">
      {/* Logo */}
      <div className="p-5 border-b border-slate-100">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary-400 to-sky-400 flex items-center justify-center shadow-md">
            <Brain className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-sm font-bold text-slate-800 leading-tight">CFIS</h1>
            <p className="text-xs text-slate-400 leading-tight">Feedback Intelligence</p>
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider px-4 mb-3">Main Menu</p>
        {navItems.map(({ to, icon: Icon, label, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `sidebar-link ${isActive ? 'active' : ''}`
            }
          >
            <Icon className="w-4.5 h-4.5 flex-shrink-0" size={18} />
            <span className="flex-1">{label}</span>
            {label === 'AI Insights' && alertCount > 0 && (
              <span className="w-5 h-5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center font-bold">
                {alertCount > 9 ? '9+' : alertCount}
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Footer */}
      <div className="p-4 border-t border-slate-100">
        <div className="bg-gradient-to-br from-primary-50 to-sky-50 rounded-xl p-4">
          <div className="flex items-center gap-2 mb-1">
            <Shield className="w-4 h-4 text-primary-500" />
            <span className="text-xs font-semibold text-primary-700">AI-Powered Platform</span>
          </div>
          <p className="text-xs text-slate-500">
            Responsible AI with verification & confidence scoring
          </p>
        </div>
      </div>
    </aside>
  );
}
