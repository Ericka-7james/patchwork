import { useEffect, useState } from "react";

import { COMPONENT_CONTENT } from "../../content/common/componentContent";

import "./styles/LoadingOverlay.css";

/** Default delay before a loading overlay becomes visible. */
const DEFAULT_DELAY = 300;

/**
 * Renders the delayed portion of the loading overlay.
 *
 * Delaying the overlay prevents brief operations from flashing a loading
 * indicator on screen. Operations that exceed the configured delay receive
 * the full loading treatment.
 *
 * @param {Object} props Component properties.
 * @param {string} props.message Loading message displayed to the user.
 * @param {number} props.delay Delay in milliseconds before rendering.
 * @param {boolean} props.fullScreen Whether the overlay fills the viewport.
 * @return {JSX.Element|null} Loading overlay after the delay has elapsed.
 */
function DelayedLoadingOverlay({ message, delay, fullScreen }) {
  const [shouldShow, setShouldShow] = useState(delay <= 0);

  useEffect(() => {
    if (delay <= 0) {
      return undefined;
    }

    const timeoutId = window.setTimeout(() => {
      setShouldShow(true);
    }, delay);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [delay]);

  if (!shouldShow) {
    return null;
  }

  return (
    <div
      className={`loading-overlay ${
        fullScreen ? "loading-overlay-fullscreen" : ""
      }`}
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <div className="loading-overlay-content">
        <div className="loading-overlay-spinner" aria-hidden="true">
          <img
            src="/PatchWorkLogo.png"
            alt=""
            className="loading-overlay-logo"
          />
        </div>

        <p>{message}</p>
      </div>
    </div>
  );
}

/**
 * Displays the shared PatchWork loading indicator.
 *
 * The overlay waits briefly by default so fast operations do not cause visual
 * flicker. A zero or negative delay renders the loading state immediately.
 *
 * The decorative PatchWork logo is hidden from assistive technology while the
 * loading message is announced through the status region.
 *
 * @param {Object} props Component properties.
 * @param {string} props.message Loading message displayed to the user.
 * @param {boolean} props.isLoading Whether loading is currently active.
 * @param {number} props.delay Delay in milliseconds before displaying.
 * @param {boolean} props.fullScreen Whether the overlay fills the viewport.
 * @return {JSX.Element|null} Loading indicator when loading is active.
 */
function LoadingOverlay({
  message = COMPONENT_CONTENT.loadingOverlay.defaultMessage,
  isLoading = true,
  delay = DEFAULT_DELAY,
  fullScreen = false,
}) {
  if (!isLoading) {
    return null;
  }

  /*
   * Remount the delayed renderer when the delay changes so its visibility
   * state always corresponds to the current timing configuration.
   */
  return (
    <DelayedLoadingOverlay
      key={delay}
      message={message}
      delay={delay}
      fullScreen={fullScreen}
    />
  );
}

export default LoadingOverlay;
