import { useEffect, useMemo, useRef } from "react";

import { RESUME_GENERATOR_CONTENT } from "../../content/pages/resumeGeneratorContent";

import {
  cleanText,
  cleanTextArray,
  EMPTY_OBJECT,
  getContactItems,
  normalizeEducation,
  normalizeExperience,
  normalizeProjects,
  normalizeSkillEntries,
} from "./harvard/harvardResumeUtils";

import {
  getMinimumExperienceLimits,
  selectVisibleExperience,
  selectVisibleProjects,
  selectVisibleSkillEntries,
} from "./harvard/harvardResumeFit";

import { buildHarvardResumeBlocks } from "./harvard/buildHarvardResumeBlocks";

import { useHarvardResumeLayout } from "./harvard/useHarvardResumeLayout";

import "./styles/HarvardResume.css";

/**
 * Renders the Harvard-style resume preview and manages fitted export content.
 *
 * Raw parsed resume data is normalized before rendering. The layout hook then
 * measures the available blocks and determines which content can safely appear
 * across the supported one- or two-page layout.
 *
 * Profile contact data is authoritative when supplied. This prevents resume
 * uploads from replacing contact information that a user already manages
 * through their PatchWork profile.
 *
 * @param {Object} props Component properties.
 * @param {Object} props.parsedData Parsed resume data.
 * @param {Object} props.profileContact Optional profile-owned contact data.
 * @param {Function} props.onFitChange Callback receiving fit reports.
 * @param {Function} props.onExportDataChange Callback receiving fitted data.
 * @param {string} props.exportId DOM identifier used for resume export.
 * @return {JSX.Element} Rendered Harvard resume document.
 */
