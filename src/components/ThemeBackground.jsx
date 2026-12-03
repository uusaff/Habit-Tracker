import React from 'react';

export default function ThemeBackground({ theme = 'dark', zClass = '-z-10' }) {
  const isDark = theme === 'dark';

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 ${zClass} overflow-hidden pointer-events-none select-none`}
    >
      {/* Dark mode blurred layer (pre-blurred static GPU texture) */}
      <div
        className={`absolute inset-0 transition-opacity duration-200 ease-out will-change-[opacity] ${
          isDark ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <img
          src="/bg-dark.jpg"
          alt=""
          decoding="async"
          className="w-full h-full object-cover blur-[40px] scale-110 transform-gpu"
        />
        <div className="absolute inset-0 bg-black/40" />
      </div>

      {/* Light mode blurred layer (pre-blurred static GPU texture) */}
      <div
        className={`absolute inset-0 transition-opacity duration-200 ease-out will-change-[opacity] ${
          isDark ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <img
          src="/bg-light.jpg"
          alt=""
          decoding="async"
          className="w-full h-full object-cover blur-[40px] scale-110 transform-gpu"
        />
        <div className="absolute inset-0 bg-white/40" />
      </div>
    </div>
  );
}
