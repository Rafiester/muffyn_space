<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, useTemplateRef, watch, type CSSProperties } from 'vue';

interface ElectricBorderProps {
  color?: string;
  speed?: number;
  chaos?: number;
  borderRadius?: number;
  className?: string;
  style?: CSSProperties;
}

const props = withDefaults(defineProps<ElectricBorderProps>(), {
  color: '#63B7B7',
  speed: 1,
  chaos: 0.12,
  borderRadius: 24,
});

function hexToRgba(hex: string, alpha: number = 1): string {
  if (!hex) return `rgba(99, 183, 183, ${alpha})`;
  let h = hex.trim().replace('#', '');
  if (h.length === 3) {
    h = h
      .split('')
      .map((c) => c + c)
      .join('');
  }
  if (!/^[0-9a-fA-F]{6}$/.test(h)) {
    return `rgba(99, 183, 183, ${alpha})`;
  }
  const int = parseInt(h, 16);
  const r = (int >> 16) & 255;
  const g = (int >> 8) & 255;
  const b = int & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

const canvasRef = useTemplateRef<HTMLCanvasElement>('canvasRef');
const containerRef = useTemplateRef<HTMLDivElement>('containerRef');

function random(x: number): number {
  return (Math.sin(x * 12.9898) * 43758.5453) % 1;
}

function noise2D(x: number, y: number): number {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const fx = x - i;
  const fy = y - j;

  const a = random(i + j * 57);
  const b = random(i + 1 + j * 57);
  const c = random(i + (j + 1) * 57);
  const d = random(i + 1 + (j + 1) * 57);

  const ux = fx * fx * (3.0 - 2.0 * fx);
  const uy = fy * fy * (3.0 - 2.0 * fy);

  return a * (1 - ux) * (1 - uy) + b * ux * (1 - uy) + c * (1 - ux) * uy + d * ux * uy;
}

function octavedNoise(
  x: number,
  octaves: number,
  lacunarity: number,
  gain: number,
  baseAmplitude: number,
  baseFrequency: number,
  time: number,
  seed: number,
  baseFlatness: number,
): number {
  let y = 0;
  let amplitude = baseAmplitude;
  let frequency = baseFrequency;

  for (let i = 0; i < octaves; i++) {
    let octaveAmplitude = amplitude;
    if (i === 0) {
      octaveAmplitude *= baseFlatness;
    }
    y += octaveAmplitude * noise2D(frequency * x + seed * 100, time * frequency * 0.3);
    frequency *= lacunarity;
    amplitude *= gain;
  }

  return y;
}

function getCornerPoint(
  centerX: number,
  centerY: number,
  radius: number,
  startAngle: number,
  arcLength: number,
  progress: number,
): { x: number; y: number } {
  const angle = startAngle + progress * arcLength;
  return {
    x: centerX + radius * Math.cos(angle),
    y: centerY + radius * Math.sin(angle),
  };
}

function getRoundedRectPoint(
  t: number,
  left: number,
  top: number,
  width: number,
  height: number,
  radius: number,
): { x: number; y: number } {
  const straightWidth = Math.max(0.001, width - 2 * radius);
  const straightHeight = Math.max(0.001, height - 2 * radius);
  const cornerArc = (Math.PI * radius) / 2;
  const totalPerimeter = 2 * straightWidth + 2 * straightHeight + 4 * cornerArc;
  const distance = t * totalPerimeter;

  let accumulated = 0;

  if (distance <= accumulated + straightWidth) {
    const progress = (distance - accumulated) / straightWidth;
    return { x: left + radius + progress * straightWidth, y: top };
  }
  accumulated += straightWidth;

  if (distance <= accumulated + cornerArc) {
    const progress = cornerArc > 0 ? (distance - accumulated) / cornerArc : 0;
    return getCornerPoint(left + width - radius, top + radius, radius, -Math.PI / 2, Math.PI / 2, progress);
  }
  accumulated += cornerArc;

  if (distance <= accumulated + straightHeight) {
    const progress = (distance - accumulated) / straightHeight;
    return { x: left + width, y: top + radius + progress * straightHeight };
  }
  accumulated += straightHeight;

  if (distance <= accumulated + cornerArc) {
    const progress = cornerArc > 0 ? (distance - accumulated) / cornerArc : 0;
    return getCornerPoint(left + width - radius, top + height - radius, radius, 0, Math.PI / 2, progress);
  }
  accumulated += cornerArc;

  if (distance <= accumulated + straightWidth) {
    const progress = (distance - accumulated) / straightWidth;
    return { x: left + width - radius - progress * straightWidth, y: top + height };
  }
  accumulated += straightWidth;

  if (distance <= accumulated + cornerArc) {
    const progress = cornerArc > 0 ? (distance - accumulated) / cornerArc : 0;
    return getCornerPoint(left + radius, top + height - radius, radius, Math.PI / 2, Math.PI / 2, progress);
  }
  accumulated += cornerArc;

  if (distance <= accumulated + straightHeight) {
    const progress = (distance - accumulated) / straightHeight;
    return { x: left, y: top + height - radius - progress * straightHeight };
  }
  accumulated += straightHeight;

  const progress = cornerArc > 0 ? (distance - accumulated) / cornerArc : 0;
  return getCornerPoint(left + radius, top + radius, radius, Math.PI, Math.PI / 2, progress);
}

function resolveBorderRadius(
  borderRadius: CSSProperties['borderRadius'] | number | undefined,
  maxRadius: number,
  width: number,
  height: number,
): number {
  if (typeof borderRadius === 'number') {
    return Math.min(borderRadius, maxRadius);
  }

  if (typeof borderRadius === 'string') {
    const parsed = Number.parseFloat(borderRadius);
    if (Number.isFinite(parsed)) {
      if (borderRadius.includes('%')) {
        return Math.min(maxRadius, (parsed / 100) * Math.min(width, height));
      }

      return Math.min(parsed, maxRadius);
    }
  }

  return Math.min(props.borderRadius, maxRadius);
}

let cleanup: (() => void) | null = null;

function setupCanvas() {
  if (typeof window === 'undefined') return;
  const canvas = canvasRef.value;
  const container = containerRef.value;
  if (!canvas || !container) return;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const octaves = 6;
  const lacunarity = 1.6;
  const gain = 0.7;
  const amplitude = props.chaos;
  const frequency = 10;
  const baseFlatness = 0;
  const displacement = 60;
  const borderOffset = 60;
  const minFrameIntervalMs = 33; // ~30fps smooth electric jitter

  let rafId: number | null = null;
  let elapsedTime = 0;
  let lastFrameTime = 0;
  let isInViewport = true;
  let isPageVisible = !document.hidden;
  let prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let lastDpr = Math.min(window.devicePixelRatio || 1, 1.5);

  const updateSize = () => {
    const rect = container.getBoundingClientRect();
    const width = Math.max(borderOffset * 2 + 2, rect.width + borderOffset * 2);
    const height = Math.max(borderOffset * 2 + 2, rect.height + borderOffset * 2);

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    return { width, height, dpr };
  };

  let { width, height } = updateSize();

  const renderFrame = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    if (dpr !== lastDpr) {
      lastDpr = dpr;
      const resized = updateSize();
      width = resized.width;
      height = resized.height;
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.scale(dpr, dpr);

    ctx.strokeStyle = props.color;
    ctx.lineWidth = 1;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const borderWidth = width - 2 * borderOffset;
    const borderHeight = height - 2 * borderOffset;
    if (borderWidth <= 0 || borderHeight <= 0) return;

    const maxRadius = Math.min(borderWidth, borderHeight) / 2;
    const radius = resolveBorderRadius(
      props.style?.borderRadius ?? props.borderRadius,
      maxRadius,
      borderWidth,
      borderHeight,
    );

    const approximatePerimeter = 2 * (borderWidth + borderHeight) + 2 * Math.PI * radius;
    const sampleCount = Math.max(48, Math.floor(approximatePerimeter / 3));

    ctx.beginPath();

    for (let i = 0; i <= sampleCount; i++) {
      const progress = i / sampleCount;
      const point = getRoundedRectPoint(
        progress,
        borderOffset,
        borderOffset,
        borderWidth,
        borderHeight,
        radius,
      );

      const xNoise = octavedNoise(
        progress * 8,
        octaves,
        lacunarity,
        gain,
        amplitude,
        frequency,
        elapsedTime,
        0,
        baseFlatness,
      );
      const yNoise = octavedNoise(
        progress * 8,
        octaves,
        lacunarity,
        gain,
        amplitude,
        frequency,
        elapsedTime,
        1,
        baseFlatness,
      );

      const displacedX = point.x + xNoise * displacement;
      const displacedY = point.y + yNoise * displacement;

      if (i === 0) {
        ctx.moveTo(displacedX, displacedY);
      } else {
        ctx.lineTo(displacedX, displacedY);
      }
    }

    ctx.closePath();
    ctx.stroke();
  };

  const stopLoop = () => {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  };

  const tick = (currentTime: number) => {
    if (!isInViewport || !isPageVisible || prefersReducedMotion) {
      rafId = null;
      return;
    }

    if (lastFrameTime === 0) {
      lastFrameTime = currentTime;
    }

    const deltaMs = currentTime - lastFrameTime;
    if (deltaMs >= minFrameIntervalMs) {
      // Clamp delta to prevent jumps after tab resume
      elapsedTime += Math.min(deltaMs, 100) / 1000 * props.speed;
      lastFrameTime = currentTime;
      renderFrame();
    }

    rafId = requestAnimationFrame(tick);
  };

  const startOrSyncLoop = () => {
    if (prefersReducedMotion) {
      stopLoop();
      renderFrame();
      return;
    }
    if (isInViewport && isPageVisible) {
      if (rafId === null) {
        lastFrameTime = 0;
        rafId = requestAnimationFrame(tick);
      }
    } else {
      stopLoop();
    }
  };

  const handleVisibilityChange = () => {
    isPageVisible = !document.hidden;
    startOrSyncLoop();
  };
  document.addEventListener('visibilitychange', handleVisibilityChange);

  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const handleMotionChange = (e: MediaQueryListEvent) => {
    prefersReducedMotion = e.matches;
    startOrSyncLoop();
  };
  motionQuery.addEventListener?.('change', handleMotionChange);

  let intersectionObserver: IntersectionObserver | null = null;
  if ('IntersectionObserver' in window) {
    intersectionObserver = new IntersectionObserver(
      (entries) => {
        isInViewport = entries.some((entry) => entry.isIntersecting);
        startOrSyncLoop();
      },
      { rootMargin: '80px' },
    );
    intersectionObserver.observe(container);
  }

  const resizeObserver = new ResizeObserver(() => {
    const newSize = updateSize();
    width = newSize.width;
    height = newSize.height;
    renderFrame();
  });
  resizeObserver.observe(container);

  renderFrame();
  startOrSyncLoop();

  cleanup = () => {
    stopLoop();
    resizeObserver.disconnect();
    intersectionObserver?.disconnect();
    document.removeEventListener('visibilitychange', handleVisibilityChange);
    motionQuery.removeEventListener?.('change', handleMotionChange);
  };
}

watch(
  () => [
    props.color,
    props.speed,
    props.chaos,
    props.borderRadius,
    props.style?.borderRadius,
  ],
  () => {
    cleanup?.();
    setupCanvas();
  },
);

onMounted(() => {
  setupCanvas();
});

onBeforeUnmount(() => {
  cleanup?.();
  cleanup = null;
});

const wrapperStyle = computed<CSSProperties>(() => ({
  '--electric-border-color': props.color,
  borderRadius: `${props.borderRadius}px`,
  ...props.style,
}));
</script>

<template>
  <div ref="containerRef" :class="['relative overflow-visible isolate', className]" :style="wrapperStyle">
    <div class="top-1/2 left-1/2 z-10 absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none">
      <canvas ref="canvasRef" class="block" />
    </div>

    <div class="z-[5] absolute inset-0 rounded-[inherit] pointer-events-none">
      <div
        class="absolute inset-0 rounded-[inherit] pointer-events-none"
        :style="{
          border: `2px solid ${hexToRgba(color, 0.6)}`,
          filter: 'blur(1px)'
        }"
      />
      <div
        class="absolute inset-0 rounded-[inherit] pointer-events-none"
        :style="{
          border: `2px solid ${color}`,
          filter: 'blur(4px)'
        }"
      />
      <div
        class="-z-[1] absolute inset-0 opacity-30 rounded-[inherit] scale-110 pointer-events-none"
        :style="{
          filter: 'blur(32px)',
          background: `linear-gradient(-30deg, ${color}, transparent, ${color})`
        }"
      />
    </div>

    <div class="z-[1] relative rounded-[inherit]">
      <slot />
    </div>
  </div>
</template>
