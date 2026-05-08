import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: '계정 및 데이터 삭제 요청 | Phosom',
  description: 'Phosom 계정 및 관련 데이터 삭제를 요청하는 방법을 안내합니다.',
};

export default function DeleteAccountPage() {
  const ENABLE_GOOGLE_LOGIN = false; // 구글 로그인 활성화 여부

  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-2xl mx-auto px-6 py-12">
        <h1 className="text-2xl font-black text-gray-900 mb-2">계정 및 데이터 삭제 요청</h1>
        <p className="text-sm text-gray-400 mb-10">Phosom · 개인정보 처리 방침에 따른 삭제 안내</p>

        <section className="mb-8">
          <h2 className="text-base font-bold text-gray-800 mb-3">앱 내에서 직접 탈퇴하기 (권장)</h2>
          <p className="text-sm text-gray-600 leading-relaxed">
            Phosom 앱이 설치되어 있다면 아래 경로에서 즉시 계정을 삭제할 수 있습니다.
          </p>
          <div className="mt-3 bg-gray-50 rounded-xl px-5 py-4 text-sm text-gray-700 font-medium">
            마이페이지 → 설정 → 회원탈퇴
          </div>
          <p className="mt-3 text-xs text-gray-400 leading-relaxed">
            탈퇴 즉시 계정 정보 및 업로드한 모든 콘텐츠가 삭제 처리되며, 30일 이내 완전히 파기됩니다.
          </p>
        </section>

        <div className="border-t border-gray-100 my-8" />

        <section className="mb-8">
          <h2 className="text-base font-bold text-gray-800 mb-3">이메일로 삭제 요청하기</h2>
          <p className="text-sm text-gray-600 leading-relaxed">
            앱을 삭제했거나 접근이 어려운 경우, 아래 이메일로 삭제를 요청해 주세요.
            요청 접수 후 <span className="font-semibold text-gray-800">영업일 기준 3일 이내</span>에 처리됩니다.
          </p>

          <a
            href={`mailto:phosom201@ouor.in?subject=계정 및 데이터 삭제 요청&body=안녕하세요.%0A아래 계정의 삭제를 요청합니다.%0A%0A가입 이메일: %0A가입 방법 (${ENABLE_GOOGLE_LOGIN ? '카카오 / Google' : '카카오'}): %0A요청 사항: `}
            className="mt-4 flex items-center gap-3 bg-gray-900 hover:bg-gray-700 transition-colors text-white rounded-xl px-5 py-4 w-full sm:w-auto sm:inline-flex"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M4 4H20C21.1 4 22 4.9 22 6V18C22 19.1 21.1 20 20 20H4C2.9 20 2 19.1 2 18V6C2 4.9 2.9 4 4 4Z" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              <path d="M22 6L12 13L2 6" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
            <span className="text-sm font-bold">phosom201@ouor.in</span>
          </a>

          <div className="mt-5 text-sm text-gray-600 leading-relaxed">
            <p className="font-semibold text-gray-800 mb-2">이메일에 아래 내용을 포함해 주세요:</p>
            <ul className="list-disc pl-5 space-y-1 text-gray-500">
              <li>가입 시 사용한 이메일 주소</li>
              <li>가입 방법 ({ENABLE_GOOGLE_LOGIN ? '카카오 / Google' : '카카오'})</li>
              <li>삭제 요청 범위 (계정만 / 업로드 콘텐츠 포함 전체)</li>
            </ul>
          </div>
        </section>

        <div className="border-t border-gray-100 my-8" />

        <section>
          <h2 className="text-base font-bold text-gray-800 mb-3">삭제되는 데이터</h2>
          <ul className="text-sm text-gray-600 space-y-2">
            {[
              '계정 정보 (이메일, 닉네임, 프로필 사진)',
              '업로드한 프레임 및 스티커',
              '저장된 사진',
              '좋아요 · 북마크 기록',
            ].map((item) => (
              <li key={item} className="flex items-start gap-2">
                <span className="mt-0.5 text-gray-300">✓</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs text-gray-400 leading-relaxed">
            삭제 요청 후 30일 이내 모든 데이터가 완전히 파기됩니다.
            단, 닉네임은 동일 닉네임 도용 방지를 위해 30일간 재사용이 제한됩니다.
          </p>
        </section>
      </div>
    </div>
  );
}
