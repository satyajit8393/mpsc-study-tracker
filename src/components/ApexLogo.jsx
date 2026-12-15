import React from 'react'

export default function ApexLogo({ height = 20 }) {
  return (
    <svg
      height={height}
      viewBox="0 0 150 32"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Apex Intelligence"
    >
      <rect width="150" height="32" rx="6" fill="#0B1F3A" />
      <path d="M8 23 L14.5 9 L21 23 L18.3 23 L14.5 14.5 L10.7 23 Z" fill="#4FA3FF" />
      <circle cx="14.5" cy="19.2" r="1.4" fill="#4FA3FF" />
      <text x="26" y="21.5" fontFamily="Arial, Helvetica, sans-serif" fontSize="13" fontWeight="700" fill="#FFFFFF" letterSpacing="0.2">
        Apex Intelligence
      </text>
    </svg>
  )
}
