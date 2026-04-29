import type { Metadata } from 'next';
import { PrivacyPolicyContent } from '@/components/common/PrivacyPolicyContent';

export const metadata: Metadata = {
  title: '개인정보 처리 방침 | Phosom',
  description: 'Phosom 개인정보 처리 방침',
};

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-2xl mx-auto px-6 py-12">
        <h1 className="text-2xl font-black text-gray-900 mb-8">개인정보 처리 방침</h1>
        <PrivacyPolicyContent />
      </div>
    </div>
  );
}
