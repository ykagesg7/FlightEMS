import React from 'react';

function countCellsInRow(row: React.ReactElement): number {
  const cells = React.Children.toArray(row.props.children).filter(React.isValidElement);
  return cells.length;
}

/** Max column count from thead/tbody direct `tr` children. */
export function countMdxTableColumns(children: React.ReactNode): number {
  let max = 0;
  React.Children.forEach(children, (section) => {
    if (!React.isValidElement(section)) return;
    React.Children.forEach(section.props.children, (row) => {
      if (!React.isValidElement(row) || row.type !== 'tr') return;
      max = Math.max(max, countCellsInRow(row));
    });
  });
  if (max > 0) return max;
  React.Children.forEach(children, (row) => {
    if (!React.isValidElement(row) || row.type !== 'tr') return;
    max = Math.max(max, countCellsInRow(row));
  });
  return max;
}