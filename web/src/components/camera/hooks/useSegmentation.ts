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
  const requestRef = useRef<number>();
  const isNukkiModeRef = useRef(isNukkiMode);

  // Sync ref with state
  useEffect(() => {
    isNukkiModeRef.current = isNukkiMode;
  }, [isNukkiMode]);

  useEffect(() => {
    if (isNukkiMode && !segmentationRef.current) {
      setIsModelLoading(true);
      const segmentation = new SelfieSegmentation({
        locateFile: (file) =>
          `https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation/${file}`,
      });
      segmentation.setOptions({ modelSelection: 0, selfieMode: false });
      
      // onResults is wrapped to clear loading state and set ready state internally,
      // and then call the provided onResults callback for drawing.
      segmentation.onResults((results) => {
        setIsModelLoading(false);
        setSegmentationReady(true);
        onResults(results);
      });
      
      segmentationRef.current = segmentation;
    }
  }, [isNukkiMode, onResults]);

  useEffect(() => {
    let isActive = true;

    const processVideo = async () => {
      if (!isActive) return;

      if (
        isNukkiModeRef.current &&
        segmentationRef.current &&
        sourceVideoRef.current &&
        sourceVideoRef.current.videoWidth > 0 &&
        sourceVideoRef.current.readyState >= 2
      ) {
        try {
          await segmentationRef.current.send({ image: sourceVideoRef.current });
        } catch (e) {
          console.warn("Segmentation send error:", e);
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
