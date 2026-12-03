import { useCallback, useState } from 'react';
import type { LayoutChangeEvent } from 'react-native';

/**
 * Enables ScrollView scrolling only when content height exceeds its viewport.
 * Keeps horizontal swipes/drags (ElasticSlide, eye-tracking responders) unhindered on standard phones
 * while guaranteeing zero clipping on compact screens, large system text sizes, or open keyboards.
 */
export function useOverflowScroll() {
  const [viewportH, setViewportH] = useState(0);
  const [contentH, setContentH] = useState(0);

  const onLayout = useCallback((e: LayoutChangeEvent) => {
    const h = e.nativeEvent.layout.height;
    setViewportH((prev) => (Math.abs(prev - h) < 1 ? prev : h));
  }, []);

  const onContentSizeChange = useCallback((_w: number, h: number) => {
    setContentH((prev) => (Math.abs(prev - h) < 1 ? prev : h));
  }, []);

  return {
    scrollEnabled: viewportH > 0 && contentH > viewportH + 1,
    onLayout,
    onContentSizeChange,
  };
}
