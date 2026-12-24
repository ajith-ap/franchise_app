import {useState} from 'react';
import Toast from 'react-native-toast-message';
import {MAX_REPORT_DAYS} from '../api/userService';
import {DateFieldProps} from '../components/DateSelector';
import {addDays, daysInRange, todayInIndia} from './date';

// The from and to dates of a report, starting with the last 7 days. The range
// always stays valid: picking one date moves the other one when needed.
export const useReportRange = () => {
  const [range, setRange] = useState(() => {
    const today = todayInIndia();
    return {from: addDays(today, -6), to: today};
  });

  const tellMoved = (tooLong: boolean, moved: string) => {
    if (tooLong) {
      Toast.show({
        type: 'info',
        text1: `Maximum ${MAX_REPORT_DAYS} days`,
        text2: `The ${moved} date was changed to fit.`,
      });
    }
  };

  const changeFrom = (from: string) => {
    const tooLong = daysInRange(from, range.to) > MAX_REPORT_DAYS;
    let to = range.to < from ? from : range.to;
    if (tooLong) {
      to = addDays(from, MAX_REPORT_DAYS - 1);
    }
    setRange({from, to});
    tellMoved(tooLong, 'To');
  };

  const changeTo = (to: string) => {
    const tooLong = daysInRange(range.from, to) > MAX_REPORT_DAYS;
    let from = range.from > to ? to : range.from;
    if (tooLong) {
      from = addDays(to, 1 - MAX_REPORT_DAYS);
    }
    setRange({from, to});
    tellMoved(tooLong, 'From');
  };

  const dates: DateFieldProps[] = [
    {label: 'FROM', value: range.from, onChange: changeFrom},
    {label: 'TO', value: range.to, onChange: changeTo},
  ];

  return {...range, dates};
};
