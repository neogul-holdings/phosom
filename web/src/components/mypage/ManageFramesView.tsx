'use client';

import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  ChevronLeft,
  Globe,
  Link as LinkIcon,
  Loader2,
  Lock,
  Trash2,
  X,
} from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { ScrollArea } from '../ui/scroll-area';
import { cn } from '@/lib/utils';
import { framesApi } from '@/lib/api/frames';
import { assetsApi } from '@/lib/api/assets';
import { getErrorMessage } from '@/lib/api/errorMessages';
import { usePagedInfiniteQuery } from '@/hooks/common/usePagedInfiniteQuery';
import { useInfiniteScrollSentinel } from '@/hooks/common/useInfiniteScrollSentinel';
import { TERMS } from '@/lib/constants/terms';
import {
  ASSET_CATEGORIES,
  FRAME_CATEGORIES,
  MAX_FRAME_CATEGORY_SELECT,
  MAX_ASSET_CATEGORY_SELECT,
  findFrameCategoryByName,
  type CategoryOption,
} from '@/lib/constants/categories';
import type {
  AssetResponse,
  FrameResponse,
  PublicStatus,
} from '@/lib/api/types';

const FRAME_QUERY_KEY = ['users', 'me', 'frames'] as const;
const ASSET_QUERY_KEY = ['users', 'me', 'assets'] as const;
const FRAME_PAGE_SIZE = 20;
const ASSET_PAGE_SIZE = 20;

type Tab = 'frames' | 'stickers';

