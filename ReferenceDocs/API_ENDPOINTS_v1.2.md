# FoodVending API endpoints

**Version:** 1.2 (24 Dec 2026). See the version history below.

## Version history

| Version | Date | Changes |
|---|---|---|
| 1.2 | 24 Dec 2026 | MachineUsers/GetMyMachines no longer returns the machine code (owners and operators never see it). New machines get a random 5-digit machine code from MachineCodePool (POST /api/Machines). The dispensing QR code is now `MachineID-Number` (Orders). sessionTransactionNumber is unique per machine, business day and food session, and continues when the same food session is saved again that day (Orders). Orders/Admin/Search corrected to Admin only. New section "Improvement tips" (QR date term). |
| 1.1 | 23 Dec 2026 | Session transaction number and the new dispensing QR code (Orders). |
| 1.0 | 23 Dec 2026 | First kept version of the endpoint list (122 endpoints, admin website rounds 1 to 4). |

**Keeping this history (for everyone who edits this file, including AI assistants such as Claude or Copilot):**
- With each API change, raise the version in the file name and on the Version line: _v1.3, _v1.4, ... for changes; _v2.0 for a large rewrite. Rename the file with `git mv` so its history is kept.
- Add a row at the top of the table above: the version, the date, and what changed (endpoints, fields, behaviour). Never delete or rewrite older rows.
- Update the other reference documents that name this file.

Updated 2026-12-23, checked against the controllers (Working-Branch): 122 endpoints. Includes the admin website
change requests of rounds 1 to 4 (search and lookups, food, complaint teams, ratings, order lookup, sign-in history,
versions, user e-mail, K1 to K4).

Each section below is the inventory text as it was, in a fixed-width block.

## General

```text
All paths start with /api. Query parameters are shown after "?"; "Body:" names the JSON request body.
Access:
  Public    - no sign-in needed.
  Signed in - any signed-in staff user (access token: "Authorization: Bearer <token>").
  Machine   - admins, or the machine's owner (P) or operator (S).
  Owner     - admins, or the machine's owner (P).
  Admin     - admins only.
  SuperAdmin - Super Admins only (Users.IsSuperAdmin = 1; made in the database only).
  On site   - the machine's owner (P) or operator (S) only; admins are refused unless they have a role on it.
  Customer  - a customer token from Customer/VerifyOTP (staff tokens are refused, and customer tokens elsewhere).
Return codes follow one convention: 200 success, 400 invalid input, 401 not signed in / wrong code, 403 no access,
404 not found, 410 expired OTP, 429 too many requests, 500 server error. Responses carry "message", "returnCode"
and "id".
409 = changed by someone else since it was read (see Version below).
```

## Conventions of the newer endpoints

```text
CONVENTIONS OF THE NEWER ENDPOINTS (2026-12-21 on)
  Envelope   always JSON { message, returnCode, id, data }. Errors add "errorCode" (stable PascalCase) and, when one
             input is at fault, "field" (its camelCase name); both are left out on success. Model-binding errors on
             these endpoints come back the same way with errorCode "ValidationFailed" instead of problem+json.
  Paged list data = { items, page, pageSize, totalCount, sort }. page 1-based (default 1); pageSize default 25,
             max 100 (else 400 PageSizeInvalid); search trimmed, ignored under 3 characters, and 4+ digits also match
             phone numbers. sort = one allowed field, "-" in front for descending (else 400 SortInvalid); the ID is
             the final tie-breaker, so paging is stable.
  Lookup     type-ahead: search of 3+ characters (shorter = empty list, not an error); take default 10, max 20
             (else 400 TakeInvalid). Order: exact ID, names starting with the text, names containing it, then name.
  Version    get-one and search rows return "version" (an integer). Send it back on the matching update; if the
             record changed since, 409 ConcurrencyConflict: "Changed by <name> at <dd Mon yyyy HH:mm> IST. Reload and
             try again." Leave it out to skip the check. Get-one also returns updatedAt (UTC) and updatedByName.
  Timestamps UTC, ISO 8601, ending in Z. Dates (business days) are yyyy-MM-dd strings.
  Address    State is one of GET /api/Lookups/States (matched ignoring case, stored in the list's spelling; else
             400 StateInvalid). District 2-100 characters. PIN code (postal, not the sign-in PIN) 6 digits, not
             starting with 0, spaces removed (else 400 PinCodeInvalid). Missing: StateRequired, DistrictRequired,
             PinCodeRequired. Records created before 2026-12-21 hold the dummy values State "Kerala", District
             "Not set", PIN code "999999" until an admin enters the real ones.
  Food ID    foodRestaurantID is the documented name of a food item's ID (J9, round 2). The old spelling
             foodResturantID is still returned next to it and accepted in requests (either name; in query strings
             too), but is deprecated in Swagger. This file still writes the old name where the endpoint is older.
  E-mail     users have an optional e-mail (round 2, J1), lower-cased, at most 254 characters (400 EmailInvalid).
             Admins and franchisee owners must have one from now on (400 EmailRequired); others need not.
```

## CORS

```text
CORS (since 460fdcc, 2026-12-20): every origin, header and method is allowed ("Access-Control-Allow-Origin: *"),
so browser sites on other origins (the admin website) can call the API. No credentials: send the token in the
Authorization header, not cookies. It also covers the /images static files; preflight (OPTIONS) requests get 204.
```

## Sign-in and users

