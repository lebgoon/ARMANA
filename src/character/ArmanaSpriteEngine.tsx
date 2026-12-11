import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import type { ExpressionId } from '../shared/types';
import { EXPRESSION_CATALOG, REFERENCE_SPRITES } from './expressionCatalog';
import { useTransparentSprites } from './useTransparentSprite';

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

const SPRITE_SOURCES = {
  normal: REFERENCE_SPRITES.normal.src,
  hmph: REFERENCE_SPRITES.hmph.src,
  happy: REFERENCE_SPRITES.happy.src,
};

export const ArmanaSpriteEngine: React.FC<ArmanaSpriteEngineProps> = ({
  expression,
  scale = 1,
  animationIntensity = 'medium',
  autoBlink = true,
  isSpeaking = false,
  mouthOpen = 0,
  sleepMode = false,
  isListening = false,
  onPoke,
  onContextMenu,
  className = '',
}) => {
  const effectiveExpression: ExpressionId = sleepMode ? 'sleepy' : expression;
  const spec = EXPRESSION_CATALOG[effectiveExpression] || EXPRESSION_CATALOG.neutral;
  const sprites = useTransparentSprites(SPRITE_SOURCES);

  const [isBlinking, setIsBlinking] = useState(false);

  // Natural automatic blinking when eyes are open (Normal pose)
  useEffect(() => {
    if (!autoBlink || spec.pose !== 'normal' || effectiveExpression === 'blinking' || sleepMode) {
      setIsBlinking(effectiveExpression === 'blinking' || sleepMode);
      return;
    }

    let timeoutId: number;
    const scheduleBlink = () => {
      const nextMs = 2600 + Math.random() * 3400;
      timeoutId = window.setTimeout(() => {
        setIsBlinking(true);
        window.setTimeout(() => {
          setIsBlinking(false);
          scheduleBlink();
        }, 135);
      }, nextMs);
    };
    scheduleBlink();
    return () => window.clearTimeout(timeoutId);
  }, [autoBlink, spec.pose, effectiveExpression, sleepMode]);

  const breatheClass =
    animationIntensity === 'low'
      ? 'armana-breathe-low'
      : animationIntensity === 'high'
      ? 'armana-breathe-high'
      : 'armana-breathe-medium';

  const spriteSrc = sprites[spec.pose] || SPRITE_SOURCES[spec.pose];

  // Calibrated anchor coordinates per reference sprite
  const faceAnchors = useMemo(() => {
    if (spec.pose === 'hmph') {
      return {
        blushLeft: { left: '29%', top: '34%' },
        blushRight: null,
        mouth: { left: '28%', top: '39%' },
        eyes: null, // HMPH reference already has eyes closed
        emote: { left: '60%', top: '12%' },
      };
    }
    if (spec.pose === 'happy') {
      return {
        blushLeft: { left: '40%', top: '39%' },
        blushRight: { left: '53%', top: '39%' },
        mouth: { left: '46.5%', top: '42%' },
        eyes: null, // Happy reference already has cheerful closed-eye arcs
        emote: { left: '66%', top: '14%' },
      };
    }
    // Normal reference (image_cbf16c60.png)
    return {
      blushLeft: { left: '41%', top: '20.5%' },
      blushRight: { left: '54%', top: '21%' },
      mouth: { left: '48.2%', top: '23.8%' },
      eyes: { left: '47.5%', top: '17.2%' },
      emote: { left: '64%', top: '6%' },
    };
  }, [spec.pose]);

  const speakingBounce = isSpeaking ? Math.min(mouthOpen * 3.5, 3) : 0;

  return (
    <div
      onClick={onPoke}
      onContextMenu={onContextMenu}
      style={{
        transform: `scale(${scale})`,
        transformOrigin: 'bottom center',
      }}
      className={`relative select-none cursor-grab active:cursor-grabbing ${className}`}
      title="Armana — Click to interact, drag to position, right-click for menu"
    >
      <motion.div
        key={spec.pose}
        initial={{ opacity: 0.85, scale: 0.985, y: 4 }}
        animate={{
          opacity: sleepMode ? 0.88 : 1,
          scale: 1,
          y: -speakingBounce,
          rotate: spec.headTiltDeg || 0,
        }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        className={`relative w-[300px] h-[390px] flex items-end justify-center ${breatheClass}`}
      >
        {/* Subtle aura only when actively listening with microphone */}
        {isListening && (
          <div
            aria-hidden="true"
            className="absolute inset-x-10 bottom-4 h-12 rounded-full bg-rose-400/25 blur-xl pointer-events-none"
          />
        )}

        {/* Primary Reference Character Sprite */}
        <img
          src={spriteSrc}
          alt={`Armana (${spec.label})`}
          draggable={false}
          referrerPolicy="no-referrer"
          className={`w-full h-full object-contain pointer-events-none drop-shadow-[0_14px_26px_rgba(0,0,0,0.45)] transition-[filter] duration-200 ${
            spec.sadTint ? 'saturate-75 brightness-95' : ''
          } ${spec.pose === 'hmph' ? 'scale-[0.94] origin-bottom' : ''}`}
        />

        {/* Expressive Blush Overlay */}
        {spec.blushIntensity > 0.15 && (
          <>
            <div
              aria-hidden="true"
              style={{
                left: faceAnchors.blushLeft.left,
                top: faceAnchors.blushLeft.top,
                opacity: spec.blushIntensity * 0.72,
              }}
              className="absolute w-7 h-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-rose-400/70 blur-[3px] pointer-events-none transition-opacity duration-200"
            />
            {faceAnchors.blushRight && (
              <div
                aria-hidden="true"
                style={{
                  left: faceAnchors.blushRight.left,
                  top: faceAnchors.blushRight.top,
                  opacity: spec.blushIntensity * 0.72,
                }}
                className="absolute w-7 h-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-rose-400/70 blur-[3px] pointer-events-none transition-opacity duration-200"
              />
            )}
          </>
        )}

        {/* Natural Blinking / Sleepy Eyelids (Normal Pose) */}
        {faceAnchors.eyes && isBlinking && (
          <div
            aria-hidden="true"
            style={{
              left: faceAnchors.eyes.left,
              top: faceAnchors.eyes.top,
            }}
            className="absolute -translate-x-1/2 -translate-y-1/2 flex items-center gap-4 pointer-events-none"
          >
            <span className="block w-5 h-1.5 rounded-full bg-[#3A2229] rotate-[-4deg]" />
            <span className="block w-5 h-1.5 rounded-full bg-[#3A2229] rotate-[4deg]" />
          </div>
        )}

        {/* Puffing Cheeks Tint */}
        {spec.puffCheeks && (
          <div
            aria-hidden="true"
            style={{ left: faceAnchors.mouth.left, top: faceAnchors.mouth.top }}
            className="absolute w-4 h-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-rose-300/65 blur-[1px] pointer-events-none"
          />
        )}

        {/* Audio-Reactive Lip-Sync Mouth Animation */}
        {isSpeaking && mouthOpen > 0.08 && (
          <div
            aria-hidden="true"
            style={{
              left: faceAnchors.mouth.left,
              top: faceAnchors.mouth.top,
              height: `${Math.max(4, Math.round(mouthOpen * 11))}px`,
              width: `${Math.max(6, Math.round(6 + mouthOpen * 5))}px`,
            }}
            className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#9E3D52] border border-[#5A202E]/60 pointer-events-none transition-transform duration-75"
          />
        )}

        {/* Anime Emote Overlays (Anger Vein, Sweatdrop, Sparkles, Sleepy Zzz, Question, Exclamation, Thinking) */}
        <div
          aria-hidden="true"
          style={{ left: faceAnchors.emote.left, top: faceAnchors.emote.top }}
          className="absolute pointer-events-none"
        >
          {spec.angerVein && (
            <svg width="24" height="24" viewBox="0 0 24 24" className="text-rose-500 drop-shadow">
              <path
                d="M4 9 C7 9, 9 7, 9 4 M20 9 C17 9, 15 7, 15 4 M4 15 C7 15, 9 17, 9 20 M20 15 C17 15, 15 17, 15 20"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                fill="none"
              />
            </svg>
          )}
          {spec.sweatdrop && (
            <svg width="20" height="26" viewBox="0 0 20 26" className="text-sky-300 drop-shadow">
              <path
                d="M10 2 C10 2 17 12 17 17 A7 7 0 1 1 3 17 C3 12 10 2 10 2 Z"
                fill="currentColor"
                stroke="#0284C7"
                strokeWidth="1.5"
              />
            </svg>
          )}
          {spec.sparkles && (
            <svg width="28" height="28" viewBox="0 0 28 28" className="text-amber-300 drop-shadow">
              <path
                d="M14 2 L16.2 10.5 L24 13 L16.2 15.5 L14 24 L11.8 15.5 L4 13 L11.8 10.5 Z"
                fill="currentColor"
              />
            </svg>
          )}
          {spec.sleepyZzz && (
            <div className="armana-zzz font-display font-bold text-indigo-200 text-sm tracking-tight drop-shadow">
              Zzz
            </div>
          )}
          {spec.questionMark && (
            <span className="font-display font-extrabold text-xl text-amber-300 drop-shadow">?</span>
          )}
          {spec.exclamationMark && (
            <span className="font-display font-extrabold text-xl text-rose-400 drop-shadow">!</span>
          )}
          {spec.thinkingDots && (
            <div className="flex items-center gap-1 px-2 py-1 rounded-full bg-slate-900/75 border border-white/10">
              <span className="w-1.5 h-1.5 rounded-full bg-rose-300 animate-bounce" />
              <span className="w-1.5 h-1.5 rounded-full bg-rose-300 animate-bounce [animation-delay:120ms]" />
              <span className="w-1.5 h-1.5 rounded-full bg-rose-300 animate-bounce [animation-delay:240ms]" />
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
};
