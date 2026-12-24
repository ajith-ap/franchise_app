import {Colors} from '../assets/colors';
import {ReportFigures} from '../api/userService';
import {formatMoney} from './money';

export type ReportRow = {
  key: string;
  title: string;
  subtitle?: string | null;
  figures: ReportFigures;
};

// One card: a heading with its own total, and the rows that make it up
export type ReportGroup = {
  key: string;
  title: string;
  figures: ReportFigures;
  rows: ReportRow[];
};

export type ReportDocument = {
  title: string;
  machineName: string;
  machineID: number;
  // Such as "19-12-2026" or "01-12-2026 to 19-12-2026"
  period: string;
  createdAt: string;
  totals: ReportFigures;
  groups: ReportGroup[];
};

// Names come from the server and may contain & or <
const escape = (text: string) =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const numbers = (figures: ReportFigures) =>
  `<td class="n">${figures.boxes}</td>` +
  `<td class="n">${formatMoney(figures.foodAmount)}</td>` +
  `<td class="n">${formatMoney(figures.serviceCharge)}</td>` +
  `<td class="n">${formatMoney(figures.total)}</td>`;

const groupHtml = (group: ReportGroup) => `
<tr class="group"><td>${escape(group.title)}</td>${numbers(group.figures)}</tr>
${group.rows
  .map(
    row =>
      `<tr class="row"><td>${escape(row.title)}${
        row.subtitle ? `<div class="sub">${escape(row.subtitle)}</div>` : ''
      }</td>${numbers(row.figures)}</tr>`,
  )
  .join('\n')}`;

// The page a report is printed from. The table's head and foot repeat on
// every page, so they also give each page its top and bottom margin.
export const buildReportHtml = (report: ReportDocument) => `<!DOCTYPE html>
<html><head><meta charset="utf-8"><style>
  @page { margin: 0; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; }
  body { margin: 0; padding: 0 40px; font-family: sans-serif; font-size: 13px;
    color: ${Colors.text20}; }
  h1 { margin: 0; font-size: 24px; color: ${Colors.countButtonColor}; }
  .info { margin: 14px 0 4px; line-height: 1.6; }
  .info b { display: inline-block; width: 80px; }
  table { width: 100%; border-collapse: collapse; }
  td, th { padding: 8px 10px; text-align: left; vertical-align: top; }
  tr { page-break-inside: avoid; }
  .space td { height: 40px; padding: 0; }
  .head th { background: ${Colors.countButtonColor}; color: ${Colors.white}; }
  .n, .head th.n { text-align: right; white-space: nowrap; }
  .group td { font-weight: bold; background: ${Colors.lightGrey};
    border-top: 1px solid ${Colors.text40}; }
  .group { page-break-after: avoid; }
  .row td { border-top: 1px solid ${Colors.borderColor}; }
  .row td:first-child { padding-left: 22px; }
  .sub { margin-top: 2px; font-size: 11px; color: ${Colors.text40}; }
  .total td { font-size: 15px; font-weight: bold;
    border-top: 2px solid ${Colors.countButtonColor};
    color: ${Colors.countButtonColor}; }
  .note { margin-top: 10px; font-size: 11px; color: ${Colors.text40}; }
</style></head><body>
<div style="height: 40px"></div>
<h1>${escape(report.title)}</h1>
<div class="info">
  <div><b>Machine</b>${escape(report.machineName)}${
  report.machineID ? ` (ID ${report.machineID})` : ''
}</div>
  <div><b>Date</b>${escape(report.period)}</div>
  <div><b>Created</b>${escape(report.createdAt)}</div>
</div>
<table>
  <thead>
    <tr class="space"><td colspan="5"></td></tr>
    <tr class="head"><th>Details</th><th class="n">Boxes</th><th class="n">Food</th><th class="n">Service charge</th><th class="n">Total</th></tr>
  </thead>
  <tfoot><tr class="space"><td colspan="5"></td></tr></tfoot>
  <tbody>
${report.groups.map(groupHtml).join('\n')}
<tr class="total"><td>Total</td>${numbers(report.totals)}</tr>
<tr><td colspan="5" class="note">Paid orders only. Tax included. Platform fee not included.</td></tr>
  </tbody>
</table>
</body></html>`;
