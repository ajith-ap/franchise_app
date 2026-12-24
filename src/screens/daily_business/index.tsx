import React, {useCallback, useState} from 'react';
import ReportScreen from '../../components/ReportScreen';
import {ReportGroup} from '../../utils/reportHtml';
import {DailyBusinessIcon} from '../../assets/images';
import {DailyReport, getDailyReport} from '../../api/userService';
import {todayInIndia} from '../../utils/date';

const toGroups = (report: DailyReport): ReportGroup[] =>
  (report.foodSessions ?? []).map(session => ({
    key: String(session.foodSessionID),
    title: session.foodSessionName ?? 'Food session',
    figures: session,
    rows: (session.items ?? []).map(item => ({
      key: String(item.foodRestaurantID ?? item.foodResturantID),
      title: item.foodName ?? 'Food',
      subtitle: item.restaurantName,
      figures: item,
    })),
  }));

const DailyBusiness = () => {
  // Until a date is picked, the API reports the machine's current business
  // day, which can be yesterday: a session runs on past midnight.
  const [picked, setPicked] = useState<string>();
  const [currentDay, setCurrentDay] = useState('');

  const load = useCallback(
    (machineID: number) => getDailyReport(machineID, picked),
    [picked],
  );

  return (
    <ReportScreen
      title="Daily Business"
      icon={DailyBusinessIcon}
      dates={[
        {label: 'DATE', value: picked ?? currentDay, onChange: setPicked},
      ]}
      load={load}
      onLoaded={report => {
        if (!picked) {
          setCurrentDay(report.date ?? todayInIndia());
        }
      }}
      toGroups={toGroups}
    />
  );
};

export default DailyBusiness;
