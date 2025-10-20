
import React from 'react';

interface ThumbDownIconProps extends React.SVGProps<SVGSVGElement> {}

export const ThumbDownIcon: React.FC<ThumbDownIconProps> = (props) => (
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
    <path d="M7 14V2" />
    <path d="M18.88 13.12 15.12 16.88a2 2 0 0 1-1.42.7H7.2a2 2 0 0 1-2-1.76l-.38-3.82a2 2 0 0 1 1.98-2.23h6.84a2 2 0 0 0 1.98-1.58l.8-4.02A2 2 0 0 1 18.2 2h.9a2 2 0 0 1 2 2v8.12a2 2 0 0 1-.88 1.58z" />
  </svg>
);
