import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import styled, { css } from "styled-components";
import FastForwardIcon from "./icons/FastForwardIcon";
import MenuIcon from "./icons/MenuIcon";
import PlayPauseIcon from "./icons/PlayPauseIcon";
import RewindIcon from "./icons/RewindIcon";
import {
  checkIsPointWithinElement,
  getAngleBetweenPoints,
  getCircularBoundingInfo,
  normalizeAngleDelta,
} from "./helpers";
import { DeviceThemeName, getTheme } from "@/utils/themes";
import { useEventListener, useSettings } from "@/hooks";
import {
  dispatchBackClickEvent,
  dispatchCenterClickEvent,
  dispatchCenterLongClickEvent,
  dispatchForwardClickEvent,
  dispatchKeyboardEvent,
  dispatchMenuClickEvent,
  dispatchMenuLongPressEvent,
  dispatchPlayPauseClickEvent,
  dispatchScrollEvent,
} from "@/utils/events";
import { useLongPressHandler } from "@/hooks/navigation/useLongPressHandler";
import { Screen } from "@/utils/constants";
import {
  ANGLE_OFFSET_THRESHOLD,
  PAN_THRESHOLD,
  TOUCH_ANGLE_OFFSET_THRESHOLD,
  TOUCH_PAN_THRESHOLD,
  VELOCITY_TIMEOUT_MS,
} from "./constants";
import { ScrollDirection } from "./sharedTypes";
import { ensureAudioUnlocked } from "@/utils/audio";

type RootContainerProps = {
  $deviceTheme: DeviceThemeName;
  $isDragging?: boolean;
  size?: number;
};

const RootContainer = styled.div<RootContainerProps>`
  display: grid;
  position: relative;
  border-radius: 50%;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
  cursor: ${({ $isDragging }) => ($isDragging ? "grabbing" : "grab")};

  ${({ size = 220, $deviceTheme }) => css`
    width: ${size}px;
    height: ${size}px;
    background-color: ${getTheme($deviceTheme).clickwheel.background};
    border: 1px solid ${getTheme($deviceTheme).clickwheel.centerButton.outline};

    ${Screen.XS.MediaQuery} {
      width: ${size * 0.8}px;
      height: ${size * 0.8}px;
    }
  `}
`;

const ButtonContainer = styled.div<{
  $placement: string;
}>`
  position: absolute;
  place-self: ${(props) => props.$placement};
  padding: 12px;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
  cursor: pointer;
`;

type CenterButtonProps = {
  $deviceTheme: DeviceThemeName;
  size: number;
};

const CenterButton = styled.div<CenterButtonProps>`
  user-select: none;
  border-radius: 50%;
  cursor: pointer;

  ${({ $deviceTheme, size }) => css`
    width: ${size}px;
    height: ${size}px;
    border: 1px solid ${getTheme($deviceTheme).clickwheel.centerButton.outline};
    background: ${getTheme($deviceTheme).clickwheel.centerButton.background};
    box-shadow: ${getTheme($deviceTheme).clickwheel.centerButton.boxShadow} 0px
      1em 3em inset;
  `}

  &:active {
    opacity: 0.8;
  }
`;

const CENTER_BUTTON_SIZE = 90;
const WHEEL_PIXEL_THRESHOLD = 60;

