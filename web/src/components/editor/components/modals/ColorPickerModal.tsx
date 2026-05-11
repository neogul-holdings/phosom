import React from "react";
import { motion, AnimatePresence } from "motion/react";
import { X, Check } from "lucide-react";
import { HexColorPicker, HexColorInput } from "react-colorful";

interface ColorPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  color: string;
  onChange: (color: string) => void;
}

export default function ColorPickerModal({
  isOpen,
  onClose,
  color,
  onChange,
}: ColorPickerModalProps) {
  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4">
          {/* 배경 오버레이 */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/40 backdrop-blur-[4px]"
          />
          
          {/* 피커 컨테이너 */}
          <motion.div
            initial={{ scale: 0.9, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.9, opacity: 0, y: 20 }}
            className="relative w-[300px] bg-white rounded-[2.5rem] shadow-2xl overflow-hidden border border-white/20 p-8 flex flex-col items-center"
          >
            <div className="w-full flex items-center justify-between mb-6 px-2">
              <span className="text-sm font-black text-gray-800 uppercase tracking-widest">Custom Color</span>
              <button 
                onClick={onClose}
                className="p-2 hover:bg-gray-100 rounded-full transition-colors"
              >
                <X size={24} className="text-gray-400" />
              </button>
            </div>

            <div className="custom-picker-wrapper w-full mb-8">
              <HexColorPicker color={color} onChange={onChange} />
            </div>

            <div className="w-full space-y-5">
              <div className="flex items-center gap-4 w-full bg-gray-50 p-3 rounded-[2rem] border border-gray-100">
                <div 
                  className="w-16 h-16 rounded-[1.5rem] shadow-inner border-2 border-white flex-shrink-0"
                  style={{ backgroundColor: color }}
                />
                
                <div className="flex-1 bg-white border-2 border-[#E55737]/20 rounded-2xl p-2 px-4 flex flex-col justify-center">
                  <span className="text-[9px] font-black text-[#E55737] uppercase tracking-wider mb-0.5">Hex Code</span>
                  <div className="flex items-center">
                    <span className="text-sm font-mono font-bold text-gray-400 mr-1">#</span>
                    <HexColorInput 
                      color={color} 
                      onChange={onChange} 
                      prefixed={false}
                      className="w-full text-base font-mono font-black text-gray-700 uppercase tracking-tight bg-transparent focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <button
                onClick={onClose}
                className="w-full py-5 rounded-3xl font-black text-white bg-[#E55737] shadow-[0_10px_25px_rgba(229,87,55,0.3)] active:scale-95 transition-all flex items-center justify-center gap-2 text-lg"
              >
                <Check size={22} strokeWidth={3} />
                <span>색상 적용하기</span>
              </button>
            </div>
          </motion.div>

          <style jsx global>{`
            .custom-picker-wrapper .react-colorful {
              width: 100% !important;
              height: 220px !important;
              border-radius: 2rem !important;
            }
            .custom-picker-wrapper .react-colorful__saturation {
              border-bottom: 12px solid white !important;
              border-radius: 2rem 2rem 0 0 !important;
            }
            .custom-picker-wrapper .react-colorful__hue {
              height: 16px !important;
              border-radius: 0 0 2rem 2rem !important;
            }
            .custom-picker-wrapper .react-colorful__pointer {
              width: 28px !important;
              height: 28px !important;
              border: 4px solid white !important;
              box-shadow: 0 4px 15px rgba(0,0,0,0.2) !important;
            }
          `}</style>
        </div>
      )}
    </AnimatePresence>
  );
}
