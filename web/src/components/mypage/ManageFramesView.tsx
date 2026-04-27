import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronLeft, Heart, Lock, Globe, Link as LinkIcon, X, Tag, Trash2 } from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { ScrollArea } from '../ui/scroll-area';
import { Badge } from '../ui/badge';
import { cn } from '@/lib/utils';

type Visibility = 'public' | 'unlisted' | 'private';
type ContentType = 'frames' | 'stickers';

interface FrameData {
  id: number;
  name: string;
  description: string;
  tags: string[];
  visibility: Visibility;
  likes: number;
  image: string;
  type: 'frame';
}

interface StickerData {
  id: number;
  name: string;
  author: string;
  description: string;
  tags: string[];
  visibility: Visibility;
  image: string;
  type: 'sticker';
}

const INITIAL_FRAMES: FrameData[] = [
  { id: 1, name: '오렌지 팝', description: '상큼한 오렌지 컬러 프레임', tags: ['오렌지', '상큼'], visibility: 'public', likes: 128, image: 'https://picsum.photos/seed/f1/400/600', type: 'frame' },
  { id: 2, name: '시크 블랙', description: '모던하고 시크한 블랙', tags: ['블랙', '모던'], visibility: 'public', likes: 56, image: 'https://picsum.photos/seed/f2/400/600', type: 'frame' },
  { id: 3, name: '친구들 모임', description: '링크 있는 사람만 볼 수 있어요', tags: ['모임', '우정'], visibility: 'unlisted', likes: 0, image: 'https://picsum.photos/seed/f3/400/600', type: 'frame' },
  { id: 4, name: '개인 테스트', description: '나만 보는 테스트용', tags: ['테스트'], visibility: 'private', likes: 0, image: 'https://picsum.photos/seed/f4/400/600', type: 'frame' },
];

const INITIAL_STICKERS: StickerData[] = [
  { id: 101, name: '너굴이 하트', author: '너굴대장', description: '사랑스러운 너굴이 하트 스티커입니다.', tags: ['하트', '귀여운'], visibility: 'public', image: '/phosom_mascot.png', type: 'sticker' },
  { id: 102, name: '포솜 별', author: '솜사탕킬러', description: '반짝반짝 포솜 별 모양 로고 디자인입니다.', tags: ['별', '반짝'], visibility: 'public', image: '/logo.png', type: 'sticker' },
];

