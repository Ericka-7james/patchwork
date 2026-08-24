import { useEffect, useState } from "react";

import LoadingOverlay from "../common/LoadingOverlay";

import { PROFILE_MODAL_CONTENT } from "../../content/profile/profileModalContent";

import "./styles/ExperienceModal.css";

/**
 * Creates a safe editable copy of an experience entry.
 *
 * @param {*} experience Source experience.
 * @return {Object} Editable experience draft.
 */
function createDraft(experience) {
  return {
    ...experience,

    heading: typeof experience?.heading === "string" ? experience.heading : "",

    bullets: Array.isArray(experience?.bullets) ? [...experience.bullets] : [],

    hidden: experience?.hidden === true,
  };
}

/**
 * Displays an editor for a single resume experience entry.
 *
 * Users can edit the heading and bullets, add or remove bullets, and control
 * whether the experience appears on the generated resume. The editor is locked
 * while changes are being persisted.
 *
 * @param {Object} props Component properties.
 * @param {Object|null} props.experience Experience being edited.
 * @param {Function} props.onClose Closes the modal.
 * @param {Function} props.onApply Persists the edited experience.
 * @return {JSX.Element|null} Experience editor or null without an experience.
 */
function ExperienceModal({ experience, onClose, onApply }) {
  const content = PROFILE_MODAL_CONTENT.experience;

  const [draft, setDraft] = useState(() => createDraft(experience));

  const [isSaving, setIsSaving] = useState(false);

  /*
   * Escape closes the editor only when no save operation is active.
   */
  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === "Escape" && !isSaving) {
        onClose();
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isSaving, onClose]);

  if (!experience) {
    return null;
  }

  function handleHeadingChange(event) {
    setDraft((currentDraft) => ({
      ...currentDraft,
      heading: event.target.value,
    }));
  }

  function handleBulletChange(index, value) {
    setDraft((currentDraft) => ({
      ...currentDraft,

      bullets: currentDraft.bullets.map((bullet, bulletIndex) =>
        bulletIndex === index ? value : bullet
      ),
    }));
  }

  function handleAddBullet() {
    setDraft((currentDraft) => ({
      ...currentDraft,
      bullets: [...currentDraft.bullets, ""],
    }));
  }

  function handleRemoveBullet(index) {
    setDraft((currentDraft) => ({
      ...currentDraft,

      bullets: currentDraft.bullets.filter(
        (_, bulletIndex) => bulletIndex !== index
      ),
    }));
  }

  function handleVisibilityToggle() {
    setDraft((currentDraft) => ({
      ...currentDraft,
      hidden: !currentDraft.hidden,
    }));
  }

  /**
   * Cleans and persists the current experience draft.
   *
   * Empty bullets are removed before the draft is sent to the parent.
   *
   * @param {React.FormEvent<HTMLFormElement>} event Submit event.
   * @return {Promise<void>}
   */
  async function handleSubmit(event) {
    event.preventDefault();

    if (isSaving) {
      return;
    }

    const heading = draft.heading.trim();

    if (!heading) {
      return;
    }

    const nextExperience = {
      ...draft,
      heading,

      bullets: draft.bullets
        .map((bullet) => (typeof bullet === "string" ? bullet.trim() : ""))
        .filter(Boolean),

      hidden: draft.hidden === true,
    };

    setIsSaving(true);

    try {
      await onApply(nextExperience);
    } finally {
      setIsSaving(false);
    }
  }

  /**
   * Closes the modal when the background itself is pressed.
   *
   * @param {React.MouseEvent<HTMLDivElement>} event Mouse event.
   */
  function handleOverlayMouseDown(event) {
    if (event.target === event.currentTarget && !isSaving) {
      onClose();
    }
  }

  return (
    <div
      className="experience-modal-overlay"
      onMouseDown={handleOverlayMouseDown}
    >
      <section
        className="experience-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="experience-modal-title"
        aria-busy={isSaving}
      >
        <LoadingOverlay
          isLoading={isSaving}
          message={content.messages.saving}
        />

        <div className="experience-modal-header">
          <div>
            <span className="experience-modal-eyebrow">{content.eyebrow}</span>

            <h2 id="experience-modal-title">{content.title}</h2>
          </div>

          <button
            type="button"
            className="experience-modal-close"
            aria-label={content.actions.close}
            onClick={onClose}
            disabled={isSaving}
          >
            ×
          </button>
        </div>

        <form className="experience-modal-form" onSubmit={handleSubmit}>
          <label className="experience-modal-field">
            <span>{content.fields.heading}</span>

            <textarea
              value={draft.heading}
              onChange={handleHeadingChange}
              rows={3}
              required
              disabled={isSaving}
            />
          </label>

          <div className="experience-modal-bullets">
            <div className="experience-modal-section-heading">
              <span>{content.fields.bullets}</span>

              <button
                type="button"
                className="button button-small button-outline"
                onClick={handleAddBullet}
                disabled={isSaving}
              >
                {content.actions.addBullet}
              </button>
            </div>

            {draft.bullets.length > 0 ? (
              <div className="experience-modal-bullet-list">
                {draft.bullets.map((bullet, index) => (
                  <div
                    className="experience-modal-bullet"
                    key={`experience-bullet-${index}`}
                  >
                    <textarea
                      value={bullet}
                      onChange={(event) =>
                        handleBulletChange(index, event.target.value)
                      }
                      rows={3}
                      aria-label={`Bullet ${index + 1}`}
                      disabled={isSaving}
                    />

                    <button
                      type="button"
                      className="experience-modal-remove"
                      onClick={() => handleRemoveBullet(index)}
                      aria-label={`${content.actions.removeBullet} bullet ${
                        index + 1
                      }`}
                      disabled={isSaving}
                    >
                      {content.actions.removeBullet}
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="experience-modal-empty">
                {content.messages.emptyBullets}
              </p>
            )}
          </div>

          <div className="experience-modal-footer">
            <button
              type="button"
              className="button button-small button-outline"
              onClick={handleVisibilityToggle}
              disabled={isSaving}
            >
              {draft.hidden
                ? content.actions.showOnResume
                : content.actions.hideFromResume}
            </button>

            <div className="experience-modal-footer-actions">
              <button
                type="button"
                className="button button-small button-outline"
                onClick={onClose}
                disabled={isSaving}
              >
                {content.actions.cancel}
              </button>

              <button
                type="submit"
                className="button button-small"
                disabled={!draft.heading.trim() || isSaving}
              >
                {content.actions.done}
              </button>
            </div>
          </div>
        </form>
      </section>
    </div>
  );
}

export default ExperienceModal;
