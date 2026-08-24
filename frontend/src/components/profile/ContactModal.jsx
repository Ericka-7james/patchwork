import { useEffect, useState } from "react";

import LoadingOverlay from "../common/LoadingOverlay";

import { PROFILE_MODAL_CONTENT } from "../../content/profile/profileModalContent";

import { getCitySuggestions } from "../../services/locationService";

import {
  createContactDraft,
  normalizeLocation,
  normalizeOtherDraft,
  OTHER_ITEM_MAX_LENGTH,
  OTHER_MAX_ITEMS,
  splitOtherItems,
} from "./contactModalUtils";

import "./styles/ContactModal.css";

/**
 * Displays the editable resume contact-information modal.
 *
 * The modal maintains a local draft, normalizes persisted contact values, and
 * provides debounced city suggestions while the location field is focused.
 * All controls are locked while changes are being saved.
 *
 * @param {Object} props Component properties.
 * @param {Object|null} props.contact Existing contact information.
 * @param {Function} props.onClose Closes the modal.
 * @param {Function} props.onApply Persists updated contact information.
 * @return {JSX.Element} Contact-information editor.
 */
function ContactModal({ contact, onClose, onApply }) {
  const content = PROFILE_MODAL_CONTENT.contact;

  const [draft, setDraft] = useState(() => createContactDraft(contact));

  const [isSaving, setIsSaving] = useState(false);

  const [locationSuggestions, setLocationSuggestions] = useState([]);

  const [isLoadingLocations, setIsLoadingLocations] = useState(false);

  const [isLocationFocused, setIsLocationFocused] = useState(false);

  /*
   * Escape closes the modal only when a save operation is not active.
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

  /*
   * Debounce city suggestion requests while the location field is active.
   * Stale requests are ignored when the query changes or the effect cleans up.
   */
  useEffect(() => {
    const query = draft.location.trim();

    if (query.length < 2 || !isLocationFocused) {
      return undefined;
    }

    let isActive = true;

    const timeoutId = window.setTimeout(async () => {
      setIsLoadingLocations(true);

      try {
        const suggestions = await getCitySuggestions(query);

        if (!isActive) {
          return;
        }

        setLocationSuggestions(
          suggestions.filter((suggestion) => suggestion !== draft.location)
        );
      } catch {
        if (isActive) {
          setLocationSuggestions([]);
        }
      } finally {
        if (isActive) {
          setIsLoadingLocations(false);
        }
      }
    }, 300);

    return () => {
      isActive = false;

      window.clearTimeout(timeoutId);
    };
  }, [draft.location, isLocationFocused]);

  function handleFieldChange(event) {
    const { name, value } = event.target;

    if (name === "location") {
      setLocationSuggestions([]);
      setIsLoadingLocations(false);
    }

    setDraft((currentDraft) => ({
      ...currentDraft,

      [name]: name === "other" ? normalizeOtherDraft(value) : value,
    }));
  }

  function handleOtherKeyDown(event) {
    if (event.key !== "Enter" && event.key !== ",") {
      return;
    }

    const itemCount = draft.other
      .split("\n")
      .filter((item) => item.trim().length > 0).length;

    if (itemCount >= OTHER_MAX_ITEMS) {
      event.preventDefault();
    }
  }

  function handleLocationSelect(suggestion) {
    setDraft((currentDraft) => ({
      ...currentDraft,
      location: suggestion,
    }));

    setLocationSuggestions([]);
    setIsLoadingLocations(false);
    setIsLocationFocused(false);
  }

  /**
   * Normalizes and persists the current contact draft.
   *
   * @param {React.FormEvent<HTMLFormElement>} event Submit event.
   * @return {Promise<void>}
   */
  async function handleSubmit(event) {
    event.preventDefault();

    if (isSaving) {
      return;
    }

    const nextContact = {
      location: normalizeLocation(draft.location),
      email: draft.email.trim(),
      phone: draft.phone.trim(),
      linkedin: draft.linkedin.trim(),
      github: draft.github.trim(),
      website: draft.website.trim(),
      portfolio: draft.portfolio.trim(),
      other: splitOtherItems(draft.other),
    };

    setIsSaving(true);

    try {
      await onApply(nextContact);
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

  const otherItemsUsed = draft.other
    .split("\n")
    .filter((item) => item.trim().length > 0).length;

  const currentOtherItem = draft.other.split("\n").at(-1) ?? "";

  const currentOtherCharacterCount = Math.min(
    currentOtherItem.length,
    OTHER_ITEM_MAX_LENGTH
  );

  return (
    <div className="contact-modal-overlay" onMouseDown={handleOverlayMouseDown}>
      <section
        className="contact-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="contact-modal-title"
        aria-busy={isSaving}
      >
        <LoadingOverlay
          isLoading={isSaving}
          message={content.messages.saving}
        />

        <div className="contact-modal-header">
          <div>
            <span className="contact-modal-eyebrow">{content.eyebrow}</span>

            <h2 id="contact-modal-title">{content.title}</h2>

            <p>{content.description}</p>
          </div>

          <button
            type="button"
            className="contact-modal-close"
            aria-label={content.actions.close}
            onClick={onClose}
            disabled={isSaving}
          >
            ×
          </button>
        </div>

        <form className="contact-modal-form" onSubmit={handleSubmit}>
          <label className="contact-modal-field contact-modal-location">
            <span>{content.location.label}</span>

            <div className="contact-location-control">
              <input
                type="text"
                name="location"
                value={draft.location}
                placeholder={content.location.placeholder}
                autoComplete="off"
                maxLength={80}
                role="combobox"
                aria-expanded={locationSuggestions.length > 0}
                aria-controls="contact-location-suggestions"
                onChange={handleFieldChange}
                onFocus={() => setIsLocationFocused(true)}
                onBlur={() => {
                  window.setTimeout(() => {
                    setIsLocationFocused(false);
                    setLocationSuggestions([]);
                    setIsLoadingLocations(false);
                  }, 120);
                }}
                disabled={isSaving}
              />

              {isLoadingLocations && (
                <span className="contact-location-loading">
                  {content.location.searching}
                </span>
              )}

              {isLocationFocused && locationSuggestions.length > 0 && (
                <div
                  className="contact-location-suggestions"
                  id="contact-location-suggestions"
                  role="listbox"
                >
                  {locationSuggestions.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      role="option"
                      aria-selected="false"
                      onMouseDown={(event) => {
                        event.preventDefault();

                        handleLocationSelect(suggestion);
                      }}
                    >
                      <span>{suggestion}</span>

                      <small>{content.location.suggestionType}</small>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <small>{content.location.helper}</small>
          </label>

          <div className="contact-modal-fields">
            {content.fields.map((field) => (
              <label className="contact-modal-field" key={field.key}>
                <span>{field.label}</span>

                <input
                  type={field.type}
                  name={field.key}
                  value={draft[field.key]}
                  placeholder={field.placeholder}
                  onChange={handleFieldChange}
                  disabled={isSaving}
                />
              </label>
            ))}
          </div>

          <div className="contact-modal-other">
            <div className="contact-modal-field-heading">
              <div>
                <span>{content.other.label}</span>

                <p>{content.other.helper}</p>
              </div>

              <span className="contact-modal-item-count">
                {otherItemsUsed} of {OTHER_MAX_ITEMS}
              </span>
            </div>

            <div className="contact-modal-other-control">
              <textarea
                name="other"
                aria-label={content.other.label}
                value={draft.other}
                onChange={handleFieldChange}
                onKeyDown={handleOtherKeyDown}
                rows={3}
                placeholder={content.other.placeholder}
                disabled={isSaving}
              />

              <span
                className="contact-modal-character-count"
                aria-live="polite"
              >
                {currentOtherCharacterCount}/{OTHER_ITEM_MAX_LENGTH}
              </span>
            </div>
          </div>

          <div className="contact-modal-footer">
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
              disabled={isSaving}
            >
              {content.actions.save}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export default ContactModal;
