/** Supported layout compression levels, from least to most compact. */
export const FIT_LEVELS = ["normal", "compact", "tight"];

/** Default spacing density. */
export const DENSITY_NORMAL = "normal";

/** Moderately expanded spacing density. */
export const DENSITY_BALANCED = "balanced";

/** Most expanded spacing density. */
export const DENSITY_ROOMY = "roomy";

/** Minimum number of skill categories preserved during automatic fitting. */
export const MIN_SKILL_CATEGORIES = 3;

/** Minimum number of projects preserved during automatic fitting. */
export const MIN_PROJECTS = 1;

/** Minimum bullets preserved for each visible experience entry. */
export const MIN_EXPERIENCE_BULLETS_PER_ENTRY = 3;

/** Fill ratio below which a second page is considered sparse. */
export const SECOND_PAGE_SPARSE_THRESHOLD = 0.25;

/** Fill ratio used to consider a second page adequately filled. */
export const SECOND_PAGE_MIN_FILL_RATIO = 0.5;

/** Fill ratio at which roomier spacing may be safely applied. */
export const ROOMY_FILL_RATIO = 0.6;

/**
 * Returns the minimum bullet count allowed for each experience entry.
 *
 * Entries with fewer bullets than the configured minimum retain all of their
 * available bullets.
 *
 * @param {Array<Object>} experience Normalized experience entries.
 * @return {number[]} Minimum bullet counts for each entry.
 */
export function getMinimumExperienceLimits(experience) {
  return experience.map((item) =>
    Math.min(item.bullets.length, MIN_EXPERIENCE_BULLETS_PER_ENTRY)
  );
}

/**
 * Returns the first year found in an experience entry.
 *
 * The date field is checked before the heading. Entries without a recognizable
 * year are treated as newer than dated entries so they are not preferentially
 * removed as the oldest experience.
 *
 * @param {Object} item Experience entry.
 * @return {number} Parsed year or positive infinity when no year is found.
 */
export function getExperienceStartYear(item) {
  const source = `${item?.dates ?? ""} ${item?.heading ?? ""}`;

  const years = source.match(/\b(?:19|20)\d{2}\b/g);

  if (!years || years.length === 0) {
    return Number.POSITIVE_INFINITY;
  }

  return Number.parseInt(years[0], 10);
}

/**
 * Finds the oldest experience entry that remains visible.
 *
 * At least one experience entry is always preserved. When multiple entries
 * share the same year, the later source index is treated as older so reduction
 * remains deterministic.
 *
 * @param {Array<Object>} experience Normalized experience entries.
 * @param {number[]} hiddenExperienceIndexes Already hidden source indexes.
 * @return {number} Source index to hide, or -1 when no entry can be hidden.
 */
export function getOldestVisibleExperienceIndex(
  experience,
  hiddenExperienceIndexes = []
) {
  const hiddenIndexes = new Set(hiddenExperienceIndexes);

  const visibleIndexes = experience
    .map((_, index) => index)
    .filter((index) => !hiddenIndexes.has(index));

  if (visibleIndexes.length <= 1) {
    return -1;
  }

  return visibleIndexes.reduce((oldestIndex, currentIndex) => {
    if (oldestIndex === -1) {
      return currentIndex;
    }

    const oldestYear = getExperienceStartYear(experience[oldestIndex]);

    const currentYear = getExperienceStartYear(experience[currentIndex]);

    if (currentYear < oldestYear) {
      return currentIndex;
    }

    if (currentYear === oldestYear && currentIndex > oldestIndex) {
      return currentIndex;
    }

    return oldestIndex;
  }, -1);
}

/**
 * Selects spacing density from the final page fill ratio.
 *
 * @param {number} fillRatio Portion of available page height currently used.
 * @return {string} One of the supported density values.
 */
export function getTargetDensity(fillRatio) {
  if (fillRatio >= ROOMY_FILL_RATIO) {
    return DENSITY_ROOMY;
  }

  if (fillRatio >= SECOND_PAGE_MIN_FILL_RATIO) {
    return DENSITY_BALANCED;
  }

  return DENSITY_NORMAL;
}

