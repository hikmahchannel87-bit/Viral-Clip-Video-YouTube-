import React from 'react';

interface SparklesIconProps extends React.SVGProps<SVGSVGElement> {}

export const SparklesIcon: React.FC<SparklesIconProps> = (props) => (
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
        <path d="M9.93 2.13a2.43 2.43 0 0 1 4.14 0l.53 1.05a.5.5 0 0 0 .58.28l1.16-.3a2.43 2.43 0 0 1 2.8 2.8l-.3 1.16a.5.5 0 0 0 .28.58l1.05.53a2.43 2.43 0 0 1 0 4.14l-1.05.53a.5.5 0 0 0-.28.58l.3 1.16a2.43 2.43 0 0 1-2.8 2.8l-1.16-.3a.5.5 0 0 0-.58.28l-.53 1.05a2.43 2.43 0 0 1-4.14 0l-.53-1.05a.5.5 0 0 0-.58-.28l-1.16.3a2.43 2.43 0 0 1-2.8-2.8l.3-1.16a.5.5 0 0 0-.28-.58l-1.05-.53a2.43 2.43 0 0 1 0-4.14l1.05-.53a.5.5 0 0 0 .28-.58l-.3-1.16a2.43 2.43 0 0 1 2.8-2.8l1.16.3a.5.5 0 0 0 .58-.28zM12 12.5a.5.5 0 1 0 0-1 .5.5 0 0 0 0 1z"/>
    </svg>
);