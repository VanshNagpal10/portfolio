"use client";

import React, { useState, useEffect } from "react";
import styled, { keyframes } from "styled-components";
import Link from "next/link";
import { useAudio } from "@/context/AudioContext";
import {
  ensureAudioUnlocked,
  playClickTick,
  playConfirmChime,
} from "@/utils/audio";
import { dispatchForwardScrollEvent } from "@/utils/events";

/* ------------------------------------------------------------------ */
/*  Animations                                                        */
/* ------------------------------------------------------------------ */

const pulseDot = keyframes`
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.45; transform: scale(0.8); }
`;

const slowSpin = keyframes`
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
`;

const eqBounce1 = keyframes`
  0%, 100% { height: 4px; }
  50% { height: 14px; }
`;
const eqBounce2 = keyframes`
  0%, 100% { height: 14px; }
  50% { height: 6px; }
`;
const eqBounce3 = keyframes`
  0%, 100% { height: 8px; }
  50% { height: 16px; }
`;
const eqBounce4 = keyframes`
  0%, 100% { height: 12px; }
  50% { height: 4px; }
`;

/* ------------------------------------------------------------------ */
/*  Styled Components                                                 */
/* ------------------------------------------------------------------ */

const HeroWrapper = styled.div`
  display: flex;
  flex-direction: column;
  justify-content: center;
  max-width: 620px;
  padding: 20px 0;
  user-select: none;
  z-index: 10;

  @media (max-width: 1024px) {
    max-width: 100%;
    padding: 18px 0 28px;
  }
`;

const MetaHeader = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 11px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #7a7f8a;
  margin-bottom: 18px;
  flex-wrap: wrap;

  span.live-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #388ee9;
    box-shadow: 0 0 8px rgba(56, 142, 233, 0.85);
    animation: ${pulseDot} 2.2s ease-in-out infinite;
  }

  span.accent {
    color: rgba(255, 255, 255, 0.25);
  }

  @media (max-width: 640px) {
    font-size: 10px;
    gap: 8px;
  }
`;

const MainTitle = styled.h1`
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "Helvetica Neue", sans-serif;
  font-size: clamp(36px, 4.4vw, 56px);
  font-weight: 700;
  line-height: 1.08;
  letter-spacing: -0.035em;
  margin: 0 0 18px;
  color: #ffffff;

  span.name {
    display: block;
    color: #ffffff;
    margin-bottom: 6px;
  }

  span.tagline {
    display: block;
    font-size: clamp(25px, 2.85vw, 37px);
    line-height: 1.18;
    font-weight: 600;
    letter-spacing: -0.025em;
    color: #94a3b8;
  }
`;

const IpodInlineCta = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 0 2px;
  margin: 0;
  background: none;
  border: none;
  border-bottom: 2px dashed rgba(56, 142, 233, 0.65);
  font: inherit;
  font-weight: 700;
  cursor: pointer;
  color: #60a5fa;
  transition: color 0.18s ease, border-color 0.18s ease, transform 0.18s ease;

  &:hover {
    color: #ffffff;
    border-bottom-color: #388ee9;
    transform: translateX(3px);
  }
`;

const NarrativeText = styled.p`
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif;
  font-size: 15px;
  line-height: 1.62;
  color: #949ba8;
  margin: 0 0 22px;
  max-width: 550px;

  strong {
    color: #e2e8f0;
    font-weight: 600;
  }

  @media (max-width: 640px) {
    font-size: 14px;
  }
`;

/* ------------------------------------------------------------------ */
/*  Interactive iPod Guide / Live Track Sync Strip                    */
/* ------------------------------------------------------------------ */

const SelectorCard = styled.div<{ $pulse?: boolean }>`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  background: rgba(56, 142, 233, 0.05);
  border: 1px solid
    ${({ $pulse }) =>
      $pulse ? "rgba(56, 142, 233, 0.7)" : "rgba(255, 255, 255, 0.1)"};
  border-radius: 6px;
  padding: 10px 14px;
  margin-bottom: 26px;
  transition: all 0.2s ease;

  &:hover {
    background: rgba(56, 142, 233, 0.08);
    border-color: rgba(56, 142, 233, 0.45);
  }

  @media (max-width: 640px) {
    flex-wrap: wrap;
    padding: 10px 12px;
  }
`;