```text
SIGN-IN AND USERS (/api/User)
POST   /api/User/SendOTP?mobileNo=...                                     Public
       Send an OTP to a registered user's mobile number (first login, new device, forgotten PIN).
       404 unknown number, 403 inactive user. Limits per number: 60 seconds between OTPs and at most
       5 OTPs an hour, else 429 with a message saying when to try again.
       NOTE: the OTP is always "1234" until the SMS gateway is built.
POST   /api/User/VerifyOTP?mobileNo=...&otpCode=...&deviceId=...          Public
       Verify the OTP, bind the user to this device and return a 5-minute setup token (used only for SetPIN).
       Verifying on a new device signs out the previous one. Wrong OTP 401; after 3 wrong attempts the OTP is
       blocked (403); after 5 wrong attempts in an hour for the number, 429 until the hour has passed;
       expired OTP 410.
POST   /api/User/SetPIN                                                   Setup token from VerifyOTP
       Body: SetPinRequest (4-digit PIN). Sets the PIN and signs in; returns a 20-minute access token.
       An expired setup token returns 401 with otpRequired = true.
POST   /api/User/LoginMethod                                              Public
       Body: LoginMethodRequest (mobile number, device ID). Returns loginMethod "PIN" or "OTP", so the app
       knows which login screen to show.
POST   /api/User/LoginWithPIN                                             Public
       Body: LoginWithPinRequest (mobile number, PIN, device ID). Returns a 20-minute access token.
       Wrong PIN 401 with attemptsRemaining; 403 with otpRequired = true when OTP login is needed.
POST   /api/User/Logout                                                   Signed in
       Invalidate the access token sent with the request.
POST   /api/User/CreateUser                                               Admin
       Body: CreateUserRequest. Create a user, who then signs in with OTP and sets a PIN. Returns the new
       UserID in "id"; 400 if the mobile number is already in use.
       email optional (lower-cased, 400 EmailInvalid), but needed before SetAdmin can make the user an admin.
POST   /api/User/UpdateUser?userID=...                                    Signed in (own details) / Admin (others)
       Body: UpdateUserRequest. Only the fields supplied are changed; only admins can change isActive.
       A new mobile number signs the user out and requires OTP login; deactivating signs them out.
       Another admin can be changed only by a Super Admin (else 403 AdminProtected); a Super Admin only by
       themselves or in the database (403 SuperAdminProtected).
       email: "" removes it, refused for admins and franchisee owners (400 EmailRequired); 400 EmailInvalid.
       Optional version (from GET /api/User/{userID}): 409 ConcurrencyConflict if changed since.
POST   /api/User/ResetUserPIN?userID=...                                  Admin
       Reset a user's PIN (e.g. lost phone): signs them out, unregisters the device, requires OTP and a new PIN.
       Same rule as UpdateUser for admins and Super Admins (403 AdminProtected / SuperAdminProtected).
GET    /api/User/Me                                                       Signed in
       The signed-in user: userID, firstName, lastName, mobileNumber, email, isAdmin, isSuperAdmin.
GET    /api/User/List?search=&isAdmin=&isActive=&page=&pageSize=&sort=    Admin
       Paged users. search: names, e-mail, user ID, phone digits (4+). Rows: userID, firstName, lastName,
       mobileNumber, secondaryMobileNumber, email, isActive, isAdmin, isSuperAdmin, isFranchiseeUser, createdAt.
       sort: userID, name (last, then first), mobileNumber, isActive. Default name.
GET    /api/User/{userID}                                                Admin
       One user: everything in the List row plus address, updatedAt (UTC, null if not changed since
       2026-12-21), updatedByName, version (send back on UpdateUser). 404 UserNotFound.
POST   /api/User/SetAdmin                                                 SuperAdmin
       Body: { userID, isAdmin }. Make a user an admin or remove the role; logged in AdminRoleAudit.
       Removing the role also removes the user from every complaint team.
       400 UserIsSuperAdmin (Super Admins are changed in the database only), UserIsFranchiseeUser (owner of a
       franchisee or active owner/operator on a machine), UserInactive, EmailRequired (the user has no e-mail),
       AdminUnchanged; 404 UserNotFound.
GET    /api/User/Search?mobileNo=...                                      Admin
       Users whose primary or secondary mobile number contains the digits (4 to 15). Inactive users included;
       at most 20, an exact primary match first. Rows include email. An empty list is a success.
GET    /api/User/LoginAudit?from=&to=&userID=&mobileNumber=&status=&page=&pageSize=&sort=   Admin
       Staff sign-in attempts (paged), newest first: loginID, createdAt (UTC), mobileNumber, userID (the user with
       that number now, or null), username, loginStatus (SUCCESS/FAILED), message, ipAddress, deviceInfo,
       franchiseeID. from/to India dates (default 30 days, max 92: DateRangeInvalid); userID (404 UserNotFound);
       mobileNumber 10 digits in full (MobileNumberInvalid; with userID it must be theirs); status (StatusInvalid).
       sort: createdAt. Customer sign-ins are not recorded. Read-only.
```

## Franchisees

```text
FRANCHISEES (/api/Franchisees)
GET    /api/Franchisees?search=...                                        Admin
       List franchisees, optionally searching by name or address. Whole table. DEPRECATED (J8): use Search,
       Lookup and get-one. Admins only, and the admin website has switched, so it will be removed.
GET    /api/Franchisees/Search?search=&status=&state=&district=&pinCode=&ownerUserID=&page=&pageSize=&sort=   Admin
       Paged. search: franchisee name, owner first/last/full name, e-mail, district, PIN code; 4+ digits also the
       owner's mobile and the franchisee's phone. Filters: status A|I, state exact, district contains, pinCode
       exact. Rows: franchiseeID, franchiseeName, ownerName, ownerMobileNumber, email, state, district, pinCode,
       status, regDate, machineCount, version. sort: franchiseeID, franchiseeName, ownerName, state, district,
       regDate, status, machineCount. Default -franchiseeID (newest first).
       ownerUserID (K4): only the franchisees this user owns (exact); ANDs with the other filters; inactive
       users and franchisees included. Owns nothing: empty page. 400 UserIDInvalid (0 or less), 404
       UserNotFound (unknown user); field ownerUserID.
GET    /api/Franchisees/Lookup?search=&take=&status=                      Admin
       Type-ahead: franchiseeID, franchiseeName, ownerName, district, state, status. Matches as Search, plus
       the franchisee ID exactly.
GET    /api/Franchisees/{franchiseeID}                                    Admin
       Everything in the list row plus state, district, pinCode, email, ownerEmail (the owner's own e-mail, null if none), machineCount, restaurantCount,
       updatedAt, updatedByName, version. 404 FranchiseeNotFound.
POST   /api/Franchisees                                                   Admin
       Body: FranchiseeInfoBase. Create a franchisee. Status is A (Active) or I (Inactive).
       email, state, district and pinCode are required (EmailRequired/EmailInvalid, StateRequired/StateInvalid,
       DistrictRequired, PinCodeRequired/PinCodeInvalid). E-mail is lower-cased and need not be unique.
       All or nothing: the owner's user (when new) and the franchisee are saved in one transaction, so a
       refusal (for example 400 FranchiseeNameExists) leaves no user behind.
       An admin can't be the owner (400 UserIsAdmin, field ownerMobileNumber).
       ownerEmail: required when the owner's user is created or has no e-mail yet (400 EmailRequired, field
       ownerEmail); an owner who already has one keeps it.
POST   /api/Franchisees/UpdateFranchisee?franchiseeID=...                 Admin
       Body: FranchiseeUpdateRequest. The query franchiseeID must match the body. Status is A or I.
       email, state, district, pinCode required as on create. Optional franchisee.version: 409 if changed since.
POST   /api/Franchisees/TransferOwnership                                 Admin
       Body: TransferOwnershipRequest. Move a franchisee and all its machines to a new owner. The old owner
       loses owner access to these machines; operators stay. Creates the new owner's user if needed
       (names then required); the user and the transfer are saved in one transaction, so a refusal leaves no
       user behind. An admin can't be the new owner (400 UserIsAdmin, field newOwnerMobileNumber).
       newOwnerEmail: required when the new owner's user is created or has no e-mail yet (400 EmailRequired, field
       newOwnerEmail); a user who already has one keeps it.
```

