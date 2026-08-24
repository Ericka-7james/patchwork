/**
 * Renders the heading row shared by experience and project entries.
 *
 * The main heading and optional subtitle are placed on the left while the
 * associated date range is aligned separately for resume-style presentation.
 *
 * @param {Object} props Component properties.
 * @param {string} props.heading Primary entry heading.
 * @param {string} props.subtitle Optional secondary description.
 * @param {string} props.dates Optional entry date range.
 * @return {JSX.Element} Harvard resume entry heading.
 */
function ResumeEntryHeading({ heading, subtitle, dates }) {
  return (
    <div className="harvard-resume-entry-heading">
      <div>
        {heading && <h3>{heading}</h3>}

        {subtitle && (
          <p className="harvard-resume-entry-subtitle">{subtitle}</p>
        )}
      </div>

      {dates && <span className="harvard-resume-entry-dates">{dates}</span>}
    </div>
  );
}

export default ResumeEntryHeading;