const SelectorLeft = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 10.5px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #7a7f8a;
  white-space: nowrap;
`;

const MiniWheelGlyph = styled.svg`
  width: 16px;
  height: 16px;
  color: #388ee9;
  animation: ${slowSpin} 8s linear infinite;
`;

const SelectorCenter = styled(Link)`
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11.5px;
  font-weight: 700;
  letter-spacing: 0.04em;
  color: #f1f5f9;
  text-decoration: none;
  transition: color 0.15s ease;
  flex: 1;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;

  &:hover {
    color: #388ee9;
  }
`;

const SpinTriggerBtn = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 10px;
  background: rgba(56, 142, 233, 0.14);
  border: 1px solid rgba(56, 142, 233, 0.45);
  border-radius: 4px;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: #93c5fd;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.15s ease;

  &:hover {
    background: #388ee9;
    border-color: #388ee9;
    color: #ffffff;
  }

  &:active {
    transform: scale(0.97);
  }
`;

/* ------------------------------------------------------------------ */
/*  Stat Grid                                                         */
/* ------------------------------------------------------------------ */

const StatGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  max-width: 440px;
  gap: 24px;
  margin-bottom: 24px;
  padding-bottom: 20px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);

  @media (max-width: 640px) {
    gap: 16px;
    max-width: 100%;
  }
`;

const StatItem = styled.div<{ $hasBorder?: boolean }>`
  display: flex;
  flex-direction: column;
  position: relative;

  ${({ $hasBorder }) =>
    $hasBorder &&
    `
    &::after {
      content: "";
      position: absolute;
      right: -12px;
      top: 15%;
      height: 70%;
      width: 1px;
      background: rgba(255, 255, 255, 0.08);
    }
  `}
`;

const StatVal = styled.div`
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif;
  font-size: clamp(24px, 2.5vw, 32px);
  font-weight: 800;
  letter-spacing: -0.03em;
  color: #ffffff;
  margin-bottom: 4px;
`;

const StatSub = styled.div`
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: #64748b;
`;

/* ------------------------------------------------------------------ */
/*  Audio Deck Status Bar                                             */
/* ------------------------------------------------------------------ */

const AudioDeckBar = styled.div<{ $isPlugged: boolean }>`
  display: flex;
  align-items: center;
  gap: 10px;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: ${({ $isPlugged }) => ($isPlugged ? "#4ade80" : "#717888")};
  margin-bottom: 24px;
  transition: color 0.3s ease;
`;

const EqBars = styled.div`
  display: flex;
  align-items: flex-end;
  gap: 2.5px;
  height: 16px;
  width: 16px;

  span {
    width: 2.5px;
    background: currentColor;
    border-radius: 1px;
  }

  span:nth-child(1) { height: 6px; }
  span:nth-child(2) { height: 12px; }
  span:nth-child(3) { height: 8px; }
  span:nth-child(4) { height: 14px; }

  &.playing {
    span:nth-child(1) { animation: ${eqBounce1} 0.7s infinite ease-in-out; }
    span:nth-child(2) { animation: ${eqBounce2} 0.9s infinite ease-in-out; }
    span:nth-child(3) { animation: ${eqBounce3} 0.6s infinite ease-in-out; }
    span:nth-child(4) { animation: ${eqBounce4} 0.8s infinite ease-in-out; }
  }
`;

/* ------------------------------------------------------------------ */
/*  Footer Links                                                      */
/* ------------------------------------------------------------------ */

const FooterRow = styled.footer`
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 16px;
  font-size: 12.5px;
  font-weight: 500;
  color: #8892a4;
`;

const LinksGroup = styled.div`
  display: flex;
  align-items: center;
  gap: 18px;
  flex-wrap: wrap;

  a,
  button {
    color: #8892a4;
    text-decoration: none;
    transition: color 0.15s ease;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    background: none;
    border: none;
    padding: 0;
    font-size: inherit;
    font-family: inherit;
    cursor: pointer;

    &:hover {
      color: #ffffff;
    }
  }
