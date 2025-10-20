
import React from 'react';

interface ThumbUpIconProps extends React.SVGProps<SVGSVGElement> {}

export const ThumbUpIcon: React.FC<ThumbUpIconProps> = (props) => (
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
    <path d="M7 10v12" />
    <path d="M18.88 10.88 15.12 7.12A2 2 0 0 0 13.7 6.4H7.2a2 2 0 0 0-2 1.76l-.38 3.82a2 2 0 0 0 1.98 2.23h6.84a2 2 0 0 1 1.98 1.58l.8 4.02A2 2 0 0 0 18.2 22h.9a2 2 0 0 0 2-2v-8.12a2 2 0 0 0-.88-1.58z" />
  </svg>
);
