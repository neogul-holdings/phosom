// 카메라 슬롯 내부에 렌더되는 웹캠 컴포넌트.
// 촬영 버튼은 툴바에 있으므로 이 컴포넌트는 영상 표시 + 파일 대안만 담당한다.
// forwardRef + useImperativeHandle 로 외부에서 capture() 호출 가능.

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type ChangeEvent,
} from 'react';

type Props = {
  /** EditorCanvas 의 totalScale (캔버스→화면 비율) — UI 역보정에 사용 */
  totalScale: number;
  onFill: (blob: Blob) => void;
  onReady?: (ready: boolean) => void;
};

export type WebcamSlotHandle = {
  capture: () => void;
};

export const WebcamSlot = forwardRef<WebcamSlotHandle, Props>(function WebcamSlot(
  { totalScale, onFill, onReady },
  ref,
) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 최신 onFill 을 항상 가리키는 ref — useImperativeHandle 클로저 stale 방지
  const onFillRef = useRef(onFill);
  onFillRef.current = onFill;

  useEffect(() => {
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'user' }, audio: false })
      .then((s) => {
        streamRef.current = s;
        if (videoRef.current) videoRef.current.srcObject = s;
      })
      .catch((e: Error) => {
        setError(e.message);
        onReady?.(false);
      });
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, []);

  const handleCanPlay = () => {
    setReady(true);
    onReady?.(true);
  };

  useImperativeHandle(
    ref,
    () => ({
      capture: () => {
        const video = videoRef.current;
        if (!video?.videoWidth) return;
        const c = document.createElement('canvas');
        c.width = video.videoWidth;
        c.height = video.videoHeight;
        const ctx = c.getContext('2d')!;
        // 전면 카메라 좌우 반전
        ctx.translate(c.width, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(video, 0, 0);
        c.toBlob(
          (blob) => { if (blob) onFillRef.current(blob); },
          'image/jpeg',
          0.92,
        );
      },
    }),
    [],
  );

  const onFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) onFill(f);
    e.target.value = '';
  };

  // 파일 버튼은 항상 일정한 화면 크기로 보이도록 역보정
  const uiScale = totalScale > 0 ? Math.min(1 / totalScale, 5) : 1;

  if (error) {
    return (
      <div className="webcam-slot webcam-slot-error">
        <div
          className="webcam-slot-fallback"
          style={{ transform: `scale(${uiScale})`, transformOrigin: 'center center' }}
        >
          <p>카메라를 사용할 수 없습니다</p>
          <button onClick={() => fileRef.current?.click()}>📁 파일 선택</button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          style={{ display: 'none' }}
          onChange={onFileChange}
        />
      </div>
    );
  }

  return (
    <div className="webcam-slot">
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        onCanPlay={handleCanPlay}
        className="webcam-slot-video"
      />

      {!ready && (
        <div
          className="webcam-slot-loading"
          style={{ transform: `scale(${uiScale})`, transformOrigin: 'center center' }}
        >
          카메라 준비 중…
        </div>
      )}

      {/* 파일 선택 대안 버튼 (우하단 고정) */}
      <div
        className="webcam-slot-corner"
        style={{ transform: `scale(${uiScale})`, transformOrigin: 'bottom right' }}
      >
        <button
          className="webcam-corner-file-btn"
          onClick={(e) => { e.stopPropagation(); fileRef.current?.click(); }}
          title="파일에서 선택"
        >
          📁
        </button>
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={onFileChange}
      />
    </div>
  );
});