`;

const ModelEtching = styled.span`
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 10px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #475569;
`;

/* ------------------------------------------------------------------ */
/*  Synced Menu Tracks (matches HomeView order on the iPod screen)    */
/* ------------------------------------------------------------------ */

const TRACK_LIST = [
  { id: "projects", label: "01 / PROJECTS — 3D SUITCASE DECK", href: "/projects", external: false },
  { id: "experience", label: "02 / EXPERIENCE — KHWAAISHAI & DDITLAB", href: "/experience", external: false },
  { id: "honors", label: "03 / HONORS — APPLE SSC '26 & 9× WINS", href: "/honors", external: false },
  { id: "about", label: "04 / ABOUT — STACK, DESIGN & LEADERSHIP", href: "/about", external: false },
  { id: "contact", label: "05 / CONTACT — BACKPLATE & CONNECT", href: "/contact", external: false },
  { id: "resume", label: "06 / RESUME PDF — DOWNLOAD CV", href: "/Vansh-SDE.pdf", external: true },
];

interface HomeHeroProps {
  onOpenCommandMenu?: () => void;
  onTriggerIpod?: () => void;
}

const TechStackRow = styled.div`
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
  margin-bottom: 22px;
`;

const TechTag = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 9px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.09);
  border-radius: 20px;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 10.5px;
  color: #94a3b8;
  letter-spacing: 0.02em;
  transition: all 0.15s ease;
  user-select: none;

  &:hover {
    background: rgba(255, 255, 255, 0.08);
    border-color: rgba(56, 142, 233, 0.45);
    color: #ffffff;
    transform: translateY(-1px);
  }

  span.icon {
    font-size: 10px;
    color: #388ee9;
  }
`;

const CommandTriggerPill = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 4px 12px;
  background: rgba(56, 142, 233, 0.1);
  border: 1px solid rgba(56, 142, 233, 0.35);
  border-radius: 20px;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif;
  font-size: 11.5px;
  font-weight: 500;
  color: #93c5fd;
  cursor: pointer;
  transition: all 0.15s ease;

  &:hover {
    background: rgba(56, 142, 233, 0.2);
    border-color: rgba(56, 142, 233, 0.65);
    color: #ffffff;
    transform: translateY(-1px);
  }

  kbd {
    padding: 1px 5px;
    background: rgba(255, 255, 255, 0.1);
    border: 1px solid rgba(255, 255, 255, 0.15);
    border-radius: 4px;
    font-size: 10px;
    font-family: ui-monospace, monospace;
    color: #ffffff;
  }
