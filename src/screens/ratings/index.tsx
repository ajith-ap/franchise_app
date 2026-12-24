import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {useSelector} from 'react-redux';
import {Colors} from '../../assets/colors';
import {SettledIcon} from '../../assets/images';
import {AppAppBar} from '../../components/AppAppBar';
import AppButton from '../../components/AppButton';
import Chips from '../../components/Chips';
import EmptyState from '../../components/EmptyState';
import Stars from '../../components/Stars';
import {getErrorMessage} from '../../api/apiClient';
import {
  FeedbackSummary,
  getFeedbackSummary,
  getReviews,
  RatingFigures,
  Review,
} from '../../api/userService';
import {RootState} from '../../store';
import {formatDate, formatTimestamp, lastDays} from '../../utils/date';

type Tab = 'summary' | 'food' | 'service';

const PERIODS = [
  {value: 7, label: '7 days'},
  {value: 30, label: '30 days'},
  {value: 92, label: '3 months'},
];
const TABS: {value: Tab; label: string}[] = [
  {value: 'summary', label: 'Summary'},
  {value: 'food', label: 'Food reviews'},
  {value: 'service', label: 'Service reviews'},
];
const FILTERS = [
  {value: 'all', label: 'All'},
  {value: 'low', label: '1-2 stars'},
];

const ratingsText = (count: number) =>
  `${count} ${count === 1 ? 'rating' : 'ratings'}`;

