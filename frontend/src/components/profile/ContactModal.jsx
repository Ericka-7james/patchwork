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
    type: "text",
  },
  {
    key: "github",
    label: "GitHub",
    placeholder: "github.com/username",
    type: "text",
  },
  {
    key: "website",
    label: "Website",
    placeholder: "yourwebsite.com",
    type: "text",
  },
  {
    key: "portfolio",
    label: "Portfolio",
    placeholder: "portfolio.example.com",
    type: "text",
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
    .replace(/,/g, "\n")
    .split("\n")
    .slice(0, OTHER_MAX_ITEMS)
    .map((item) => item.slice(0, OTHER_ITEM_MAX_LENGTH))
    .join("\n");
}

function splitOtherItems(value) {
  return value
    .split(/[\n,]+/)
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, OTHER_MAX_ITEMS)
    .map((item) => item.slice(0, OTHER_ITEM_MAX_LENGTH));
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
          .map((item) => item.trim())
          .filter(Boolean)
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
                  window.setTimeout(() => {
                    setIsLocationFocused(false);
                    setLocationSuggestions([]);
                    setIsLoadingLocations(false);
                  }, 120);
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

          <div className="contact-modal-other">
            <div className="contact-modal-field-heading">
              <div>
                <span>Other contact information</span>

                <p>
                  Add up to two short resume details, such as &ldquo;U.S.
                  Citizen&rdquo; or &ldquo;Clearance eligible&rdquo;. Press
                  Enter or type a comma to start the next detail.
                </p>
              </div>

              <span className="contact-modal-item-count">
                {otherItemsUsed} of {OTHER_MAX_ITEMS}
              </span>
            </div>

            <div className="contact-modal-other-control">
              <textarea
                name="other"
                aria-label="Other contact information"
                value={draft.other}
                onChange={handleFieldChange}
                onKeyDown={handleOtherKeyDown}
                rows={3}
                placeholder={"U.S. Citizen\nClearance eligible"}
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
