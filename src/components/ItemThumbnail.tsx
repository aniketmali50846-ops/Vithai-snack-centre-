import React, { useState } from 'react';

interface ItemThumbnailProps {
  name: string;
  imageUrl?: string;
  className?: string;
}

export const ItemThumbnail: React.FC<ItemThumbnailProps> = ({
  name,
  imageUrl,
  className = 'w-full h-36',
}) => {
  const [hasError, setHasError] = useState(false);

  if (imageUrl && !hasError) {
    return (
      <div className={`relative overflow-hidden bg-[#F1EFEA] ${className}`}>
        <img
          src={imageUrl}
          alt={name}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setHasError(true)}
          className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
        />
      </div>
    );
  }

  const isChocolate = name.includes('चॉकलेट');

  return (
    <div
      className={`relative flex flex-col items-center justify-center overflow-hidden px-3 text-center ${
        isChocolate
          ? 'bg-gradient-to-br from-[#3E2723] via-[#5D4037] to-[#4E342E] text-[#FFF8F1]'
          : 'bg-gradient-to-br from-[#F6EFE6] via-[#EFE4D6] to-[#E8D7C3] text-[#5C3A21]'
      } ${className}`}
    >
      {isChocolate ? (
        <svg
          viewBox="0 0 120 80"
          className="mb-1.5 h-14 w-20"
          aria-hidden="true"
        >
          <ellipse cx="60" cy="64" rx="44" ry="8" fill="rgba(0,0,0,0.22)" />
          <path
            d="M24 44 C24 27, 96 27, 96 44 L92 56 C92 61, 28 61, 28 56 Z"
            fill="#E0A96D"
          />
          <path
            d="M26 42 C34 36, 44 45, 54 39 C64 33, 74 44, 84 38 C90 35, 94 40, 95 43 L94 48 C82 52, 38 52, 26 48 Z"
            fill="#2B1810"
          />
          <circle cx="42" cy="36" r="2.2" fill="#FDE68A" />
          <circle cx="58" cy="34" r="2.5" fill="#FDE68A" />
          <circle cx="74" cy="37" r="2.2" fill="#FDE68A" />
          <path
            d="M36 28 C44 21, 76 21, 84 28"
            fill="none"
            stroke="#F6D5B0"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </svg>
      ) : (
        <svg
          viewBox="0 0 120 80"
          className="mb-1.5 h-14 w-20"
          aria-hidden="true"
        >
          <ellipse cx="60" cy="62" rx="40" ry="7" fill="rgba(92,58,33,0.12)" />
          <path
            d="M26 36 H94 C90 54, 77 62, 60 62 C43 62, 30 54, 26 36 Z"
            fill="#FFFFFF"
            stroke="#C7A98B"
            strokeWidth="2.5"
          />
          <circle cx="46" cy="31" r="6" fill="#D95D1E" opacity="0.85" />
          <circle cx="60" cy="28" r="7" fill="#15803D" opacity="0.8" />
          <circle cx="74" cy="31" r="6" fill="#D97706" opacity="0.85" />
        </svg>
      )}
      <span className="line-clamp-1 font-display text-sm font-semibold tracking-tight">
        {name}
      </span>
    </div>
  );
};