## Machines

```text
MACHINES (/api/Machines)
GET    /api/Machines?franchiseeID=...                                     Admin
       List the machines of a franchisee. Each machine now also has addressPinCode, franchiseeID, franchiseeName.
GET    /api/Machines/{machineID}                                          Admin
       One machine: franchiseeID, franchiseeName, ownerName, address (empty parts null), addressPinCode, GPS as
       numbers, machineIssueDate / machineStatusUpdateDate (yyyy-MM-dd), restaurantCount, operatorCount,
       updatedAt, updatedByName, version. ownerHasOwnerRole: false when the franchisee's owner has
       no active owner (P) role on this machine (also when the owner's user is inactive). 404 MachineNotFound.
GET    /api/Machines/Lookup?search=&take=&franchiseeID=                   Admin
       Type-ahead: digits (from 1) match machine ID (exact or starting with) and machine code; text (3+) matches
       name, district, PIN code, place, location. Rows: machineID, machineName, machineCode, machineStatus,
       addressPlace, addressDistrict, franchiseeID, franchiseeName.
GET    /api/Machines/Status?franchiseeID=...                              Admin
       Per machine of the franchisee: machineID, machineName, machineStatus, open, closedReason (the customer
       menu's machine rule), foodSessionName, sessionDate, traysWithFood, boxesLeft (current session only).
       404 FranchiseeNotFound.
       DEPRECATED (J8): the admin website no longer calls it, and no other client can; it will be removed.
POST   /api/Machines                                                      Admin
       Body: MachineFranchMappingInfo. Create a machine for a franchisee. MachineStatus is A or I (default A).
       A new machine has no address; set it with UpdateAddress.
       Machine code (v1.2): a random 5-digit code (10000-99999) from MachineCodePool, never worked out from the machine
       ID and never reused; the message names it. All 90,000 used: 400. Only admins see the code (it is in the QR code).
POST   /api/Machines/UpdateAddress                                        Admin
       Body: UpdateMachineAddressRequest. Leave out gpsLatitude/gpsLongitude to keep the current location.
       addressState from the state list, addressDistrict 2-100, addressPlace and addressLocation required (max
       200), addressPinCode required. Optional machineDetails.version: 409 if changed since. Errors now come in
       the envelope with errorCode (they were plain strings).
POST   /api/Machines/Rename                                               Admin
       Body: { machineID, machineName, version? }. Max 100 characters, unique (400 MachineNameExists).
POST   /api/Machines/SetStatus                                            Admin
       Body: { machineID, status: A|I, version? }. Inactive = not in service: no orders, no customer sign-in at
       it, the menu shows "This machine is not in service." 400 MachineStatusUnchanged.
POST   /api/Machines/UpdateLocation                                       Machine
       Body: UpdateMachineLocationRequest. Update the machine's GPS location.
```

## Machine users

```text
MACHINE USERS - owners (P) and operators (S) (/api/MachineUsers)
GET    /api/MachineUsers/GetMyMachines?mobileNumber=&userID=                 Signed in
       The signed-in user's machines with their role on each. No machineCode (since v1.2: the machine code is part
       of the dispensing QR code and only admins see it, in GET /api/Machines and /{machineID}). mobileNumber or userID (not both: 400
       UserRequired) is optional and admin only. By userID an inactive user's machines are listed too;
       404 UserNotFound.
GET    /api/MachineUsers/GetOperatorsByMachine?machineID=...              Owner
       Active operators of a machine.
POST   /api/MachineUsers/AddOperator                                      Owner
       Body: AddOperatorRequest. Add an operator (S), creating the user if the number is new
       (FirstName/LastName then required; user and operator are saved together, so a refusal leaves
       no user behind). At most 3 active operators per machine. An admin can't be an
       operator (400 UserIsAdmin). Returns MappingID in "id".
       Optional email, used only when the user is created.
POST   /api/MachineUsers/AddMapping                                       Admin (P or S) / Owner (S only)
       Body: UserMachineMappingDto. Map an existing, active user to a machine. An owner (P) must own the
       machine's franchisee. An admin can't be mapped (400 UserIsAdmin). Returns MappingID in "id".
POST   /api/MachineUsers/DeleteMapping                                    Owner
       Body: UserMachineMappingDeleteDto. Deactivate an operator (S) mapping. For the owner (P) it returns 400;
       use Franchisees/TransferOwnership to change the owner.
```

## Machine session

```text
MACHINE SESSION - current food session of a machine, one record per machine (/api/MachineSession)
GET    /api/MachineSession/GetCurrentSession?machineID=...                Machine
       The machine's food session, sessionTrackingCode (the machine session: MachineID-yyyymmdd-hhmmss-mmm,
       never repeated; the trays carry the same code), stopSession (true = orders stopped), and who last changed
       it, from which device and when (UTC). 404 if no session has been saved yet.
POST   /api/MachineSession/SaveSession                                    Machine
       Body: { machineID, foodSessionID }. Create the machine's session record or update it. Saving always
       stops orders (stopSession = true); call StartSession to open. Each save is a new machine session: a new
       sessionTrackingCode is made and copied to all trays (nothing else on the trays changes).
       Sets the business day (sessionDate = India date of the save; kept past midnight). If it is later than the
       previous one, the machine's finished orders of earlier days move to OrderTransactionHistory (+ lines).
       "Finished" (J10) = every order of the machine with an earlier sessionDate that is not Pending: Paid,
       Dispensed, Failed, Cancelled, Expired. A Pending order past its 10-minute hold is first marked Expired, then moved.
       A Pending order still inside its hold stays in the live table and moves with a later save. Orders of the
       current business day never move.
       Operator order: StopSession, MachineStock/Reset, SaveSession, MachineStock/Load, StartSession.
       The signed-in user and their registered device are recorded.
POST   /api/MachineSession/StartSession                                   Machine
       Body: { machineID }. Open orders for the current session (stopSession = false). 404 if none saved.
POST   /api/MachineSession/StopSession                                    Machine
       Body: { machineID }. Stop orders for the current session (stopSession = true). On a new machine (no
       session saved yet) there is nothing to stop: 200. 404 only if the machine does not exist.
```

