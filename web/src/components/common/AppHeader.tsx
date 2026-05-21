import React from 'react';
import { cn } from '@/lib/utils';

export interface AppHeaderProps {
  onLogoClick?: () => void;
  className?: string;
  children?: React.ReactNode;
}

export function AppHeader({ onLogoClick, className, children }: AppHeaderProps) {
  return (
    <header className={cn("flex items-center px-5 py-3 bg-bg-main", className)}>
      <h1 className="text-[22px] font-display font-black tracking-tight cursor-pointer shrink-0" onClick={onLogoClick}>
        <span className="text-raccoon-dark">포</span>
        <span className="text-cotton-pink">솜</span>
      </h1>
      
      {children || (
        <img 
          src="/logo.png" 
          alt="logo" 
          className="w-8 h-8 object-contain ml-auto shrink-0" 
        />
      )}
    </header>
  );
}
