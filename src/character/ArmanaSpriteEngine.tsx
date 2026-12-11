import React, { useRef, useState } from 'react';
import { motion } from 'motion/react';
import type { ExpressionId } from '../shared/types';
import { EXPRESSION_CATALOG, REFERENCE_SPRITES, ReferencePose } from './expressionCatalog';

interface ArmanaSpriteEngineProps {
  expression: ExpressionId;
  scale?: number;
  animationIntensity?: 'low' | 'medium' | 'high';
  autoBlink?: boolean;
  isSpeaking?: boolean;
  mouthOpen?: number; // 0..1 audio amplitude
  sleepMode?: boolean;
  isListening?: boolean;
  onPoke?: () => void;
  onContextMenu?: (e: React.MouseEvent) => void;
  className?: string;
}

const POSE_ORDER: ReferencePose[] = ['normal', 'shy', 'hmph', 'annoyed', 'pointing', 'sad'];

export const ArmanaSpriteEngine: React.FC<ArmanaSpriteEngineProps> = ({
  expression,
  scale = 1,
  animationIntensity = 'medium',
  isSpeaking = false,
  mouthOpen = 0,
  sleepMode = false,
  onPoke,
  onContextMenu,
  className = '',
}) => {
  const effectiveExpression: ExpressionId = sleepMode ? 'sleepy' : expression;
  const spec = EXPRESSION_CATALOG[effectiveExpression] || EXPRESSION_CATALOG.neutral;

  const [pokeNonce, setPokeNonce] = useState(0);
  const [parallax, setParallax] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const stageRef = useRef<HTMLDivElement | null>(null);

  const breatheClass =
    animationIntensity === 'low'
      ? 'armana-breathe-low'
      : animationIntensity === 'high'
      ? 'armana-breathe-high'
      : 'armana-breathe-medium';

  const clampedMouth = Math.max(0, Math.min(1, mouthOpen));
  const speakingBounce = isSpeaking ? Math.min(clampedMouth * 5, 4.5) : 0;

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
    setParallax({ x: nx * 3, y: ny * 2 });
  };

  const handlePointerLeave = () => {
    setParallax({ x: 0, y: 0 });
  };

  const handleClick = () => {
    setPokeNonce((n) => n + 1);
    onPoke?.();
  };

  return (
    <div
      ref={stageRef}
      onClick={handleClick}
      onContextMenu={onContextMenu}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={{
        transform: `scale(${scale})`,
        transformOrigin: 'bottom center',
      }}
      className={`relative select-none cursor-grab active:cursor-grabbing ${className}`}
      title="Armana — Click to interact, drag to move, right-click for desktop controls"
    >
      <motion.div
        animate={{
          opacity: sleepMode ? 0.85 : 1,
          x: parallax.x,
          y: parallax.y - speakingBounce,
          rotate: spec.headTiltDeg || 0,
          scale: pokeNonce > 0 ? [1, 0.98, 1.015, 1] : 1,
        }}
        transition={{
          type: 'spring',
          stiffness: 260,
          damping: 22,
          mass: 0.7,
        }}
        className={`relative w-[300px] h-[390px] flex items-end justify-center ${breatheClass}`}
      >
        {/* Pure, untouched Natsuki sprites switched by speech and feelings */}
        {POSE_ORDER.map((poseKey) => {
          const isActive = spec.pose === poseKey;
          const poseSrc = REFERENCE_SPRITES[poseKey].src;
          const poseTransformClass =
            poseKey === 'hmph'
              ? 'scale-[1.03] origin-bottom'
              : poseKey === 'annoyed'
              ? 'scale-[1.02] origin-bottom'
              : poseKey === 'sad'
              ? 'scale-[0.94] origin-bottom'
              : 'scale-100 origin-bottom';

          return (
            <img
              key={poseKey}
              src={poseSrc}
              alt={poseKey === spec.pose ? `Armana (${spec.label})` : ''}
              aria-hidden={poseKey !== spec.pose}
              draggable={false}
              referrerPolicy="no-referrer"
              style={{
                opacity: isActive ? 1 : 0,
                transform: isActive ? 'translate3d(0,0,0)' : 'translate3d(0,4px,0) scale(0.99)',
              }}
              className={`absolute inset-0 w-full h-full object-contain object-bottom pointer-events-none drop-shadow-[0_14px_26px_rgba(0,0,0,0.45)] transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${poseTransformClass}`}
            />
          );
        })}
      </motion.div>
    </div>
  );
};
