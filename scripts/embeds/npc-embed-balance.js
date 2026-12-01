/* NPC embed double layout */

function balanceDoubleAbilities(root) {
  const layout = root.querySelector('.ffxiv-actor-embed__double-layout');
  const primaryColumn = layout?.querySelector('.ffxiv-actor-embed__ability-column--primary');
  const extendedColumn = layout?.querySelector('.ffxiv-actor-embed__ability-column--extended');
  const primary = layout?.querySelector('.ffxiv-actor-embed__double-primary');
  if (!layout || !primaryColumn || !extendedColumn || !primary) return;

  const blocks = Array.from(layout.querySelectorAll('.ffxiv-actor-embed__ability-block'))
    .sort((a, b) => Number(a.dataset.abilityOrder ?? 0) - Number(b.dataset.abilityOrder ?? 0));

  if (blocks.length <= 1) {
    if (blocks.length === 1) primaryColumn.appendChild(blocks[0]);
    extendedColumn.replaceChildren();
    return;
  }

  extendedColumn.replaceChildren();
  for (const block of blocks) primaryColumn.appendChild(block);

  const primaryAbilityHeight = primaryColumn.getBoundingClientRect().height;
  const primaryBaseHeight = Math.max(0, primary.getBoundingClientRect().height - primaryAbilityHeight);
  const leftHeights = blocks.map(block => block.getBoundingClientRect().height);

  extendedColumn.replaceChildren(...blocks);
  const rightHeights = blocks.map(block => block.getBoundingClientRect().height);

  for (const block of blocks) primaryColumn.appendChild(block);

  const leftTotal = leftHeights.reduce((sum, height) => sum + height, 0);
  const rightTotal = rightHeights.reduce((sum, height) => sum + height, 0);
  if (![primaryBaseHeight, leftTotal, rightTotal].every(Number.isFinite)) return;

  let bestSplit = 1;
  let bestDifference = Number.POSITIVE_INFINITY;
  let leftAbilities = 0;
  let rightAbilities = rightTotal;

  for (let split = 1; split < blocks.length; split++) {
    leftAbilities += leftHeights[split - 1];
    rightAbilities -= rightHeights[split - 1];

    const leftHeight = primaryBaseHeight + leftAbilities;
    const rightHeight = rightAbilities;
    const difference = Math.abs(leftHeight - rightHeight);

    if (difference < bestDifference) {
      bestDifference = difference;
      bestSplit = split;
    }
  }

  extendedColumn.replaceChildren();
  for (const [index, block] of blocks.entries()) {
    (index < bestSplit ? primaryColumn : extendedColumn).appendChild(block);
  }

  layout.dataset.doubleSplitIndex = String(bestSplit);
}

export function activateDoubleBalance(root, signal) {
  let width = null;
  let frame = 0;
  const balance = () => {
    frame = 0;
    const next = root.getBoundingClientRect().width;
    if (width !== null && Math.abs(next - width) < 0.5) return;
    width = next;
    balanceDoubleAbilities(root);
  };
  const observer = new ResizeObserver(() => { frame ||= requestAnimationFrame(balance); });
  observer.observe(root);
  signal.addEventListener("abort", () => {
    observer.disconnect();
    cancelAnimationFrame(frame);
  });
  balance();
}
