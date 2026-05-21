import React from 'react';
import { motion } from 'motion/react';
import { Heart, Star, Sparkles, Camera, Smile, Image as ImageIcon, Wand2 } from 'lucide-react';

export default function LandingView({ 
  onStart 
}: { 
  onStart: () => void
}) {
  return (
    <div className="relative w-full h-full flex flex-col items-center justify-between overflow-hidden bg-[#F8F5F0]">
      {/* Floating Icons Background */}
      <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
        <motion.div animate={{ y: [0, -10, 0], rotate: [-15, -5, -15] }} transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }} className="absolute top-[12%] left-[15%]">
          <Heart className="text-[#DBCAC0] w-6 h-6 fill-[#DBCAC0]" />
        </motion.div>
        <motion.div animate={{ y: [0, 10, 0], rotate: [15, 25, 15] }} transition={{ duration: 5, repeat: Infinity, ease: "easeInOut", delay: 0.5 }} className="absolute top-[8%] right-[20%]">
          <Star className="text-[#DBCAC0] w-5 h-5" />
        </motion.div>
        <motion.div animate={{ y: [0, -8, 0], scale: [1, 1.1, 1] }} transition={{ duration: 3.5, repeat: Infinity, ease: "easeInOut", delay: 1 }} className="absolute top-[22%] left-[28%]">
          <Star className="text-[#DBCAC0] w-4 h-4 fill-[#DBCAC0]" />
        </motion.div>
        <motion.div animate={{ y: [0, 12, 0], rotate: [0, 10, 0] }} transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut", delay: 0.2 }} className="absolute top-[16%] right-[38%]">
          <Sparkles className="text-[#DBCAC0] w-5 h-5" />
        </motion.div>
        <motion.div animate={{ y: [0, -15, 0], rotate: [45, 35, 45] }} transition={{ duration: 5.5, repeat: Infinity, ease: "easeInOut", delay: 0.8 }} className="absolute top-[28%] right-[25%]">
          <Wand2 className="text-[#DBCAC0] w-5 h-5" />
        </motion.div>
        <motion.div animate={{ y: [0, 8, 0], rotate: [0, -10, 0] }} transition={{ duration: 4, repeat: Infinity, ease: "easeInOut", delay: 1.5 }} className="absolute top-[33%] right-[12%]">
          <Camera className="text-[#DBCAC0] w-5 h-5" />
        </motion.div>
        <motion.div animate={{ y: [0, -10, 0], rotate: [0, 5, 0] }} transition={{ duration: 4.2, repeat: Infinity, ease: "easeInOut", delay: 0.3 }} className="absolute bottom-[28%] left-[8%]">
          <ImageIcon className="text-[#DBCAC0] w-5 h-5" />
        </motion.div>
        <motion.div animate={{ y: [0, 10, 0], scale: [1, 1.2, 1] }} transition={{ duration: 3.8, repeat: Infinity, ease: "easeInOut", delay: 1.2 }} className="absolute bottom-[24%] left-[25%]">
          <Star className="text-[#DBCAC0] w-4 h-4" />
        </motion.div>
        <motion.div animate={{ y: [0, -12, 0], rotate: [0, -15, 0] }} transition={{ duration: 5, repeat: Infinity, ease: "easeInOut", delay: 0.7 }} className="absolute bottom-[35%] right-[18%]">
          <Smile className="text-[#DBCAC0] w-5 h-5" />
        </motion.div>
        <motion.div animate={{ y: [0, 8, 0], rotate: [0, 10, 0] }} transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut", delay: 1.8 }} className="absolute bottom-[20%] right-[12%]">
          <Heart className="text-[#DBCAC0] w-4 h-4" />
        </motion.div>
      </div>

      {/* Center Content */}
      <div className="relative z-10 flex flex-col items-center justify-center flex-1 w-full max-w-sm px-8 mt-10">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-col items-center"
        >
          <motion.img 
            initial={{ scale: 0.8 }}
            animate={{ scale: 1 }}
            transition={{ duration: 1, type: "spring", bounce: 0.4 }}
            src="/logo.png" 
            alt="포솜 로고" 
            className="w-20 h-20 object-contain mb-6" 
          />
          <h1 className="text-5xl font-display text-[#1A1A1A] mb-1 tracking-tight">
            포 솜
          </h1>
          <p className="text-sm font-medium tracking-[0.2em] text-[#B3B3B3] uppercase mb-4">
            phosom
          </p>
          <p className="text-sm font-medium text-[#8C8C8C]">
            찰나를 담는 나만의 프레임
          </p>
        </motion.div>
      </div>

      {/* Bottom Action Section */}
      <div className="relative z-10 w-full max-w-sm px-6 pb-12">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-col items-center w-full"
        >
          <motion.button
            whileTap={{ scale: 0.98 }}
            onClick={onStart}
            className="w-full h-14 bg-[#FF7A00] text-white rounded-full text-lg font-bold shadow-sm transition-colors"
          >
            시작하기
          </motion.button>
        </motion.div>
      </div>
    </div>
  );
}
