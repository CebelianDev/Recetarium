import React from "react";

/** Icono personalizado de chef hat (SVG embebido). */
export function ChefHatIcon({
  size = 20,
  className = "",
  style,
}: {
  size?: number;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      className={className}
      style={{ ...style }}
      aria-hidden="true"
    >
      <g transform="translate(4.49, 3)">
        <path
          d="M4.51 15.98C4.51 15.29 4.04 14.71 3.42 14.41C0.76 13.14 -0.59 10.12 0.25 7.29C1.09 4.46 3.86 2.67 6.79 3.05C7.57 3.15 8.34 2.84 8.84 2.23C9.98 0.82 11.7 0 13.51 0C15.32 0 17.04 0.82 18.18 2.23C18.68 2.84 19.45 3.15 20.23 3.05C23.15 2.66 25.93 4.46 26.77 7.29C27.61 10.12 26.26 13.14 23.6 14.41C22.98 14.71 22.51 15.29 22.51 15.97L22.51 25.5C22.51 27.16 21.17 28.5 19.51 28.5L7.51 28.5C5.85 28.5 4.51 27.16 4.51 25.5L4.51 15.98Z"
          fill="none"
          stroke="black"
          stroke-width="3"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
        <path
          d="M10.51 13.5L10.51 21M16.51 13.5L16.51 21M4.51 21L22.51 21"
          fill="none"
          stroke="black"
          stroke-width="3"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </g>
    </svg>
  );
}