export default function ManageFramesView({ onBack }: { onBack: () => void }) {
  const [frames, setFrames] = useState<FrameData[]>(INITIAL_FRAMES);
  const [stickers, setStickers] = useState<StickerData[]>(INITIAL_STICKERS);
  const [activeTab, setActiveTab] = useState<ContentType>('frames');
  const [editingItem, setEditingItem] = useState<FrameData | StickerData | null>(null);
  const [deletingFrame, setDeletingFrame] = useState<FrameData | null>(null);
  const [deletingSticker, setDeletingSticker] = useState<StickerData | null>(null);

  const handleSave = (updatedItem: FrameData | StickerData) => {
    if (updatedItem.type === 'frame') {
      setFrames(frames.map(f => f.id === updatedItem.id ? updatedItem as FrameData : f));
    } else {
      setStickers(stickers.map(s => s.id === updatedItem.id ? updatedItem as StickerData : s));
    }
    setEditingItem(null);
  };

  const handleDeleteFrame = (id: number) => {
    setFrames(frames.filter(f => f.id !== id));
    setDeletingFrame(null);
  };

  const handleDeleteSticker = (id: number) => {
    setStickers(stickers.filter(s => s.id !== id));
    setDeletingSticker(null);
  };

  return (
    <div className="flex flex-col h-full bg-white relative">
      <header className="h-16 px-4 flex items-center justify-between border-b border-gray-100 shrink-0">
        <button onClick={onBack} className="p-2 hover:bg-gray-50 rounded-full transition-colors">
          <ChevronLeft size={24} className="text-[#1A1A1A]" />
        </button>
        <h1 className="text-lg font-black text-[#1A1A1A]">내 제작소 관리</h1>
        <div className="w-10" />
      </header>

      <div className="flex px-4 pt-4 gap-2 shrink-0">
        {(['frames', 'stickers'] as ContentType[]).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={cn(
              "flex-1 py-3 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-1.5",
              activeTab === tab ? "bg-[#1A1A1A] text-white shadow-md" : "bg-gray-50 text-gray-400 hover:bg-gray-100"
            )}
          >
            {tab === 'frames' ? '프레임' : '스티커'}
          </button>
        ))}
      </div>

      <ScrollArea className="flex-1 mt-4">
        {activeTab === 'frames' ? (
          <div className="p-4 grid grid-cols-2 gap-4">
            {frames.map(frame => (
              <div key={frame.id} className="group relative aspect-[3/4] rounded-2xl overflow-hidden shadow-sm border border-gray-100 bg-gray-50">
                <img src={frame.image} alt={frame.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent opacity-100 transition-opacity flex flex-col justify-end p-4">
                  <div className="flex items-center gap-1.5 mb-1">
                    {frame.visibility === 'public' && <Globe size={12} className="text-white/70" />}
                    {frame.visibility === 'unlisted' && <LinkIcon size={12} className="text-white/70" />}
                    {frame.visibility === 'private' && <Lock size={12} className="text-white/70" />}
                    <span className="text-[10px] text-white/70 font-bold">
                      {frame.visibility === 'public' ? '공개' : frame.visibility === 'unlisted' ? '일부공개' : '비공개'}
                    </span>
                  </div>
                  <h3 className="text-white font-bold truncate">{frame.name}</h3>
                  <div className="flex gap-2 mt-3">
                    <Button 
                      onClick={() => setEditingItem(frame)}
                      className="flex-1 bg-white/20 hover:bg-white/30 backdrop-blur-md text-white border-none h-8 text-xs font-bold rounded-lg"
                    >
                      수정
                    </Button>
                    <Button
                      onClick={() => setDeletingFrame(frame)}
                      className="w-8 bg-red-500/80 hover:bg-red-500 backdrop-blur-md text-white border-none h-8 p-0 flex items-center justify-center rounded-lg shrink-0"
                    >
                      <Trash2 size={14} />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
            {frames.length === 0 && (
              <div className="col-span-2 py-20 text-center text-gray-400 font-medium">
                제작한 프레임이 없습니다.
              </div>
            )}
          </div>
        ) : (
          <div className="p-4 grid grid-cols-2 gap-4">
            {stickers.map(sticker => (
              <div key={sticker.id} className="group relative aspect-square rounded-2xl overflow-hidden shadow-sm border border-gray-100 bg-gray-50 flex items-center justify-center p-6">
                <img src={sticker.image} alt={sticker.name} className="w-full h-full object-contain drop-shadow-sm" referrerPolicy="no-referrer" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent opacity-100 transition-opacity flex flex-col justify-end p-4">
                  <div className="flex items-center gap-1.5 mb-1">
                    {sticker.visibility === 'public' && <Globe size={12} className="text-white/70" />}
                    {sticker.visibility === 'unlisted' && <LinkIcon size={12} className="text-white/70" />}
                    {sticker.visibility === 'private' && <Lock size={12} className="text-white/70" />}
                    <span className="text-[10px] text-white/70 font-bold">
                      {sticker.visibility === 'public' ? '공개' : sticker.visibility === 'unlisted' ? '일부공개' : '비공개'}
                    </span>
                  </div>
                  <h3 className="text-white font-bold truncate text-sm">{sticker.name}</h3>
                  <div className="flex gap-2 mt-3">
                    <Button 
                      onClick={() => setEditingItem(sticker)}
                      className="flex-1 bg-white/20 hover:bg-white/30 backdrop-blur-md text-white border-none h-8 text-xs font-bold rounded-lg"
                    >
                      수정
                    </Button>
                    <Button
                      onClick={() => setDeletingSticker(sticker)}
                      className="w-8 bg-red-500/80 hover:bg-red-500 backdrop-blur-md text-white border-none h-8 p-0 flex items-center justify-center rounded-lg shrink-0"
                    >
                      <Trash2 size={14} />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
            {stickers.length === 0 && (
              <div className="col-span-2 py-20 text-center text-gray-400 font-medium">
                제작한 스티커가 없습니다.
              </div>
            )}
          </div>
        )}
      </ScrollArea>

      <EditModal 
        item={editingItem} 
        isOpen={!!editingItem}
        onClose={() => setEditingItem(null)} 
        onSave={handleSave} 
      />

      <AnimatePresence>
        {(deletingFrame || deletingSticker) && (
          <div className="absolute inset-0 z-[100] flex items-center justify-center p-4 pointer-events-none">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => { setDeletingFrame(null); setDeletingSticker(null); }}
              className="absolute inset-0 bg-black/40 backdrop-blur-sm pointer-events-auto"
            />
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-2xl p-6 shadow-2xl w-full max-w-sm pointer-events-auto relative z-10"
            >
              <h3 className="text-lg font-bold text-[#1A1A1A] mb-2">{deletingFrame ? '프레임' : '스티커'} 삭제</h3>
              <p className="text-sm text-gray-500 mb-6">정말 삭제하시겠습니까?<br/>이 작업은 되돌릴 수 없습니다.</p>
              <div className="flex gap-3">
                <Button
                  onClick={() => { setDeletingFrame(null); setDeletingSticker(null); }}
                  className="flex-1 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-xl h-12 border-none"
                >
                  취소
                </Button>
                <Button
                  onClick={() => {
                    if (deletingFrame) handleDeleteFrame(deletingFrame.id);
                    else if (deletingSticker) handleDeleteSticker(deletingSticker.id);
                  }}
                  className="flex-1 bg-red-500 hover:bg-red-600 text-white font-bold rounded-xl h-12 border-none"
                >
                  삭제하기
                </Button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

function EditModal({ item, isOpen, onClose, onSave }: { item: FrameData | StickerData | null, isOpen: boolean, onClose: () => void, onSave: (f: any) => void }) {
  const [formData, setFormData] = useState<FrameData | StickerData | null>(item);
  const [tagInput, setTagInput] = useState('');

  React.useEffect(() => {
    if (isOpen && item) {
      setFormData(item);
      setTagInput('');
    }
  }, [isOpen, item]);

  const handleAddTag = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && tagInput.trim() && formData) {
      e.preventDefault();
      if (!formData.tags.includes(tagInput.trim())) {
        setFormData({ ...formData, tags: [...formData.tags, tagInput.trim()] });
      }
      setTagInput('');
    }
  };

  const removeTag = (tagToRemove: string) => {
    if (formData) {
      setFormData({ ...formData, tags: formData.tags.filter(t => t !== tagToRemove) });
    }
  };

  return (
    <AnimatePresence>
      {isOpen && formData && (
        <motion.div key="edit-modal" className="absolute inset-0 z-[60] pointer-events-none">
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/40 backdrop-blur-sm pointer-events-auto"
          />
          <div className="absolute inset-0 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-6 pointer-events-none">
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl w-full max-w-md pointer-events-auto flex flex-col overflow-hidden max-h-[90vh]"
            >
              <header className="h-16 px-6 flex items-center justify-between border-b border-gray-100 shrink-0">
                <h2 className="text-lg font-bold text-raccoon-dark">{formData.type === 'frame' ? '프레임' : '스티커'} 수정</h2>
                <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full transition-colors text-gray-500">
                  <X size={20} />
                </button>
              </header>

              <ScrollArea className="flex-1 px-6 py-4">
                <div className="space-y-6 pb-6">
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-gray-400 uppercase tracking-wider">{formData.type === 'frame' ? '프레임' : '스티커'} 이름</label>
                    <Input 
                      value={formData.name}
                      onChange={e => setFormData({...formData, name: e.target.value})}
                      className="bg-gray-50 border-none h-12 rounded-xl font-bold focus-visible:ring-[#FF7A00]"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold text-gray-400 uppercase tracking-wider">설명</label>
                    <textarea 
                      value={formData.description}
                      onChange={e => setFormData({...formData, description: e.target.value})}
                      className="w-full bg-gray-50 border-none rounded-xl p-4 font-medium text-sm resize-none h-24 focus:ring-2 focus:ring-[#FF7A00] outline-none"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold text-gray-400 uppercase tracking-wider">태그</label>
                    <div className="flex flex-wrap gap-2 mb-2">
                      {formData.tags.map(tag => (
                        <Badge key={tag} variant="secondary" className="bg-[#FF7A00]/10 text-[#FF7A00] hover:bg-[#FF7A00]/20 px-3 py-1 rounded-lg flex items-center gap-1">
                          #{tag}
                          <button onClick={() => removeTag(tag)} className="ml-1 hover:text-red-500"><X size={12} /></button>
                        </Badge>
                      ))}
                    </div>
                    <div className="relative">
                      <Tag className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                      <Input 
                        value={tagInput}
                        onChange={e => setTagInput(e.target.value)}
                        onKeyDown={handleAddTag}
                        placeholder="태그 입력 후 Enter"
                        className="pl-10 bg-gray-50 border-none h-12 rounded-xl text-sm focus-visible:ring-[#FF7A00]"
                      />
                    </div>
                  </div>

                  <div className="space-y-3">
                    <label className="text-xs font-bold text-gray-400 uppercase tracking-wider">공개 설정</label>
                    <div className="grid grid-cols-3 gap-2">
                      {(['public', 'unlisted', 'private'] as Visibility[]).map(vis => (
                        <button
                          key={vis}
                          onClick={() => setFormData({...formData, visibility: vis})}
                          className={cn(
                            "py-3 rounded-xl font-bold text-xs transition-all flex flex-col items-center gap-2 border-2",
                            formData.visibility === vis ? "border-[#FF7A00] bg-[#FF7A00]/5 text-[#FF7A00]" : "border-gray-100 text-gray-400 hover:bg-gray-50"
                          )}
                        >
                          {vis === 'public' && <Globe size={20} />}
                          {vis === 'unlisted' && <LinkIcon size={20} />}
                          {vis === 'private' && <Lock size={20} />}
                          {vis === 'public' ? '공개' : vis === 'unlisted' ? '일부공개' : '비공개'}
                        </button>
                      ))}
                    </div>
                    <p className="text-xs text-gray-400 text-center mt-2">
                      {formData.visibility === 'public' && (formData.type === 'frame' ? '탐색 페이지에 노출되며 누구나 사용할 수 있습니다.' : '스티커 선택 시 누구나 사용할 수 있습니다.')}
                      {formData.visibility === 'unlisted' && (formData.type === 'frame' ? '링크를 가진 사람만 사용할 수 있습니다.' : '직접 공유한 경우에만 다른 곳에서 사용할 수 있습니다.')}
                      {formData.visibility === 'private' && '나만 볼 수 있고 사용할 수 있습니다.'}
                    </p>
                  </div>
                </div>
              </ScrollArea>

              <div className="p-6 border-t border-gray-100 shrink-0">
                <Button 
                  onClick={() => onSave(formData)}
                  className="w-full bg-[#1A1A1A] hover:bg-black text-white rounded-xl h-14 text-lg font-bold shadow-xl"
                >
                  저장하기
                </Button>
              </div>
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
