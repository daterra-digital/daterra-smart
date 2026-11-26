import React from 'react';

interface PulviScoreIconProps {
  readonly className?: string;
}

/**
 * Ícone vetorial exclusivo DATERRA Smart para o índice PulviScore:
 * gota de pulverização de precisão combinada com arco de calibração/mira.
 */
export const PulviScoreIcon: React.FC<PulviScoreIconProps> = ({ className = 'h-9 w-9' }) => (
  <svg
    viewBox="0 0 48 48"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M9 28C9 19.7157 15.7157 13 24 13C32.2843 13 39 19.7157 39 28"
      stroke="#114037"
      strokeWidth="3"
      strokeLinecap="round"
    />
    <path
      d="M14 28C14 22.4772 18.4772 18 24 18C29.5228 18 34 22.4772 34 28"
      stroke="#3CA64C"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeDasharray="3 3"
    />
    <path
      d="M24 7V11M7 28H11M37 28H41"
      stroke="#1D734B"
      strokeWidth="2.5"
      strokeLinecap="round"
    />
    <path
      d="M24 20.5C24 20.5 30.5 27.6 30.5 32.2C30.5 35.9555 27.5899 39 24 39C20.4101 39 17.5 35.9555 17.5 32.2C17.5 27.6 24 20.5 24 20.5Z"
      fill="#114037"
      stroke="#3CA64C"
      strokeWidth="1.75"
    />
    <circle cx="22.3" cy="32.4" r="1.6" fill="#3CA64C" />
  </svg>
);