export const ClickWheel = () => {
  const { deviceTheme } = useSettings();

  const iconColor = useMemo(
    () => getTheme(deviceTheme).clickwheel.button,
    [deviceTheme]
  );

  const rootContainerRef = useRef<HTMLDivElement>(null);
  const centerButtonRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLDivElement>(null);
  const rewindButtonRef = useRef<HTMLDivElement>(null);
  const fastForwardButtonRef = useRef<HTMLDivElement>(null);
  const playPauseButtonRef = useRef<HTMLDivElement>(null);

  const [isDragging, setIsDragging] = useState(false);

  const isDraggingRef = useRef(false);
  const activePointerIdRef = useRef<number | null>(null);
  const hasScrolledRef = useRef(false);
  const startPointRef = useRef({ x: 0, y: 0 });
  const lastAngleRef = useRef(0);
  const accumulatedAngleRef = useRef(0);
  const isTouchRef = useRef(false);

  const lastScrollTimeRef = useRef(0);
  const velocityRef = useRef(0);
  const lastDirectionRef = useRef<ScrollDirection | null>(null);

  const wheelDeltaAccRef = useRef(0);
  const lastWheelEventTimeRef = useRef(0);

  const emitScrollTick = useCallback(
    (direction: ScrollDirection, useVelocity = true) => {
      if (!useVelocity) {
        velocityRef.current = 0;
        lastScrollTimeRef.current = performance.now();
        lastDirectionRef.current = direction;
        dispatchScrollEvent(direction, 0);
        return;
      }

      const now = performance.now();
      const timeSinceLastTick = now - lastScrollTimeRef.current;
      const directionChanged = direction !== lastDirectionRef.current;

      if (
        directionChanged ||
        lastScrollTimeRef.current === 0 ||
        timeSinceLastTick > VELOCITY_TIMEOUT_MS
      ) {
        velocityRef.current = 0;
      } else {
        // Clamp minimum interval to 16ms (~60fps) so sub-frame bursts don't spike velocity
        const rawVelocity = 1000 / Math.max(16, timeSinceLastTick);
        velocityRef.current = (15 * velocityRef.current + rawVelocity) / 16;
      }

      lastScrollTimeRef.current = now;
      lastDirectionRef.current = direction;

      dispatchScrollEvent(direction, velocityRef.current);
    },
    []
  );

  const handleWheelPress = useCallback((point: { x: number; y: number }) => {
    if (checkIsPointWithinElement(point, rewindButtonRef.current)) {
      dispatchBackClickEvent();
    } else if (checkIsPointWithinElement(point, fastForwardButtonRef.current)) {
      dispatchForwardClickEvent();
    } else if (checkIsPointWithinElement(point, playPauseButtonRef.current)) {
      dispatchPlayPauseClickEvent();
    }
  }, []);

  const handlePointerDown = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      ensureAudioUnlocked();

      // Do not start a wheel rotation drag when pressing the center select button
      if (
        checkIsPointWithinElement(
          { x: event.clientX, y: event.clientY },
          centerButtonRef.current
        )
      ) {
        return;
      }

      if (!rootContainerRef.current) return;

      const { centerPoint } = getCircularBoundingInfo(
        rootContainerRef.current.getBoundingClientRect()
      );

      isDraggingRef.current = true;
      setIsDragging(true);
      activePointerIdRef.current = event.pointerId;
      isTouchRef.current = event.pointerType === "touch";
      hasScrolledRef.current = false;
      startPointRef.current = { x: event.clientX, y: event.clientY };
      lastAngleRef.current = getAngleBetweenPoints(
        { x: event.clientX, y: event.clientY },
        centerPoint
      );
      accumulatedAngleRef.current = 0;
    },
    []
  );

  // Global window pointer move/up listeners use clientX/clientY directly so
  // circular rotation stays accurate regardless of page scrollY or cursor exit.
  useEffect(() => {
    const handlePointerMove = (event: PointerEvent) => {
      if (!isDraggingRef.current || !rootContainerRef.current) return;
      if (
        activePointerIdRef.current !== null &&
        event.pointerId !== activePointerIdRef.current
      ) {
        return;
      }

      const { centerPoint } = getCircularBoundingInfo(
        rootContainerRef.current.getBoundingClientRect()
      );

      const dxFromCenter = event.clientX - centerPoint.x;
      const dyFromCenter = event.clientY - centerPoint.y;
      const distFromCenter = Math.hypot(dxFromCenter, dyFromCenter);

      // Ignore noisy angle jumps right on top of the geometric center
      if (distFromCenter < 12) return;

      const currentAngle = getAngleBetweenPoints(
        { x: event.clientX, y: event.clientY },
        centerPoint
      );
      const delta = normalizeAngleDelta(currentAngle, lastAngleRef.current);
      lastAngleRef.current = currentAngle;
      accumulatedAngleRef.current += delta;

      const threshold = isTouchRef.current
        ? TOUCH_ANGLE_OFFSET_THRESHOLD
        : ANGLE_OFFSET_THRESHOLD;

      while (Math.abs(accumulatedAngleRef.current) >= threshold) {
        hasScrolledRef.current = true;
        const direction: ScrollDirection =
          accumulatedAngleRef.current > 0 ? "clockwise" : "counter-clockwise";
        accumulatedAngleRef.current -=
          Math.sign(accumulatedAngleRef.current) * threshold;
        emitScrollTick(direction);
      }
    };

    const endDrag = (event: PointerEvent) => {
      if (!isDraggingRef.current) return;
      if (
        activePointerIdRef.current !== null &&
        event.pointerId !== activePointerIdRef.current
      ) {
        return;
      }

      const deltaX = event.clientX - startPointRef.current.x;
      const deltaY = event.clientY - startPointRef.current.y;
      const distance = Math.hypot(deltaX, deltaY);

      const panThreshold = isTouchRef.current
        ? TOUCH_PAN_THRESHOLD
        : PAN_THRESHOLD;
      const isPressEvent = !hasScrolledRef.current && distance < panThreshold;

      if (isPressEvent && event.type === "pointerup") {
        handleWheelPress({
          x: event.clientX,
          y: event.clientY,
        });
      }

      isDraggingRef.current = false;
      setIsDragging(false);
      activePointerIdRef.current = null;
      accumulatedAngleRef.current = 0;
      velocityRef.current = 0;
      lastScrollTimeRef.current = 0;
      lastDirectionRef.current = null;

      setTimeout(() => {
        hasScrolledRef.current = false;
      }, 60);
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", endDrag);
    window.addEventListener("pointercancel", endDrag);

    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", endDrag);
      window.removeEventListener("pointercancel", endDrag);
    };
  }, [emitScrollTick, handleWheelPress]);

  // Native non-passive wheel listener so mouse wheel & two-finger trackpad
  // gestures over the ClickWheel scroll the iPod menu without drifting the page.
  useEffect(() => {
    const el = rootContainerRef.current;
    if (!el) return;

    const handleWheel = (event: WheelEvent) => {
      event.preventDefault();
      ensureAudioUnlocked();

      const now = performance.now();
      if (now - lastWheelEventTimeRef.current > 180) {
        wheelDeltaAccRef.current = 0;
      }
      lastWheelEventTimeRef.current = now;

      const rawDelta =
        Math.abs(event.deltaY) >= Math.abs(event.deltaX)
          ? event.deltaY
          : event.deltaX;
      const multiplier = event.deltaMode === 1 ? 16 : 1;
      wheelDeltaAccRef.current += rawDelta * multiplier;

      while (Math.abs(wheelDeltaAccRef.current) >= WHEEL_PIXEL_THRESHOLD) {
        const direction: ScrollDirection =
          wheelDeltaAccRef.current > 0 ? "clockwise" : "counter-clockwise";
        wheelDeltaAccRef.current -=
          Math.sign(wheelDeltaAccRef.current) * WHEEL_PIXEL_THRESHOLD;
        emitScrollTick(direction, false);
      }
    };

    el.addEventListener("wheel", handleWheel, { passive: false });
    return () => {
      el.removeEventListener("wheel", handleWheel);
    };
  }, [emitScrollTick]);

  const handleKeyPress = useCallback((event: KeyboardEvent) => {
    ensureAudioUnlocked();
    dispatchKeyboardEvent(event.key);
  }, []);

  const handleCenterButtonPress = useCallback(() => {
    ensureAudioUnlocked();
    if (hasScrolledRef.current) {
      return;
    }
    dispatchCenterClickEvent();
  }, []);

  const handleCenterButtonLongPress = useCallback(() => {
    dispatchCenterLongClickEvent();
  }, []);

  const handleMenuButtonPress = useCallback(() => {
    ensureAudioUnlocked();
    if (hasScrolledRef.current) {
      return;
    }
    dispatchMenuClickEvent();
  }, []);

  const handleMenuButtonLongPress = useCallback(() => {
    if (hasScrolledRef.current) {
      return;
    }
    dispatchMenuLongPressEvent();
  }, []);

  useEventListener("keydown", handleKeyPress);

  // Pre-unlock Web Audio on the first user click/key anywhere on the page so
  // even mouse-wheel / trackpad scrolling over the ClickWheel plays sound right away.
  useEffect(() => {
    const unlock = () => ensureAudioUnlocked();
    window.addEventListener("pointerdown", unlock, { once: true, passive: true });
    window.addEventListener("keydown", unlock, { once: true, passive: true });
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  const longPressHandlerProps = useLongPressHandler({
    onPress: handleCenterButtonPress,
    onLongPress: handleCenterButtonLongPress,
  });

  const menuLongPressHandlerProps = useLongPressHandler({
    onPress: handleMenuButtonPress,
    onLongPress: handleMenuButtonLongPress,
  });

  return (
    <RootContainer
      $deviceTheme={deviceTheme}
      $isDragging={isDragging}
      onPointerDown={handlePointerDown}
      ref={rootContainerRef}
    >
      <ButtonContainer
        ref={menuButtonRef}
        $placement="start center"
        {...menuLongPressHandlerProps}
      >
        <MenuIcon color={iconColor} />
      </ButtonContainer>
      <ButtonContainer ref={rewindButtonRef} $placement="center start">
        <RewindIcon color={iconColor} />
      </ButtonContainer>
      <ButtonContainer $placement="center">
        <CenterButton
          ref={centerButtonRef}
          size={CENTER_BUTTON_SIZE}
          $deviceTheme={deviceTheme}
          {...longPressHandlerProps}
        />
      </ButtonContainer>
      <ButtonContainer ref={fastForwardButtonRef} $placement="center end">
        <FastForwardIcon color={iconColor} />
      </ButtonContainer>
      <ButtonContainer ref={playPauseButtonRef} $placement="end center">
        <PlayPauseIcon color={iconColor} />
      </ButtonContainer>
    </RootContainer>
  );
};
