'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoginStart?: () => void;
}

export default function LoginModal({ isOpen, onClose, onLoginStart }: LoginModalProps) {
  const [loginModalView, setLoginModalView] = useState<'prompt' | 'methods'>('prompt');

  const startKakaoLogin = () => {
    if (onLoginStart) onLoginStart();
    const kakaoUrl = `https://kauth.kakao.com/oauth/authorize?client_id=${process.env.NEXT_PUBLIC_KAKAO_CLIENT_ID}&redirect_uri=${process.env.NEXT_PUBLIC_KAKAO_REDIRECT_URI}&response_type=code`;
    window.location.href = kakaoUrl;
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/20 backdrop-blur-sm"
          />
          <motion.div
            initial={{ scale: 0.9, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.9, opacity: 0, y: 20 }}
            className="bg-white/70 backdrop-blur-2xl rounded-3xl p-10 w-full max-w-xs border border-white/50 shadow-2xl relative flex flex-col items-center text-center"
          >
            {loginModalView === 'prompt' ? (
              <>
                <div className="w-20 h-20 bg-white/50 backdrop-blur-sm rounded-3xl flex items-center justify-center mb-6 border border-white/50 shadow-sm">
                  <img src="/logo.png" alt="logo" className="w-16 h-16 object-contain" />
                </div>
                <h3 className="text-2xl font-black text-raccoon-dark mb-2">로그인이 필요해요!</h3>
                <p className="text-sm text-gray-500 font-medium mb-8 leading-relaxed">
                  제작하기와 마이페이지 기능은<br />로그인 후 이용하실 수 있습니다.
                </p>
                <div className="flex flex-col gap-3 w-full">
                  <button
                    onClick={() => setLoginModalView('methods')}
                    className="w-full py-4 cotton-gradient text-white rounded-xl font-bold shadow-xl transition-transform active:scale-95"
                  >
                    로그인하기
                  </button>
                  <button
                    onClick={onClose}
                    className="w-full py-4 bg-white text-gray-400 rounded-xl font-bold border border-gray-100 transition-transform active:scale-95"
                  >
                    나중에 하기
                  </button>
                </div>
              </>
            ) : (
              <>
                <h3 className="text-2xl font-black text-raccoon-dark mb-2">반가워요!</h3>
                <p className="text-sm text-gray-500 font-medium mb-8">
                  원하시는 계정으로 시작해보세요.
                </p>
                <div className="flex flex-col gap-3 w-full">
                  <button
                    onClick={startKakaoLogin}
                    className="w-full py-4 bg-[#FEE500] text-black rounded-xl font-bold shadow-lg flex items-center justify-center gap-2 transition-transform active:scale-95"
                  >
                    <img src="https://developers.kakao.com/assets/img/lib/logos/kakaotalk_sharing_btn_medium.png" className="w-5 h-5" alt="kakao" />
                    카카오로 시작하기
                  </button>
                  <button
                    onClick={() => setLoginModalView('prompt')}
                    className="w-full py-3 text-gray-400 font-bold text-sm"
                  >
                    뒤로가기
                  </button>
                </div>
              </>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
