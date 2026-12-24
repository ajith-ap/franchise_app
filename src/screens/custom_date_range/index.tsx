import React, {useCallback} from 'react';
import ReportScreen from '../../components/ReportScreen';
import {ReportGroup} from '../../utils/reportHtml';
import {DateRangeIcon} from '../../assets/images';
import {
  DateRangeReport,
  getDateRangeReport,
  MAX_REPORT_DAYS,
} from '../../api/userService';
import {formatDate, weekday} from '../../utils/date';
import {useReportRange} from '../../utils/useReportRange';

const toGroups = (report: DateRangeReport): ReportGroup[] =>
  (report.days ?? []).map((day, index) => ({
    key: day.date ?? String(index),
    title: day.date ? `${formatDate(day.date)} | ${weekday(day.date)}` : '-',
    figures: day,
    rows: (day.foodSessions ?? []).map(session => ({
      key: String(session.foodSessionID),
      title: session.foodSessionName ?? 'Food session',
      figures: session,
    })),
  }));

const CustomDateRange = () => {
  const {from, to, dates} = useReportRange();

  const load = useCallback(
    (machineID: number) => getDateRangeReport(machineID, from, to),
    [from, to],
  );

  return (
    <ReportScreen
      title="Custom Date Range"
      icon={DateRangeIcon}
      dates={dates}
      hint={`Up to ${MAX_REPORT_DAYS} days. Days with no sales are not listed.`}
      ownerOnly
      load={load}
      toGroups={toGroups}
    />
  );
};

export default CustomDateRange;