export default function ManageFramesView({
  onBack,
  onEditDesign,
}: {
  onBack: () => void;
  onEditDesign?: (frame: FrameResponse) => void;
}) {
  const [activeTab, setActiveTab] = useState<Tab>('frames');
  const [selectionTarget, setSelectionTarget] = useState<FrameResponse | null>(null);
  const [editingFrame, setEditingFrame] = useState<FrameResponse | null>(null);
  const [editingAsset, setEditingAsset] = useState<AssetResponse | null>(null);
  const [deletingFrame, setDeletingFrame] = useState<FrameResponse | null>(null);
  const [deletingAsset, setDeletingAsset] = useState<AssetResponse | null>(null);

  const sentinelRef = useRef<HTMLDivElement | null>(null);

  const {
    items: frames,
    totalElements: totalFrames,
    isLoading: isFramesLoading,
    isError: isFramesError,
    fetchNextPage: fetchNextFramesPage,
    hasNextPage: hasNextFramesPage,
    isFetchingNextPage: isFetchingNextFramesPage,
  } = usePagedInfiniteQuery({
    queryKey: [...FRAME_QUERY_KEY, { size: FRAME_PAGE_SIZE }],
    queryFn: ({ page, size }) => framesApi.getMyFrames({ page, size }),
    size: FRAME_PAGE_SIZE,
  });

  const {
    items: assets,
    totalElements: totalAssets,
    isLoading: isAssetsLoading,
    isError: isAssetsError,
    fetchNextPage: fetchNextAssetsPage,
    hasNextPage: hasNextAssetsPage,
    isFetchingNextPage: isFetchingNextAssetsPage,
  } = usePagedInfiniteQuery({
    queryKey: [...ASSET_QUERY_KEY, { size: ASSET_PAGE_SIZE }],
    queryFn: ({ page, size }) => assetsApi.getMyAssets({ page, size }),
    size: ASSET_PAGE_SIZE,
  });

  useInfiniteScrollSentinel({
    ref: sentinelRef,
    hasNextPage: hasNextFramesPage,
    isFetchingNextPage: isFetchingNextFramesPage,
    fetchNextPage: fetchNextFramesPage,
    enabled: activeTab === 'frames',
  });
  useInfiniteScrollSentinel({
    ref: sentinelRef,
    hasNextPage: hasNextAssetsPage,
    isFetchingNextPage: isFetchingNextAssetsPage,
    fetchNextPage: fetchNextAssetsPage,
    enabled: activeTab === 'stickers',
  });

  const queryClient = useQueryClient();

  const deleteFrame = useMutation({
    mutationFn: (id: number) => framesApi.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: FRAME_QUERY_KEY });
      toast.success('프레임이 삭제되었어요');
      setDeletingFrame(null);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const deleteAsset = useMutation({
    mutationFn: (id: number) => assetsApi.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ASSET_QUERY_KEY });
      toast.success(TERMS.ASSET.DELETED);
      setDeletingAsset(null);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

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
        {(['frames', 'stickers'] as Tab[]).map((tab) => {
          const total = tab === 'frames' ? totalFrames : totalAssets;
          return (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={cn(
                'flex-1 py-3 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-1.5',
                activeTab === tab ? 'bg-[#1A1A1A] text-white shadow-md' : 'bg-gray-50 text-gray-400 hover:bg-gray-100',
              )}
            >
              <span>{tab === 'frames' ? '프레임' : '스티커'}</span>
              {total !== undefined && (
                <span className="text-xs opacity-70">{total}개</span>
              )}
            </button>
          );
        })}
      </div>

      <div className="flex-1 mt-4 overflow-y-auto">
        {activeTab === 'frames' ? (
          <>
            <ItemGrid
              isLoading={isFramesLoading}
              isError={isFramesError}
              emptyMessage="제작한 프레임이 없습니다."
              items={frames}
              renderCard={(frame) => (
                <FrameCard
                  key={frame.id}
                  frame={frame}
                  onEdit={() => setSelectionTarget(frame)}
                  onDelete={() => setDeletingFrame(frame)}
                />
              )}
            />
            {hasNextFramesPage && (
              <div ref={sentinelRef} className="flex items-center justify-center py-6">
                {isFetchingNextFramesPage && (
                  <Loader2 size={20} className="animate-spin text-gray-300" />
                )}
              </div>
            )}
          </>
        ) : (
          <>
            <ItemGrid
              isLoading={isAssetsLoading}
              isError={isAssetsError}
              emptyMessage={TERMS.ASSET.EMPTY}
              items={assets}
              renderCard={(asset) => (
                <AssetCard
                  key={asset.id}
                  asset={asset}
                  onEdit={() => setEditingAsset(asset)}
                  onDelete={() => setDeletingAsset(asset)}
                />
              )}
            />
            {hasNextAssetsPage && (
              <div ref={sentinelRef} className="flex items-center justify-center py-6">
                {isFetchingNextAssetsPage && (
                  <Loader2 size={20} className="animate-spin text-gray-300" />
                )}
              </div>
            )}
          </>
        )}
      </div>

      <EditSelectionModal
        target={selectionTarget}
        onClose={() => setSelectionTarget(null)}
        onEditInfo={(frame) => {
          setSelectionTarget(null);
          setEditingFrame(frame);
        }}
        onEditDesign={(frame) => {
          setSelectionTarget(null);
          onEditDesign?.(frame);
        }}
      />

      <FrameEditModal
        frame={editingFrame}
        onClose={() => setEditingFrame(null)}
      />

      <AssetEditModal
        asset={editingAsset}
        onClose={() => setEditingAsset(null)}
      />

      <DeleteConfirmDialog
        target={
          deletingFrame
            ? { kind: 'frame', name: deletingFrame.title }
            : deletingAsset
              ? { kind: 'asset', name: deletingAsset.title }
              : null
        }
        isPending={deleteFrame.isPending || deleteAsset.isPending}
        onCancel={() => {
          setDeletingFrame(null);
          setDeletingAsset(null);
        }}
        onConfirm={() => {
          if (deletingFrame) deleteFrame.mutate(deletingFrame.id);
          else if (deletingAsset) deleteAsset.mutate(deletingAsset.id);
        }}
      />
    </div>
  );
}

function ItemGrid<T>({
  isLoading,
  isError,
  emptyMessage,
  items,
  renderCard,
}: {
  isLoading: boolean;
  isError: boolean;
  emptyMessage: string;
  items: T[];
  renderCard: (item: T) => React.ReactNode;
}) {
  if (isLoading) {
    return (
      <div className="py-20 flex items-center justify-center text-gray-300">
        <Loader2 size={28} className="animate-spin" />
      </div>
    );
  }
  if (isError) {
    return (
      <div className="py-20 text-center text-gray-400 font-medium">
        목록을 불러오지 못했어요.
      </div>
    );
  }
  if (items.length === 0) {
    return (
      <div className="py-20 text-center text-gray-400 font-medium">
        {emptyMessage}
      </div>
    );
  }
  return <div className="p-4 grid grid-cols-2 gap-4">{items.map(renderCard)}</div>;
}

