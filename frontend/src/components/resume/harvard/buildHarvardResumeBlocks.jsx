import ResumeEntryHeading from "./ResumeEntryHeading";

/**
 * Builds the ordered render blocks used by the Harvard resume.
 *
 * Each block represents a measurable unit of resume content. Block metadata,
 * such as `keepWithNext` and `groupKey`, is later used by the pagination
 * system to avoid awkward page breaks.
 *
 * @param {Object} params Resume content and section labels.
 * @param {string} params.name Candidate name.
 * @param {string[]} params.contactItems Formatted contact values.
 * @param {string} params.summary Resume summary.
 * @param {Array<Object>} params.education Normalized education entries.
 * @param {Array<Object>} params.experience Normalized experience entries.
 * @param {Array<Object>} params.projects Normalized project entries.
 * @param {Array<[string, string[]]>} params.skills Normalized skill entries.
 * @param {string[]} params.certifications Certification names.
 * @param {Object} params.sections Display labels for resume sections.
 * @return {Array<Object>} Ordered blocks used for measurement and rendering.
 */
export function buildHarvardResumeBlocks({
  name,
  contactItems,
  summary,
  education,
  experience,
  projects,
  skills,
  certifications,
  sections,
}) {
  const blocks = [];

  // Header.
  if (name || contactItems.length > 0) {
    blocks.push({
      key: "header",
      className: "harvard-resume-block harvard-resume-block-header",
      content: (
        <header className="harvard-resume-header">
          {name && <h1>{name}</h1>}

          {contactItems.length > 0 && (
            <div
              className="harvard-resume-contact"
              aria-label="Contact information"
            >
              {contactItems.map((item, index) => (
                <span
                  className="harvard-resume-contact-item"
                  key={`${item}-${index}`}
                >
                  {item}
                </span>
              ))}
            </div>
          )}
        </header>
      ),
    });
  }

  // Summary.
  if (summary) {
    blocks.push({
      key: "summary",
      className: "harvard-resume-block harvard-resume-block-section",
      content: (
        <section>
          <h2>{sections.summary}</h2>

          <p className="harvard-resume-summary">{summary}</p>
        </section>
      ),
    });
  }

  // Education.
  if (education.length > 0) {
    blocks.push({
      key: "education-heading",
      className: "harvard-resume-block harvard-resume-block-heading",
      keepWithNext: true,
      content: <h2>{sections.education}</h2>,
    });

    education.forEach((item, index) => {
      blocks.push({
        key: `education-${index}`,
        className: "harvard-resume-block harvard-resume-block-education",
        content: <p>{item.text}</p>,
      });
    });
  }

  // Experience.
  if (experience.length > 0) {
    blocks.push({
      key: "experience-heading",
      className: "harvard-resume-block harvard-resume-block-heading",
      keepWithNext: true,
      content: <h2>{sections.experience}</h2>,
    });

    experience.forEach((item, index) => {
      const groupKey = `experience-${index}`;

      blocks.push({
        key: `experience-${index}-heading`,
        groupKey,
        className: "harvard-resume-block harvard-resume-block-entry-heading",
        keepWithNext: item.bullets.length > 0,
        content: (
          <ResumeEntryHeading
            heading={item.heading}
            subtitle={item.subtitle}
            dates={item.dates}
          />
        ),
      });

      item.bullets.forEach((bullet, bulletIndex) => {
        blocks.push({
          key: `experience-${index}-bullet-${bulletIndex}`,
          groupKey,
          className: "harvard-resume-block harvard-resume-block-bullet",
          content: (
            <ul className="harvard-resume-single-bullet">
              <li>{bullet}</li>
            </ul>
          ),
        });
      });
    });
  }

  // Projects.
  if (projects.length > 0) {
    blocks.push({
      key: "projects-heading",
      className: "harvard-resume-block harvard-resume-block-heading",
      keepWithNext: true,
      content: <h2>{sections.projects}</h2>,
    });

    projects.forEach((item, index) => {
      const groupKey = `project-${index}`;

      blocks.push({
        key: `project-${index}-heading`,
        groupKey,
        className: "harvard-resume-block harvard-resume-block-entry-heading",
        keepWithNext: item.description.length > 0 || item.bullets.length > 0,
        content: (
          <ResumeEntryHeading
            heading={item.heading}
            subtitle={item.description}
            dates={item.dates}
          />
        ),
      });

      item.bullets.forEach((bullet, bulletIndex) => {
        blocks.push({
          key: `project-${index}-bullet-${bulletIndex}`,
          groupKey,
          className: "harvard-resume-block harvard-resume-block-bullet",
          content: (
            <ul className="harvard-resume-single-bullet">
              <li>{bullet}</li>
            </ul>
          ),
        });
      });
    });
  }

  // Skills.
  if (skills.length > 0) {
    blocks.push({
      key: "skills-heading",
      className: "harvard-resume-block harvard-resume-block-heading",
      keepWithNext: true,
      content: <h2>{sections.skills}</h2>,
    });

    skills.forEach(([category, values], index) => {
      blocks.push({
        key: `skills-${index}`,
        className: "harvard-resume-block harvard-resume-block-skill",
        content: (
          <p>
            <strong>{category}:</strong> {values.join(", ")}
          </p>
        ),
      });
    });
  }

  // Certifications.
  if (certifications.length > 0) {
    blocks.push({
      key: "certifications-heading",
      className: "harvard-resume-block harvard-resume-block-heading",
      keepWithNext: true,
      content: <h2>{sections.certifications}</h2>,
    });

    certifications.forEach((certification, index) => {
      blocks.push({
        key: `certification-${index}`,
        className: "harvard-resume-block harvard-resume-block-certification",
        content: (
          <ul className="harvard-resume-single-bullet">
            <li>{certification}</li>
          </ul>
        ),
      });
    });
  }

  return blocks;
}