// Owners only: what customers said about the selected machine
const Ratings = () => {
  const machine = useSelector(
    (state: RootState) => state.machine.selectedMachine,
  );
  const machineID = machine?.machineID;

  const [days, setDays] = useState(30);
  const [tab, setTab] = useState<Tab>('summary');
  const [filter, setFilter] = useState('all');

  const [summary, setSummary] = useState<FeedbackSummary | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [forbidden, setForbidden] = useState(false);

  // Only the newest request may change the screen
  const latest = useRef(0);
  const isOperator = machine?.mappingType === 'S';

  const load = useCallback(
    async (nextPage = 1) => {
      if (!machineID || isOperator) {
        setLoading(false);
        return;
      }
      const request = ++latest.current;
      const period = {machineID, ...lastDays(days)};
      setError('');
      try {
        if (tab === 'summary') {
          const result = await getFeedbackSummary(period);
          if (request === latest.current) {
            setSummary(result);
          }
        } else {
          const result = await getReviews(tab, period, {
            page: nextPage,
            lowOnly: filter === 'low',
          });
          if (request === latest.current) {
            setReviews(prev =>
              nextPage === 1 ? result.items : [...prev, ...result.items],
            );
            setTotal(result.totalCount);
            setPage(nextPage);
          }
        }
      } catch (e: any) {
        if (request === latest.current) {
          setForbidden(e?.response?.status === 403);
          setError(getErrorMessage(e, 'Unable to load the ratings'));
        }
      } finally {
        if (request === latest.current) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [machineID, isOperator, days, tab, filter],
  );

  useEffect(() => {
    setLoading(true);
    setSummary(null);
    setReviews([]);
    setTotal(0);
    load(1);
  }, [load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load(1);
    setRefreshing(false);
  };

  const loadMore = () => {
    if (loadingMore || reviews.length >= total) {
      return;
    }
    setLoadingMore(true);
    load(page + 1);
  };

  if (!machineID || isOperator || forbidden) {
    return (
      <View style={styles.screen}>
        <AppAppBar text="Ratings" />
        <EmptyState
          icon={SettledIcon}
          title={machineID ? 'Owner only' : 'No machine selected'}
          text={
            machineID
              ? 'Only the owner of this machine can see its ratings.'
              : 'Please select your machine on the Home screen first.'
          }
        />
      </View>
    );
  }

  let body;
  if (loading) {
    body = (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={Colors.primaryColor} />
      </View>
    );
  } else if (error) {
    body = (
      <>
        <EmptyState icon={SettledIcon} title="Ratings unavailable" text={error} />
        <AppButton
          onPress={() => {
            setLoading(true);
            load(1);
          }}
          width="100%"
          textColor={Colors.white}
          buttonText="Try Again"
        />
      </>
    );
  } else if (tab === 'summary') {
    body = <SummaryView summary={summary} machineID={machineID} />;
  } else if (!reviews.length) {
    body = (
      <EmptyState
        icon={SettledIcon}
        title="No reviews"
        text={
          filter === 'low'
            ? 'No 1 or 2 star ratings in this period.'
            : 'No customer has rated this machine in this period.'
        }
      />
    );
  } else {
    body = (
      <>
        <Text style={styles.count}>
          {reviews.length} of {ratingsText(total)}
        </Text>
        {reviews.map(review => (
          <ReviewCard key={review.feedbackID} review={review} />
        ))}
        {reviews.length < total && (
          <AppButton
            onPress={loadMore}
            loading={loadingMore}
            width="100%"
            size="medium"
            textColor={Colors.text20}
            buttonColor={Colors.white}
            style={styles.more}
            buttonText="Show More"
          />
        )}
      </>
    );
  }

  return (
    <View style={styles.screen}>
      <AppAppBar text="Ratings" />
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[Colors.primaryColor]}
          />
        }>
        <Text style={styles.machine} numberOfLines={1}>
          {machine?.machineName}
        </Text>
        <Chips options={PERIODS} value={days} onChange={setDays} />
        <View style={styles.gap} />
        <Chips options={TABS} value={tab} onChange={setTab} />
        {tab !== 'summary' && (
          <>
            <View style={styles.gap} />
            <Chips options={FILTERS} value={filter} onChange={setFilter} />
          </>
        )}
        <View style={styles.body}>{body}</View>
      </ScrollView>
    </View>
  );
};

export default Ratings;

// --------------------------------------------------
// SUMMARY
// --------------------------------------------------

const Distribution = ({figures}: {figures: RatingFigures}) => (
  <View style={styles.distribution}>
    {[5, 4, 3, 2, 1].map(star => {
      const count = figures[`stars${star}` as keyof RatingFigures] as number;
      const share = figures.ratings ? count / figures.ratings : 0;
      return (
        <View key={star} style={styles.barRow}>
          <Text style={styles.barLabel}>{star}★</Text>
          <View style={styles.barTrack}>
            <View
              style={[
                styles.barFill,
                {width: `${share * 100}%`},
                star <= 2 && styles.barFillLow,
              ]}
            />
          </View>
          <Text style={styles.barCount}>{count}</Text>
        </View>
      );
    })}
  </View>
);

const Score = ({figures}: {figures: RatingFigures}) => (
  <View style={styles.score}>
    <Text style={styles.average}>{figures.average.toFixed(1)}</Text>
    <View>
      <Stars rating={figures.average} size={18} />
      <Text style={styles.small}>{ratingsText(figures.ratings)}</Text>
    </View>
  </View>
);

const RatingRow = ({
  title,
  subtitle,
  figures,
}: {
  title: string;
  subtitle?: string | null;
  figures: RatingFigures;
}) => (
  <View style={styles.row}>
    <View style={styles.rowTexts}>
      <Text style={styles.rowTitle}>{title}</Text>
      {!!subtitle && <Text style={styles.small}>{subtitle}</Text>}
      <Text style={styles.small}>
        {ratingsText(figures.ratings)}
        {figures.lowRatings > 0
          ? ` · ${Math.round(figures.lowShare)}% low`
          : ''}
        {figures.commentCount > 0 ? ` · ${figures.commentCount} comments` : ''}
      </Text>
    </View>
    <View style={styles.rowScore}>
      <Text style={styles.rowAverage}>{figures.average.toFixed(1)}</Text>
      <Stars rating={figures.average} size={12} />
    </View>
  </View>
);

const SummaryView = ({
  summary,
  machineID,
}: {
  summary: FeedbackSummary | null;
  machineID: number;
}) => {
  const service = summary?.machines?.find(row => row.machineID === machineID);
  const foods = summary?.foods ?? [];
  const restaurants = summary?.restaurants ?? [];

  if (!summary || (!summary.totalRatings && !summary.totalServiceRatings)) {
    return (
      <EmptyState
        icon={SettledIcon}
        title="No ratings yet"
        text="No customer has rated this machine in this period."
      />
    );
  }

  return (
    <>
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Service at the machine</Text>
        {service ? (
          <>
            <Score figures={service} />
            <Distribution figures={service} />
          </>
        ) : (
          <Text style={styles.small}>No service ratings in this period.</Text>
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Food</Text>
        <Text style={styles.small}>
          {ratingsText(summary.totalRatings)}, lowest rated first
        </Text>
        {foods.map(food => (
          <RatingRow
            key={food.foodRestaurantID}
            title={food.foodName ?? 'Food'}
            subtitle={food.restaurantName}
            figures={food}
          />
        ))}
      </View>

      {restaurants.length > 0 && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Restaurants</Text>
          {restaurants.map(restaurant => (
            <RatingRow
              key={restaurant.restaurantID}
              title={restaurant.restaurantName ?? 'Restaurant'}
              figures={restaurant}
            />
          ))}
        </View>
      )}
    </>
  );
};

// --------------------------------------------------
// REVIEWS
// --------------------------------------------------

const ReviewCard = ({review}: {review: Review}) => (
  <View style={styles.card}>
    <View style={styles.reviewTop}>
      <Stars rating={review.rating} />
      <Text style={styles.small}>{formatTimestamp(review.createdAt)}</Text>
    </View>
    {!!review.foodName && (
      <Text style={styles.rowTitle}>
        {review.foodName}
        {review.restaurantName ? (
          <Text style={styles.small}> · {review.restaurantName}</Text>
        ) : null}
      </Text>
    )}
    {review.comment ? (
      <Text style={styles.comment}>{review.comment}</Text>
    ) : (
      <Text style={styles.noComment}>No comment</Text>
    )}
    <Text style={styles.small}>
      Order {review.orderID} · {review.mobileNumber ?? ''} · business day{' '}
      {formatDate(review.businessDate)}
    </Text>
  </View>
);

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.lightGrey,
  },
  content: {
    flexGrow: 1,
    padding: 16,
    paddingBottom: 32,
  },
  machine: {
    marginBottom: 12,
    fontFamily: 'Inter-Bold',
    fontSize: 18,
    color: Colors.text20,
  },
  gap: {
    height: 10,
  },
  body: {
    flex: 1,
    marginTop: 16,
  },
  center: {
    flex: 1,
    minHeight: 160,
    alignItems: 'center',
    justifyContent: 'center',
  },
  count: {
    marginBottom: 10,
    fontFamily: 'Inter-SemiBold',
    fontSize: 13,
    color: Colors.text40,
  },
  more: {
    borderWidth: 1,
    borderColor: Colors.borderColor,
  },
  card: {
    padding: 16,
    marginBottom: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.borderColor,
    backgroundColor: Colors.white,
  },
  cardTitle: {
    marginBottom: 4,
    fontFamily: 'Inter-Bold',
    fontSize: 16,
    color: Colors.text10,
  },
  small: {
    marginTop: 2,
    fontFamily: 'Inter-Medium',
    fontSize: 13,
    color: Colors.text40,
  },
  score: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 6,
  },
  average: {
    fontFamily: 'Inter-Bold',
    fontSize: 36,
    color: Colors.text10,
  },
  distribution: {
    marginTop: 10,
    gap: 4,
  },
  barRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  barLabel: {
    width: 30,
    fontFamily: 'Inter-SemiBold',
    fontSize: 12,
    color: Colors.text40,
  },
  barTrack: {
    flex: 1,
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
    backgroundColor: Colors.lightGrey,
  },
  barFill: {
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.appOrange,
  },
  barFillLow: {
    backgroundColor: Colors.rejectedColor,
  },
  barCount: {
    width: 36,
    textAlign: 'right',
    fontFamily: 'Inter-Medium',
    fontSize: 12,
    color: Colors.text40,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.borderColor,
    marginTop: 10,
  },
  rowTexts: {
    flex: 1,
    marginRight: 12,
  },
  rowTitle: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 15,
    color: Colors.text20,
  },
  rowScore: {
    alignItems: 'flex-end',
  },
  rowAverage: {
    fontFamily: 'Inter-Bold',
    fontSize: 18,
    color: Colors.text10,
  },
  reviewTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  comment: {
    marginVertical: 6,
    fontFamily: 'Inter-Medium',
    fontSize: 15,
    lineHeight: 22,
    color: Colors.text10,
  },
  noComment: {
    marginVertical: 6,
    fontFamily: 'Inter-Medium',
    fontSize: 14,
    fontStyle: 'italic',
    color: Colors.text40,
  },
});
