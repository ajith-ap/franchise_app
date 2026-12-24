import apiClient from "./apiClient";
import { ENDPOINTS } from "./endpoints";

// Result of SetPIN and LoginWithPIN
export interface AuthTokenResponse {
  message?: string;
  returnCode: number;
  accessToken: string | null;
  accessTokenExpiresAt: string | null;
  userID: number | null;
  firstName: string | null;
  lastName: string | null;
  otpRequired: boolean;
  attemptsRemaining: number | null;
}

// 🔹 Generic API Response (optional but recommended)
interface ApiResponse<T> {
  Data: T;
  message?: string;
  success?: boolean;
  returnCode?: number;
  mobileNo?: string;
  franchiseeId?: any;
  data: T;
}

// Which login screen to show on this device
export const GetLoginMethod = async (
  mobileNumber: string,
  deviceId: string
): Promise<"PIN" | "OTP" | null> => {
  const response = await apiClient.post(ENDPOINTS.LOGINMETHOD, {
    mobileNumber,
    deviceId,
  });

  return response.data.loginMethod;
};

export const LoginWithPIN = async (
  mobileNumber: string,
  pin: string,
  deviceId: string
): Promise<AuthTokenResponse> => {
  const response = await apiClient.post<AuthTokenResponse>(
    ENDPOINTS.LOGINWITHPIN,
    { mobileNumber, pin, deviceId }
  );

  return response.data;
};

export const SendUserOTP = async (
  mobileNo: string
) => {
  const response = await apiClient.post(ENDPOINTS.SENDOTP, null, {
    params: { mobileNo },
  });

  return response.data;
};

// Returns a setup token, valid for 5 minutes, to use with SetPIN
export const VerifyUserOTP = async (
  mobileNo: string,
  otpCode: string,
  deviceId: string
): Promise<{ message?: string; returnCode: number; setupToken: string | null }> => {
  const response = await apiClient.post(ENDPOINTS.VERIFYOTP, null, {
    params: { mobileNo, otpCode, deviceId },
  });

  return response.data;
};

export const SetPIN = async (
  pin: string,
  setupToken: string
): Promise<AuthTokenResponse> => {
  const response = await apiClient.post<AuthTokenResponse>(
    ENDPOINTS.SETPIN,
    { pin },
    { headers: { Authorization: `Bearer ${setupToken}` } }
  );

  return response.data;
};

export const LogoutUser = async () => {
  const response = await apiClient.post(ENDPOINTS.LOGOUT);

  return response.data;
};


// Machines the signed-in user owns or operates
export const getMachineMapping = async (): Promise<ApiResponse<any[]>> => {
  const response = await apiClient.get<ApiResponse<any[]>>(
    ENDPOINTS.MachineMapping
  );

  return response.data;
};

// Restaurants that serve this machine - when set Food in Tray

export const getResturantMapping = async (
  machineID: number
): Promise<ApiResponse<any[]>> => {
  const response = await apiClient.get<ApiResponse<any[]>>(
    ENDPOINTS.GETResturantByMachine,
    {
      params: { machineID },
    }
  );

  return response.data;
};


// Get Food Session
export const getSessionMapping = async (): Promise<ApiResponse<any[]>> => {
  const response = await apiClient.get<ApiResponse<any[]>>(
    ENDPOINTS.FoodSessionInfo, {}
  );

  return response.data;
};



// Get Food list from resturant - when set Food in Tray
export const getFoodResturantMapping = async (
  restaurantID: number,
  foodSessionID: number
): Promise<ApiResponse<any[]>> => {
  const response = await apiClient.get<ApiResponse<any[]>>(
    ENDPOINTS.GETFoodResturantByFranchise,
    {
      params: { restaurantID, foodSessionID },
    }
  );

  return response.data;
};

//Update Mmachine Location


export interface UpdateLocationRequest {
  machineID: number;
  machineLocationDetails: {
    gpsLongitude: number;
    gpsLatitude: number;
  };
}

export const UpdateLocation = async (
  data: UpdateLocationRequest
): Promise<ApiResponse<any>> => {
  const response = await apiClient.post<ApiResponse<any>>(
    ENDPOINTS.UpdateMachineLocation,
    data
  );

  return response.data;
};



// Load food into a tray. loadQuantity is the number of boxes ADDED: for the
// same food it is added to the tray's quantity (a top-up).
export const LoadFood = async (
  machineID: number,
  trayID: number,
  foodRestaurantID: number,
  loadQuantity: number
): Promise<ApiResult> => {
  const response = await apiClient.post<ApiResult>(ENDPOINTS.UpdateFood, {
    machineID,
    trayID,
    foodRestaurantID,
    loadQuantity,
  });

  return response.data;
};