`;

export default function HomeHero({
  onOpenCommandMenu,
  onTriggerIpod,
}: HomeHeroProps = {}) {
  const { isPlaying, currentTrack, togglePlay } = useAudio();
  const [copied, setCopied] = useState(false);
  const [trackIndex, setTrackIndex] = useState(0);
  const [stripPulse, setStripPulse] = useState(false);

  // Sync live with the iPod's HomeView scroll selection
  useEffect(() => {
    const handleIpodSelection = (e: Event) => {
      const detail = (e as CustomEvent<{ viewId?: string; index?: number }>).detail;
      if (detail?.viewId === "home" && typeof detail.index === "number") {
        setTrackIndex(detail.index % TRACK_LIST.length);
        setStripPulse(true);
        setTimeout(() => setStripPulse(false), 350);
      }
    };
    window.addEventListener("ipodselection", handleIpodSelection);
    return () => window.removeEventListener("ipodselection", handleIpodSelection);
  }, []);

  const activeTrack = TRACK_LIST[trackIndex] ?? TRACK_LIST[0];

  const handleCopyEmail = () => {
    navigator.clipboard.writeText("vanshnagpal21@gmail.com");
    playConfirmChime();
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  const handleNudgeIpod = () => {
    ensureAudioUnlocked();
    onTriggerIpod?.();
    dispatchForwardScrollEvent(0);
  };

  return (
    <HeroWrapper>
      {/* Monospace Metadata Header */}
      <MetaHeader>
        <span className="live-dot" aria-hidden="true" />
        <span>DELHI, IN · 28.61° N</span>
        <span className="accent">//</span>
        <span>FULL-STACK · iOS · DESIGN</span>
      </MetaHeader>

      {/* Main Heading Typography with Clear iPod Invitation */}
      <MainTitle>
        <span className="name">This is Vansh.</span>
        <span className="tagline">
          To know more about me,{" "}
          <IpodInlineCta
            type="button"
            onClick={handleNudgeIpod}
            title="Highlight & spin the iPod wheel on the right"
          >
            use my iPod →
          </IpodInlineCta>
        </span>
      </MainTitle>

      {/* Narrative Bio */}
      <NarrativeText>
        CS undergrad at VIPS-TC engineering native iOS worlds &amp; crisp full-stack software.{" "}
        <strong>Apple Swift Student Challenge 2026 Winner</strong>, 9× Hackathon Winner, and previously building at KhwaaishAI &amp; DDITLAB.
      </NarrativeText>

      {/* Interactive Tech Stack Tags */}
      <TechStackRow>
        <TechTag><span className="icon"></span> Swift &amp; SwiftUI</TechTag>
        <TechTag><span className="icon">▲</span> Next.js 16</TechTag>
        <TechTag><span className="icon">✦</span> TypeScript</TechTag>
        <TechTag><span className="icon">●</span> SceneKit &amp; 3D</TechTag>
        <TechTag><span className="icon">◆</span> Node.js</TechTag>
        {onOpenCommandMenu && (
          <CommandTriggerPill
            type="button"
            onClick={() => {
              playClickTick();
              onOpenCommandMenu();
            }}
            title="Open Command Palette (⌘K)"
          >
            <span>⌘ Quick Jump</span>
            <kbd>⌘K</kbd>
          </CommandTriggerPill>
        )}
      </TechStackRow>

      {/* Live Synced iPod Guide / Spin Cue Strip */}
      <SelectorCard $pulse={stripPulse}>
        <SelectorLeft>
          <MiniWheelGlyph viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="9" strokeOpacity="0.45" />
            <circle cx="12" cy="12" r="3" fill="currentColor" />
            <path d="M12 3v3" strokeLinecap="round" />
          </MiniWheelGlyph>
          <span>ON IPOD &gt;</span>
        </SelectorLeft>

        <SelectorCenter
          href={activeTrack.href}
          target={activeTrack.external ? "_blank" : undefined}
          rel={activeTrack.external ? "noopener noreferrer" : undefined}
          onClick={() => playClickTick()}
          title={`Open ${activeTrack.label}`}
        >
          {activeTrack.label}
        </SelectorCenter>

        <SpinTriggerBtn
          type="button"
          onClick={handleNudgeIpod}
          title="Click to spin the iPod menu down one item"
        >
          <span>Spin ↻</span>
        </SpinTriggerBtn>
      </SelectorCard>

      {/* Stat Grid — 2 Focused Acumen Podiums (Monochrome Hardware Ledger) */}
      <StatGrid>
        <StatItem $hasBorder>
          <StatVal>SSC &apos;26</StatVal>
          <StatSub>APPLE GLOBAL WINNER</StatSub>
        </StatItem>
        <StatItem>
          <StatVal>9×</StatVal>
          <StatSub>HACKATHON PODIUMS</StatSub>
        </StatItem>
      </StatGrid>

      {/* Audio Deck Status */}
      <AudioDeckBar
        $isPlugged={isPlaying}
        onClick={() => togglePlay()}
        style={{ cursor: "pointer" }}
        title="Click to toggle Lo-Fi Soundtrack"
      >
        <EqBars className={isPlaying ? "playing" : ""}>
          <span />
          <span />
          <span />
          <span />
        </EqBars>
        {isPlaying ? (
          <span>
            AUDIO DECK: NOW PLAYING {currentTrack?.name || "LO-FI DRIFT"} · CLICK WHEEL ▶‖ TO PAUSE
          </span>
        ) : (
          <span>AUDIO DECK: LO-FI SOUNDTRACK · CLICK WHEEL ▶‖ TO PLAY</span>
        )}
      </AudioDeckBar>

      {/* Footer Links & Chassis Etching */}
      <FooterRow>
        <LinksGroup>
          <a
            href="https://github.com/VanshNagpal10"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => playClickTick()}
          >
            GitHub ↗
          </a>
          <a
            href="https://linkedin.com/in/vanshnagpal27"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => playClickTick()}
          >
            LinkedIn ↗
          </a>
          <a
            href="https://x.com/VanshNagpal_27"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => playClickTick()}
          >
            X ↗
          </a>
          <button
            type="button"
            onClick={handleCopyEmail}
            title="Click to copy email address"
          >
            {copied ? "✓ Copied!" : "vanshnagpal21@gmail.com"}
          </button>
        </LinksGroup>

        <ModelEtching>MODEL VN-2026</ModelEtching>
      </FooterRow>
    </HeroWrapper>
  );
}
