'use client';

import React, { useId } from 'react';

export type MascotMood =
  | 'idle'
  | 'happy'
  | 'celebrating'
  | 'thinking'
  | 'speaking'
  | 'oops';

export type MascotAccessory =
  | 'none'
  | 'crown'
  | 'headphones'
  | 'glasses'
  | 'headband';

export interface MascotProps {
  mood?: MascotMood;
  accessory?: MascotAccessory;
  size?: number;
  audioLevel?: number; // 0..1 for speaking mouth reactivity
  className?: string;
}

/**
 * Pip — OpenLingo's studio-illustrated Light-Blue Tabby Cat mascot.
 * Harmonious cerulean linework, multi-stop luminous sky fur shading, creamy muzzle & belly,
 * warm pink inner ears & heart nose, delicate tabby forehead M & cheek stripes, dual-catchlight
 * expressive eyes, rosy gradient blushes, striped tail, reactive moods, and fitted vector accessories.
 */
export function Mascot({
  mood = 'idle',
  accessory = 'none',
  size = 64,
  audioLevel = 0.45,
  className = '',
}: MascotProps) {
  const uid = useId().replace(/:/g, '');
  const furGradId = `pip-fur-${uid}`;
  const headGradId = `pip-head-${uid}`;
  const earGradId = `pip-ear-outer-${uid}`;
  const earPinkId = `pip-ear-pink-${uid}`;
  const tailGradId = `pip-tail-${uid}`;
  const eyeGradId = `pip-eye-${uid}`;
  const blushGradId = `pip-blush-${uid}`;
  const shadowGradId = `pip-shadow-${uid}`;
  const crownGradId = `pip-crown-${uid}`;

  const clampedAudio = Math.max(0, Math.min(1, audioLevel));
  const mouthOpen =
    mood === 'speaking'
      ? 3.2 + clampedAudio * 5.0
      : mood === 'celebrating'
        ? 5.2
        : 0;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 select-none ${className}`}
      aria-label={
        accessory !== 'none'
          ? `OpenLingo mascot Pip (${mood}, wearing ${accessory})`
          : `OpenLingo mascot Pip (${mood})`
      }
    >
      <defs>
        {/* Multi-stop luminous sky fur body gradient */}
        <linearGradient id={furGradId} x1="60" y1="54" x2="60" y2="108" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#86DCFF" />
          <stop offset="48%" stopColor="#46C2FF" />
          <stop offset="100%" stopColor="#1EA3E8" />
        </linearGradient>

        {/* Luminous head gradient with bright crown top */}
        <linearGradient id={headGradId} x1="60" y1="22" x2="60" y2="83" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#9BE2FF" />
          <stop offset="48%" stopColor="#49C5FF" />
          <stop offset="100%" stopColor="#22A7EB" />
        </linearGradient>

        {/* Outer ear soft gradient */}
        <linearGradient id={earGradId} x1="60" y1="15" x2="60" y2="45" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#8EDDFF" />
          <stop offset="100%" stopColor="#42BFFF" />
        </linearGradient>

        {/* Warm soft pink inner ear gradient */}
        <linearGradient id={earPinkId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFCCD5" />
          <stop offset="100%" stopColor="#FDA4AF" />
        </linearGradient>

        {/* Tail gradient with luminous sheen */}
        <linearGradient id={tailGradId} x1="82" y1="95" x2="108" y2="62" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#26A9EC" />
          <stop offset="68%" stopColor="#56C9FF" />
          <stop offset="100%" stopColor="#9BE2FF" />
        </linearGradient>

        {/* Deep glossy sapphire-indigo eye gradient */}
        <linearGradient id={eyeGradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0E203E" />
          <stop offset="65%" stopColor="#16325C" />
          <stop offset="100%" stopColor="#1D4E89" />
        </linearGradient>

        {/* Soft radial rosy cheek blush */}
        <radialGradient id={blushGradId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FDA4AF" stopOpacity="0.82" />
          <stop offset="65%" stopColor="#FDA4AF" stopOpacity="0.34" />
          <stop offset="100%" stopColor="#FDA4AF" stopOpacity="0" />
        </radialGradient>

        {/* Whisper-soft ground shadow beneath paws */}
        <radialGradient id={shadowGradId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#0C4A6E" stopOpacity="0.16" />
          <stop offset="65%" stopColor="#0C4A6E" stopOpacity="0.07" />
          <stop offset="100%" stopColor="#0C4A6E" stopOpacity="0" />
        </radialGradient>

        {/* Gleaming crown gold gradient */}
        <linearGradient id={crownGradId} x1="60" y1="10" x2="60" y2="29" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFE66D" />
          <stop offset="55%" stopColor="#FFC800" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
      </defs>

      {/* Speaking sound rings behind cat */}
      {mood === 'speaking' && (
        <g opacity={0.4 + clampedAudio * 0.45}>
          <path
            d="M12 45 Q4 58 12 71"
            stroke="#0EA5E9"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <path
            d="M108 45 Q116 58 108 71"
            stroke="#0EA5E9"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <path
            d="M6 38 Q-1 58 6 78"
            stroke="#7DD3FC"
            strokeWidth="2.4"
            strokeLinecap="round"
            opacity="0.8"
          />
          <path
            d="M114 38 Q121 58 114 78"
            stroke="#7DD3FC"
            strokeWidth="2.4"
            strokeLinecap="round"
            opacity="0.8"
          />
        </g>
      )}

      {/* Celebrating sparkles */}
      {mood === 'celebrating' && (
        <g>
          <path
            d="M17 16 L19.1 21.1 L24.2 23.2 L19.1 25.3 L17 30.4 L14.9 25.3 L9.8 23.2 L14.9 21.1 Z"
            fill="#FFC800"
          />
          <path
            d="M104 14 L105.7 18.3 L110 20 L105.7 21.7 L104 26 L102.3 21.7 L98 20 L102.3 18.3 Z"
            fill="#38BDF8"
          />
          <circle cx="99.5" cy="34" r="2.6" fill="#FF9600" />
          <circle cx="19" cy="38.5" r="2.3" fill="#FB7185" />
        </g>
      )}

      {/* Thinking dots */}
      {mood === 'thinking' && (
        <g>
          <circle cx="96" cy="25" r="2.6" fill="#FFC800" />
          <circle cx="104" cy="18" r="3.8" fill="#FF9600" />
          <circle cx="111" cy="10.5" r="2.6" fill="#38BDF8" />
        </g>
      )}

      {/* Soft ambient studio shadow beneath paws (anchored while Pip breathes) */}
      <ellipse cx="60" cy="111.5" rx="31" ry="6" fill={`url(#${shadowGradId})`} />

      <g className={mood === 'idle' || mood === 'happy' ? 'animate-cat-breathe' : ''}>
      {/* Curved Striped Tabby Tail peeking out on the right */}
      <g>
        <path
          d={
            mood === 'celebrating' || mood === 'happy'
              ? 'M82 95 C97 96 109 85 107 69 C106 62 100 59 96 63 C93 66 95 72 95 76 C94 84 87 87 81 86 Z'
              : 'M82 96 C97 98 109 90 108 77 C107.5 70 102 67 98 70.5 C95 73 96.5 78.5 95.5 82 C94 87 87 89 81 88 Z'
          }
          fill={`url(#${tailGradId})`}
          stroke="#0C6FA8"
          strokeWidth="2.3"
          strokeLinejoin="round"
        />
        {/* Soft luminous tail tip highlight */}
        <circle
          cx={mood === 'celebrating' || mood === 'happy' ? 101.2 : 102.2}
          cy={mood === 'celebrating' || mood === 'happy' ? 64.5 : 72.5}
          r="3.2"
          fill="#E0F6FF"
          opacity="0.72"
        />
        {/* Translucent ocean-blue tabby tail stripes */}
        {mood === 'celebrating' || mood === 'happy' ? (
          <g stroke="#0C6FA8" strokeWidth="2.1" strokeLinecap="round" opacity="0.62">
            <path d="M96.5 88 L103 84" />
            <path d="M98 79 L105.5 77" />
            <path d="M97 70.5 L104.5 69.5" />
          </g>
        ) : (
          <g stroke="#0C6FA8" strokeWidth="2.1" strokeLinecap="round" opacity="0.62">
            <path d="M96 91 L102 88" />
            <path d="M98 83 L105.5 82" />
            <path d="M98 76.5 L105.5 75.5" />
          </g>
        )}
      </g>

      {/* Chubby Round Cat Body */}
      <ellipse
        cx="60"
        cy="86"
        rx="28"
        ry="22.5"
        fill={`url(#${furGradId})`}
        stroke="#0C6FA8"
        strokeWidth="2.4"
      />

      {/* Soft translucent side tabby body flank stripes */}
      <path
        d="M34.5 81 Q39.5 82.5 41.5 85 M33.5 88 Q38.5 89.5 40.5 91.5 M85.5 81 Q80.5 82.5 78.5 85 M86.5 88 Q81.5 89.5 79.5 91.5"
        stroke="#0C6FA8"
        strokeWidth="2.2"
        strokeLinecap="round"
        opacity="0.48"
      />

      {/* Ultra-Soft Creamy Belly Patch */}
      <ellipse cx="60" cy="89" rx="16.8" ry="14.2" fill="#F2FAFF" />
      <path
        d="M52.5 80.5 Q56.2 78.2 60 80.5 Q63.8 78.2 67.5 80.5"
        stroke="#CBEBFF"
        strokeWidth="1.9"
        strokeLinecap="round"
      />

      {/* Cute Bottom Sitting Paws */}
      <g>
        <ellipse
          cx="44"
          cy="104.5"
          rx="9.5"
          ry="5.4"
          fill="#8CDFFF"
          stroke="#0C6FA8"
          strokeWidth="2.2"
        />
        <path
          d="M41.5 103.8 V107.2 M46 103.8 V107.2"
          stroke="#0C6FA8"
          strokeWidth="1.45"
          strokeLinecap="round"
          opacity="0.72"
        />
        <ellipse
          cx="76"
          cy="104.5"
          rx="9.5"
          ry="5.4"
          fill="#8CDFFF"
          stroke="#0C6FA8"
          strokeWidth="2.2"
        />
        <path
          d="M74 103.8 V107.2 M78.5 103.8 V107.2"
          stroke="#0C6FA8"
          strokeWidth="1.45"
          strokeLinecap="round"
          opacity="0.72"
        />
      </g>

      {/* Expressive Front Paws (reactive to mood) */}
      {mood === 'celebrating' ? (
        <g>
          {/* Left paw raised high */}
          <ellipse
            cx="26"
            cy="72"
            rx="7.4"
            ry="9.4"
            transform="rotate(-28 26 72)"
            fill="#7AD6FF"
            stroke="#0C6FA8"
            strokeWidth="2.3"
          />
          <circle cx="25" cy="70.2" r="2.2" fill="#FDA4AF" />
          <circle cx="22.5" cy="66.5" r="1.15" fill="#FDA4AF" />
          <circle cx="26.5" cy="65.8" r="1.15" fill="#FDA4AF" />
          {/* Right paw raised high */}
          <ellipse
            cx="94"
            cy="72"
            rx="7.4"
            ry="9.4"
            transform="rotate(28 94 72)"
            fill="#7AD6FF"
            stroke="#0C6FA8"
            strokeWidth="2.3"
          />
          <circle cx="95" cy="70.2" r="2.2" fill="#FDA4AF" />
          <circle cx="93.5" cy="65.8" r="1.15" fill="#FDA4AF" />
          <circle cx="97.5" cy="66.5" r="1.15" fill="#FDA4AF" />
        </g>
      ) : mood === 'happy' || mood === 'speaking' ? (
        <g>
          {/* Left waving paw */}
          <ellipse
            cx="27"
            cy="79"
            rx="7.1"
            ry="8.7"
            transform="rotate(-22 27 79)"
            fill="#7AD6FF"
            stroke="#0C6FA8"
            strokeWidth="2.2"
          />
          <circle cx="26.5" cy="77.6" r="2" fill="#FDA4AF" />
          {/* Right cozy tucked paw */}
          <ellipse
            cx="81"
            cy="88"
            rx="6.4"
            ry="7.7"
            transform="rotate(14 81 88)"
            fill="#7AD6FF"
            stroke="#0C6FA8"
            strokeWidth="2.2"
          />
        </g>
      ) : mood === 'thinking' ? (
        <g>
          {/* Left tucked paw */}
          <ellipse
            cx="39"
            cy="88"
            rx="6.4"
            ry="7.7"
            transform="rotate(-12 39 88)"
            fill="#7AD6FF"
            stroke="#0C6FA8"
            strokeWidth="2.2"
          />
          {/* Right paw raised to chin */}
          <ellipse
            cx="76"
            cy="77"
            rx="6.7"
            ry="7.9"
            transform="rotate(-35 76 77)"
            fill="#7AD6FF"
            stroke="#0C6FA8"
            strokeWidth="2.2"
          />
        </g>
      ) : (
        <g>
          {/* Cozy resting front paws */}
          <ellipse
            cx="40"
            cy="88"
            rx="6.3"
            ry="7.7"
            transform="rotate(-12 40 88)"
            fill="#7AD6FF"
            stroke="#0C6FA8"
            strokeWidth="2.2"
          />
          <ellipse
            cx="80"
            cy="88"
            rx="6.3"
            ry="7.7"
            transform="rotate(12 80 88)"
            fill="#7AD6FF"
            stroke="#0C6FA8"
            strokeWidth="2.2"
          />
        </g>
      )}

      {/* Pointed Triangular Cat Ears (Left & Right) */}
      <g>
        {/* Left outer ear */}
        <path
          d="M29 45 C27 33 27 21 31.5 17 C36 14 45 22 50 30 Z"
          fill={`url(#${earGradId})`}
          stroke="#0C6FA8"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        {/* Left warm pastel-pink inner ear */}
        <path
          d="M33.5 40 C32.5 32 32.5 25 34.5 22.8 C37 21.5 42.5 26 45.5 31.5 Z"
          fill={`url(#${earPinkId})`}
        />
        {/* Right outer & inner ear (subtle idle ear-twitch) */}
        <g className={mood === 'idle' ? 'animate-ear-twitch' : ''}>
          <path
            d="M91 45 C93 33 93 21 88.5 17 C84 14 75 22 70 30 Z"
            fill={`url(#${earGradId})`}
            stroke="#0A69A4"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path
            d="M86.5 40 C87.5 32 87.5 25 85.5 22.8 C83 21.5 77.5 26 74.5 31.5 Z"
            fill={`url(#${earPinkId})`}
          />
        </g>
      </g>

      {/* Main Round Plump Cat Head */}
      <ellipse
        cx="60"
        cy="54.5"
        rx="33"
        ry="26.5"
        fill={`url(#${headGradId})`}
        stroke="#0A69A4"
        strokeWidth="2.5"
      />

      {/* Luminous crisp studio crown specular highlight */}
      <ellipse cx="47.5" cy="35" rx="13.2" ry="4.4" fill="#E6F8FF" opacity="0.78" />
      <circle cx="38" cy="39.5" r="2.1" fill="#FFFFFF" opacity="0.65" />

      {/* Crisp Ocean-Blue Tabby Forehead "M" Markings */}
      <g opacity="0.82">
        <path
          d="M60 28.8 C58.3 32.6 58.3 37.4 60 40.4 C61.7 37.4 61.7 32.6 60 28.8 Z"
          fill="#0A69A4"
        />
        <path
          d="M51.0 30.2 C50.6 33.6 51.8 37.5 54.0 39.8 C54.6 36.2 53.8 32.6 51.0 30.2 Z"
          fill="#0A69A4"
        />
        <path
          d="M69.0 30.2 C69.4 33.6 68.2 37.5 66.0 39.8 C65.4 36.2 66.2 32.6 69.0 30.2 Z"
          fill="#0A69A4"
        />
        <path
          d="M53.5 36.5 Q56.8 33.5 60 36.5 Q63.2 33.5 66.5 36.5"
          stroke="#0284C7"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.84"
        />
      </g>

      {/* Crisp Tabby Cheek Stripes (2 per side) */}
      <g stroke="#0A69A4" strokeWidth="2.5" strokeLinecap="round" opacity="0.68">
        <path d="M29 52 Q33.2 52.8 36.5 54.4" />
        <path d="M30 59.4 Q34.2 59.9 37 60.9" />
        <path d="M91 52 Q86.8 52.8 83.5 54.4" />
        <path d="M90 59.4 Q85.8 59.9 83 60.9" />
      </g>

      {/* Ultra-Soft Creamy Muzzle Cushion */}
      <ellipse cx="60" cy="65.6" rx="14.8" ry="9.1" fill="#F2FAFF" opacity="0.96" />

      {/* Rosy Gradient Cheek Blushes */}
      <ellipse cx="38.5" cy="63" rx="7.2" ry="4.4" fill={`url(#${blushGradId})`} />
      <ellipse cx="81.5" cy="63" rx="7.2" ry="4.4" fill={`url(#${blushGradId})`} />

      {/* Delicate Curved Whiskers (2 per cheek) */}
      <g stroke="#0C6FA8" strokeWidth="1.6" strokeLinecap="round" opacity="0.72">
        <path d="M33 60.6 Q22.5 58.8 14.5 60.2" />
        <path d="M33.5 65.6 Q23.5 66.8 16.5 69.4" />
        <path d="M87 60.6 Q97.5 58.8 105.5 60.2" />
        <path d="M86.5 65.6 Q96.5 66.8 103.5 69.4" />
      </g>

      {/* Big Expressive Glossy Cat Eyes with Dual Specular Light Catchlights */}
      {mood === 'happy' || mood === 'celebrating' ? (
        <g>
          <path
            d="M39.5 55 Q46 46 52.5 55"
            stroke="#0F2744"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <path
            d="M67.5 55 Q74 46 80.5 55"
            stroke="#0F2744"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <circle cx="40.5" cy="49.5" r="1.4" fill="#FFFFFF" opacity="0.88" />
          <circle cx="79.5" cy="49.5" r="1.4" fill="#FFFFFF" opacity="0.88" />
        </g>
      ) : (
        <g className={mood === 'idle' ? 'animate-mascot-blink' : ''}>
          {/* Left Eye */}
          <circle cx="46" cy="52.5" r="8.3" fill={`url(#${eyeGradId})`} />
          <path
            d="M40.6 56.1 A6.9 6.9 0 0 0 51.4 56.1 A7.5 7.5 0 0 1 40.6 56.1 Z"
            fill="#56D2FF"
            opacity="0.82"
          />
          {/* Primary specular catchlight */}
          <circle
            cx={mood === 'thinking' ? 48.2 : mood === 'oops' ? 45.2 : 43.6}
            cy={mood === 'thinking' ? 48.8 : mood === 'oops' ? 50.6 : 49.3}
            r="2.9"
            fill="#FFFFFF"
          />
          {/* Secondary tiny sparkle dot */}
          <circle
            cx={mood === 'thinking' ? 49.6 : 49.0}
            cy={mood === 'thinking' ? 54.2 : 55.2}
            r="1.3"
            fill="#FFFFFF"
            opacity="0.92"
          />

          {/* Right Eye */}
          <circle cx="74" cy="52.5" r="8.3" fill={`url(#${eyeGradId})`} />
          <path
            d="M68.6 56.1 A6.9 6.9 0 0 0 79.4 56.1 A7.5 7.5 0 0 1 68.6 56.1 Z"
            fill="#56D2FF"
            opacity="0.82"
          />
          <circle
            cx={mood === 'thinking' ? 76.2 : mood === 'oops' ? 73.2 : 71.6}
            cy={mood === 'thinking' ? 48.8 : mood === 'oops' ? 50.6 : 49.3}
            r="2.9"
            fill="#FFFFFF"
          />
          <circle
            cx={mood === 'thinking' ? 77.6 : 77.0}
            cy={mood === 'thinking' ? 54.2 : 55.2}
            r="1.3"
            fill="#FFFFFF"
            opacity="0.92"
          />
        </g>
      )}

      {/* Curious eyebrows for thinking */}
      {mood === 'thinking' && (
        <g stroke="#0C6FA8" strokeWidth="2.4" strokeLinecap="round">
          <path d="M39 42.5 Q45 40 50.5 41.5" />
          <path d="M69.5 40.5 Q75 37.5 81 40" />
        </g>
      )}

      {/* Gentle encouraging eyebrows + translucent sweat drop for oops */}
      {mood === 'oops' && (
        <g>
          <path
            d="M38 43 Q44 41.5 49.5 39"
            stroke="#0C6FA8"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path
            d="M82 43 Q76 41.5 70.5 39"
            stroke="#0C6FA8"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path
            d="M95 31 C95 31 99.5 36.5 99.5 39.2 A4.5 4.5 0 1 1 90.5 39.2 C90.5 36.5 95 31 95 31 Z"
            fill="#9BE2FF"
            stroke="#0C6FA8"
            strokeWidth="1.5"
          />
          <circle cx="93.6" cy="38.2" r="1" fill="#FFFFFF" opacity="0.85" />
        </g>
      )}

      {/* Tiny Heart-Shaped Soft-Pink Cat Nose */}
      <path
        d="M60 64.2 C58.2 63.3 56.2 61.8 56.5 60.2 C56.8 58.9 58.6 58.9 60 60.1 C61.4 58.9 63.2 58.9 63.5 60.2 C63.8 61.8 61.8 63.3 60 64.2 Z"
        fill="#FB7185"
      />
      <ellipse cx="58.9" cy="60.6" rx="1.15" ry="0.6" fill="#FFE4E6" opacity="0.9" />

      {/* Adorable Cat Mouth (:3 / reactive meow / wide smile / cute oops o) */}
      {mouthOpen > 0 ? (
        <g>
          <path
            d={`M54.4 66.2 Q60 ${65.5 + mouthOpen * 0.25} 65.6 66.2 Q65.3 ${67.4 + mouthOpen * 1.15} 60 ${67.4 + mouthOpen * 1.15} Q54.7 ${67.4 + mouthOpen * 1.15} 54.4 66.2 Z`}
            fill="#9F1239"
            stroke="#0F2744"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <ellipse
            cx="60"
            cy={66.8 + mouthOpen * 0.72}
            rx="3.3"
            ry={Math.max(1.5, mouthOpen * 0.34)}
            fill="#FB7185"
          />
          <path
            d="M60 64.1 V65.8 M53.2 66.2 Q56.6 68.7 60 65.8 Q63.4 68.7 66.8 66.2"
            stroke="#0F2744"
            strokeWidth="2.0"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      ) : mood === 'oops' ? (
        <g>
          <path
            d="M60 64.1 V66.2"
            stroke="#0F2744"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
          <circle
            cx="60"
            cy="68.8"
            r="2.6"
            fill="#FDA4AF"
            stroke="#0F2744"
            strokeWidth="1.9"
          />
        </g>
      ) : (
        <path
          d="M60 64.1 V66.2 M53.4 66.6 Q56.7 70.4 60 66.2 Q63.3 70.4 66.6 66.6"
          stroke="#0F2744"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}

      {/* ==================== FITTED CAT ACCESSORIES ==================== */}

      {/* Sporty coral & gold sweatband across the tabby forehead */}
      {accessory === 'headband' && (
        <g>
          <path
            d="M89 36 C96 33 102 35 105 39 C100 40 95 40 89 39 Z"
            fill="#FF5A5F"
            stroke="#C9343A"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <path
            d="M88 39 C95 40 100 44 101 48 C96 47 92 44 87 42 Z"
            fill="#E5464C"
            stroke="#C9343A"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <path
            d="M31 41.5 Q60 34 89 41.5 C90.2 37.8 88.2 33.8 85 32 Q60 25.5 35 32 C31.8 33.8 29.8 37.8 31 41.5 Z"
            fill="#FF5A5F"
            stroke="#C9343A"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path
            d="M32.5 37.8 Q60 30.8 87.5 37.8"
            stroke="#FFD43B"
            strokeWidth="2.3"
            strokeLinecap="round"
          />
          <circle cx="60" cy="33.5" r="6.4" fill="#FFFFFF" stroke="#C9343A" strokeWidth="1.8" />
          <path
            d="M61.5 28.8 L56.8 34 L59.9 34 L58.6 38.4 L63.5 32.9 L60.3 32.9 Z"
            fill="#FFC800"
            stroke="#C97A00"
            strokeWidth="1.0"
            strokeLinejoin="round"
          />
        </g>
      )}

      {/* Scholarly refined navy glasses sitting neatly over cat eyes */}
      {accessory === 'glasses' && (
        <g>
          <path
            d="M27.5 49.5 L34.5 51.5 M85.5 51.5 L92.5 49.5"
            stroke="#1E3A5F"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <circle cx="46" cy="52.5" r="11.3" fill="#FFFFFF" fillOpacity="0.2" />
          <path
            d="M39.5 46.8 L43.8 43.2 M38.8 50.8 L41.8 48.4"
            stroke="#FFFFFF"
            strokeWidth="1.8"
            strokeLinecap="round"
            opacity="0.82"
          />
          <circle cx="74" cy="52.5" r="11.3" fill="#FFFFFF" fillOpacity="0.2" />
          <path
            d="M67.5 46.8 L71.8 43.2 M66.8 50.8 L69.8 48.4"
            stroke="#FFFFFF"
            strokeWidth="1.8"
            strokeLinecap="round"
            opacity="0.82"
          />
          <circle cx="46" cy="52.5" r="11.5" stroke="#1E3A5F" strokeWidth="2.8" />
          <circle cx="74" cy="52.5" r="11.5" stroke="#1E3A5F" strokeWidth="2.8" />
          <path
            d="M37.8 44.2 A11.5 11.5 0 0 1 48.5 41.2"
            stroke="#7DD3FC"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <path
            d="M65.8 44.2 A11.5 11.5 0 0 1 76.5 41.2"
            stroke="#7DD3FC"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <path
            d="M57.6 52 Q60 49.2 62.4 52"
            stroke="#1E3A5F"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        </g>
      )}

      {/* Cobalt cushioned studio headphones curving cleanly around the tabby head */}
      {accessory === 'headphones' && (
        <g>
          <path
            d="M22 50 C20 12 100 12 98 50"
            stroke="#1D4ED8"
            strokeWidth="8.2"
            strokeLinecap="round"
          />
          <path
            d="M22 50 C20 12 100 12 98 50"
            stroke="#3B82F6"
            strokeWidth="5.0"
            strokeLinecap="round"
          />
          <path
            d="M36 22.5 Q60 14.5 84 22.5"
            stroke="#BAE6FD"
            strokeWidth="2.0"
            strokeLinecap="round"
          />
          <path
            d="M45 21.5 Q60 17.5 75 21.5"
            stroke="#1E3A5F"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <rect
            x="23"
            y="43"
            width="6"
            height="20"
            rx="3"
            fill="#1E3A5F"
            stroke="#0F2744"
            strokeWidth="1.4"
          />
          <rect
            x="15"
            y="41"
            width="10.5"
            height="24"
            rx="5.2"
            fill="#3B82F6"
            stroke="#1D4ED8"
            strokeWidth="2.1"
          />
          <rect x="17.3" y="45.2" width="2.8" height="9.5" rx="1.4" fill="#BAE6FD" />
          <rect
            x="91"
            y="43"
            width="6"
            height="20"
            rx="3"
            fill="#1E3A5F"
            stroke="#0F2744"
            strokeWidth="1.4"
          />
          <rect
            x="94.5"
            y="41"
            width="10.5"
            height="24"
            rx="5.2"
            fill="#3B82F6"
            stroke="#1D4ED8"
            strokeWidth="2.1"
          />
          <rect x="99.9" y="45.2" width="2.8" height="9.5" rx="1.4" fill="#BAE6FD" />
        </g>
      )}

      {/* Gleaming golden 3-point royal crown nestled neatly between the cat ears */}
      {accessory === 'crown' && (
        <g transform="rotate(-5 60 22)">
          <path
            d="M45.5 27.5 L43 15 L52.5 20.5 L60 10 L67.5 20.5 L77 15 L74.5 27.5 Q60 30.2 45.5 27.5 Z"
            fill={`url(#${crownGradId})`}
            stroke="#C97A00"
            strokeWidth="2.0"
            strokeLinejoin="round"
          />
          <path
            d="M52.5 20.5 L60 11.6 L62.5 27.2 L48.5 26.8 Z"
            fill="#FFF7AD"
            opacity="0.72"
          />
          <path
            d="M46 25 Q60 27.8 74 25"
            stroke="#E69500"
            strokeWidth="2.0"
            strokeLinecap="round"
          />
          <circle cx="43" cy="14.6" r="2.1" fill="#FFF4A3" stroke="#C97A00" strokeWidth="1.3" />
          <circle cx="60" cy="9.6" r="2.4" fill="#FFF4A3" stroke="#C97A00" strokeWidth="1.3" />
          <circle cx="77" cy="14.6" r="2.1" fill="#FFF4A3" stroke="#C97A00" strokeWidth="1.3" />
          <path
            d="M60 17.5 L63.4 21.2 L60 24.8 L56.6 21.2 Z"
            fill="#FB7185"
            stroke="#BE123C"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <circle cx="59" cy="20.2" r="0.9" fill="#FFE4E6" />
          <circle cx="50.5" cy="23.2" r="1.45" fill="#38BDF8" stroke="#0284C7" strokeWidth="0.9" />
          <circle cx="69.5" cy="23.2" r="1.45" fill="#38BDF8" stroke="#0284C7" strokeWidth="0.9" />
        </g>
      )}
      </g>
    </svg>
  );
}