// Clear Trey
export const clearTrey = async (
  machineID: number
): Promise<ApiResponse<any[]>> => {
  const response = await apiClient.post<ApiResponse<any[]>>(
    ENDPOINTS.clearTrey,
    { machineID }, // must match the query parameter
    {
      params: { machineID },
    }
  );
  return response.data;
};


// --------------------------------------------------
// TRAYS
// --------------------------------------------------

// What the API returns for an action: message, returnCode and an id
export interface ApiResult {
  message?: string;
  returnCode?: number;
  id?: number;
}

// Stop (true) or resume (false) orders for one tray.
// Loading food into the tray also resumes its orders.
export const setTrayStopOrder = async (
  machineID: number,
  trayID: number,
  stopOrder: boolean
): Promise<ApiResult> => {
  const response = await apiClient.post<ApiResult>(ENDPOINTS.TrayStopOrder, {
    machineID,
    trayID,
    stopOrder,
  });
  return response.data;
};

// The food of a tray, as MachineStock/Trays returns it
export interface TrayFood {
  loadQuantity: number;
  // Boxes left
  stock: number;
  stopOrder: boolean;
  foodRestaurantID: number;
  // Old spelling of foodRestaurantID, still sent by the API
  foodResturantID?: number;
  foodName: string | null;
  foodType: string | null;
  imageUrl: string | null;
  restaurantID: number;
  restaurantName: string | null;
  foodSessionID: number;
  foodSessionName: string | null;
  costPerBox: number;
  pricePerBox: number;
}

export interface MachineTray {
  trayID: number;
  trayName: string | null;
  // null for an empty tray
  food: TrayFood | null;
  // What a customer can order now: stock minus boxes held by unpaid orders
  freeStock: number;
  available: boolean;
  // MachineClosed, Empty, NotInSession, OrderingPaused or SoldOut
  unavailableCode: string | null;
  // The reason as customers see it
  unavailableReason: string | null;
}

// All 4 trays in one call, with the same availability customers see
export const getMachineTrays = async (
  machineID: number
): Promise<MachineTray[]> => {
  const response = await apiClient.get<ApiResult & { data?: MachineTray[] }>(
    ENDPOINTS.MachineTrays,
    { params: { machineID } }
  );
  return response.data?.data ?? [];
};

// The tray holds a different food from the one recorded: changes only the
// recorded food. Quantities, sales and the tray's stop stay as they are.
export const correctTrayFood = async (
  machineID: number,
  trayID: number,
  foodRestaurantID: number,
  reason: string
): Promise<ApiResult> => {
  const response = await apiClient.post<ApiResult>(ENDPOINTS.CorrectTrayFood, {
    machineID,
    trayID,
    foodRestaurantID,
    reason,
  });
  return response.data;
};

// --------------------------------------------------
// MACHINE SESSION
// --------------------------------------------------

export interface MachineSessionInfo {
  machineID: number;
  foodSessionID: number;
  foodSessionName: string | null;
  // True when orders are stopped for the machine
  stopSession: boolean;
  updatedByUserID: number;
  updatedByName: string | null;
  deviceID: string | null;
  // UTC
  lastUpdated: string;
}

// null when no session has been saved for the machine yet (404)
export const getCurrentSession = async (
  machineID: number
): Promise<MachineSessionInfo | null> => {
  try {
    const response = await apiClient.get<ApiResult & { data?: MachineSessionInfo }>(
      ENDPOINTS.GetCurrentSession,
      { params: { machineID } }
    );
    return response.data?.data ?? null;
  } catch (error: any) {
    if (error.response?.status === 404) {
      return null;
    }
    throw error;
  }
};

// Create or change the machine's session. Saving always stops orders:
// call startMachineSession to open them. Trays are not changed.
export const saveMachineSession = async (
  machineID: number,
  foodSessionID: number
): Promise<ApiResult> => {
  const response = await apiClient.post<ApiResult>(ENDPOINTS.SaveSession, {
    machineID,
    foodSessionID,
  });
  return response.data;
};

// Open orders for the current session (404 if none is saved)
export const startMachineSession = async (machineID: number): Promise<ApiResult> => {
  const response = await apiClient.post<ApiResult>(ENDPOINTS.StartSession, { machineID });
  return response.data;
};