## Machine stock

```text
MACHINE STOCK - trays (/api/MachineStock)
POST   /api/MachineStock/Load                                             Machine
       Body: SessionFoodInfo (machineID, trayID, foodResturantID, loadQuantity). Load food into a tray; the food
       must come from a restaurant mapped to the machine and active for its franchisee, and the restaurant itself
       must be active: 400 for an inactive restaurant's food, also as a top-up (foodResturantID must be above 0).
       Clearing a tray is still allowed. Resumes orders. The same food again adds to the quantity (top-up). A different food on a tray
       that already holds food is accepted only while the tray has no sales and no unpaid order of the last
       10 minutes; after that 400 (use CorrectFood if the record is wrong). The session code is kept.
POST   /api/MachineStock/CorrectFood                                      On site
       Body: { machineID, trayID, foodResturantID, reason }. The app shows a different food from the one in
       the tray: changes only the tray's food (quantities, stopOrder and paid orders stay; no tray history)
       and records the correction with the reason (required, max 255), user and device. Any time in the
       current machine session, also after sales. The food must be of the current food session and from an
       active restaurant serving the machine. Unpaid orders for the old food fail on payment (refund note). Two
       swapped trays: correct each. Id in the response = correction ID.
POST   /api/MachineStock/Reset?machineID=...                              Machine
       Body: ResetSessionRequest (machineID, must match the query). Empty all trays of the machine; the
       trays holding food are copied to history first. No food on any tray (a new machine): nothing to reset,
       200. 404 only if the machine does not exist.
POST   /api/MachineStock/StopOrder                                        Machine
       Body: { machineID, trayID, stopOrder }. stopOrder = true stops orders for the tray; false resumes them.
GET    /api/MachineStock/Trays?machineID=...                              Machine
       All trays in tray order: { trayID, trayName, food } where food has GetTrayStock's fields, or null for an
       empty tray. 404 MachineNotFound.
       Each tray also has freeStock (stock minus boxes held by unpaid orders of the last 10 minutes), available,
       unavailableCode (MachineClosed, Empty, NotInSession, OrderingPaused, SoldOut) and unavailableReason:
       taken from Customer/Menu, so the two always agree.
GET    /api/MachineStock/GetTrayStock?machineID=...&trayID=...            Machine
       The food in a tray: quantities, stock left, stopOrder, food and restaurant details, costPerBox,
       serviceCharge, platformFee, pricePerBox (their sum, tax included) and the food's tax category and rate.
```

## Restaurants

```text
RESTAURANTS (/api/Restaurants)
GET    /api/Restaurants                                                   Signed in
       List all restaurants (now with state, district, pinCode, email). Whole table: the admin website moves to
       Search, Lookup and get-one; kept for the other apps.
GET    /api/Restaurants/Search?search=&state=&district=&pinCode=&status=&page=&pageSize=&sort=   Admin
       Paged. search: name, e-mail, district, PIN code, address; 4+ digits also the phone. Filters: status A|I,
       state exact, district contains, pinCode exact. Rows: restaurantID, restaurantName, state, district,
       pinCode, mobile, email, status, regDate, foodItemCount, version. sort: restaurantID, restaurantName,
       state, district, regDate, status, foodItemCount. Default -restaurantID (newest first).
GET    /api/Restaurants/Lookup?search=&take=&status=&franchiseeID=        Admin
       Type-ahead: restaurantID, restaurantName, district, state, status. With franchiseeID: only restaurants
       mapped to that franchisee and active for it.
GET    /api/Restaurants/{restaurantID}                                    Admin
       The full record plus foodItemCount, franchiseeCount, updatedAt, updatedByName, version.
       404 RestaurantNotFound.
GET    /api/Restaurants/{restaurantID}/Mappings?includeDisabled=false     Admin
       Round 3, K1. Where the restaurant is served: { restaurantID, restaurantName, franchiseeCount, machineCount,
       franchisees: [{ franchiseeID, franchiseeName, franchiseeStatus, isActive, machines: [{ machineID,
       machineName, machineStatus, isActive }] }] }. Default: franchisees the restaurant is enabled for and, under
       them, machines it is enabled for. includeDisabled=true: every mapping, isActive false when disabled; a
       machine whose franchisee's mapping is disabled or missing is listed under it with the franchisee's isActive
       false. Statuses don't filter. Franchisees by name, machines by name; machines [] when none. The counts
       count the response. Not paged. 404 RestaurantNotFound; an inactive restaurant is still returned.
POST   /api/Restaurants                                                   Admin
       Body: RestaurantInfoBase. Create a restaurant. state, district, pinCode required; email optional.
       Names are unique (400 RestaurantNameExists).
POST   /api/Restaurants/UpdateRestaurant?restaurantID=...                 Admin
       Body: UpdateRestaurantRequest. The query restaurantID must match the body. Status is A or I.
       state, district, pinCode required as on create. Optional restaurant.version: 409 if changed since.
       regDate left out keeps the current one.
POST   /api/Restaurants/SetStatus                                         Admin
       Body: { restaurantID, status }. Status A (Active) or I (Inactive); only the status changes.
       400 if it already has that status; 404 if the restaurant does not exist.
```

## Lookups

```text
LOOKUPS - fixed lists (/api/Lookups)
GET    /api/Lookups/States                                                Public
       The Indian states and union territories, alphabetical: the only values accepted for a State.
GET    /api/Lookups/FoodTypes                                             Public
       ["Veg","Non-Veg","Egg","Fish"]: the only values accepted for a food item's foodType. Matched ignoring case,
       spaces, hyphens and underscores ("nonveg", "Non Veg"), stored in the list's spelling.
```

## Franchisee - restaurant mapping

```text
FRANCHISEE - RESTAURANT MAPPING - a franchisee's restaurants, disabled never deleted (/api/FranchiseeRestaurantMapping)
GET    /api/FranchiseeRestaurantMapping?franchiseeID=...&includeDisabled=false   Admin
       The franchisee's restaurants (active only by default). Use it for the dropdown when adding a restaurant to
       one of the franchisee's machines.
POST   /api/FranchiseeRestaurantMapping                                   Admin
       Body: { franchiseeID, restaurantID }. Add a restaurant to the franchisee, or enable it again if disabled.
       Both must exist and be open; 400 if already active. Returns the mapping ID in "id".
POST   /api/FranchiseeRestaurantMapping/Disable                           Admin
       Body: { franchiseeID, restaurantID }. Disable the restaurant for the franchisee: it can no longer be added to
       the franchisee's machines and its food can no longer be loaded on them (food already in trays stays).
       Machine mappings are kept and work again when it is enabled. The message lists the machines still mapped.
```

