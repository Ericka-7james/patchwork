/**
 * Packs ordered resume blocks into pages using measured DOM heights.
 *
 * The pagination algorithm respects two layout hints:
 *
 * - `keepWithNext` prevents headings from being orphaned from their immediate
 *   following content when possible.
 * - `groupKey` keeps an entire experience or project together when that group
 *   can fit on a single page.
 *
 * Groups larger than a full page are allowed to split so oversized content
 * does not block pagination entirely.
 *
 * @param {Array<Object>} blocks Ordered resume blocks.
 * @param {Map<string, number>} heights Measured block heights by block key.
 * @param {number} availableHeight Usable content height for one page.
 * @return {{
 *   pages: Array<string[]>,
 *   pageUsedHeights: number[],
 *   hasOversizedBlock: boolean
 * }} Packed page information.
 */
export function packBlocks(blocks, heights, availableHeight) {
  const pages = [];
  const pageUsedHeights = [];

  let currentPage = [];
  let usedHeight = 0;
  let hasOversizedBlock = false;

  /**
   * Commits the current page and resets page-local measurement state.
   */
  function finishPage() {
    if (currentPage.length === 0) {
      return;
    }

    pages.push(currentPage);

    pageUsedHeights.push(usedHeight);

    currentPage = [];

    usedHeight = 0;
  }

  /**
   * Returns the measured height for a block.
   *
   * Missing measurements are treated as zero so pagination can continue
   * safely when a block has not produced a measurable height.
   *
   * @param {Object} block Resume block.
   * @return {number} Measured block height.
   */
  function getBlockHeight(block) {
    return heights.get(block.key) ?? 0;
  }

  /**
   * Calculates the height of a keep-with-next chain.
   *
   * @param {number} startIndex Index of the first block in the chain.
   * @return {number} Combined height of the linked blocks.
   */
  function getKeepTogetherHeight(startIndex) {
    let totalHeight = 0;

    let index = startIndex;

    while (index < blocks.length) {
      const block = blocks[index];

      totalHeight += getBlockHeight(block);

      if (!block.keepWithNext) {
        break;
      }

      index += 1;
    }

    return totalHeight;
  }

  /**
   * Finds the final consecutive block belonging to a group.
   *
   * @param {number} startIndex Index of the first grouped block.
   * @param {string} groupKey Shared group identifier.
   * @return {number} Index of the final block in the group.
   */
  function getGroupEndIndex(startIndex, groupKey) {
    let endIndex = startIndex;

    while (
      endIndex + 1 < blocks.length &&
      blocks[endIndex + 1].groupKey === groupKey
    ) {
      endIndex += 1;
    }

    return endIndex;
  }

  /**
   * Calculates the total measured height of a block range.
   *
   * @param {number} startIndex First block index.
   * @param {number} endIndex Final block index.
   * @return {number} Combined measured height.
   */
  function getGroupHeight(startIndex, endIndex) {
    let totalHeight = 0;

    for (let index = startIndex; index <= endIndex; index += 1) {
      totalHeight += getBlockHeight(blocks[index]);
    }

    return totalHeight;
  }

  let index = 0;

  while (index < blocks.length) {
    const block = blocks[index];

    const blockHeight = getBlockHeight(block);

    if (blockHeight > availableHeight) {
      hasOversizedBlock = true;
    }

    /*
     * Keep an experience or project group together when the complete group
     * can fit on one page. If it cannot fit on a page by itself, normal block
     * pagination is used instead.
     */
    if (block.groupKey) {
      const groupEndIndex = getGroupEndIndex(index, block.groupKey);

      const groupHeight = getGroupHeight(index, groupEndIndex);

      const groupFitsOnPage = groupHeight <= availableHeight;

      if (
        groupFitsOnPage &&
        currentPage.length > 0 &&
        usedHeight + groupHeight > availableHeight
      ) {
        finishPage();
      }

      if (groupFitsOnPage) {
        for (
          let groupIndex = index;
          groupIndex <= groupEndIndex;
          groupIndex += 1
        ) {
          const groupBlock = blocks[groupIndex];

          currentPage.push(groupBlock.key);

          usedHeight += getBlockHeight(groupBlock);
        }

        index = groupEndIndex + 1;

        continue;
      }
    }

    /*
     * `keepWithNext` is primarily used for section and entry headings so they
     * are not left at the bottom of a page without their following content.
     */
    const requiredHeight = block.keepWithNext
      ? getKeepTogetherHeight(index)
      : blockHeight;

    if (
      currentPage.length > 0 &&
      usedHeight + requiredHeight > availableHeight
    ) {
      finishPage();
    }

    currentPage.push(block.key);

    usedHeight += blockHeight;

    index += 1;
  }

  finishPage();

  return {
    pages,
    pageUsedHeights,
    hasOversizedBlock,
  };
}
