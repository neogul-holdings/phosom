import React from 'react';

export const HomeIcon = ({ active }: { active: boolean }) => (
  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M12 3L4 9V21H20V9L12 3Z" fill={active ? "#E8603C" : "#E5E7EB"} stroke={active ? "#E8603C" : "#D1D5DB"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
    <circle cx="12" cy="13" r="3" fill="white" fillOpacity="0.6" />
    <path d="M9 21V12H15V21" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
);

export const EditorIcon = ({ active }: { active: boolean }) => (
  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="3" y="3" width="18" height="18" rx="5" fill={active ? "#f5a58a" : "#E5E7EB"} stroke={active ? "#f5a58a" : "#D1D5DB"} strokeWidth="2"/>
    <path d="M12 8V16M8 12H16" stroke="white" strokeWidth="2.5" strokeLinecap="round"/>
  </svg>
);

export const CameraIcon = ({ active }: { active: boolean }) => (
  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="12" cy="12" r="9" fill={active ? "#E8603C" : "#E5E7EB"} stroke={active ? "#E8603C" : "#D1D5DB"} strokeWidth="2"/>
    <circle cx="12" cy="12" r="5" fill="white" fillOpacity="0.8" />
    <rect x="10" y="2" width="4" height="2" rx="1" fill={active ? "#E8603C" : "#E5E7EB"} />
    <circle cx="17" cy="7" r="1.5" fill="#f5a58a" />
  </svg>
);

export const UserIcon = ({ active }: { active: boolean }) => (
  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M20 21C20 18.2386 16.4183 16 12 16C7.58172 16 4 18.2386 4 21" stroke={active ? "#fcd5c8" : "#D1D5DB"} strokeWidth="2" strokeLinecap="round"/>
    <circle cx="12" cy="8" r="5" fill={active ? "#fcd5c8" : "#E5E7EB"} stroke={active ? "#fcd5c8" : "#D1D5DB"} strokeWidth="2"/>
    <path d="M10 7C10 7 11 6 12 6C13 6 14 7 14 7" stroke="white" strokeWidth="1.5" strokeLinecap="round"/>
  </svg>
);

export const SearchIcon = ({ active }: { active: boolean }) => (
  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="11" cy="11" r="7" stroke={active ? "#fcd5c8" : "#D1D5DB"} strokeWidth="2"/>
    <path d="M20 20L16 16" stroke={active ? "#E8603C" : "#D1D5DB"} strokeWidth="2" strokeLinecap="round"/>
    <circle cx="11" cy="11" r="3" fill={active ? "#fcd5c8" : "none"} fillOpacity="0.4" />
  </svg>
);

export const RaccoonIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 100 100" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="50" cy="55" r="40" fill="#8B5E3C" />
    <circle cx="30" cy="30" r="12" fill="#8B5E3C" />
    <circle cx="70" cy="30" r="12" fill="#8B5E3C" />
    <path d="M25 55C25 45 35 40 50 40C65 40 75 45 75 55C75 65 65 75 50 75C35 75 25 65 25 55Z" fill="#2D2D2D" />
    <circle cx="40" cy="52" r="4" fill="white" />
    <circle cx="60" cy="52" r="4" fill="white" />
    <path d="M45 65C45 65 48 68 50 68C52 68 55 65 55 65" stroke="white" strokeWidth="2" strokeLinecap="round" />
  </svg>
);
