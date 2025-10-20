import React from 'react';

interface MagicWandIconProps extends React.SVGProps<SVGSVGElement> {}

export const MagicWandIcon: React.FC<MagicWandIconProps> = (props) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    {...props}
  >
    <path d="M15 4V2"/>
    <path d="M15 8V6"/>
    <path d="M12.5 6.5L14 5"/>
    <path d="m17 11 1.29-1.29a2.41 2.41 0 0 0 0-3.42l-1.17-1.17a2.41 2.41 0 0 0-3.42 0L12 6.5"/>
    <path d="m5 12 1.29 1.29a2.41 2.41 0 0 0 3.42 0l1.17-1.17a2.41 2.41 0 0 0 0-3.42L9.5 7"/>
    <path d="M9 17m-3 0a3 3 0 1 0 6 0a3 3 0 1 0-6 0"/>
    <path d="M19 5m-1 0a1 1 0 1 0 2 0a1 1 0 1 0-2 0"/>
  </svg>
);
