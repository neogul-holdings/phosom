import { useState, useRef, useEffect, useCallback } from "react";
import { SelfieSegmentation, Results } from "@mediapipe/selfie_segmentation";

interface UseSegmentationProps {
  isNukkiMode: boolean;
  sourceVideoRef: React.RefObject<HTMLVideoElement>;
  onResults: (results?: Results) => void;
}

export function useSegmentation({
  isNukkiMode,
  sourceVideoRef,
  onResults,
}: UseSegmentationProps) {
  const [isModelLoading, setIsModelLoading] = useState(false);
  const [segmentationReady, setSegmentationReady] = useState(false);
  
  const segmentationRef = useRef<SelfieSegmentation | null>(null);
  const onResultsRef = useRef(onResults);
  const requestRef = useRef<number>();
  const isNukkiModeRef = useRef(isNukkiMode);
  const isProcessingRef = useRef(false);

  // Sync ref with state
  useEffect(() => {
    isNukkiModeRef.current = isNukkiMode;
    onResultsRef.current = onResults;
  }, [isNukkiMode, onResults]);

  useEffect(() => {
    if (isNukkiMode && !segmentationRef.current) {
      setIsModelLoading(true);
      const segmentation = new SelfieSegmentation({
        locateFile: (file) =>
          `https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation@0.1.1675465747/${file}`,
      });
      segmentation.setOptions({ modelSelection: 1, selfieMode: false });
      
      // onResults is wrapped to clear loading state and set ready state internally,
      // and then call the provided onResults callback for drawing.
      segmentation.onResults((results) => {
        setIsModelLoading(false);
        setSegmentationReady(true);
        onResultsRef.current(results);
        isProcessingRef.current = false; // 이전 프레임 처리 완료, 다음 프레임 허용
      });
      
      segmentationRef.current = segmentation;
    }
  }, [isNukkiMode]);

  useEffect(() => {
    let isActive = true;

    const processVideo = async () => {
      if (!isActive) return;

      if (isProcessingRef.current) {
        // 이전 프레임이 아직 처리 중이면 다음 프레임 요청만 예약하고 넘김
        requestRef.current = requestAnimationFrame(processVideo);
        return;
      }

      if (
        isNukkiModeRef.current &&
        segmentationRef.current &&
        sourceVideoRef.current &&
        sourceVideoRef.current.videoWidth > 0 &&
        sourceVideoRef.current.readyState >= 2
      ) {
        try {
          isProcessingRef.current = true; // 처리 중 플래그 활성화
          
          // 혹시라도 AI 모델 내부에서 콜백이 누락되어 영원히 멈추는 것을 방지하는 안전장치
          const fallbackTimeout = setTimeout(() => {
            isProcessingRef.current = false;
          }, 300);

          await segmentationRef.current.send({ image: sourceVideoRef.current });
          clearTimeout(fallbackTimeout);
        } catch (e) {
          console.warn("Segmentation send error:", e);
          isProcessingRef.current = false; // 에러 시 락 해제
        }
      } else if (
        sourceVideoRef.current &&
        sourceVideoRef.current.videoWidth > 0 &&
        sourceVideoRef.current.readyState >= 2
      ) {
        onResults();
      }

      if (isActive) {
        requestRef.current = requestAnimationFrame(processVideo);
      }
    };

    requestRef.current = requestAnimationFrame(processVideo);

    return () => {
      isActive = false;
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [onResults, sourceVideoRef]);

  // Cleanup segmentation instance on unmount
  useEffect(() => {
    return () => {
      if (segmentationRef.current) {
        segmentationRef.current.close();
      }
    };
  }, []);

  return {
    isModelLoading,
    segmentationReady,
  };
}
