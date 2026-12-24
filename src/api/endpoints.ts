export const ENDPOINTS = {
  // Sign-in
  LOGINMETHOD: "/api/User/LoginMethod",
  LOGINWITHPIN: "/api/User/LoginWithPIN",
  SENDOTP: "/api/User/SendOTP",
  VERIFYOTP: "/api/User/VerifyOTP",
  SETPIN: "/api/User/SetPIN",
  LOGOUT: "/api/User/Logout",
  CurrentUser: "/api/User/Me",
  UpdateUser: "/api/User/UpdateUser",

  // Machines
  MachineMapping: "/api/MachineUsers/GetMyMachines",
  UpdateMachineLocation: "/api/Machines/UpdateLocation",

  // Machine users: the owner adds and removes operators
  GetOperatorsByMachine: "/api/MachineUsers/GetOperatorsByMachine",
  AddOperator: "/api/MachineUsers/AddOperator",
  DeleteOperatorMapping: "/api/MachineUsers/DeleteMapping",

  // Food
  GETResturantByMachine: "/api/MachineRestaurantMapping",
  GETFoodResturantByFranchise: "/api/FoodRestaurantMapping",
  FoodSessionInfo: "/api/FoodSessions",
  clearTrey: "/api/MachineStock/Reset",
  UpdateFood: "/api/MachineStock/Load",
  // All 4 trays, with what customers can order from each
  MachineTrays: "/api/MachineStock/Trays",
  CorrectTrayFood: "/api/MachineStock/CorrectFood",
  TrayStopOrder: "/api/MachineStock/StopOrder",

  // Machine session: the food session being sold, and whether orders are open
  GetCurrentSession: "/api/MachineSession/GetCurrentSession",
  SaveSession: "/api/MachineSession/SaveSession",
  StartSession: "/api/MachineSession/StartSession",
  StopSession: "/api/MachineSession/StopSession",

  // Sales reports of one machine
  ReportDaily: "/api/Reports/Daily",
  ReportDateRange: "/api/Reports/DateRange",
  ReportByRestaurant: "/api/Reports/ByRestaurant",

  // Owners only: what customers said about the machine
  FeedbackSummary: "/api/Feedback/Summary",
  FoodFeedback: "/api/Feedback/Food",
  ServiceFeedback: "/api/Feedback/Service",
  Complaints: "/api/Complaints",
};