function FrameCard({
  frame,
  onEdit,
  onDelete,
}: {
  frame: FrameResponse;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="group relative aspect-[3/4] rounded-2xl overflow-hidden shadow-sm border border-gray-100 bg-gray-50">
      <img
        src={frame.imageUrl}
        alt={frame.title}
        className="w-full h-full object-cover"
        referrerPolicy="no-referrer"
      />
      <CardOverlay
        title={frame.title}
        visibility={frame.isPublic as PublicStatus}
        onEdit={onEdit}
        onDelete={onDelete}
      />
    </div>
  );
}

function AssetCard({
  asset,
  onEdit,
  onDelete,
}: {
  asset: AssetResponse;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="group relative aspect-square rounded-2xl overflow-hidden shadow-sm border border-gray-100 bg-gray-50 flex items-center justify-center p-6">
      <img
        src={asset.imageUrl}
        alt={asset.title}
        className="w-full h-full object-contain drop-shadow-sm"
        referrerPolicy="no-referrer"
      />
      <CardOverlay
        title={asset.title}
        visibility={asset.isPublic as PublicStatus}
        onEdit={onEdit}
        onDelete={onDelete}
      />
    </div>
  );
}

function CardOverlay({
  title,
  visibility,
  onEdit,
  onDelete,
}: {
  title: string;
  visibility: PublicStatus;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent flex flex-col justify-end p-4">
      <div className="flex items-center gap-1.5 mb-1">
        <VisibilityIcon visibility={visibility} className="text-white/70" />
        <span className="text-[10px] text-white/70 font-bold">
          {VISIBILITY_LABEL[visibility]}
        </span>
      </div>
      <h3 className="text-white font-bold truncate text-sm">{title}</h3>
      <div className="flex gap-2 mt-3">
        <Button
          onClick={onEdit}
          className="flex-1 bg-white/20 hover:bg-white/30 backdrop-blur-md text-white border-none h-8 text-xs font-bold rounded-lg"
        >
          수정
        </Button>
        <Button
          onClick={onDelete}
          className="w-8 bg-red-500/80 hover:bg-red-500 backdrop-blur-md text-white border-none h-8 p-0 flex items-center justify-center rounded-lg shrink-0"
        >
          <Trash2 size={14} />
        </Button>
      </div>
    </div>
  );
}

function VisibilityIcon({
  visibility,
  className,
}: {
  visibility: PublicStatus;
  className?: string;
}) {
  const size = 12;
  if (visibility === 'PUBLIC') return <Globe size={size} className={className} />;
  if (visibility === 'LINK_ONLY') return <LinkIcon size={size} className={className} />;
  return <Lock size={size} className={className} />;
}

const VISIBILITY_LABEL: Record<PublicStatus, string> = {
  PUBLIC: '공개',
  LINK_ONLY: '일부공개',
  PRIVATE: '비공개',
};

const FRAME_VISIBILITY_HINT: Record<PublicStatus, string> = {
  PUBLIC: '탐색 페이지에 노출되며 누구나 사용할 수 있습니다.',
  LINK_ONLY: '링크를 가진 사람만 사용할 수 있습니다.',
  PRIVATE: '나만 볼 수 있고 사용할 수 있습니다.',
};

const ASSET_VISIBILITY_HINT: Record<Exclude<PublicStatus, 'LINK_ONLY'>, string> = {
  PUBLIC: '스티커 선택 시 누구나 사용할 수 있습니다.',
  PRIVATE: '나만 볼 수 있고 사용할 수 있습니다.',
};

