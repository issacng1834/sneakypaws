'use client';

import React, { useEffect, useState } from 'react';

interface LottieOverlayProps {
  animationData: object;
  loop?: boolean;
  className?: string;
}

export const LottieOverlay: React.FC<LottieOverlayProps> = ({
  animationData,
  loop = false,
  className = '',
}) => {
  const [LottieComp, setLottieComp] = useState<React.ComponentType<{
    animationData: object;
    loop?: boolean;
    autoplay?: boolean;
    className?: string;
  }> | null>(null);

  useEffect(() => {
    let mounted = true;
    void import('lottie-react').then((mod) => {
      if (mounted) {
        type CompType = React.ComponentType<{
          animationData: object;
          loop?: boolean;
          autoplay?: boolean;
          className?: string;
        }>;
        const resolved = (mod as unknown as { default?: CompType }).default ?? (mod as unknown as CompType);
        setLottieComp(() => resolved);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  if (!LottieComp) return null;

  return <LottieComp animationData={animationData} loop={loop} autoplay className={className} />;
};
