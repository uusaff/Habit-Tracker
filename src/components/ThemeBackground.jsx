import React from 'react';

const ThemeBackground = React.memo(function ThemeBackground({ theme = 'dark', zClass = '-z-10' }) {
  const isDark = theme === 'dark';

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 ${zClass} overflow-hidden pointer-events-none select-none`}
    >
      {/* Pre-blurred dark layer — zero runtime GPU blur cost */}
      <picture
        className={`absolute inset-0 block transition-opacity duration-200 ease-out ${
          isDark ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <source srcSet="/bg-dark-blur.webp" type="image/webp" />
        <img
          src="/bg-dark-blur.jpg"
          alt=""
          width="640"
          height="360"
          decoding="async"
          fetchPriority={isDark ? 'high' : 'low'}
          className="w-full h-full object-cover"
        />
      </picture>

      {/* Pre-blurred light layer — zero runtime GPU blur cost */}
      <picture
        className={`absolute inset-0 block transition-opacity duration-200 ease-out ${
          isDark ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <source srcSet="/bg-light-blur.webp" type="image/webp" />
        <img
          src="/bg-light-blur.jpg"
          alt=""
          width="640"
          height="360"
          decoding="async"
          fetchPriority={isDark ? 'low' : 'high'}
          className="w-full h-full object-cover"
        />
      </picture>
    </div>
  );
});

export default ThemeBackground;