## Machine - restaurant mapping

```text
MACHINE - RESTAURANT MAPPING (/api/MachineRestaurantMapping)
GET    /api/MachineRestaurantMapping?machineID=...&includeDisabled=false  Machine
       The restaurants whose food can be loaded on the machine (active for the machine and its franchisee).
       includeDisabled = true returns all, with isActive (machine) and isActiveForFranchisee.
       restaurantStatus: the restaurant's own status, A or I; an inactive (I) restaurant's food can't be loaded.
POST   /api/MachineRestaurantMapping                                      Admin
       Body: MachineRestaurantMappingRequest. Add a restaurant to a machine, or enable it again if disabled.
       The restaurant must be active for the machine's franchisee (FranchiseeRestaurantMapping), else 400.
       Returns the mapping ID in "id".
POST   /api/MachineRestaurantMapping/Disable                              Admin
       Body: MachineRestaurantMappingRequest. Disable a restaurant for a machine (nothing is deleted): its food
       can no longer be loaded there; food already in trays stays.
```

## Food items and food sessions

```text
FOOD ITEMS AND FOOD SESSIONS
GET    /api/FoodSessions                                                  Signed in
       The defined food sessions (e.g. Breakfast, Lunch, Snacks, Dinner).
POST   /api/FoodSessions                                                  Admin
       Body: { foodSessionName }. Add a food session; the name must be unique (case ignored).
       Returns the new FoodSessionID in "id".
GET    /api/FoodRestaurantMapping?restaurantID=...&foodSessionID=...      Signed in
       Food items of a restaurant: of one food session, or of every session when foodSessionID is left out
       (ordered by session, then name), with costPerBox, serviceCharge, platformFee, pricePerBox
       and the food's taxCategoryID, taxCategoryName and foodTaxRate, version, updatedAt (UTC, null
       before 2026-12-21) and updatedByName.
POST   /api/FoodRestaurantMapping                                         Admin
       Body: FoodRestaurantInfo (restaurantID, foodName, foodSessionID, foodType, costPerBox, serviceCharge,
       platformFee, taxCategoryID, imageUrl). Create a food item. Amounts include their tax; charges 0 or more.
       taxCategoryID must not be the forCharges category. foodType required, one of Lookups/FoodTypes
       (400 FoodTypeRequired / FoodTypeInvalid).
       The restaurant must be active (400 RestaurantInactive, field restaurantID); food of an inactive
       restaurant can still be edited.
POST   /api/FoodRestaurantMapping/Update                                  Admin
       Body: { foodResturantID, foodName, foodSessionID, foodType }. The restaurant, cost, charges, tax category
       and image are kept. foodType is now required (FoodTypeRequired / FoodTypeInvalid). 400 if another
       food item of the restaurant has the name; 404 if the food item does not exist. Errors now carry errorCode:
       FoodNameRequired, FoodNameExists, FoodSessionNotFound, FoodNotFound (404), ConcurrencyConflict (409).
       The four update endpoints below and this one take an optional "version" (409 ConcurrencyConflict).
POST   /api/FoodRestaurantMapping/UpdateCost                              Admin
       Body: { foodResturantID, costPerBox }. More than 0, at most 99999.99, at most 2 decimal places.
POST   /api/FoodRestaurantMapping/UpdateCharges                           Admin
       Body: { foodResturantID, serviceCharge, platformFee, taxCategoryID }. Amounts include tax, 0 to 99999.99,
       at most 2 decimals. taxCategoryID is the food's category, not the forCharges one. New orders only.
POST   /api/FoodRestaurantMapping/UpdatePrices                            Admin
       Round 3, K3. Body: { foodRestaurantID, costPerBox, serviceCharge, platformFee, taxCategoryID, version? }.
       All four saved in one change or none; the version goes up once. Same rules as UpdateCost and
       UpdateCharges, with errorCode and field on every error: CostRequired/CostInvalid (costPerBox),
       ChargesRequired/ChargesInvalid (serviceCharge or platformFee), TaxCategoryRequired, TaxCategoryNotFound
       (404), TaxCategoryForCharges (taxCategoryID), FoodNotFound (404), ConcurrencyConflict (409). Returns
       data { pricePerBox, version }. UpdateCost and UpdateCharges stay.
POST   /api/FoodRestaurantMapping/UpdateImage                             Admin
       Body: { foodResturantID, imageUrl }. imageUrl must be /images/{the food's restaurantId}/{fileName}
       and the file must exist (upload it with Images/Upload first); 404 if the food item or file is not found.
```

## Customers

```text
CUSTOMERS - public ordering website (/api/Customer). Identity = mobile number; no staff user. Customer tokens
work only on customer endpoints, staff tokens only on staff endpoints.
POST   /api/Customer/SendOTP                                             Public
       Body: { mobileNumber, machineID? }. OTP for signing in at that machine (valid 5 min; 1234 until SMS exists).
       Machine must exist (404) and be active (400). machineID left out = sign-in without a machine (website opened
       from a search): purchases, complaints and feedback only, no ordering. 60 s between OTPs, 5 an hour (429).
       Cancels earlier OTPs.
POST   /api/Customer/VerifyOTP                                           Public
       Body: { mobileNumber, machineID?, otpCode, deviceID? }. Same machine as SendOTP, or none if it had none
       (else 400). Ends the number's other sessions and starts a 30-minute session for the machine (or none):
       { accessToken, accessTokenExpiresAt, mobileNumber, machineID }. Wrong OTP 401; blocked after 3 (403);
       5 wrong an hour 429; none 404; expired 410.
GET    /api/Customer/Session                                             Customer
       { mobileNumber, machineID (null if signed in without one), accessTokenExpiresAt }. 401 when expired or signed out.
GET    /api/Customer/Menu?machineID=...                                  Public
       The food selection screen. Machine: open, closedReason, food session, sessionDate (business day),
       sessionStartedAt (UTC, session saved = food loaded time), chargesTaxRate. Every tray (also empty or
       unavailable): food, image, pricePerBox and its parts (costPerBox, serviceCharge, platformFee; tax included),
       foodTaxRate, freeStock (loaded - sold - held by unpaid orders of the last 10 min), stopOrder, available,
       unavailableCode (MachineClosed, Empty, NotInSession, OrderingPaused, SoldOut), unavailableReason.
POST   /api/Customer/Logout                                              Customer
       Ends the session of the token sent.
```