/**
 * Creates the initial automatic-fit state for a resume.
 *
 * The initial state exposes all available content and begins with the least
 * aggressive fit level.
 *
 * @param {Object} params Initial resume counts and bullet limits.
 * @param {number} params.skillCategoryCount Number of skill categories.
 * @param {number} params.projectCount Number of projects.
 * @param {number[]} params.experienceBulletLimits Initial bullet counts.
 * @return {Object} Initial resume fit state.
 */
export function createInitialFitState({
  skillCategoryCount,
  projectCount,
  experienceBulletLimits,
}) {
  return {
    fitLevelIndex: 0,
    skillCategoryLimit: skillCategoryCount,
    projectLimit: projectCount,
    experienceBulletLimits,
    hiddenExperienceIndexes: [],
    density: DENSITY_NORMAL,
    densityAttempted: false,
    autoFitReason: "",
    pageKeys: [],
    settled: false,
  };
}

/**
 * Returns the skill categories currently allowed by the fit state.
 *
 * @param {Array<[string, string[]]>} skillEntries Normalized skills.
 * @param {number} categoryLimit Maximum number of visible categories.
 * @return {Array<[string, string[]]>} Visible skill categories.
 */
export function selectVisibleSkillEntries(skillEntries, categoryLimit) {
  return skillEntries.slice(0, Math.max(0, categoryLimit));
}

/**
 * Returns the projects currently allowed by the fit state.
 *
 * @param {Array<Object>} projects Normalized projects.
 * @param {number} projectLimit Maximum number of visible projects.
 * @return {Array<Object>} Visible project entries.
 */
export function selectVisibleProjects(projects, projectLimit) {
  return projects.slice(0, Math.max(0, projectLimit));
}

/**
 * Applies automatic bullet limits and hidden-entry rules to experience data.
 *
 * A `sourceIndex` is retained on each visible entry so the rendered entry can
 * still be associated with its original position during fit calculations.
 *
 * @param {Object} params Experience data and fit limits.
 * @param {Array<Object>} params.experience Normalized experience entries.
 * @param {number[]} params.experienceBulletLimits Visible bullet limits.
 * @param {number[]} params.hiddenExperienceIndexes Hidden source indexes.
 * @return {Array<Object>} Experience entries visible in the fitted resume.
 */
export function selectVisibleExperience({
  experience,
  experienceBulletLimits,
  hiddenExperienceIndexes,
}) {
  return experience
    .map((item, index) => ({
      ...item,
      sourceIndex: index,
      bullets: item.bullets.slice(
        0,
        experienceBulletLimits[index] ?? item.bullets.length
      ),
    }))
    .filter((item) => !hiddenExperienceIndexes.includes(item.sourceIndex));
}

/**
 * Determines the next automatic content reduction to apply.
 *
 * Reductions are intentionally ordered from least destructive to most
 * destructive:
 * 1. Increase layout compression.
 * 2. Remove excess skill categories.
 * 3. Remove excess projects.
 * 4. Trim experience bullets.
 * 5. Hide the oldest experience when permitted.
 *
 * @param {Object} params Current fit state and normalized resume content.
 * @param {Object} params.fitState Current fit state.
 * @param {string} params.reason Reason automatic fitting was triggered.
 * @param {boolean} params.allowExperienceHiding Whether entries may be hidden.
 * @param {Array<[string, string[]]>} params.skillEntries Normalized skills.
 * @param {Array<Object>} params.projects Normalized projects.
 * @param {Array<Object>} params.experience Normalized experience entries.
 * @param {number[]} params.minimumExperienceBulletLimits Minimum bullet counts.
 * @return {?Object} Partial fit-state update, or null when no reduction remains.
 */
