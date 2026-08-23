import { useLayoutEffect, useRef, useState } from "react";

import {
  createInitialFitState,
  DENSITY_NORMAL,
  FIT_LEVELS,
  getOldestVisibleExperienceIndex,
  getTargetDensity,
  MIN_PROJECTS,
  MIN_SKILL_CATEGORIES,
  packBlocks,
  SECOND_PAGE_AUTO_TIGHTEN_RATIO,
  SECOND_PAGE_MIN_FILL_RATIO,
  ROOMY_FILL_RATIO,
} from "./harvardResumeUtils";

export function useHarvardResumeLayout({
  documentRef,
  blocks,
  sourceSignature,
  skillEntries,
  projects,
  experience,
  initialExperienceBulletLimits,
  minimumExperienceBulletLimits,
  onFitChange,
}) {
  const lastReportRef = useRef("");

  const sourceSignatureRef = useRef(sourceSignature);

  const [fitState, setFitState] = useState(() =>
    createInitialFitState({
      skillCategoryCount: skillEntries.length,
      projectCount: projects.length,
      experienceBulletLimits: initialExperienceBulletLimits,
    })
  );

  const fitLevel = FIT_LEVELS[fitState.fitLevelIndex];

  useLayoutEffect(() => {
    if (sourceSignatureRef.current !== sourceSignature) {
      sourceSignatureRef.current = sourceSignature;

      lastReportRef.current = "";

      setFitState(
        createInitialFitState({
          skillCategoryCount: skillEntries.length,
          projectCount: projects.length,
          experienceBulletLimits: initialExperienceBulletLimits,
        })
      );

      return;
    }

    const documentElement = documentRef.current;

    if (!documentElement || blocks.length === 0 || fitState.settled) {
      return;
    }

    const firstPage = documentElement.querySelector(".harvard-resume-page");

    if (!firstPage) {
      return;
    }

    const pageHeight = firstPage.clientHeight;

    if (pageHeight <= 0) {
      return;
    }

    const pageStyles = window.getComputedStyle(firstPage);

    const paddingTop = Number.parseFloat(pageStyles.paddingTop);

    const paddingBottom = Number.parseFloat(pageStyles.paddingBottom);

    if (!Number.isFinite(paddingTop) || !Number.isFinite(paddingBottom)) {
      return;
    }

    const availableHeight = pageHeight - paddingTop - paddingBottom;

    if (!Number.isFinite(availableHeight) || availableHeight <= 0) {
      return;
    }

    const blockElements = documentElement.querySelectorAll(
      ".harvard-resume-measurement [data-resume-block-key]"
    );

    const heights = new Map();

    blockElements.forEach((element) => {
      const key = element.dataset.resumeBlockKey;

      if (!key || heights.has(key)) {
        return;
      }

      heights.set(key, element.getBoundingClientRect().height);
    });

    /*
     * `blocks` represents all source blocks.
     *
     * The measurement area renders only the currently visible fitted blocks.
     * Filtering here means anything PatchWork has hidden or trimmed is no
     * longer included in pagination calculations.
     */
    const measuredBlocks = blocks.filter((block) => heights.has(block.key));

    if (measuredBlocks.length === 0) {
      return;
    }

    const result = packBlocks(measuredBlocks, heights, availableHeight);

    const pageCount = result.pages.length;

    const lastPageUsedHeight =
      result.pageUsedHeights[result.pageUsedHeights.length - 1] ?? 0;

    const lastPageFillRatio =
      pageCount > 0 ? lastPageUsedHeight / availableHeight : 0;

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

    function reportFit({ fits, pages, mode }) {
      const report = {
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

      const signature = JSON.stringify(report);

      if (lastReportRef.current !== signature) {
        lastReportRef.current = signature;

        onFitChange?.(report);
      }
    }

    function resetDensity(updates) {
      setFitState((current) => ({
        ...current,

        ...updates,

        density: DENSITY_NORMAL,

        densityAttempted: false,

        pageKeys: [],

        settled: false,
      }));
    }

    function tryAutomaticReduction(reason, allowExperienceHiding) {
      const autoFitReason = fitState.autoFitReason || reason;

      if (fitState.fitLevelIndex < FIT_LEVELS.length - 1) {
        resetDensity({
          fitLevelIndex: fitState.fitLevelIndex + 1,

          autoFitReason,
        });

        return true;
      }

      const minimumSkillCategoryCount = Math.min(
        MIN_SKILL_CATEGORIES,
        skillEntries.length
      );

      if (fitState.skillCategoryLimit > minimumSkillCategoryCount) {
        resetDensity({
          skillCategoryLimit: fitState.skillCategoryLimit - 1,

          autoFitReason,
        });

        return true;
      }

      const minimumProjectCount =
        projects.length > 0 ? Math.min(MIN_PROJECTS, projects.length) : 0;

      if (fitState.projectLimit > minimumProjectCount) {
        resetDensity({
          projectLimit: fitState.projectLimit - 1,

          autoFitReason,
        });

        return true;
      }

      const experienceIndexToTrim =
        fitState.experienceBulletLimits.findLastIndex(
          (limit, index) =>
            !fitState.hiddenExperienceIndexes.includes(index) &&
            limit > (minimumExperienceBulletLimits[index] ?? 0)
        );

      if (experienceIndexToTrim !== -1) {
        const nextLimits = [...fitState.experienceBulletLimits];

        nextLimits[experienceIndexToTrim] -= 1;

        resetDensity({
          experienceBulletLimits: nextLimits,

          autoFitReason,
        });

        return true;
      }

      if (allowExperienceHiding) {
        const oldestExperienceIndex = getOldestVisibleExperienceIndex(
          experience,
          fitState.hiddenExperienceIndexes
        );

        if (oldestExperienceIndex !== -1) {
          resetDensity({
            hiddenExperienceIndexes: [
              ...fitState.hiddenExperienceIndexes,
              oldestExperienceIndex,
            ],

            autoFitReason,
          });

          return true;
        }
      }

      return false;
    }

    if (fitState.density !== DENSITY_NORMAL && pageCount > 2) {
      setFitState((current) => ({
        ...current,

        density: DENSITY_NORMAL,

        densityAttempted: true,

        pageKeys: [],
      }));

      return;
    }

    if (pageCount > 2 || result.hasOversizedBlock) {
      if (tryAutomaticReduction("overflow", true)) {
        return;
      }

      const finalPages = result.pages.slice(0, 2);

      setFitState((current) => ({
        ...current,

        pageKeys: finalPages,

        settled: true,
      }));

      reportFit({
        fits: false,

        pages: finalPages,

        mode: "overflow",
      });

      return;
    }

    const isOnePage = pageCount === 1;

    if (isOnePage) {
      const targetDensity = getTargetDensity(lastPageFillRatio);

      if (!fitState.densityAttempted && targetDensity !== DENSITY_NORMAL) {
        setFitState((current) => ({
          ...current,

          density: targetDensity,

          densityAttempted: true,

          pageKeys: [],
        }));

        return;
      }

      setFitState((current) => ({
        ...current,

        pageKeys: result.pages,

        settled: true,
      }));

      reportFit({
        fits: true,

        pages: result.pages,

        mode: "one-page",
      });

      return;
    }

    if (pageCount === 2 && lastPageFillRatio < SECOND_PAGE_AUTO_TIGHTEN_RATIO) {
      if (fitState.density !== DENSITY_NORMAL) {
        setFitState((current) => ({
          ...current,

          density: DENSITY_NORMAL,

          densityAttempted: true,

          pageKeys: [],
        }));

        return;
      }

      if (tryAutomaticReduction("sparse-two-page", false)) {
        return;
      }

      setFitState((current) => ({
        ...current,

        pageKeys: result.pages,

        settled: true,
      }));

      reportFit({
        fits: true,

        pages: result.pages,

        mode: "two-page-sparse-required",
      });

      return;
    }

    if (pageCount === 2) {
      let mode = "two-page-light";

      if (lastPageFillRatio >= ROOMY_FILL_RATIO) {
        mode = "two-page-healthy";
      } else if (lastPageFillRatio >= SECOND_PAGE_MIN_FILL_RATIO) {
        mode = "two-page-add-content";
      }

      const targetDensity = getTargetDensity(lastPageFillRatio);

      if (!fitState.densityAttempted && targetDensity !== DENSITY_NORMAL) {
        setFitState((current) => ({
          ...current,

          density: targetDensity,

          densityAttempted: true,

          pageKeys: [],
        }));

        return;
      }

      setFitState((current) => ({
        ...current,

        pageKeys: result.pages,

        settled: true,
      }));

      reportFit({
        fits: true,

        pages: result.pages,

        mode,
      });
    }
  }, [
    blocks,
    documentRef,
    experience,
    fitLevel,
    fitState,
    initialExperienceBulletLimits,
    minimumExperienceBulletLimits,
    onFitChange,
    projects,
    skillEntries,
    sourceSignature,
  ]);

  return {
    fitState,

    fitLevel,
  };
}
