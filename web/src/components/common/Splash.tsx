'use client';

export function Splash({ message = '잠시만요...' }: { message?: string }) {
  return (
    <div className="flex flex-col items-center justify-center h-screen bg-[#F8F5F0]">
      <div className="w-12 h-12 border-4 border-[#FF7A00] border-t-transparent rounded-full animate-spin" />
      <p className="mt-4 text-sm font-medium text-gray-500">{message}</p>
    </div>
  );
}
