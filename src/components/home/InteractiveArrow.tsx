"use client";

import React, { useState } from "react";
import styled, { keyframes } from "styled-components";
import { ensureAudioUnlocked, playClickTick } from "@/utils/audio";

interface InteractiveArrowProps {
  onTriggerIpod?: () => void;
}

const floatAnim = keyframes`
  0%, 100% {
    transform: translateY(0px) rotate(-0.5deg);
  }
  50% {
    transform: translateY(-6px) rotate(1deg);
  }
`;

const pulseGlow = keyframes`
  0%, 100% {
    filter: drop-shadow(0 0 8px rgba(56, 142, 233, 0.35));
  }
  50% {
    filter: drop-shadow(0 0 18px rgba(56, 142, 233, 0.75));
  }
`;

const twinkle = keyframes`
  0%, 100% { opacity: 0.35; transform: scale(0.85); }
  50% { opacity: 1; transform: scale(1.15); }
`;

const ArrowContainer = styled.div`
  position: absolute;
  top: 2px;
  left: 47%;
  z-index: 30;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  user-select: none;
  cursor: pointer;
  animation: ${floatAnim} 4s ease-in-out infinite;
  transition: transform 0.25s cubic-bezier(0.16, 1, 0.3, 1), filter 0.25s ease;

  &:hover {
    animation: ${pulseGlow} 1.5s infinite ease-in-out;
    transform: translateY(-4px) scale(1.03);
  }

  @media (max-width: 1024px) {
    display: none;
  }
`;

const ChalkText = styled.div`
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #e2e8f0;
  text-shadow: 0 2px 6px rgba(0, 0, 0, 0.9);
  white-space: nowrap;
  background: rgba(8, 9, 12, 0.84);
  border: 1px dashed rgba(255, 255, 255, 0.42);
  border-radius: 999px;
  padding: 7px 14px;
  backdrop-filter: blur(10px);
  margin-bottom: 2px;
  margin-left: 16px;
  transform: rotate(-2.5deg);
  transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.5);
  display: inline-flex;
  align-items: center;
  gap: 6px;

  span.dot {
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: #388ee9;
    box-shadow: 0 0 8px #388ee9;
  }

  span.accent-ipod {
    color: #60a5fa;
    font-weight: 700;
  }

  span.handwritten-arrow {
    display: inline-block;
    color: #388ee9;
    font-size: 13px;
    transition: transform 0.2s ease;
  }

  ${ArrowContainer}:hover & {
    background: rgba(56, 142, 233, 0.14);
    border-color: rgba(56, 142, 233, 0.8);
    color: #ffffff;
    box-shadow: 0 8px 24px rgba(56, 142, 233, 0.28);

    span.handwritten-arrow {
      transform: translate(3px, -2px);
    }
  }
`;

const SvgArrow = styled.svg`
  width: 245px;
  height: 128px;
  overflow: visible;
  filter: drop-shadow(0 2px 8px rgba(0, 0, 0, 0.7));

  @media (max-width: 1200px) {
    width: 200px;
    height: 108px;
  }
`;

const Sparkle = styled.span<{ $top: string; $left: string; $delay: string }>`
  position: absolute;
  top: ${({ $top }) => $top};
  left: ${({ $left }) => $left};
  font-size: 12px;
  color: rgba(255, 255, 255, 0.75);
  text-shadow: 0 0 8px #ffffff;
  pointer-events: none;
  animation: ${twinkle} 2.5s infinite ease-in-out;
  animation-delay: ${({ $delay }) => $delay};
`;

export default function InteractiveArrow({ onTriggerIpod }: InteractiveArrowProps) {
  const [clicked, setClicked] = useState(false);

  const handleClick = () => {
    ensureAudioUnlocked();
    setClicked(true);
    playClickTick();
    if (onTriggerIpod) {
      onTriggerIpod();
    }
    setTimeout(() => setClicked(false), 800);
  };

  return (
    <ArrowContainer
      onClick={handleClick}
      title="Spin the Click Wheel or scroll to explore Vansh's portfolio!"
      style={{
        transform: clicked ? "translateY(-6px) scale(1.06)" : undefined,
      }}
    >
      <Sparkle $top="-8px" $left="8px" $delay="0s">✦</Sparkle>
      <Sparkle $top="28px" $left="252px" $delay="1.2s">✦</Sparkle>

      <ChalkText>
        <span className="dot" />
        <span>Spin the wheel ·</span>
        <span className="accent-ipod">Interactive iPod</span>
        <span className="handwritten-arrow">↘</span>
      </ChalkText>

      <SvgArrow
        viewBox="0 0 280 150"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M 18 135 C 50 112, 85 24, 135 18 C 175 14, 200 32, 190 70 C 180 108, 148 112, 138 90 C 128 65, 158 38, 205 30 C 235 25, 260 30, 275 34"
          stroke="rgba(56, 142, 233, 0.25)"
          strokeWidth="6.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M 18 135 C 50 112, 85 24, 135 18 C 175 14, 200 32, 190 70 C 180 108, 148 112, 138 90 C 128 65, 158 38, 205 30 C 235 25, 260 30, 275 34"
          stroke="#FFFFFF"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M 256 22 L 277 34 L 258 46"
          stroke="#FFFFFF"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </SvgArrow>
    </ArrowContainer>
  );
}
