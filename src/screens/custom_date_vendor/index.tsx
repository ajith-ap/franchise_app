import React, {useCallback} from 'react';
import ReportScreen from '../../components/ReportScreen';
import {ReportGroup} from '../../utils/reportHtml';
import {VendorIcon} from '../../assets/images';
import {
  getRestaurantReport,
  MAX_REPORT_DAYS,
  RestaurantReport,
} from '../../api/userService';
import {formatDate, weekday} from '../../utils/date';
import {useReportRange} from '../../utils/useReportRange';

const toGroups = (report: RestaurantReport): ReportGroup[] =>
  (report.restaurants ?? []).map(restaurant => ({
    key: String(restaurant.restaurantID),
    title: restaurant.restaurantName ?? 'Vendor',
    figures: restaurant,
    rows: (restaurant.days ?? []).map((day, index) => ({
      key: day.date ?? String(index),
      title: day.date ? `${formatDate(day.date)} | ${weekday(day.date)}` : '-',
      figures: day,
    })),
  }));

const CustomDateVendor = () => {
  const {from, to, dates} = useReportRange();

  const load = useCallback(
    (machineID: number) => getRestaurantReport(machineID, from, to),
    [from, to],
  );

  return (
    <ReportScreen
      title="Date Range by Vendor"
      icon={VendorIcon}
      dates={dates}
      hint={`Up to ${MAX_REPORT_DAYS} days. Days with no sales are not listed.`}
      ownerOnly
      load={load}
      toGroups={toGroups}
    />
  );
};

export default CustomDateVendor;