export function getAutomaticReduction({
  fitState,
  reason,
  allowExperienceHiding,
  skillEntries,
  projects,
  experience,
  minimumExperienceBulletLimits,
}) {
  const autoFitReason = fitState.autoFitReason || reason;

  if (fitState.fitLevelIndex < FIT_LEVELS.length - 1) {
    return {
      fitLevelIndex: fitState.fitLevelIndex + 1,
      autoFitReason,
    };
  }

  const minimumSkillCategoryCount = Math.min(
    MIN_SKILL_CATEGORIES,
    skillEntries.length
  );

  if (fitState.skillCategoryLimit > minimumSkillCategoryCount) {
    return {
      skillCategoryLimit: fitState.skillCategoryLimit - 1,
      autoFitReason,
    };
  }

  const minimumProjectCount =
    projects.length > 0 ? Math.min(MIN_PROJECTS, projects.length) : 0;

  if (fitState.projectLimit > minimumProjectCount) {
    return {
      projectLimit: fitState.projectLimit - 1,
      autoFitReason,
    };
  }

  const experienceIndexToTrim = fitState.experienceBulletLimits.findLastIndex(
    (limit, index) =>
      !fitState.hiddenExperienceIndexes.includes(index) &&
      limit > (minimumExperienceBulletLimits[index] ?? 0)
  );

  if (experienceIndexToTrim !== -1) {
    const experienceBulletLimits = [...fitState.experienceBulletLimits];

    experienceBulletLimits[experienceIndexToTrim] -= 1;

    return {
      experienceBulletLimits,
      autoFitReason,
    };
  }

  if (!allowExperienceHiding) {
    return null;
  }

  const oldestExperienceIndex = getOldestVisibleExperienceIndex(
    experience,
    fitState.hiddenExperienceIndexes
  );

  if (oldestExperienceIndex === -1) {
    return null;
  }

  return {
    hiddenExperienceIndexes: [
      ...fitState.hiddenExperienceIndexes,
      oldestExperienceIndex,
    ],
    autoFitReason,
  };
}

/**
 * Builds the public fit report returned after layout settles.
 *
 * The report describes both the final page layout and any content PatchWork
 * automatically removed while fitting the resume.
 *
 * @param {Object} params Final fit information and source resume data.
 * @param {boolean} params.fits Whether the resume successfully fits.
 * @param {Array<string[]>} params.pages Final page block keys.
 * @param {string} params.mode Final layout classification.
 * @param {number} params.lastPageFillRatio Fill ratio of the final page.
 * @param {string} params.fitLevel Active fit level.
 * @param {Object} params.fitState Final fit state.
 * @param {Array<[string, string[]]>} params.skillEntries Source skills.
 * @param {Array<Object>} params.projects Source projects.
 * @param {Array<Object>} params.experience Source experience entries.
 * @param {number[]} params.initialExperienceBulletLimits Original bullet counts.
 * @return {Object} Fit report for consumers of the resume component.
 */
export function createFitReport({
  fits,
  pages,
  mode,
  lastPageFillRatio,
  fitLevel,
  fitState,
  skillEntries,
  projects,
  experience,
  initialExperienceBulletLimits,
}) {
  const removedSkillCategories = skillEntries
    .slice(fitState.skillCategoryLimit)
    .map(([category]) => category);

  const removedProjectItems = projects
    .slice(fitState.projectLimit)
    .map((project) => ({
      heading: project.heading,
      dates: project.dates,
    }));

  const hiddenExperiences = fitState.hiddenExperienceIndexes
    .map((index) => {
      const item = experience[index];

      if (!item) {
        return null;
      }

      return {
        heading: item.heading,
        dates: item.dates,
      };
    })
    .filter(Boolean);

  const reducedExperienceBullets = experience
    .map((item, index) => {
      if (fitState.hiddenExperienceIndexes.includes(index)) {
        return null;
      }

      const originalCount = initialExperienceBulletLimits[index] ?? 0;

      const visibleCount =
        fitState.experienceBulletLimits[index] ?? originalCount;

      const removedCount = Math.max(0, originalCount - visibleCount);

      if (removedCount === 0) {
        return null;
      }

      return {
        heading: item.heading,
        dates: item.dates,
        originalCount,
        visibleCount,
        removedCount,
        hiddenBullets: item.bullets.slice(visibleCount),
      };
    })
    .filter(Boolean);

  return {
    fits,
    pageCount: pages.length,
    lastPageFillRatio,
    fitLevel,
    density: fitState.density,
    layoutMode: mode,
    autoFitReason: fitState.autoFitReason,
    removedSkills: removedSkillCategories.length,
    removedProjects: removedProjectItems.length,
    removedExperienceBullets: reducedExperienceBullets.reduce(
      (total, item) => total + item.removedCount,
      0
    ),
    removedSkillCategories,
    removedProjectItems,
    reducedExperienceBullets,
    hiddenExperiences,
  };
}