function HarvardResume({
  parsedData = EMPTY_OBJECT,
  profileContact,
  onFitChange,
  onExportDataChange,
  exportId = "harvard-resume-export",
}) {
  const { sections } = RESUME_GENERATOR_CONTENT.document;

  const documentRef = useRef(null);

  /*
   * Normalize source content before it reaches rendering or layout logic.
   * Keeping normalization here ensures downstream modules receive one stable
   * Harvard resume shape regardless of the parser's original field names.
   */
  const name = cleanText(parsedData.name);

  const contactItems = useMemo(
    () =>
      getContactItems(
        profileContact &&
          typeof profileContact === "object" &&
          !Array.isArray(profileContact)
          ? profileContact
          : parsedData.contact
      ),
    [parsedData.contact, profileContact]
  );

  const summary = cleanText(parsedData.summary);

  const education = useMemo(
    () => normalizeEducation(parsedData.education),
    [parsedData.education]
  );

  const experience = useMemo(
    () =>
      normalizeExperience(parsedData.experience).filter((item) => !item.hidden),
    [parsedData.experience]
  );

  const projects = useMemo(
    () => normalizeProjects(parsedData.projects),
    [parsedData.projects]
  );

  const certifications = useMemo(
    () => cleanTextArray(parsedData.certifications),
    [parsedData.certifications]
  );

  const skillEntries = useMemo(
    () => normalizeSkillEntries(parsedData.skills),
    [parsedData.skills]
  );

  /*
   * Preserve both the original bullet counts and the minimum safe counts.
   * Automatic fitting uses these boundaries when reducing experience content.
   */
  const initialExperienceBulletLimits = useMemo(
    () => experience.map((item) => item.bullets.length),
    [experience]
  );

  const minimumExperienceBulletLimits = useMemo(
    () => getMinimumExperienceLimits(experience),
    [experience]
  );

  /*
   * The source signature lets the layout hook detect meaningful resume edits
   * and restart automatic fitting from the complete source content.
   */
  const sourceSignature = useMemo(
    () =>
      JSON.stringify({
        name,
        contactItems,
        summary,
        education,
        experience,
        projects,
        skillEntries,
        certifications,
      }),
    [
      certifications,
      contactItems,
      education,
      experience,
      name,
      projects,
      skillEntries,
      summary,
    ]
  );

  /*
   * Source blocks contain every currently available resume block before any
   * automatic page-fit reductions are applied.
   */
  const sourceBlocks = useMemo(
    () =>
      buildHarvardResumeBlocks({
        name,
        contactItems,
        summary,
        education,
        experience,
        projects,
        skills: skillEntries,
        certifications,
        sections,
      }),
    [
      certifications,
      contactItems,
      education,
      experience,
      name,
      projects,
      sections,
      skillEntries,
      summary,
    ]
  );

  const { fitState, fitLevel } = useHarvardResumeLayout({
    documentRef,
    blocks: sourceBlocks,
    sourceSignature,
    skillEntries,
    projects,
    experience,
    initialExperienceBulletLimits,
    minimumExperienceBulletLimits,
    onFitChange,
  });

  /*
   * Apply the settled fitting limits to each reducible content type.
   */
  const visibleSkillEntries = useMemo(
    () => selectVisibleSkillEntries(skillEntries, fitState.skillCategoryLimit),
    [fitState.skillCategoryLimit, skillEntries]
  );

  const visibleProjects = useMemo(
    () => selectVisibleProjects(projects, fitState.projectLimit),
    [fitState.projectLimit, projects]
  );

  const visibleExperience = useMemo(
    () =>
      selectVisibleExperience({
        experience,
        experienceBulletLimits: fitState.experienceBulletLimits,
        hiddenExperienceIndexes: fitState.hiddenExperienceIndexes,
      }),
    [
      experience,
      fitState.experienceBulletLimits,
      fitState.hiddenExperienceIndexes,
    ]
  );

  /*
   * Rebuild the final render blocks from only the content selected by fitting.
   */
  const blocks = useMemo(
    () =>
      buildHarvardResumeBlocks({
        name,
        contactItems,
        summary,
        education,
        experience: visibleExperience,
        projects: visibleProjects,
        skills: visibleSkillEntries,
        certifications,
        sections,
      }),
    [
      certifications,
      contactItems,
      education,
      name,
      sections,
      summary,
      visibleExperience,
      visibleProjects,
      visibleSkillEntries,
    ]
  );

  /*
   * Page state stores block keys rather than React nodes. The map provides a
   * stable lookup when converting those keys back into rendered page content.
   */
  const blockMap = useMemo(
    () => new Map(blocks.map((block) => [block.key, block])),
    [blocks]
  );

  /*
   * Before measurement settles, render all blocks on the first visible page.
   * Once pagination completes, use the measured page assignments.
   */
  const visiblePages =
    fitState.pageKeys.length > 0
      ? fitState.pageKeys
      : [blocks.map((block) => block.key)];

  /*
   * Export data must mirror the fitted document exactly. Publishing only after
   * layout settles prevents PDF generation from using temporary fit states.
   */
  useEffect(() => {
    if (!fitState.settled || fitState.pageKeys.length === 0) {
      return;
    }

    onExportDataChange?.({
      name,
      contactItems,
      summary,
      education,
      experience: visibleExperience,
      projects: visibleProjects,
      skills: visibleSkillEntries,
      certifications,
      sections,
      pageKeys: fitState.pageKeys,
      fitLevel,
      density: fitState.density,
    });
  }, [
    certifications,
    contactItems,
    education,
    fitLevel,
    fitState.density,
    fitState.pageKeys,
    fitState.settled,
    name,
    onExportDataChange,
    sections,
    summary,
    visibleExperience,
    visibleProjects,
    visibleSkillEntries,
  ]);

  return (
    <article
      id={exportId}
      ref={documentRef}
      className="harvard-resume-document"
      data-fit={fitLevel}
      data-density={fitState.density}
      aria-label="Harvard-style resume"
    >
      {/*
       * Hidden measurement content provides real DOM heights without affecting
       * the visible page layout.
       */}
      <div className="harvard-resume-measurement" aria-hidden="true">
        {blocks.map((block) => (
          <div
            className={block.className}
            data-resume-block-key={block.key}
            key={`measure-${block.key}`}
          >
            {block.content}
          </div>
        ))}
      </div>

      {visiblePages.map((page, pageIndex) => (
        <div className="harvard-resume-page-group" key={`page-${pageIndex}`}>
          <section
            className="harvard-resume-page"
            aria-label={`Resume page ${pageIndex + 1}`}
          >
            <div className="harvard-resume-page-content">
              {page.map((blockKey) => {
                const block = blockMap.get(blockKey);

                if (!block) {
                  return null;
                }

                return (
                  <div
                    className={block.className}
                    data-resume-block-key={block.key}
                    key={block.key}
                  >
                    {block.content}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      ))}
    </article>
  );
}

export default HarvardResume;