function FrameEditModal({
  frame,
  onClose,
}: {
  frame: FrameResponse | null;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const detailQuery = useQuery({
    queryKey: ['frame', 'detail', frame?.shareId],
    queryFn: () => framesApi.getByShareId(frame!.shareId),
    enabled: !!frame,
  });

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [visibility, setVisibility] = useState<PublicStatus>('PRIVATE');
  const [categoryIds, setCategoryIds] = useState<number[]>([]);

  useEffect(() => {
    const detail = detailQuery.data;
    if (!detail) return;
    setTitle(detail.title);
    setDescription(detail.description ?? '');
    setVisibility(detail.isPublic);
    setCategoryIds(
      detail.categories
        .map((name) => findFrameCategoryByName(name)?.id)
        .filter((id): id is number => typeof id === 'number'),
    );
  }, [detailQuery.data]);

  const updateMutation = useMutation({
    mutationFn: (id: number) =>
      framesApi.update(id, {
        title,
        description,
        isPublic: visibility,
        categoryIds,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: FRAME_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: ['frame', 'detail', frame?.shareId] });
      toast.success('프레임이 수정되었어요');
      onClose();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  return (
    <EditModalShell
      isOpen={!!frame}
      isLoadingDetail={detailQuery.isPending}
      isErrorDetail={detailQuery.isError}
      isSaving={updateMutation.isPending}
      title="프레임 수정"
      onClose={onClose}
      onSave={() => frame && updateMutation.mutate(frame.id)}
    >
      <NameField label="프레임 이름" value={title} onChange={setTitle} />
      <DescriptionField value={description} onChange={setDescription} />
      <CategoryChipField
        categories={FRAME_CATEGORIES}
        selectedIds={categoryIds}
        onToggle={(id) => setCategoryIds(toggleSelect(categoryIds, id, MAX_FRAME_CATEGORY_SELECT))}
        max={MAX_FRAME_CATEGORY_SELECT}
      />
      <VisibilityField
        options={['PUBLIC', 'LINK_ONLY', 'PRIVATE']}
        value={visibility}
        onChange={setVisibility}
        hintMap={FRAME_VISIBILITY_HINT}
      />
    </EditModalShell>
  );
}

function AssetEditModal({
  asset,
  onClose,
}: {
  asset: AssetResponse | null;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const detailQuery = useQuery({
    queryKey: ['asset', 'detail', asset?.id],
    queryFn: () => assetsApi.getById(asset!.id),
    enabled: !!asset,
  });

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [visibility, setVisibility] = useState<Exclude<PublicStatus, 'LINK_ONLY'>>('PRIVATE');
  const [categoryIds, setCategoryIds] = useState<number[]>([]);

  useEffect(() => {
    const detail = detailQuery.data;
    if (!detail) return;
    setTitle(detail.title);
    setDescription(detail.description ?? '');
    setVisibility(detail.isPublic === 'PUBLIC' ? 'PUBLIC' : 'PRIVATE');
    setCategoryIds(detail.categories.map((c) => c.id));
  }, [detailQuery.data]);

  const updateMutation = useMutation({
    mutationFn: (id: number) =>
      assetsApi.update(id, {
        title,
        description,
        isPublic: visibility,
        categoryIds,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ASSET_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: ['asset', 'detail', asset?.id] });
      toast.success(TERMS.ASSET.UPDATED);
      onClose();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  return (
    <EditModalShell
      isOpen={!!asset}
      isLoadingDetail={detailQuery.isPending}
      isErrorDetail={detailQuery.isError}
      isSaving={updateMutation.isPending}
      title={TERMS.ASSET.EDIT}
      onClose={onClose}
      onSave={() => asset && updateMutation.mutate(asset.id)}
    >
      <NameField label={TERMS.ASSET.TITLE} value={title} onChange={setTitle} />
      <DescriptionField value={description} onChange={setDescription} />
      <CategoryChipField
        categories={ASSET_CATEGORIES}
        selectedIds={categoryIds}
        onToggle={(id) => setCategoryIds(toggleSelect(categoryIds, id, MAX_ASSET_CATEGORY_SELECT))}
        max={MAX_ASSET_CATEGORY_SELECT}
      />
      <VisibilityField
        options={['PUBLIC', 'PRIVATE']}
        value={visibility}
        onChange={setVisibility as (v: PublicStatus) => void}
        hintMap={ASSET_VISIBILITY_HINT as Record<PublicStatus, string>}
      />
    </EditModalShell>
  );
}

// 최대 선택 개수에 따른 토글 로직
function toggleSelect(current: number[], id: number, max: number): number[] {
  if (current.includes(id)) return current.filter((x) => x !== id);
  if (max === 1) return [id];
  if (current.length >= max) return current;
  return [...current, id];
}

function EditModalShell({
  isOpen,
  isLoadingDetail,
  isErrorDetail,
  isSaving,
  title,
  onClose,
  onSave,
  children,
}: {
  isOpen: boolean;
  isLoadingDetail: boolean;
  isErrorDetail: boolean;
  isSaving: boolean;
  title: string;
  onClose: () => void;
  onSave: () => void;
  children: React.ReactNode;
}) {
  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div key="edit-modal" className="absolute inset-0 z-[60] pointer-events-none">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/40 backdrop-blur-sm pointer-events-auto"
          />
          <div className="absolute inset-0 z-[70] flex items-center justify-center p-4 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] pointer-events-none">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl shadow-2xl w-[calc(100%-2rem)] max-w-md pointer-events-auto flex flex-col overflow-hidden max-h-[80dvh]"
            >
              <header className="h-16 px-6 flex items-center justify-between border-b border-gray-100 shrink-0">
                <h2 className="text-lg font-bold text-raccoon-dark">{title}</h2>
                <button
                  onClick={onClose}
                  disabled={isSaving}
                  className="p-2 hover:bg-gray-100 rounded-full transition-colors text-gray-500 disabled:opacity-50"
                >
                  <X size={20} />
                </button>
              </header>

              <ScrollArea className="flex-1 px-6 py-4">
                {isLoadingDetail ? (
                  <div className="py-20 flex items-center justify-center text-gray-300">
                    <Loader2 size={28} className="animate-spin" />
                  </div>
                ) : isErrorDetail ? (
                  <div className="py-20 text-center text-gray-400 font-medium">
                    상세 정보를 불러오지 못했어요.
                  </div>
                ) : (
                  <div className="space-y-6 pb-6">{children}</div>
                )}
              </ScrollArea>

              <div className="p-6 border-t border-gray-100 shrink-0">
                <Button
                  onClick={onSave}
                  disabled={isLoadingDetail || isErrorDetail || isSaving}
                  className="w-full bg-[#1A1A1A] hover:bg-black text-white rounded-xl h-14 text-lg font-bold shadow-xl disabled:opacity-60"
                >
                  {isSaving ? <Loader2 size={20} className="animate-spin" /> : '저장하기'}
                </Button>
              </div>
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function NameField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="space-y-2">
      <label className="text-xs font-bold text-gray-400 uppercase tracking-wider">
        {label}
      </label>
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="bg-gray-50 border-none h-12 rounded-xl font-bold focus-visible:ring-[#FF7A00]"
      />
    </div>
  );
}

function DescriptionField({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="space-y-2">
      <label className="text-xs font-bold text-gray-400 uppercase tracking-wider">설명</label>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full bg-gray-50 border-none rounded-xl p-4 font-medium text-sm resize-none h-24 focus:ring-2 focus:ring-[#FF7A00] outline-none"
      />
    </div>
  );
}

function CategoryChipField({
  categories,
  selectedIds,
  onToggle,
  max,
}: {
  categories: readonly CategoryOption[];
  selectedIds: number[];
  onToggle: (id: number) => void;
  max: number;
}) {
  return (
    <div className="space-y-2">
      <label className="text-xs font-bold text-gray-400 uppercase tracking-wider">
        카테고리
        {max > 1 && (
          <span className="ml-2 text-gray-300 normal-case tracking-normal">
            최대 {max}개
          </span>
        )}
      </label>
      <div className="flex flex-wrap gap-2">
        {categories.map((c) => {
          const selected = selectedIds.includes(c.id);
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => onToggle(c.id)}
              className={cn(
                'px-3 py-1.5 rounded-full text-xs font-bold border transition-colors',
                selected
                  ? 'bg-[#FF7A00] border-[#FF7A00] text-white'
                  : 'bg-white border-gray-200 text-gray-500 hover:bg-gray-50',
              )}
            >
              {c.name}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function VisibilityField({
  options,
  value,
  onChange,
  hintMap,
}: {
  options: PublicStatus[];
  value: PublicStatus;
  onChange: (v: PublicStatus) => void;
  hintMap: Record<PublicStatus, string>;
}) {
  return (
    <div className="space-y-3">
      <label className="text-xs font-bold text-gray-400 uppercase tracking-wider">공개 설정</label>
      <div className={cn('grid gap-2', options.length === 3 ? 'grid-cols-3' : 'grid-cols-2')}>
        {options.map((opt) => (
          <button
            key={opt}
            type="button"
            onClick={() => onChange(opt)}
            className={cn(
              'py-3 rounded-xl font-bold text-xs transition-all flex flex-col items-center gap-2 border-2',
              value === opt
                ? 'border-[#FF7A00] bg-[#FF7A00]/5 text-[#FF7A00]'
                : 'border-gray-100 text-gray-400 hover:bg-gray-50',
            )}
          >
            <VisibilityIcon visibility={opt} />
            {VISIBILITY_LABEL[opt]}
          </button>
        ))}
      </div>
      <p className="text-xs text-gray-400 text-center mt-2">{hintMap[value]}</p>
    </div>
  );
}

function DeleteConfirmDialog({
  target,
  isPending,
  onCancel,
  onConfirm,
}: {
  target: { kind: 'frame' | 'asset'; name: string } | null;
  isPending: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <AnimatePresence>
      {target && (
        <div className="absolute inset-0 z-[100] flex items-center justify-center p-4 pointer-events-none">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={isPending ? undefined : onCancel}
            className="absolute inset-0 bg-black/40 backdrop-blur-sm pointer-events-auto"
          />
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.95, opacity: 0 }}
            className="bg-white rounded-2xl p-6 shadow-2xl w-full max-w-sm pointer-events-auto relative z-10"
          >
            <h3 className="text-lg font-bold text-[#1A1A1A] mb-2">
              {target.kind === 'frame' ? '프레임' : '스티커'} 삭제
            </h3>
            <p className="text-sm text-gray-500 mb-6">
              정말 삭제하시겠습니까?
              <br />이 작업은 되돌릴 수 없습니다.
            </p>
            <div className="flex gap-3">
              <Button
                onClick={onCancel}
                disabled={isPending}
                className="flex-1 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-xl h-12 border-none"
              >
                취소
              </Button>
              <Button
                onClick={onConfirm}
                disabled={isPending}
                className="flex-1 bg-red-500 hover:bg-red-600 text-white font-bold rounded-xl h-12 border-none disabled:opacity-60"
              >
                {isPending ? <Loader2 size={18} className="animate-spin" /> : '삭제하기'}
              </Button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

function EditSelectionModal({
  target,
  onClose,
  onEditInfo,
  onEditDesign,
}: {
  target: FrameResponse | null;
  onClose: () => void;
  onEditInfo: (frame: FrameResponse) => void;
  onEditDesign: (frame: FrameResponse) => void;
}) {
  return (
    <AnimatePresence>
      {target && (
        <div className="absolute inset-0 z-[100] flex items-center justify-center p-4 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] pointer-events-none">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/40 backdrop-blur-sm pointer-events-auto"
          />
          <motion.div
            variants={{
              initial: { opacity: 0, scale: 0.9 },
              animate: { 
                opacity: 1,
                scale: 1, 
                transition: { type: 'spring', damping: 25, stiffness: 300 } 
              },
              exit: { 
                opacity: 0,
                scale: 0.9, 
                transition: { duration: 0.15, ease: 'easeIn' } 
              }
            }}
            initial="initial"
            animate="animate"
            exit="exit"
            className="bg-white rounded-3xl p-6 shadow-2xl w-full max-w-[320px] pointer-events-auto relative z-10 space-y-4"
          >
            <div className="text-center space-y-1 mb-2">
              <h3 className="text-lg font-bold text-[#1A1A1A]">편집 모드 선택</h3>
              <p className="text-sm text-gray-500">어떤 내용을 수정하시겠습니까?</p>
            </div>
            
            <div className="grid gap-3">
              <button
                onClick={() => onEditDesign(target)}
                className="w-full flex flex-col items-start p-4 rounded-2xl bg-gray-50 hover:bg-gray-100 transition-colors border border-gray-100 text-left"
              >
                <span className="font-bold text-[#1A1A1A]">제작 수정</span>
                <span className="text-xs text-gray-400 mt-1">프레임의 디자인과 구성을 변경합니다.</span>
              </button>
              
              <button
                onClick={() => onEditInfo(target)}
                className="w-full flex flex-col items-start p-4 rounded-2xl bg-gray-50 hover:bg-gray-100 transition-colors border border-gray-100 text-left"
              >
                <span className="font-bold text-[#1A1A1A]">정보 수정</span>
                <span className="text-xs text-gray-400 mt-1">이름, 설명, 카테고리 등 정보를 변경합니다.</span>
              </button>
            </div>

            <Button
              onClick={onClose}
              variant="ghost"
              className="w-full text-gray-400 font-bold h-12"
            >
              취소
            </Button>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
