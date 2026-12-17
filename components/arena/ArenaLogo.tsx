import React from "react";

export function ArenaLogo({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect width="40" height="40" rx="10" fill="#1F5C42" />
      <rect
        x="2"
        y="2"
        width="36"
        height="36"
        rx="8.5"
        stroke="#2FB373"
        strokeOpacity="0.4"
        strokeWidth="1.2"
      />
      {/* Court half-line + circle mark */}
      <line x1="7" y1="29" x2="33" y2="29" stroke="#F4F1EA" strokeOpacity="0.35" strokeWidth="1.5" />
      {/* Bold geometric A for Arena */}
      <path
        d="M20 8L10.5 31H15.2L17.3 25.4H22.7L24.8 31H29.5L20 8ZM18.4 21.8L20 17.2L21.6 21.8H18.4Z"
        fill="#F4F1EA"
      />
      <circle cx="30" cy="11" r="3" fill="#C8102E" />
    </svg>
  );
}
