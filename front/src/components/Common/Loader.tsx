import React from 'react';

export const Loader: React.FC = () => {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-cyan-600 via-sky-700 to-slate-900 text-white">
      <div className="h-12 w-12 animate-spin rounded-full border-4 border-white/30 border-t-white" />
      <p className="mt-4 text-sm font-medium tracking-wide text-white/90">Loading...</p>
    </div>
  );
};