## Tax categories

```text
TAX CATEGORIES (/api/TaxCategories) - GST categories; prices include tax
GET    /api/TaxCategories                                                Admin
       { taxCategoryID, name, rate (%), forCharges, updatedAt (UTC, ends in Z), version, updatedByName }. forCharges = true marks the one category used
       for every service charge and platform fee; food items take one of the others.
POST   /api/TaxCategories/UpdateRate                                     Admin
       Body: { taxCategoryID, rate, version? } }. 0 to 100, at most 2 decimals. Applies to new orders only.
       version: optional, 409 ConcurrencyConflict if the category changed since.
       Kept for existing callers; the website uses Update. Errors: RateInvalid, TaxCategoryNotFound.
POST   /api/TaxCategories                                               Admin
       Body: { name, rate }. Add a food category (forCharges = false). name 2-50 characters, unique ignoring case
       (TaxCategoryNameRequired, TaxCategoryNameInvalid, TaxCategoryNameExists); rate 0-100, 2 decimals
       (RateInvalid). Returns the new TaxCategoryID in "id". No delete: food items refer to categories.
POST   /api/TaxCategories/Update                                        Admin
       Body: { taxCategoryID, name, rate, version? } }. Same rules; forCharges can't be changed (exactly one charges
       category stays). A rate change applies to new orders only. 404 TaxCategoryNotFound; 409 ConcurrencyConflict.
```

## Images

```text
IMAGES (/api/Images)
GET    /api/Images?restaurantId=...&q=...                                 Public
       Image URLs for a restaurant; q optionally filters file names. Read from wwwroot/images/{restaurantId}
       for now; planned to move to database data. The files are served at /images/{restaurantId}/{file}.
POST   /api/Images/Upload                                                 Admin
       Multipart form: image file, name, restaurant ID. Saved as {name}_{yyyyMMdd}.{ext}.
       50 KB to 200 KB (Images:MinKB / Images:MaxKB in appsettings.json): 400 ImageTooSmall / ImageTooLarge.
POST   /api/Images/Update                                                 Admin
       Multipart form: restaurant ID, existing image name, replacement file.
       Same size limits and error codes as Upload.
DELETE /api/Images?restaurantId=...&name=...                              Admin
       Delete an image.
```

## Orders

```text
ORDERS - customer orders (/api/Orders). Customer token on every endpoint; the machine is the session's.
POST   /api/Orders                                                        Customer
       Body: { transactionID (new GUID), items: [{ trayID, foodResturantID, quantity }] }. No prices sent. All or
       nothing: quantity 1-9 per tray (QR limit), trays 1-4, machine open, tray not stopped, food still in the
       tray, tray in this machine session, enough free stock, an order number (100-999) still free in the machine
       session (900 paid or holding: 400); else 400 with the reason. Holds the boxes 10 min
       (Pending). Returns the order summary (OrderView): lines and totals for food, service charge, platform
       fee, each with tax; netAmount; holdExpiresAt.
       The same transactionID again returns the same order. 403 after a sign-in without a machine.
GET    /api/Orders/{transactionID}                                        Customer
       The customer's own order (else 404). A Pending order past 10 min becomes Expired first. Paid orders
       include sessionTransactionNumber and qrCode, the text for the dispensing QR code, e.g.
       10001-705497824 = machine ID - one number holding the order number and boxes per tray, mixed with the
       machine code, business day and food session (layout: MACHINE_QR_CODE_SPEC_v1.0.md, machine team only).
       sessionTransactionNumber: 100-999, given when the order is paid, unique for
       the machine's business day and food session (continues if that food session is saved again the same day); null (and no qrCode) until paid.
       Orders of earlier business days are in history and return 404. Lines carry the customer's rating and
       comment; the order carries serviceRating and serviceComment (POST Feedback/Service), null when not rated.
GET    /api/Orders/Today                                                  Customer
       The customer's Paid orders of today on every machine (today = that machine's latest session date, which
       runs past midnight; machines idle since before yesterday left out), newest first, with lines and qrCode.
       Failed, cancelled, expired and refund-pending orders are not listed. Each line has orderDetailID and the
       customer's rating (1-5 or null) and comment for POST Feedback; each order has serviceRating and
       serviceComment for POST Feedback/Service. Works after a sign-in without a machine. Read-only.
POST   /api/Orders/UpdatePayment                                          Customer
       Body: { transactionID, paymentStatus (Success|Failed), paymentGateway?, gatewayOrderID?, gatewayPaymentID? }.
       TEMPORARY: trusts the website until a gateway is connected. Success: stock checked again; Paid and trays'
       soldQuantity grows, and the order gets its sessionTransactionNumber (next of 100-999 in the machine
       session); or Failed with statusNote "refund needed" if the boxes were released (or, rarely, all 900
       numbers were used). Failed releases the boxes. Repeating Success changes nothing. Returns the order.
POST   /api/Orders/Cancel                                                 Customer
       Body: { transactionID }. Pending orders only (else 400); releases the boxes. Returns the order.
```

## Order lookup

```text
ORDER LOOKUP - admins (/api/Orders/Admin). Read-only; finds current orders and those moved to history.
GET    /api/Orders/Admin/Search?from=&to=&franchiseeID=&machineID=&status=&paymentStatus=&mobileNumber=
       &page=1&pageSize=25&sort=-createdAt   Admin
       Orders (paged): orderID, transactionID, machineID, machineName, franchiseeID, franchiseeName, sessionDate,
       foodSessionID, foodSessionName, customerMobile, orderStatus, paymentStatus, netAmount, itemCount (boxes),
       createdAt, paidAt, inHistory. from/to = business days (default 7, max 31: DateRangeInvalid). status:
       Pending, Paid, Dispensed, Failed, Cancelled, Expired (StatusInvalid); paymentStatus: Pending, Success,
       Failed, Refunded (PaymentStatusInvalid); mobileNumber in full (MobileNumberInvalid); machineID with
       franchiseeID: MachineNotInFranchisee. A Pending order past its 10-minute hold shows as Expired.
       sort: createdAt, paidAt, sessionDate, netAmount, orderID.
GET    /api/Orders/Admin/{key}                                           Admin
       One order in full; key = transactionID (GUID) or orderID (number; complaints show it). 400 OrderKeyInvalid,
       404 OrderNotFound. The order, machine and franchisee, sessionTrackingCode, sessionTransactionNumber
       (null if never paid), statuses, statusNote, every amount, paymentGateway,
       gatewayOrderID, gatewayPaymentID, createdAt, paidAt, updatedAt, inHistory, movedAt,
       serviceRating, serviceComment, complaintIDs, and lines (tray, food, restaurant, quantity, prices and tax
       rates at order time, totals, rating, comment).
```

