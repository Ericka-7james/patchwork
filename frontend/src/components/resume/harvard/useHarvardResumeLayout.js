import { useLayoutEffect, useRef, useState } from "react";

import {
  createFitReport,
  createInitialFitState,
  DENSITY_NORMAL,
  FIT_LEVELS,
  getAutomaticReduction,
  getTargetDensity,
  ROOMY_FILL_RATIO,
  SECOND_PAGE_MIN_FILL_RATIO,
  SECOND_PAGE_SPARSE_THRESHOLD,
} from "./harvardResumeFit";

import { packBlocks } from "./harvardResumePagination";

/**
 * Measures and automatically fits Harvard resume content into one or two pages.
 *
 * The hook measures rendered resume blocks, delegates block packing to the
 * pagination utility, and progressively adjusts density or visible content
 * until the resume reaches a settled layout.
 *
 * Source changes reset the fitting process so edits are always measured from
 * the complete current resume rather than from a previously reduced layout.
 *
 * @param {Object} params Layout configuration and resume source data.
 * @param {Object} params.documentRef Ref for the rendered resume document.
 * @param {Array<Object>} params.blocks Source resume blocks.
 * @param {string} params.sourceSignature Signature representing source content.
 * @param {Array<[string, string[]]>} params.skillEntries Normalized skills.
 * @param {Array<Object>} params.projects Normalized projects.
 * @param {Array<Object>} params.experience Normalized experience entries.
 * @param {number[]} params.initialExperienceBulletLimits Original bullet counts.
 * @param {number[]} params.minimumExperienceBulletLimits Minimum bullet counts.
 * @param {Function} params.onFitChange Callback receiving settled fit reports.
 * @return {{fitState: Object, fitLevel: string}} Current fitting state.
 */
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
    /*
     * Start fitting from the complete source resume whenever editable content
     * changes. This prevents previous reductions from leaking into new data.
     */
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

    /*
     * JSDOM and incomplete browser layouts may report a zero page height.
     * Fitting is deferred until usable dimensions are available.
     */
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

    /*
     * Measure each currently rendered block once. The hidden measurement area
     * mirrors the visible fitted content without depending on page placement.
     */
    const blockElements = documentElement.querySelectorAll(
      ".harvard-resume-measurement " + "[data-resume-block-key]"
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
     * Source blocks include everything available before automatic fitting.
     * Only blocks currently represented in the measurement area participate
     * in this pagination pass.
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

    /**
     * Reports the final fit result when it differs from the previous report.
     *
     * @param {Object} resultInfo Final layout information.
     * @param {boolean} resultInfo.fits Whether the content fits safely.
     * @param {Array<string[]>} resultInfo.pages Final page block keys.
     * @param {string} resultInfo.mode Layout classification.
     */
    function reportFit({ fits, pages, mode }) {
      const report = createFitReport({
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
      });

      const signature = JSON.stringify(report);

      if (lastReportRef.current === signature) {
        return;
      }

      lastReportRef.current = signature;

      onFitChange?.(report);
    }

    /**
     * Applies fit-state updates while resetting density measurement.
     *
     * @param {Object} updates Partial fit-state changes.
     */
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

    /**
     * Attempts the next safe automatic content reduction.
     *
     * @param {string} reason Reason fitting reduction was requested.
     * @param {boolean} allowExperienceHiding Whether entries may be hidden.
     * @return {boolean} Whether another reduction was available.
     */
    function tryAutomaticReduction(reason, allowExperienceHiding) {
      const updates = getAutomaticReduction({
        fitState,
        reason,
        allowExperienceHiding,
        skillEntries,
        projects,
        experience,
        minimumExperienceBulletLimits,
      });

      if (!updates) {
        return false;
      }

      resetDensity(updates);

      return true;
    }

    /*
     * Expanded density can itself create overflow. Revert to normal density
     * before removing any resume content.
     */
    if (fitState.density !== DENSITY_NORMAL && pageCount > 2) {
      setFitState((current) => ({
        ...current,
        density: DENSITY_NORMAL,
        densityAttempted: true,
        pageKeys: [],
      }));

      return;
    }

    /*
     * Resumes exceeding two pages are progressively reduced. If no safe
     * reduction remains, expose only the first two pages and report overflow.
     */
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

    /*
     * One-page resumes may safely receive more generous spacing depending on
     * how much of the page is occupied.
     */
    if (pageCount === 1) {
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

    /*
     * Very sparse second pages are reduced toward a stronger one-page layout,
     * but existing experience entries are preserved during this operation.
     */
    if (pageCount === 2 && lastPageFillRatio < SECOND_PAGE_SPARSE_THRESHOLD) {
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

    /*
     * Healthy two-page layouts keep their content and adjust density according
     * to how full the second page is.
     */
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
