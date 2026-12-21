'use client';

import React, { useEffect, useState } from 'react';

interface LottieOverlayProps {
  animationData: object;
  loop?: boolean;
  className?: string;
}

type LottieV3Component = React.ComponentType<{
  src: unknown;
  loop?: boolean;
  autoplay?: boolean;
  className?: string;
}>;

class LottieErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

export const LottieOverlay: React.FC<LottieOverlayProps> = ({
  animationData,
  loop = false,
  className = '',
}) => {
  const [LottieComp, setLottieComp] = useState<LottieV3Component | null>(null);

  useEffect(() => {
    let mounted = true;
    void import('lottie-react').then((mod) => {
      if (!mounted) return;
      const candidate =
        (mod as unknown as { Lottie?: LottieV3Component; default?: LottieV3Component }).Lottie ??
        (mod as unknown as { default?: LottieV3Component }).default;
      if (candidate && (typeof candidate === 'function' || typeof candidate === 'object')) {
        setLottieComp(() => candidate);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  if (!LottieComp) return null;

  return (
    <LottieErrorBoundary>
      <LottieComp src={animationData} loop={loop} autoplay className={className} />
    </LottieErrorBoundary>
  );
};
