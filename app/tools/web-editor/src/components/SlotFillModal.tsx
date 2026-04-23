import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';

type Props = {
  slotNumber: number; // 1-indexed (표시용)
  onFill: (blob: Blob) => void;
  onClose: () => void;
};

export function SlotFillModal({ slotNumber, onFill, onClose }: Props) {
  const [tab, setTab] = useState<'upload' | 'webcam'>('upload');
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [camError, setCamError] = useState<string | null>(null);
  const [capturing, setCapturing] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopStream = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setStream(null);
  }, []);

  // 웹캠 탭 전환 시 스트림 시작/정리
  useEffect(() => {
    if (tab !== 'webcam') {
      stopStream();
      return;
    }
    setCamError(null);
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'user' }, audio: false })
      .then((s) => {
        streamRef.current = s;
        setStream(s);
      })
      .catch((e: Error) => {
        setCamError('카메라에 접근할 수 없습니다. ' + e.message);
      });
    return () => stopStream();
  }, [tab, stopStream]);

  // 스트림이 준비되면 video element에 연결
  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  const handleClose = () => {
    stopStream();
    onClose();
  };

  const onCapture = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    setCapturing(true);
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d')!;
    // 전면 카메라이므로 좌우 반전
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0);
    canvas.toBlob(
      (blob) => {
        setCapturing(false);
        if (blob) {
          onFill(blob);
          stopStream();
          onClose();
        }
      },
      'image/jpeg',
      0.92,
    );
  };

  const onFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    onFill(f);
    onClose();
    e.target.value = '';
  };

  return (
    <div className="dialog-overlay" onPointerDown={handleClose}>
      <div className="dialog slot-fill-dialog" onPointerDown={(e) => e.stopPropagation()}>
        <h3>사진 슬롯 {slotNumber} 채우기</h3>

        <div className="slot-fill-tabs">
          <button
            className={tab === 'upload' ? 'active' : ''}
            onClick={() => setTab('upload')}
          >
            📁 파일 선택
          </button>
          <button
            className={tab === 'webcam' ? 'active' : ''}
            onClick={() => setTab('webcam')}
          >
            📷 웹캠 촬영
          </button>
        </div>

        {tab === 'upload' && (
          <div className="slot-fill-body">
            <p className="slot-fill-desc">이미지 파일을 선택하면 슬롯에 채워집니다.</p>
            <button className="slot-fill-pick-btn" onClick={() => fileRef.current?.click()}>
              사진 선택하기
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              style={{ display: 'none' }}
              onChange={onFileChange}
            />
          </div>
        )}

        {tab === 'webcam' && (
          <div className="slot-fill-body">
            {camError ? (
              <p className="slot-fill-error">{camError}</p>
            ) : (
              <>
                <div className="slot-fill-video-wrap">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="slot-fill-video"
                  />
                </div>
                <button
                  className="slot-fill-capture-btn"
                  onClick={onCapture}
                  disabled={!stream || capturing}
                >
                  {capturing ? '처리 중…' : '📸 촬영하기'}
                </button>
              </>
            )}
          </div>
        )}

        <div className="dialog-actions">
          <button onClick={handleClose}>닫기</button>
        </div>
      </div>
    </div>
  );
}