## Reports

```text
REPORTS - sales of one machine (/api/Reports). Staff token. Read-only. Paid orders only (failed, cancelled, expired,
refund-pending left out), by business day (IST date the session was saved), current + history tables. Each level
gives boxes, foodAmount (CostPerBox, tax incl.), serviceCharge (tax incl.), total; platform fee not reported.
GET    /api/Reports/Daily?machineID=...&date=yyyy-MM-dd                   Machine
       date optional (default: the machine's current business day). foodSessions -> items (food, restaurant).
GET    /api/Reports/DateRange?machineID=...&from=...&to=...               Owner
       Max 31 days, both ends included. days -> foodSessions.
GET    /api/Reports/ByRestaurant?machineID=...&from=...&to=...            Owner
       Max 31 days. restaurants -> days.
```

## Complaints

```text
COMPLAINTS (/api/Complaints). Customers make and read their own; admins read all and respond; owners read their
machines' complaints (mobile number masked to the last 4 digits; complaints without a machine are admin-only).
POST   /api/Complaints                                                    Customer
       Body: { purchaseDate (yyyy-MM-dd, not future, max 7 days back), transactionID?, machineID?, category?,
       complaintText (1-1000) }. category: FoodQuality, WrongItem, PaymentRefund, MachineFault, Other. The order
       must be the customer's (current or history, any status; else 404) and sets the machine. Starts Open.
       Max 5 per mobile number per day (429). Returns the complaint ID in id.
GET    /api/Complaints/Mine                                               Customer
       The customer's complaints, newest first: status (Open|Responded), responseText and respondedAt (UTC, last
       edit) once responded. Read-only.
GET    /api/Complaints?from=...&to=...&status=...&machineID=...&mobileNumber=...   Admin / owner (own machines)
       All filters optional. from/to = India date made (default last 30 days, max 92). mobileNumber admins only.
       Newest first, with order, machine, agentCode, response, respondedAt/By, responseEditedAt/By. Read-only.
       Each row also has franchiseeID, franchiseeName, state, district (the machine's; null without a machine).
POST   /api/Complaints/Respond                                            Admin
       Body: { complaintID, agentCode (max 20), responseText (1-1000) }. First call: Responded, records the admin
       and time. Again: edits the response, records the editing admin and time, keeps the first.
POST   /api/Complaints/SetMachine                                         Admin
       Body: { complaintID, machineID }. Tags a complaint made without a machine (found out from the call or the
       description); the machine's owner then sees it. Again: changes it. 400 if the complaint names an order
       (its machine is the order's); 404 if the complaint or machine does not exist.
       It also moves the complaint to the machine's state and district in the searches and reports below.
POST   /api/Complaints/Assign                                             Admin
       Body: { complaintIDs: [1-100 IDs], teamID (null = unassign) }. Team must exist (404 TeamNotFound) and be
       active (400 TeamInactive). Any status. One history row per complaint whose team changes, same transaction;
       already there = unchanged. All or nothing: an unknown complaint (404 ComplaintNotFound) changes nothing.
       Returns the number changed in "id". Errors: ComplaintIDsRequired, TooManyComplaints, ComplaintIDInvalid.
GET    /api/Complaints/Search?from=&to=&status=&franchiseeID=&machineID=&teamID=&unassigned=&state=&district=
       &noState=&mobileNumber=&complaintID=&page=&pageSize=&sort=          Admin
       Paged (A1). All filters optional. from/to: India date made, max 92 days, a missing end is 30 days from the
       other, neither = any date; ignored with complaintID. status Open|Responded. machineID must be franchiseeID's
       (MachineNotInFranchisee). teamID or unassigned=true (TeamFilterConflict). state (exact) or noState=true (no
       machine, or machine without a state) (StateFilterConflict); district contains. mobileNumber 10 digits.
       sort: createdAt, purchaseDate, status, respondedAt, teamName, machineName, state; default -createdAt.
       Rows: as GET Complaints, but complaintTextShort (200 chars) instead of the texts, plus teamID, teamName,
       teamIsActive, assignedAt, assignedByName. A complaint's state/district are its machine's, read now.
GET    /api/Complaints/Count?(Search's filters)                            Admin
       data { count }: equals Search's totalCount for the same filters. Home: status=Open&unassigned=true.
GET    /api/Complaints/{complaintID}                                      Admin
       One complaint: everything GET Complaints has, plus the team fields and history (every change of team,
       newest first: fromTeamID, fromTeamName, toTeamID, toTeamName (null = unassigned), at, byName).
       404 ComplaintNotFound.
GET    /api/Complaints/MyQueues                                           Admin
       Home. teams: the signed-in admin's active teams by name (teamID, teamName, open, olderThan3Days,
       oldestCreatedAt); [] when in no team. unassigned: the same for open complaints with no team.
GET    /api/Complaints/OpenByTeam?franchiseeID=&state=                    Admin
       Report: an Unassigned row (teamID null) first, then every active team by name. open, olderThan1Day,
       olderThan3Days, olderThan7Days, oldestCreatedAt. All open complaints, any date.
GET    /api/Complaints/OpenByState?unassigned=&teamID=                    Admin
       Report: a "No state" row (state null) first, then each state with open complaints, alphabetical; same
       columns. unassigned=true: no team only; teamID: one team (404 TeamNotFound); not both; neither: all open.
GET    /api/Complaints/ByMachine?date=&minCount=                          Admin
       Round 3, K2. Machines with at least minCount complaints made on one India date: { date, minCount,
       totalCount, machines: [{ machineID, machineName, franchiseeID, franchiseeName, state, district,
       complaintCount, openCount, latestComplaintAt }] }. date yyyy-MM-dd, default today in India (DateInvalid);
       minCount default 3, 1 to 100 (MinCountInvalid). Open and Responded both count; openCount the Open ones.
       A complaint's machine as on Search (its order's, or SetMachine); none = not counted. Inactive machines
       and franchisees too. By complaintCount, then latestComplaintAt, descending; at most 50, totalCount = all
       that reach minCount. Same day as Complaints/Search?machineID=&from=date&to=date.
```

## Teams

