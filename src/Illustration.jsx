import React from 'react';
export function Illustration(){return <svg className="hero-art" viewBox="0 0 360 220" fill="none" aria-hidden="true">
 <defs>
  <linearGradient id="face" x1="70" y1="30" x2="290" y2="190" gradientUnits="userSpaceOnUse"><stop stopColor="#203c59"/><stop offset="1" stopColor="#111d30"/></linearGradient>
  <linearGradient id="edge" x1="50" y1="0" x2="310" y2="190"><stop stopColor="#58a6ff"/><stop offset="1" stopColor="#326488"/></linearGradient>
  <pattern id="dots" width="16" height="16" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="#7fa6cb" opacity=".23"/></pattern>
 </defs>
 <rect x="0" y="0" width="360" height="220" fill="url(#dots)"/>
 <ellipse cx="186" cy="189" rx="129" ry="15" fill="#08111e" opacity=".6"/>
 <path d="M35 153 91 125 307 150 252 181Z" fill="#1c3450" stroke="#315979"/>
 <path d="M35 153v7l217 29 55-30v-9l-55 31Z" fill="#15273c" stroke="#315979"/>
 <g transform="translate(60 26) skewY(7)">
  <rect x="7" y="6" width="231" height="125" rx="9" fill="#0e1928" stroke="#38658a"/>
  <rect width="231" height="125" rx="9" fill="url(#face)" stroke="url(#edge)" strokeWidth="1.5"/>
  <path d="M0 23h231" stroke="#36516a"/>
  <circle cx="14" cy="12" r="3" fill="#f77870"/><circle cx="25" cy="12" r="3" fill="#e3b341"/><circle cx="36" cy="12" r="3" fill="#3fb950"/>
  <path d="m30 47-10 10 10 10m24-20 10 10-10 10m-8-24-9 28" stroke="#58a6ff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
  <path d="M84 47h63m-63 12h105m-105 12h76m-76 12h46" stroke="#47749a" strokeWidth="4" strokeLinecap="round"/>
  <path d="M84 47h33m-33 24h42" stroke="#3fb950" strokeWidth="4" strokeLinecap="round"/>
  <path d="M20 104h8" stroke="#58a6ff" strokeWidth="3" strokeLinecap="round"/>
 </g>
 <g transform="translate(280 122) rotate(-9)"><rect width="49" height="43" rx="10" fill="#173b38" stroke="#3fb950"/><path d="m14 23 7 7 15-17" stroke="#56d364" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/></g>
 <path d="M38 40v12m-6-6h12M314 38v8m-4-4h8" stroke="#58a6ff" strokeWidth="2" strokeLinecap="round" opacity=".8"/>
 </svg>}

