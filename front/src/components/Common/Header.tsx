import React from 'react';
import { LanguageToggle } from './LanguageToggle';

interface HeaderProps {
  title: string;
}

export const Header: React.FC<HeaderProps> = ({ title }) => {
  return (
    <header className="border-b border-slate-200 bg-white/90 px-4 py-3 shadow-sm backdrop-blur md:px-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="max-w-[70vw] truncate text-lg font-semibold text-slate-800">{title}</h2>
        <LanguageToggle />
      </div>
    </header>
  );
};