```text
TEAMS - complaint teams of admins (/api/Teams). Admins only; any admin manages them. Never deleted (inactive
instead); not tied to states. Members must be active admins; removing the admin role removes the memberships.
GET    /api/Teams?includeInactive=false                                   Admin
       Teams by name: teamID, name, description, isActive, memberCount, openComplaintCount, createdAt, updatedAt,
       updatedByName, version.
GET    /api/Teams/Mine                                                    Admin
       The signed-in admin's teams (active and inactive), same rows.
GET    /api/Teams/ByUser?userID=                                          Admin
       One admin's teams, same rows (Users page).
GET    /api/Teams/{teamID}                                                Admin
       One team, same row. 404 TeamNotFound.
GET    /api/Teams/{teamID}/Members                                        Admin
       userID, name, mobileNumber, isActive, addedAt, addedByName; by name. 404 TeamNotFound.
POST   /api/Teams                                                         Admin
       Body: { name (2-100, unique ignoring case), description? (max 500) }. TeamNameRequired, TeamNameInvalid,
       TeamNameExists, DescriptionInvalid. Returns the new TeamID in "id".
POST   /api/Teams/Update                                                  Admin
       Body: { teamID, name, description?, version? }. Same rules; 409 ConcurrencyConflict; 404 TeamNotFound.
POST   /api/Teams/SetStatus                                               Admin
       Body: { teamID, isActive, version? }. Inactive is refused while the team has open complaints (400
       TeamHasOpenComplaints, count in the message). TeamStatusUnchanged, 409 ConcurrencyConflict.
POST   /api/Teams/AddMember                                               Admin
       Body: { teamID, userID } or { teamID, mobileNumber }: exactly one of the two (else 400 UserRequired).
       An active admin: 400 UserNotAdmin / UserInactive, 404 UserNotFound, 400 AlreadyMember. Returns the
       member's UserID in "id".
POST   /api/Teams/RemoveMember                                            Admin
       Body: { teamID, userID }. The team's complaints stay with the team. 404 NotMember / TeamNotFound.
```

## Feedback

```text
FEEDBACK - star ratings of foods and of the service at the machine (/api/Feedback)
POST   /api/Feedback                                                      Customer
       Body: { orderDetailID, rating (1-5), comment? }. A line of the customer's Paid order of today (as in
       Orders/Today; else 400 OrderNotPaid / RatingDayOver, other people's/unknown lines 404 OrderLineNotFound).
       One rating per line; again the same day replaces the rating and the comment. comment: trimmed, at most
       500 characters (CommentTooLong), empty = none. Goes to the food the line was charged for. Returns the
       rating ID in id.
POST   /api/Feedback/Service                                              Customer
       Body: { transactionID, rating (1-5), comment? }. The service at the machine, for one of the customer's
       orders: the same rules as POST Feedback (TransactionIDInvalid, 404 OrderNotFound, OrderNotPaid,
       RatingDayOver, CommentTooLong). One rating per order; again the same day replaces it. Returns the rating
       ID in id.
GET    /api/Feedback/Summary?from=...&to=...&machineID=...&franchiseeID=...&restaurantID=...&minRatings=5&take=...
                                                                          Admin / owner (own machines)
       All optional. from/to = business day of the order (default last 30 days, max 92). foods and restaurants
       (food ratings), machines (service ratings: machineID, machineName, franchiseeID, franchiseeName), each with
       ratings, average, lowRatings (1-2 stars), lowShare (%), stars1-5, commentCount; worst first (lowest
       average, then highest lowShare). A restaurant's average (J10) is over all the ratings of its foods,
       each rating counted once (not the average of its foods' averages); a machine's likewise over its ratings.
       Food rows name their franchisee when all ratings came from one. Those with
       fewer than minRatings ratings are only counted (foodsBelowMinimum, restaurantsBelowMinimum,
       machinesBelowMinimum); totalRatings, totalServiceRatings. take (1-100) = rows per list; left out = all.
       restaurantID applies to foods and restaurants only. machineID with franchiseeID: MachineNotInFranchisee.
       Read-only.
GET    /api/Feedback/Food?foodResturantID=... (or foodRestaurantID=...)&restaurantID=...&from=...&to=...&franchiseeID=...&machineID=...
       &maxRating=...&withComment=false&page=1&pageSize=25&sort=-createdAt   Admin / owner (own machines)
       Individual food ratings (paged): feedbackID, rating, comment, createdAt, updatedAt, businessDate,
       machineID, machineName, franchiseeID, franchiseeName, transactionID, orderID, orderDetailID, mobileNumber
       (full for admins; owners see ******1234), foodResturantID, foodRestaurantID (same value), foodName, restaurantID, restaurantName. All filters optional; from/to as Summary.
       maxRating 1-5 (2 = low ratings only); withComment=true = only with a comment. sort: createdAt, updatedAt,
       businessDate, rating. Owners (round 2): only ratings from machines they own; another machine gives 403.
       Read-only.
GET    /api/Feedback/Service?from=...&to=...&franchiseeID=...&machineID=...&maxRating=...&withComment=false
       &page=1&pageSize=25&sort=-createdAt   Admin / owner (own machines)
       Individual service ratings (paged): as Feedback/Food, without the food, restaurant and orderDetailID.
       Owners as Feedback/Food (own machines, masked mobile number). Read-only.
```

## Diagnostics and API documentation

```text
DIAGNOSTICS AND API DOCUMENTATION
GET    /swagger                                                           Public
       Swagger UI.
GET    /swagger/v1/swagger.json                                           Public
       Swagger JSON document.
GET    /_debug/swagger                                                    Signed in
       Generate the Swagger document; returns exception details if generation fails.
```


## Improvement tips

Not built; ideas for a later version.

```text
DISPENSING QR CODE: DATE TERM (decided 24 Dec 2026 to keep DDYYDDMM for now)
       Today the QR number adds the business day as DDYYDDMM. Replacing it with (day count x 103,118), where
       day count = days since 1 Jan 2026 plus 1 (24 Dec 2026 = day 358, term 36,916,244), would make old QR
       codes fail more reliably:
       - DDYYDDMM: within one week 0% pass for the same food session, but 0.098% pass across food sessions
         (Breakfast QR read at Dinner, 4-7 days later across a month change); 8-31 days later about 3%, on
         particular day gaps (e.g. a 23 Dec QR on 5 Jan).
       - day count x 103,118: any wrong day within 6 days in any food session never passes (103,118 leaves 7
         when divided by 97, and food sessions differ by at most 3); older QR codes pass about 0.8%, scattered.
         Fits the PLC's 32-bit integer until about 2056.
       Needs the PLC to compute the day count, and the API (OrderImplementation.BuildQrCode) and the PLC must
       change together. Details: MACHINE_QR_CODE_SPEC_v1.0.md (machine team only).
```
