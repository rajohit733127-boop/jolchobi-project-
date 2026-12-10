import React from 'react';

interface LogoProps {
  size?: number;
  className?: string;
}

export const JolChhobiLogo: React.FC<LogoProps> = ({size = 36, className = ''}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <rect
      x="2"
      y="2"
      width="60"
      height="60"
      rx="16"
      className="fill-[#FAF3DE] dark:fill-[#1A2A24] stroke-[#D49B1A] dark:stroke-[#E5B84B]"
      strokeWidth="2.2"
    />
    <path
      d="M32 10C32 10 17 27.5 17 39C17 47.284 23.716 54 32 54C40.284 54 47 47.284 47 39C47 27.5 32 10 32 10Z"
      className="fill-[#0284C7] dark:fill-[#38BDF8]"
    />
    <path
      d="M32 15C32 15 21 28 21 38C21 44.075 25.925 49 32 49"
      stroke="#F5C95F"
      strokeWidth="2"
      strokeLinecap="round"
      opacity="0.85"
    />
    <path d="M32 49V30" stroke="#FDFBF4" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M32 40.5C26.5 39.8 23 35.5 23 30.2C28.3 30.2 31.5 33.7 32 40.5Z" fill="#F5C95F" />
    <path d="M32 36C37.5 35.3 41 31 41 25.7C35.7 25.7 32.5 29.2 32 36Z" fill="#4ADE80" />
  </svg>
);
