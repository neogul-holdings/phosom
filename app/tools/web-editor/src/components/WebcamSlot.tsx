// 카메라 슬롯 내부에 직접 렌더되는 웹캠 컴포넌트.
// 캔버스 zoom/scale에 관계없이 컨트롤이 항상 일정한 화면 크기로 보이도록
// uiScale = 1/totalScale 로 역보정한다.

import { useEffect, useRef, useState, type ChangeEvent } from 'react';

type Props = {
  /** EditorCanvas 의 totalScale (캔버스→화면 비율) */
  totalScale: number;
  onFill: (blob: Blob) => void;
  onCancel: () => void;
};

export function WebcamSlot({ totalScale, onFill, onCancel }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [capturing, setCapturing] = useState(false);

  useEffect(() => {
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'user' }, audio: false })
      .then((s) => {
        streamRef.current = s;
        if (videoRef.current) videoRef.current.srcObject = s;
      })
      .catch((e: Error) => setError(e.message));
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, []);

  const capture = () => {
    const video = videoRef.current;
    if (!video?.videoWidth) return;
    setCapturing(true);
    const c = document.createElement('canvas');
    c.width = video.videoWidth;
    c.height = video.videoHeight;
    const ctx = c.getContext('2d')!;
    // 전면 카메라 좌우 반전
    ctx.translate(c.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0);
    c.toBlob(
      (blob) => {
        setCapturing(false);
        if (blob) onFill(blob);
      },
      'image/jpeg',
      0.92,
    );
  };

  const onFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) onFill(f);
    e.target.value = '';
  };

  // 컨트롤이 항상 동일한 화면 px 크기로 보이도록 캔버스 스케일을 역보정.
  // 최대 5배로 클램프해 극단적 zoom-out 에서 슬롯을 덮지 않도록 함.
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
          <button onClick={onCancel}>✕ 취소</button>
        </div>
        <input ref={fileRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={onFileChange} />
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
        onCanPlay={() => setReady(true)}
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

      {/* 항상 렌더, ready 전엔 dim 처리 */}
      <div
        className={`webcam-slot-controls${ready ? '' : ' webcam-slot-controls-hidden'}`}
        style={{ transform: `scale(${uiScale})`, transformOrigin: 'bottom center' }}
      >
        <button
          className="webcam-btn webcam-btn-file"
          onClick={() => fileRef.current?.click()}
          title="파일에서 선택"
        >
          📁
        </button>
        <button
          className="webcam-btn webcam-btn-capture"
          onClick={capture}
          disabled={!ready || capturing}
          title="촬영"
        >
          {capturing ? '…' : ''}
        </button>
        <button
          className="webcam-btn webcam-btn-cancel"
          onClick={onCancel}
          title="취소"
        >
          ✕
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
}
