import {Image, StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import React, {useState} from 'react';
import {CalenderIcon} from '../assets/images';
import {Colors} from '../assets/colors';
import {formatDate, todayInIndia, weekday} from '../utils/date';
import CalendarModal from './CalendarModal';

export type DateFieldProps = {
  label: string;
  // yyyy-MM-dd; empty until it is known
  value: string;
  onChange: (date: string) => void;
};

const DateField = ({
  label,
  value,
  onChange,
  showWeekday,
}: DateFieldProps & {showWeekday: boolean}) => {
  const [open, setOpen] = useState(false);
  const today = todayInIndia();

  let text = '-';
  if (value) {
    text = formatDate(value) + (showWeekday ? ` | ${weekday(value)}` : '');
  }

  return (
    <>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={`${label} ${text}`}
        style={styles.field}
        activeOpacity={0.8}
        onPress={() => setOpen(true)}>
        <View style={styles.texts}>
          <Text style={styles.label}>{label}</Text>
          <Text style={styles.value} numberOfLines={1} adjustsFontSizeToFit>
            {text}
          </Text>
        </View>
        <Image style={styles.icon} source={CalenderIcon} />
      </TouchableOpacity>

      <CalendarModal
        visible={open}
        title={
          label === 'DATE'
            ? 'Select date'
            : `Select ${label.toLowerCase()} date`
        }
        value={value || today}
        maxDate={today}
        onClose={() => setOpen(false)}
        onSelect={date => {
          setOpen(false);
          onChange(date);
        }}
      />
    </>
  );
};

// One or more dates side by side; tapping one opens the calendar
const DateSelector = ({fields}: {fields: DateFieldProps[]}) => (
  <View style={styles.container}>
    {fields.map(field => (
      <DateField
        key={field.label}
        {...field}
        showWeekday={fields.length === 1}
      />
    ))}
  </View>
);

export default DateSelector;

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    gap: 12,
    padding: 16,
  },
  field: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.borderColor,
    backgroundColor: Colors.white,
  },
  texts: {
    flex: 1,
  },
  label: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 11,
    letterSpacing: 1,
    color: Colors.text40,
  },
  value: {
    marginTop: 3,
    fontFamily: 'Inter-SemiBold',
    fontSize: 16,
    color: Colors.text10,
  },
  icon: {
    width: 24,
    height: 24,
    marginLeft: 8,
    resizeMode: 'contain',
  },
});
