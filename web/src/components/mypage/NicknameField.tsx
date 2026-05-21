'use client';

import { Check, Loader2, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import type { NicknameStatus } from '@/hooks/mypage/useProfileEdit';

export function NicknameField({
  value,
  onChange,
  status,
}: {
  value: string;
  onChange: (next: string) => void;
  status: NicknameStatus;
}) {
  return (
    <div className="space-y-3">
      <label className="text-sm font-bold text-gray-400 ml-1">닉네임</label>
      <div className="relative">
        <Input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-14 bg-gray-50 border-none rounded-2xl px-5 pr-12 font-bold text-raccoon-dark focus-visible:ring-cotton-pink"
          placeholder="닉네임을 입력하세요"
          maxLength={12}
        />
        <div className="absolute right-4 top-1/2 -translate-y-1/2">
          {status.kind === 'pending' && (
            <Loader2 size={20} className="text-gray-300 animate-spin" />
          )}
          {status.kind === 'available' && (
            <Check size={20} className="text-cotton-pink" />
          )}
          {status.kind === 'unavailable' && (
            <X size={20} className="text-red-500" />
          )}
        </div>
      </div>
      <div className="ml-1 min-h-[18px] text-xs font-medium">
        {status.kind === 'available' && (
          <span className="text-cotton-pink">사용 가능한 닉네임이에요</span>
        )}
        {status.kind === 'unavailable' && (
          <span className="text-red-500">{status.message}</span>
        )}
        {status.kind === 'error' && (
          <span className="text-red-500">{status.message}</span>
        )}
      </div>
    </div>
  );
}
