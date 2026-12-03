import { useEffect, useRef } from 'react';
import type { KeyboardEvent, MouseEvent, PointerEvent } from 'react';

type ParticleTextProps = {
  text: string;
  particleSize?: number;
  density?: number;
  color?: string;
  highlightColor?: string;
  highlightMode?: 'motion' | 'always' | 'none';
  shape?: 'circle' | 'square';
  intro?: 'gather' | 'none';
  scatter?: number;
  gatherDuration?: number;
  stagger?: number;
  clickBurst?: boolean;
  burstStrength?: number;
  pointerRepel?: number;
  repelRadius?: number;
  idleDrift?: number;
  trigger?: 'hover' | 'mount';
  fontSize?: string;
  fontWeight?: number;
  fontFamily?: string;
  glow?: boolean;
};

type Particle = {
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  delay: number;
  phase: number;
  velocityX: number;
  velocityY: number;
};

export default function ParticleText({
  text,
  particleSize = 2,
  density = 4,
  color = 'currentColor',
  highlightColor = '#ff5a36',
  highlightMode = 'motion',
  shape = 'circle',
  intro = 'gather',
  scatter = 80,
  gatherDuration = 1300,
  stagger = 280,
  clickBurst = true,
  burstStrength = 1,
  pointerRepel = 32,
  repelRadius = 112,
  idleDrift = 0.35,
  trigger = 'hover',
  fontSize = 'inherit',
  fontWeight = 560,
  fontFamily = 'inherit',
  glow = true,
}: ParticleTextProps) {
  const host = useRef<HTMLSpanElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const pointer = useRef({ x: -1_000, y: -1_000, active: false });
  const triggerRef = useRef(trigger);
  const stagePadding = Math.min(96, scatter);

  useEffect(() => {
    const root = host.current;
    const surface = canvas.current;
    const context = surface?.getContext('2d', { alpha: true });
    if (!root || !surface) return;
    if (!context) {
      root.dataset.particleFallback = 'true';
      return;
    }
    root.dataset.particleFallback = 'false';

    let frame = 0;
    let isVisible = false;
    let disposed = false;
    let particles: Particle[] = [];
    let width = 0;
    let height = 0;
    let pixelRatio = 1;
    let animationStartedAt = performance.now();
    let animationDuration = intro === 'gather' ? Math.max(1, gatherDuration) : 0;
    let lastPointerX = 0;
    let lastPointerY = 0;
    let motionEnergy = 0;
    const reducedMotion =
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    const draw = (now: number) => {
      if (disposed || !isVisible) return;
      frame = 0;
      context.clearRect(0, 0, width, height);
      const baseColor = color === 'currentColor' ? getComputedStyle(root).color : color;
      const motion = Math.min(
        1,
        Math.hypot(pointer.current.x - lastPointerX, pointer.current.y - lastPointerY) /
          24,
      );
      lastPointerX = pointer.current.x;
      lastPointerY = pointer.current.y;
      motionEnergy = Math.max(motion, motionEnergy * 0.94);

      for (const particle of particles) {
        const introProgress = animationDuration
          ? Math.min(
              1,
              Math.max(
                0,
                (now - animationStartedAt - particle.delay) / animationDuration,
              ),
            )
          : 1;
        const ease = 1 - (1 - introProgress) ** 3;
        const driftX = reducedMotion
          ? 0
          : Math.sin(now / 1100 + particle.phase) * idleDrift;
        const driftY = reducedMotion
          ? 0
          : Math.cos(now / 1300 + particle.phase) * idleDrift;
        const targetX = particle.targetX + driftX;
        const targetY = particle.targetY + driftY;
        let x = particle.x + (targetX - particle.x) * Math.max(0.045, ease * 0.14);
        let y = particle.y + (targetY - particle.y) * Math.max(0.045, ease * 0.14);
        let highlight = highlightMode === 'always' ? 1 : 0;

        if (pointer.current.active && pointerRepel > 0 && repelRadius > 0) {
          const dx = x - pointer.current.x;
          const dy = y - pointer.current.y;
          const distance = Math.hypot(dx, dy);
          if (distance > 0 && distance < repelRadius) {
            const force = ((repelRadius - distance) / repelRadius) * pointerRepel;
            x += (dx / distance) * force;
            y += (dy / distance) * force;
          }
        }

        if (motionEnergy > 0.01 && highlightMode === 'motion') {
          const distance = Math.hypot(x - pointer.current.x, y - pointer.current.y);
          highlight = pointer.current.active
            ? Math.max(0, 1 - distance / (repelRadius * 1.5))
            : motionEnergy * 0.32;
          context.globalAlpha = 0.7 + highlight * 0.3;
          context.fillStyle = highlight > 0.08 ? highlightColor : baseColor;
        } else {
          context.globalAlpha = 1;
          context.fillStyle = highlightMode === 'always' ? highlightColor : baseColor;
        }
        context.shadowColor = highlight > 0.08 ? highlightColor : baseColor;
        context.shadowBlur = glow ? 1.5 + highlight * 8 : 0;

        x += particle.velocityX;
        y += particle.velocityY;
        particle.velocityX *= 0.91;
        particle.velocityY *= 0.91;
        if (Math.abs(particle.velocityX) + Math.abs(particle.velocityY) < 0.04) {
          particle.velocityX = 0;
          particle.velocityY = 0;
        }
        particle.x = x;
        particle.y = y;
        if (shape === 'circle') {
          context.beginPath();
          context.arc(x, y, particleSize / 2, 0, Math.PI * 2);
          context.fill();
        } else {
          context.fillRect(
            x - particleSize / 2,
            y - particleSize / 2,
            particleSize,
            particleSize,
          );
        }
      }
      context.globalAlpha = 1;
      context.shadowBlur = 0;

      if (
        !reducedMotion &&
        (idleDrift > 0 ||
          pointer.current.active ||
          now - animationStartedAt < animationDuration + stagger ||
          particles.some(
            (particle) =>
              Math.abs(particle.velocityX) + Math.abs(particle.velocityY) > 0.04,
          ))
      ) {
        frame = requestAnimationFrame(draw);
      }
    };

    const triggerHover = () => {
      if (triggerRef.current !== 'hover') return;
      const now = performance.now();
      animationStartedAt = now;
      animationDuration = Math.min(520, Math.max(240, gatherDuration * 0.36));
      const origin = pointer.current;
      for (const particle of particles) {
        const dx = particle.targetX - origin.x;
        const dy = particle.targetY - origin.y;
        const distance = Math.max(1, Math.hypot(dx, dy));
        const nudge = Math.random() * Math.min(12, scatter * 0.08);
        particle.x += (dx / distance) * nudge;
        particle.y += (dy / distance) * nudge;
      }
      if (isVisible && !frame) frame = requestAnimationFrame(draw);
    };

    const triggerBurst = (event: Event) => {
      const detail = (event as CustomEvent<{ x: number; y: number; strength: number }>)
        .detail;
      for (const particle of particles) {
        const dx = particle.targetX - detail.x;
        const dy = particle.targetY - detail.y;
        const distance = Math.max(1, Math.hypot(dx, dy));
        const falloff = Math.max(0.2, 1 - distance / Math.max(width, height));
        const impulse = 11 * detail.strength * falloff;
        particle.velocityX += (dx / distance) * impulse;
        particle.velocityY += (dy / distance) * impulse;
      }
      if (isVisible && !frame) frame = requestAnimationFrame(draw);
    };

    const rebuild = () => {
      const bounds = root.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      width = bounds.width + stagePadding * 2;
      height = bounds.height + stagePadding * 2;
      pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
      surface.width = Math.ceil(width * pixelRatio);
      surface.height = Math.ceil(height * pixelRatio);
      surface.style.left = `-${stagePadding}px`;
      surface.style.top = `-${stagePadding}px`;
      surface.style.width = `${width}px`;
      surface.style.height = `${height}px`;
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

      const style = getComputedStyle(root);
      const measure = document.createElement('canvas');
      measure.width = Math.ceil(width);
      measure.height = Math.ceil(height);
      const measureContext = measure.getContext('2d');
      if (!measureContext) return;
      measureContext.font = `${style.fontStyle} ${fontWeight} ${style.fontSize} ${fontFamily === 'inherit' ? style.fontFamily : fontFamily}`;
      measureContext.textAlign = 'center';
      measureContext.textBaseline = 'middle';
      measureContext.fillStyle = '#fff';
      measureContext.fillText(text, width / 2, height / 2);
      const image = measureContext.getImageData(
        0,
        0,
        Math.ceil(width),
        Math.ceil(height),
      );
      const spacing = Math.max(
        particleSize * 2 + 1,
        density + particleSize + 1,
        Math.sqrt((width * height) / 3_400),
      );
      const next: Particle[] = [];
      for (let y = 0; y < height; y += spacing) {
        for (let x = 0; x < width; x += spacing) {
          const alpha = image.data[(Math.floor(y) * image.width + Math.floor(x)) * 4 + 3];
          if (alpha < 100) continue;
          const targetX = x + spacing / 2;
          const targetY = y + spacing / 2;
          const angle = Math.random() * Math.PI * 2;
          const distance =
            reducedMotion || intro !== 'gather' ? 0 : Math.random() * scatter;
          next.push({
            x: targetX + Math.cos(angle) * distance,
            y: targetY + Math.sin(angle) * distance,
            targetX,
            targetY,
            delay: reducedMotion ? 0 : Math.random() * stagger,
            phase: Math.random() * Math.PI * 2,
            velocityX: 0,
            velocityY: 0,
          });
        }
      }
      particles = next;
      animationStartedAt = performance.now();
      if (isVisible && !frame) frame = requestAnimationFrame(draw);
    };

    const updateVisibility = (visible: boolean) => {
      isVisible = visible;
      if (!isVisible && frame) {
        cancelAnimationFrame(frame);
        frame = 0;
      } else if (isVisible && particles.length && !frame) {
        frame = requestAnimationFrame(draw);
      }
    };
    const observer =
      typeof IntersectionObserver === 'undefined'
        ? null
        : new IntersectionObserver(([entry]) => updateVisibility(entry.isIntersecting), {
            threshold: 0.01,
          });
    if (observer) observer.observe(root);
    else updateVisibility(true);
    surface.addEventListener('particle-hover-trigger', triggerHover);
    surface.addEventListener('particle-click-burst', triggerBurst);
    const resizeObserver =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(rebuild);
    if (resizeObserver) resizeObserver.observe(root);
    else window.addEventListener('resize', rebuild);
    void document.fonts?.ready.then(rebuild);
    rebuild();

    return () => {
      disposed = true;
      observer?.disconnect();
      resizeObserver?.disconnect();
      if (!resizeObserver) window.removeEventListener('resize', rebuild);
      surface.removeEventListener('particle-hover-trigger', triggerHover);
      surface.removeEventListener('particle-click-burst', triggerBurst);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [
    color,
    density,
    fontFamily,
    fontWeight,
    gatherDuration,
    glow,
    highlightColor,
    highlightMode,
    idleDrift,
    intro,
    particleSize,
    pointerRepel,
    repelRadius,
    scatter,
    shape,
    stagger,
    text,
  ]);

  triggerRef.current = trigger;

  const onPointerMove = (event: PointerEvent<HTMLSpanElement>) => {
    if (event.pointerType !== 'mouse') return;
    const bounds = event.currentTarget.getBoundingClientRect();
    pointer.current = {
      x: event.clientX - bounds.left + stagePadding,
      y: event.clientY - bounds.top + stagePadding,
      active: true,
    };
  };

  const onPointerEnter = (event: PointerEvent<HTMLSpanElement>) => {
    onPointerMove(event);
    if (triggerRef.current !== 'hover' || !canvas.current) return;
    canvas.current.dispatchEvent(new CustomEvent('particle-hover-trigger'));
  };

  const onPointerLeave = () => {
    pointer.current.active = false;
  };

  const onClick = (event: MouseEvent<HTMLSpanElement>) => {
    if (!clickBurst || !canvas.current) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    emitBurst(
      event.clientX - bounds.left + stagePadding,
      event.clientY - bounds.top + stagePadding,
    );
  };

  const emitBurst = (x: number, y: number) => {
    if (!canvas.current) return;
    canvas.current.dispatchEvent(
      new CustomEvent('particle-click-burst', {
        detail: { x, y, strength: burstStrength },
      }),
    );
  };

  const onKeyDown = (event: KeyboardEvent<HTMLSpanElement>) => {
    if (!clickBurst || (event.key !== 'Enter' && event.key !== ' ')) return;
    event.preventDefault();
    emitBurst(
      event.currentTarget.offsetWidth / 2 + stagePadding,
      event.currentTarget.offsetHeight / 2 + stagePadding,
    );
  };

  return (
    <span
      ref={host}
      className="particle-text"
      role={clickBurst ? 'button' : undefined}
      tabIndex={clickBurst ? 0 : undefined}
      aria-label={clickBurst ? `${text} — activate particle burst` : undefined}
      title={clickBurst ? 'Move or click to stir particles' : undefined}
      style={{
        fontSize,
        fontWeight,
        fontFamily,
        cursor: clickBurst ? 'crosshair' : undefined,
      }}
      onPointerMove={onPointerMove}
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
      onClick={onClick}
      onKeyDown={onKeyDown}
    >
      <span className="particle-text-label" aria-hidden="true">
        {text}
      </span>
      <span className="particle-text-accessible">{text}</span>
      <canvas ref={canvas} className="particle-text-canvas" aria-hidden="true" />
    </span>
  );
}