// Stop orders for the current session (200 also on a new machine)
export const stopMachineSession = async (machineID: number): Promise<ApiResult> => {
  const response = await apiClient.post<ApiResult>(ENDPOINTS.StopSession, { machineID });
  return response.data;
};

// --------------------------------------------------
// MACHINE USERS - one owner (P) and up to 3 operators (S) per machine
// --------------------------------------------------

export interface OperatorInfo {
  userID: number;
  mobileNumber: string | null;
  firstName: string | null;
  lastName: string | null;
}

// Owner (or admin) only
export const getOperatorsByMachine = async (
  machineID: number
): Promise<OperatorInfo[]> => {
  try {
    const response = await apiClient.get<{ Data?: OperatorInfo[] | null; data?: OperatorInfo[] | null }>(
      ENDPOINTS.GetOperatorsByMachine,
      { params: { machineID } }
    );
    return response.data?.Data ?? response.data?.data ?? [];
  } catch (error: any) {
    // No operators yet
    if (error.response?.status === 404) {
      return [];
    }
    throw error;
  }
};

export interface AddOperatorRequest {
  machineID: number;
  // 10 digits
  mobileNumber: string;
  // Needed when no user has the mobile number yet (max 50 characters each)
  firstName: string;
  lastName: string;
  // Optional; used only when the user is created
  email?: string;
}

// Owner (or admin) only. Creates the user if the number is new; they then
// sign in with OTP and set a PIN. Returns the new MappingID in "id".
export const addOperator = async (data: AddOperatorRequest): Promise<ApiResult> => {
  const response = await apiClient.post<ApiResult>(ENDPOINTS.AddOperator, data);
  return response.data;
};

// Owner (or admin) only. Deactivates the operator's mapping to the machine.
export const removeOperator = async (
  machineID: number,
  mobileNumber: string
): Promise<ApiResult> => {
  const response = await apiClient.post<ApiResult>(ENDPOINTS.DeleteOperatorMapping, {
    mobileNumber,
    machineID,
  });
  return response.data;
};

// --------------------------------------------------
// REPORTS - sales of one machine: paid orders only, by business day
// --------------------------------------------------

// Every level of a report has these. Amounts include tax;
// the platform fee is not part of any of them.
export interface ReportFigures {
  boxes: number;
  foodAmount: number;
  serviceCharge: number;
  // foodAmount + serviceCharge
  total: number;
}

export interface ReportSession extends ReportFigures {
  foodSessionID: number;
  foodSessionName: string | null;
}

export interface DailyReport extends ReportFigures {
  // yyyy-MM-dd
  date: string | null;
  foodSessions:
    | (ReportSession & {
        items:
          | (ReportFigures & {
              foodRestaurantID: number;
              // Old spelling, still sent next to foodRestaurantID
              foodResturantID?: number;
              foodName: string | null;
              restaurantName: string | null;
            })[]
          | null;
      })[]
    | null;
}

export interface DateRangeReport extends ReportFigures {
  days:
    | (ReportFigures & {
        date: string | null;
        foodSessions: ReportSession[] | null;
      })[]
    | null;
}

export interface RestaurantReport extends ReportFigures {
  restaurants:
    | (ReportFigures & {
        restaurantID: number;
        restaurantName: string | null;
        days: (ReportFigures & {date: string | null})[] | null;
      })[]
    | null;
}

export type ReportResult<T> = ApiResult & { data?: T | null };

// Owner or operator. Without a date: the machine's current business day.
export const getDailyReport = async (
  machineID: number,
  date?: string
): Promise<ReportResult<DailyReport>> => {
  const response = await apiClient.get<ReportResult<DailyReport>>(
    ENDPOINTS.ReportDaily,
    { params: { machineID, date } }
  );
  return response.data;
};

// The API allows at most 31 days in a range, both ends included
export const MAX_REPORT_DAYS = 31;

// Owner only
export const getDateRangeReport = async (
  machineID: number,
  from: string,
  to: string
): Promise<ReportResult<DateRangeReport>> => {
  const response = await apiClient.get<ReportResult<DateRangeReport>>(
    ENDPOINTS.ReportDateRange,
    { params: { machineID, from, to } }
  );
  return response.data;
};

// Owner only
export const getRestaurantReport = async (
  machineID: number,
  from: string,
  to: string
): Promise<ReportResult<RestaurantReport>> => {
  const response = await apiClient.get<ReportResult<RestaurantReport>>(
    ENDPOINTS.ReportByRestaurant,
    { params: { machineID, from, to } }
  );
  return response.data;
};

// --------------------------------------------------
// THE SIGNED-IN USER
// --------------------------------------------------

