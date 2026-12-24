import {StyleSheet, Text} from 'react-native';
import React from 'react';
import {Colors} from '../assets/colors';

// 3.6 -> ★★★★☆ (rounded to whole stars)
const Stars = ({rating, size = 16}: {rating: number; size?: number}) => {
  const full = Math.max(0, Math.min(5, Math.round(rating)));
  return (
    <Text
      style={[styles.stars, {fontSize: size}]}
      accessibilityLabel={`${rating.toFixed(1)} out of 5 stars`}>
      {'★'.repeat(full)}
      <Text style={styles.empty}>{'★'.repeat(5 - full)}</Text>
    </Text>
  );
};

export default Stars;

const styles = StyleSheet.create({
  stars: {
    color: Colors.appOrange,
    letterSpacing: 1,
  },
  empty: {
    color: Colors.borderColor,
  },
});
