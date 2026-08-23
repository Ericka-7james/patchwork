import { useEffect, useState } from "react";

import LoadingOverlay from "../common/LoadingOverlay";

import { getCitySuggestions } from "../../services/locationService";

import "./styles/ContactModal.css";

const OTHER_MAX_ITEMS = 2;
const OTHER_ITEM_MAX_LENGTH = 50;

const CONTACT_FIELDS = [
  {
    key: "email",
    label: "Email",
    placeholder: "you@example.com",
    type: "email",
  },
  {
    key: "phone",
    label: "Phone",
    placeholder: "(555) 123-4567",
    type: "tel",
  },
  {
    key: "linkedin",
    label: "LinkedIn",
    placeholder: "linkedin.com/in/username",
  },
  {
    key: "github",
    label: "GitHub",
    placeholder: "github.com/username",
  },
  {
    key: "website",
    label: "Website",
    placeholder: "yourwebsite.com",
  },
  {
    key: "portfolio",
    label: "Portfolio",
    placeholder: "portfolio.example.com",
  },
];

function normalizeLocation(value) {
  const cleaned = value.trim().replace(/\s+/g, " ");

  if (!cleaned) {
    return "";
  }

  const match = cleaned.match(/^(.+?)(?:\s*,\s*|\s+)([A-Za-z]{2})$/);

  if (!match) {
    return cleaned;
  }

  return `${match[1].trim()}, ${match[2].toUpperCase()}`;
}

function normalizeOtherDraft(value) {
  return value
    .split("\n")
    .slice(0, OTHER_MAX_ITEMS)
    .map((item) => item.slice(0, OTHER_ITEM_MAX_LENGTH))
    .join("\n");
}

function createDraft(contact) {
  const source =
    contact && typeof contact === "object" && !Array.isArray(contact)
      ? contact
      : {};

  return {
    location: typeof source.location === "string" ? source.location : "",

    email: typeof source.email === "string" ? source.email : "",

    phone: typeof source.phone === "string" ? source.phone : "",

    linkedin: typeof source.linkedin === "string" ? source.linkedin : "",

    github: typeof source.github === "string" ? source.github : "",

    website: typeof source.website === "string" ? source.website : "",

    portfolio: typeof source.portfolio === "string" ? source.portfolio : "",

    other: Array.isArray(source.other)
      ? source.other
          .filter((item) => typeof item === "string")
          .slice(0, OTHER_MAX_ITEMS)
          .map((item) => item.slice(0, OTHER_ITEM_MAX_LENGTH))
          .join("\n")
      : "",
  };
}

function ContactModal({ contact, onClose, onApply }) {
  const [draft, setDraft] = useState(() => createDraft(contact));

  const [isSaving, setIsSaving] = useState(false);

  const [locationSuggestions, setLocationSuggestions] = useState([]);

  const [isLoadingLocations, setIsLoadingLocations] = useState(false);

  const [isLocationFocused, setIsLocationFocused] = useState(false);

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

  useEffect(() => {
    const query = draft.location.trim();

    if (query.length < 2 || !isLocationFocused) {
      setLocationSuggestions([]);

      setIsLoadingLocations(false);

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

    setDraft((currentDraft) => ({
      ...currentDraft,

      [name]: name === "other" ? normalizeOtherDraft(value) : value,
    }));
  }

  function handleLocationSelect(suggestion) {
    setDraft((currentDraft) => ({
      ...currentDraft,

      location: suggestion,
    }));

    setLocationSuggestions([]);

    setIsLocationFocused(false);
  }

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

      other: draft.other
        .split("\n")
        .map((item) => item.trim())
        .filter(Boolean)
        .slice(0, OTHER_MAX_ITEMS),
    };

    setIsSaving(true);

    try {
      await onApply(nextContact);
    } finally {
      setIsSaving(false);
    }
  }

  function handleOverlayMouseDown(event) {
    if (event.target === event.currentTarget && !isSaving) {
      onClose();
    }
  }

  const otherItemsUsed = draft.other
    .split("\n")
    .filter((item) => item.length > 0).length;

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
          message="Saving your contact information..."
        />

        <div className="contact-modal-header">
          <div>
            <span className="contact-modal-eyebrow">User&apos;s Contact</span>

            <h2 id="contact-modal-title">Edit contact information</h2>

            <p>Choose the contact details you want shown on your resume.</p>
          </div>

          <button
            type="button"
            className="contact-modal-close"
            aria-label="Close contact editor"
            onClick={onClose}
            disabled={isSaving}
          >
            ×
          </button>
        </div>

        <form className="contact-modal-form" onSubmit={handleSubmit}>
          <label className="contact-modal-field contact-modal-location">
            <span>City and state</span>

            <div className="contact-location-control">
              <input
                type="text"
                name="location"
                value={draft.location}
                placeholder="Atlanta, GA"
                autoComplete="off"
                maxLength={80}
                role="combobox"
                aria-expanded={locationSuggestions.length > 0}
                aria-controls="contact-location-suggestions"
                onChange={handleFieldChange}
                onFocus={() => setIsLocationFocused(true)}
                onBlur={() => {
                  window.setTimeout(() => setIsLocationFocused(false), 120);
                }}
                disabled={isSaving}
              />

              {isLoadingLocations && (
                <span className="contact-location-loading">Searching…</span>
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

                      <small>City</small>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <small>
              City and state only. We&apos;ll format it as City, ST.
            </small>
          </label>

          <div className="contact-modal-fields">
            {CONTACT_FIELDS.map((field) => (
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

          <label className="contact-modal-field contact-modal-other">
            <div className="contact-modal-field-heading">
              <span>Other contact information</span>

              <small>
                {otherItemsUsed}/{OTHER_MAX_ITEMS}
              </small>
            </div>

            <textarea
              name="other"
              value={draft.other}
              onChange={handleFieldChange}
              rows={2}
              placeholder={"U.S. Citizen\nClearance eligible"}
              disabled={isSaving}
            />

            <small>Up to 2 short items, 50 characters each.</small>
          </label>

          <div className="contact-modal-footer">
            <button
              type="button"
              className="button button-small button-outline"
              onClick={onClose}
              disabled={isSaving}
            >
              Cancel
            </button>

            <button
              type="submit"
              className="button button-small"
              disabled={isSaving}
            >
              Save contact
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export default ContactModal;