export interface CurrentUser {
  userID: number;
  firstName: string | null;
  lastName: string | null;
  mobileNumber: string | null;
  email: string | null;
}

export const getCurrentUser = async (): Promise<CurrentUser | null> => {
  const response = await apiClient.get<ApiResult & { data?: CurrentUser }>(
    ENDPOINTS.CurrentUser
  );
  return response.data?.data ?? null;
};

// Only the fields sent are changed. Changing the mobile number signs the
// user out, so the app doesn't offer it.
export interface UserChanges {
  firstName?: string;
  lastName?: string;
  email?: string;
  secondaryMobileNumber?: string;
  address?: string;
}

export const updateUser = async (
  userID: number,
  changes: UserChanges
): Promise<ApiResult & { errorCode?: string; field?: string }> => {
  const response = await apiClient.post(ENDPOINTS.UpdateUser, changes, {
    params: { userID },
  });
  return response.data;
};

// --------------------------------------------------
// RATINGS AND COMPLAINTS - owners only, for machines they own
// --------------------------------------------------

export interface RatingFigures {
  ratings: number;
  average: number;
  // 1 or 2 stars
  lowRatings: number;
  // % of ratings that are low
  lowShare: number;
  stars1: number;
  stars2: number;
  stars3: number;
  stars4: number;
  stars5: number;
  commentCount: number;
}

export interface FeedbackSummary {
  totalRatings: number;
  totalServiceRatings: number;
  // Worst first
  foods: (RatingFigures & {
    foodRestaurantID: number;
    foodName: string | null;
    restaurantName: string | null;
  })[] | null;
  restaurants: (RatingFigures & {
    restaurantID: number;
    restaurantName: string | null;
  })[] | null;
  // Ratings of the service at the machine
  machines: (RatingFigures & { machineID: number })[] | null;
}

// Dates are business days, yyyy-MM-dd; at most 92 days
export interface RatingPeriod {
  machineID: number;
  from: string;
  to: string;
}

export const getFeedbackSummary = async (
  period: RatingPeriod
): Promise<FeedbackSummary | null> => {
  const response = await apiClient.get<ApiResult & { data?: FeedbackSummary }>(
    ENDPOINTS.FeedbackSummary,
    // A single machine has few ratings, so every row is listed
    { params: { ...period, minRatings: 1 } }
  );
  return response.data?.data ?? null;
};

export interface Review {
  feedbackID: number;
  rating: number;
  comment: string | null;
  // UTC
  createdAt: string;
  businessDate: string;
  orderID: number;
  // Only the last 4 digits: ******1234
  mobileNumber: string | null;
  // Food reviews only
  foodName?: string | null;
  restaurantName?: string | null;
}

export interface ReviewPage {
  items: Review[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export const REVIEW_PAGE_SIZE = 25;

// kind: food or the service at the machine. Newest first.
export const getReviews = async (
  kind: 'food' | 'service',
  period: RatingPeriod,
  options: { page: number; lowOnly?: boolean }
): Promise<ReviewPage> => {
  const response = await apiClient.get<ApiResult & { data?: ReviewPage }>(
    kind === 'food' ? ENDPOINTS.FoodFeedback : ENDPOINTS.ServiceFeedback,
    {
      params: {
        ...period,
        page: options.page,
        pageSize: REVIEW_PAGE_SIZE,
        maxRating: options.lowOnly ? 2 : undefined,
      },
    }
  );
  return (
    response.data?.data ?? {
      items: [],
      page: options.page,
      pageSize: REVIEW_PAGE_SIZE,
      totalCount: 0,
    }
  );
};

export interface Complaint {
  complaintID: number;
  // Open or Responded
  status: string | null;
  // FoodQuality, WrongItem, PaymentRefund, MachineFault, Other or null
  category: string | null;
  complaintText: string | null;
  // UTC
  createdAt: string;
  purchaseDate: string;
  orderID: number | null;
  // Only the last 4 digits
  mobileNumber: string | null;
  responseText: string | null;
  respondedAt: string | null;
}

// Newest first. from and to are the India dates the complaints were made
// (at most 92 days); status Open or Responded, or every complaint.
export const getComplaints = async (params: {
  machineID: number;
  from: string;
  to: string;
  status?: 'Open' | 'Responded';
}): Promise<Complaint[]> => {
  const response = await apiClient.get<ApiResult & { data?: Complaint[] }>(
    ENDPOINTS.Complaints,
    { params }
  );
  return response.data?.data ?? [];
};
