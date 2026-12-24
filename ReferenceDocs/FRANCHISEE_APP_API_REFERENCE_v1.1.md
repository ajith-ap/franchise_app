# FoodVending API: reference for the franchisee app

**For:** the API development team and the franchisee app team, and the Claude sessions working on each.
**Kept by:** the franchisee app project, from version 1.1. Version 1.0 was written by the API project, which checked every statement against the API's code and database procedures.
**Version:** 1.1 (24 Dec 2026). See the version history below.
**Read with:** `API_ENDPOINTS_vX.Y.md`, kept by the API team, and Swagger on the development API (`/swagger`), which has every request and response model with field descriptions. Where this document and the latest `API_ENDPOINTS` disagree about the API, `API_ENDPOINTS` is newer: please tell the app team, so this document can be corrected.

## Version history

| Version | Date | Changes |
|---|---|---|
| 1.1 | 24 Dec 2026 | The app project keeps this document from now on (header and the note below the table). New section 20: how the franchisee app uses the API (screens and their calls, the order of calls, what the app checks itself, what it relies on, live test results). Two corrections from live tests: section 4.1 (renewing with the PIN ends the old token at once) and section 8.4 (`loadQuantity` can be negative, with no lower limit yet). Contents updated. Sections 1–19 are otherwise unchanged. |
| 1.0 | 24 Dec 2026 | First version; replaces FRANCHISEE_APP_CHANGES.md. Describes the API as deployed on 23 Dec 2026 (commit `f13b84b`), plus the changes of 24 Dec 2026: no machine code in `GetMyMachines` (section 6.1), the new dispensing QR code format and order numbers unique per machine, business day and food session (section 14), endpoint list v1.2. |

**Who edits this file:** only the franchisee app project, including the Claude session working on the app. The API team documents API changes in `API_ENDPOINTS_vX.Y.md` and doesn't edit this file. The app team then brings this document up to date.

**Keeping this history (for everyone who edits this file, including AI assistants such as Claude or Copilot):** when a new `API_ENDPOINTS` version or a live test changes what sections 1–19 say, or when the app changes how it uses the API (section 20), update the text. Then raise the version in the file name and on the Version line (_v1.2, _v1.3, ...; _v2.0 for a large rewrite; rename with `git mv`), and add a row at the top of this table. The row gives the date and what changed, naming the sections and, for API changes, the `API_ENDPOINTS` version they come from. Never delete or rewrite older rows.

## How to read this document

This is a **reference**, not a set of instructions. It describes what the API offers the franchisee app, how each endpoint behaves, and what to watch out for. **It doesn't say how the app must be built or what it must change.** The app team, and the Claude session working on the app, decide that. Sections 1–19 describe the API. Section 20 says how the app is built today, so that the API team can see how each endpoint is used.

Where the document says **Remark**, it's information worth knowing: a limit, a quirk, or something other parts of the system rely on. Where it says **Possible use**, it's an idea the API makes possible, not a request.

This document replaces `FRANCHISEE_APP_CHANGES.md` (21 Dec 2026), which listed the changes of December 2026 one by one. Everything still true from it is included here, so this document can be read on its own.

## Contents

1. The API in brief
2. Conventions
3. Who can call what
4. Sign-in and the session
5. The signed-in user
6. Machines
7. Operators
8. Running a machine: sessions and trays
9. Restaurants, food sessions and food items
10. Sales reports
11. Ratings
12. Complaints
13. Public lists
14. What customers do, and how it shows in the app
15. Endpoints the app can't call
16. Error codes the app may meet
17. Known quirks
18. Testing against the development API
19. Endpoint index
20. How the franchisee app uses the API

---

## 1. The API in brief

- **Development API:** `http://139.59.0.133`. Plain HTTP for now; HTTPS comes later. Every path starts with `/api`.
- **Swagger:** `http://139.59.0.133/swagger` (UI) and `/swagger/v1/swagger.json` (the OpenAPI document, which can generate typed clients).
- **Format:** JSON both ways, property names in camelCase (`machineID`, `foodSessionName`). Requests are matched ignoring case.
- **Who uses the franchisee app:**
  - **Owners** (role `P`, "primary"): the franchisee's owner. An owner owns every machine of their franchisee, and may own several franchisees.
  - **Operators** (role `S`, "secondary"): people who run machines day to day. An operator can work on machines of several franchisees.
  - A user's role is **per machine**: the same person can be the owner of one machine and an operator of another.
- **Admins** use the separate Admin website. An admin can't be an owner or an operator. Admins do everything the app can't: create franchisees, machines, restaurants and food items, set prices, transfer ownership, enter addresses.
- **Customers** order on a separate customer website, at the machine. They never use the franchisee app (section 14).

## 2. Conventions

### 2.1 Sending the token

Every call needs `Authorization: Bearer <access token>`, except:
- the public sign-in calls (`User/SendOTP`, `User/VerifyOTP`, `User/LoginMethod`, `User/LoginWithPIN`) and the public lists (section 13): no header;
- `User/SetPIN`: the **setup token** from `VerifyOTP`, not an access token.

A missing, expired or signed-out token gives **401**. A valid token without access to the machine or action gives **403**.

### 2.2 Response shapes

Most endpoints answer with one JSON envelope:

```json
{ "message": "OK.", "returnCode": 0, "id": 0, "data": { } }
```

- `returnCode` is **0 on success**, otherwise the HTTP status (400, 403, 404, ...).
- `message` is a sentence meant for people. It can be shown to the user as it is.
- `id` carries a new record's ID on some create calls (for example the mapping ID on `AddOperator`). Otherwise 0.
- `data` holds the result. Calls that only do something (`StartSession`, `Load`, ...) have no `data`.

**Remark: the API has two other shapes (section 17.1).**
- A few older list endpoints answer `{ "Data": [ ... ] }` with a **capital D** and no `message` or `returnCode`. They are `GetMyMachines`, `GetOperatorsByMachine`, `MachineRestaurantMapping`, `FoodSessions` and `FoodRestaurantMapping`.
- A few error paths answer with a plain JSON string instead of the envelope.

### 2.3 Error details

Errors from the newer and changed endpoints carry two more fields:
- `errorCode`: a stable PascalCase name, for example `UserIsAdmin`. Unlike `message`, it won't be reworded.
- `field`: the input at fault (camelCase), when one input is at fault.

Both are **left out** when not set. Older endpoints return only `message` and `returnCode`. Section 16 lists the codes the app may meet.

**Remark:** some endpoints check request types themselves (for example `machineID=abc`) and answer 400 `ValidationFailed` in the envelope. Others leave that to the framework, which answers with an `application/problem+json` body (`title`, `errors`) instead. The ratings endpoints (`Feedback/*`) and `MachineStock/Trays` use the envelope; most of the others don't.

### 2.4 Return codes

| Code | Meaning |
|---|---|
| 200 | Success (`returnCode` 0) |
| 400 | Invalid input, or the action isn't allowed in the current state; `message` says why |
| 401 | Not signed in, token expired, or wrong OTP/PIN |
| 403 | No access to this machine or action; on sign-in calls also "OTP needed" (`otpRequired`) |
| 404 | Not found |
| 409 | Changed by someone else (admin screens only; the app doesn't meet it) |
| 410 | OTP expired |
| 429 | Too many requests (OTP limits); `message` says when to try again |
| 500 | Server error |

### 2.5 Dates and times

- **Timestamps** are UTC. Most end in `Z` (`2026-03-04T06:30:00Z`):
  - `accessTokenExpiresAt` and `setupTokenExpiresAt` (sign-in)
  - complaint times
  - rating times
  - a food item's `updatedAt`
  - restaurant `regDate`
- **Remark:** one timestamp the app reads is UTC but is sent **without** the `Z`: `lastUpdated` on the machine session (`GetCurrentSession`). A parser that reads a string without a zone as local phone time will be 5 h 30 min off. Treat it as UTC. `machineIssueDate` and `machineStatusUpdateDate` (`GetMyMachines`) are dates without a zone.
- **Business day** (`sessionDate`, report dates, `businessDate` on ratings): a plain date `yyyy-MM-dd` (sometimes a midnight timestamp in older fields). It's the **India date on which the machine's session was saved**, and it stays the same past midnight until the next session is saved (section 8.1).
- **Date filters** (`from`, `to`, `date`) are `yyyy-MM-dd` India dates.

### 2.6 Values

- **Food types:** exactly one of `Veg`, `Non-Veg`, `Egg`, `Fish` (list: `GET /api/Lookups/FoodTypes`). "Chicken" and "Non_Veg" no longer exist; those items became `Non-Veg` in December 2026.
- **Statuses:** `A` = active, `I` = inactive (machines, restaurants, franchisees).
- **Roles:** `mappingType` `P` = owner, `S` = operator.
- **Money:** decimal rupees, two decimals. Every amount **includes** its GST.
- **Mobile numbers:** 10 digits.
- **Food ID spelling:** the food item's ID is `foodRestaurantID`. Older responses also carry the misspelled `foodResturantID` with the same value, and requests accept either name. The misspelled name keeps working but is marked deprecated in Swagger.

### 2.7 Placeholder values

Records created before 21 Dec 2026 hold placeholders until an admin enters the real values:
- a machine's `addressPinCode` is **`999999`** (or `null` for a machine created without an address);
- a franchisee's or restaurant's district is **`Not set`** and PIN code `999999`.

**Remark:** these aren't real addresses. Owners can't edit addresses; admins do, on the website.

---

## 3. Who can call what

Access is checked **per machine**: the user needs an active role (P or S) on the machine named in the request.

| Area | Owner (P) | Operator (S) |
|---|---|---|
| Sign in, own profile, sign out | Yes | Yes |
| List own machines (`GetMyMachines`) | Yes | Yes |
| Machine GPS location | Yes | Yes |
| Machine session: read, save, start, stop | Yes | Yes |
| Trays: read, load, stop/resume, reset, correct food | Yes | Yes |
| Restaurants and food that can be loaded | Yes | Yes |
| Daily sales report | Yes | Yes |
| Sales over a date range, by restaurant | Yes | No (403) |
| List, add and remove operators | Yes | No (403) |
| Ratings (summary and individual ratings with comments) | Yes, own machines | No (403) |
| Complaints | Yes, own machines | No (403) |
| Order lookup, editing machines, restaurants, food, prices | No (admins only) | No |

**Remarks:**
- "Own machines" means machines where the user is the owner (P). An owner who names a machine they don't own gets 403.
- For ratings and complaints without a `machineID`, an owner sees all the machines they own across all their franchisees.
- `CorrectFood` is for the people at the machine: admins are refused there unless they have a role on the machine.

---

## 4. Sign-in and the session

### 4.1 How sign-in works

- **One device per user.** A user is bound to one registered device (`deviceId`, chosen by the app, max 100 characters). Verifying an OTP on a new device **signs out the previous one**.
- **First sign-in, new device, forgotten PIN:** OTP, then set a 4-digit PIN.
- **Normal sign-in:** mobile number + PIN + the registered `deviceId`.
- **Access token:** valid **20 minutes**, fixed (it isn't extended by use). There's no refresh token: when it expires, calls answer 401 and the user signs in again with the PIN.
- **Only one access token per user** at a time: signing in again replaces the earlier token. This holds for `LoginWithPIN` while the earlier token is still valid: the earlier one answers 401 at once (tested live on 24 Dec 2026). The app uses this to renew the sign-in without leaving the screen (section 20.1).
- **OTP:** always **`1234`** for now, until the SMS gateway is connected. No SMS is sent yet.

### 4.2 Sign-in flow

```
App start, number and deviceId known?
  ├─ yes → POST LoginMethod → "PIN" → PIN screen → POST LoginWithPIN → access token
  │                          → "OTP" → OTP flow below
  └─ no  → OTP flow:  POST SendOTP → POST VerifyOTP (setup token, 5 min)
                      → POST SetPIN (with the setup token) → access token
```

### 4.3 Endpoints

| Endpoint | Access | Request | Result |
|---|---|---|---|
| `POST /api/User/LoginMethod` | Public | Body `{ mobileNumber, deviceId }` | `loginMethod`: `"PIN"` or `"OTP"` |
| `POST /api/User/SendOTP?mobileNo=` | Public | Query | 200, or 404 unknown number, 403 inactive user, 429 limits |
| `POST /api/User/VerifyOTP?mobileNo=&otpCode=&deviceId=` | Public | Query | `setupToken`, `setupTokenExpiresAt` (5 minutes) |
| `POST /api/User/SetPIN` | Setup token | Body `{ pin }` (4 digits) | `accessToken`, `accessTokenExpiresAt`, `userID`, `firstName`, `lastName` |
| `POST /api/User/LoginWithPIN` | Public | Body `{ mobileNumber, pin, deviceId }` | as SetPIN |
| `POST /api/User/Logout` | Signed in | none | Invalidates the token sent |

The sign-in responses have the envelope fields at the top level (no `data` object): `message`, `returnCode`, and then the fields above. On `SetPIN` and `LoginWithPIN`, `id` is the user ID too.

**Remarks:**
- **Input formats:** mobile number exactly 10 digits, OTP 4 digits, PIN 4 digits, `deviceId` required (max 100 characters). Otherwise 400 with a message.
- **Unknown or inactive users:** `SendOTP` and `VerifyOTP` answer 404 (no user has the number) or 403 (inactive). `LoginWithPIN` answers an unknown number with 401 "Invalid mobile number or PIN", and an inactive user with 403 **without** `otpRequired`.
- **OTP lifetime:** an OTP is valid for **5 minutes**. `VerifyOTP` without a valid OTP for the number answers 404 "OTP not found".
- **`LoginMethod`** answers `"PIN"` only when the user is active, has a PIN, isn't locked out or reset, and this is their registered device. It doesn't say why it answers `"OTP"`. The state can change between calls, so `LoginWithPIN` can still answer `otpRequired`.
- **OTP limits per number:** 60 seconds between OTPs and at most 5 OTPs an hour (429 with when to retry). Wrong OTP: 401. After 3 wrong tries the OTP is blocked (403; request a new one). After 5 wrong tries in an hour: 429 until the hour has passed. Expired OTP: 410. A new OTP cancels earlier ones.
- **Wrong PIN:** 401 with `attemptsRemaining`. After **5** wrong PINs the user must use OTP: 403 with `otpRequired: true`.
- **`otpRequired: true`** (403) also comes for a new device, no PIN yet, or a PIN reset by an admin.
- **Setup token expired** (more than 5 minutes between `VerifyOTP` and `SetPIN`): 401 with `otpRequired: true`.
- **An admin can reset a user's PIN** (lost phone). The user is signed out, the device is unregistered, and the next sign-in needs OTP.
- **Signed out by the API:** a changed mobile number, deactivation by an admin, or a sign-in on another device. The token stops working: 401.

---

## 5. The signed-in user

| Endpoint | Access | Request | Result |
|---|---|---|---|
| `GET /api/User/Me` | Signed in | none | `data`: `userID`, `firstName`, `lastName`, `mobileNumber`, `email` (null if none), `isAdmin`, `isSuperAdmin` |
| `POST /api/User/UpdateUser?userID=` | Signed in (own details) | Body: any of `firstName`, `lastName`, `address`, `mobileNumber`, `secondaryMobileNumber`, `email` | 200; only the fields sent are changed |

**Remarks:**
- A user can only update their own record (`userID` = their own; otherwise 403). Sending `isActive` gives 403 (admin-only). Sending no field at all gives 400.
- First and last name at most 50 characters, address at most 255; mobile numbers 10 digits.
- **Changing `mobileNumber`** signs the user out. Their next sign-in needs OTP on the new number.
- **E-mail:** optional, lower-cased, max 254 characters (400 `EmailInvalid`). Franchisee **owners** must have one from now on: an empty string for an owner gives 400 `EmailRequired`. Leaving `email` out changes nothing. Owners created before 21 Dec 2026 may have none yet.
- For owners and operators, `isAdmin` and `isSuperAdmin` are always false.

---

## 6. Machines

### 6.1 `GET /api/MachineUsers/GetMyMachines`

The signed-in user's machines, with their role on each. Query parameters are for admins only; the app calls it without any.

Response: `{ "Data": [ ... ] }` (capital D, no envelope). Each row:

| Field | Remark |
|---|---|
| `machineID`, `machineName` | |
| `mappingType` | `P` = this user owns the machine; `S` = operator |
| `machineStatus` | `A` = in service; `I` = **taken out of service by an admin** |
| `franchiseeID`, `franchiseeName` | The machine's franchisee |
| `addressState`, `addressDistrict`, `addressPlace`, `addressLocation`, `addressPinCode` | `addressPinCode` may be the placeholder `999999` or `null` (section 2.7) |
| `gpsLatitude`, `gpsLongitude` | Strings |
| `machineIssueDate`, `machineStatusUpdateDate` | Dates |

**Remarks:**
- **No machine code.** Until 24 Dec 2026 each row also had `machineCode`. It was removed because the machine code is part of the customer's dispensing QR code and is kept from owners and operators. An app that showed it gets nothing in its place.
- Sorted by machine name. Every machine with an active role is listed, **also inactive machines**. A user with no machines gets an empty list.
- **Inactive machine (`I`):** no orders, customers can't sign in at it, and the customer menu says "This machine is not in service." Operators can still save sessions and load trays.
- An owner can own several franchisees and an operator can work for several, so the list can span franchisees.

### 6.2 `POST /api/Machines/UpdateLocation`

Owner or operator. Body: `{ machineID, machineLocationDetails: { gpsLatitude, gpsLongitude } }` (numbers). Sets the machine's GPS location only. The address itself is edited by admins. Both values are required and can't be 0. Latitude must be from -90 to 90 and longitude from -180 to 180; otherwise 400. An unknown machine gives 404.

---

## 7. Operators

All owner-only (operators get 403 `Only the machine's owner can do this`).

| Endpoint | Request | Result |
|---|---|---|
| `GET /api/MachineUsers/GetOperatorsByMachine?machineID=` | Query | `{ "Data": [ { userID, mobileNumber, firstName, lastName } ] }`: active operators |
| `POST /api/MachineUsers/AddOperator` | Body `{ machineID, mobileNumber, firstName?, lastName?, email? }` | `id` = the new mapping ID |
| `POST /api/MachineUsers/AddMapping` | Body `{ machineID, mobileNumber, mappingType: "S" }` | `id` = the mapping ID |
| `POST /api/MachineUsers/DeleteMapping` | Body `{ machineID, mobileNumber }` | Deactivates the operator's mapping |

**Remarks:**
- **`AddOperator`** creates the user when no user has the number. `firstName` and `lastName` are then required (400 `NameRequired`). `email` is optional, used only when the user is created (400 `EmailInvalid`). The user and the operator role are saved together, so a refusal leaves no user behind and a retry starts clean.
- **`AddMapping`** adds an existing, active user. Owners can only add operators (`S`); `P` is admin-only (403).
- **At most 3 active operators** per machine.
- **An admin can't be an operator:** 400 `UserIsAdmin` ("{name} is an admin, and can't be a franchisee owner or machine operator").
- **Other `AddOperator` errors:** `MobileInvalid`, `UserInactive`, `NameRequired`, `NameTooLong` (over 50 characters), `EmailInvalid`.
- **A user has one role per machine:** adding someone who already has an active role on the machine (for example the owner) gives 400 "This user is already mapped to this machine". The operator limit gives 400 "A machine can have at most 3 active operators". An unknown machine gives 404.
- **`AddMapping`** needs an existing, active user: 404 "No user has this mobile number", 400 "This user is inactive".
- **`DeleteMapping`** removes operators only. For the owner it returns 400; ownership changes are made by admins (transfer ownership). A number with no active operator role on the machine gives 404. Removing an operator doesn't sign them out; it ends their access to that machine.
- `GetOperatorsByMachine` lists active operators of active users, by first and then last name.
- A new operator signs in with OTP on their own phone and sets their PIN (section 4).

---

## 8. Running a machine: sessions and trays

### 8.1 Concepts

- **Food session:** a meal period such as Breakfast, Lunch, Snacks or Dinner (`GET /api/FoodSessions`). Each food item belongs to one food session.
- **Machine session:** one record per machine. It holds the current food session, `stopSession` (true = orders stopped) and the `sessionTrackingCode`. Each `SaveSession` starts a **new** machine session with a new code (`MachineID-yyyymmdd-hhmmss-mmm`, never repeated), copied to all trays.
- **Business day (`sessionDate`):** the India date when the session was saved. It **stays the same past midnight** until the next save, so a late dinner session counts on the day it started. Reports and ratings group by it.
- **Trays:** every machine has **4 trays** (`trayID` 1–4, `trayName` `Tray1`–`Tray4`), created with the machine. Each holds one food item with a `loadQuantity`, a sold quantity and so a `stock` left. A tray can be stopped on its own (`stopOrder`). A tray also carries the machine session code it was set up in.
- **A tray sells only when it belongs to the current machine session:** its session code matches the machine's, **and** its food is of the machine's current food session. Otherwise it shows as `NotInSession` (section 8.4).
- **Free stock:** stock left minus the boxes held by customers still paying (unpaid orders of the last 10 minutes). It's what a customer can order right now.

### 8.2 The usual order of calls

The API documents this sequence for starting a new session on a machine:

```
StopSession → MachineStock/Reset → SaveSession → MachineStock/Load (per tray) → StartSession
```

**Remarks:**
- `SaveSession` **always stops orders**. Orders open only with `StartSession`.
- **`Reset` before `SaveSession`, not after.** `Reset` empties the trays and clears their session code. `SaveSession` makes the new code and copies it to all 4 trays. A `Reset` after `SaveSession` leaves the trays without the code, so food loaded then shows as `NotInSession` until the next `SaveSession`.
- `Load` resumes orders for the tray it loads.
- `StartSession` doesn't check the trays: it opens orders even when no tray holds food.
- Each step is a separate call, so the app decides how to present them (one "new session" flow, or separate buttons).

### 8.3 Session endpoints

All open to owners and operators of the machine (and admins).

| Endpoint | Request | Result / remark |
|---|---|---|
| `GET /api/MachineSession/GetCurrentSession?machineID=` | Query | `data`: `machineID`, `foodSessionID`, `foodSessionName`, `sessionTrackingCode`, `stopSession`, `updatedByUserID`, `updatedByName`, `deviceID`, `lastUpdated` (UTC, no `Z`). **404** when no session was ever saved (a new machine). |
| `POST /api/MachineSession/SaveSession` | Body `{ machineID, foodSessionID }` | Creates or updates the session; new `sessionTrackingCode`; business day = today's India date; orders stopped; records the user and their device. 404 for an unknown machine or food session. |
| `POST /api/MachineSession/StartSession` | Body `{ machineID }` | Opens orders. 404 if no session saved. |
| `POST /api/MachineSession/StopSession` | Body `{ machineID }` | Stops orders. On a new machine, nothing to stop: 200. |

`StartSession` and `StopSession` also record the user, their device and the time (`updatedByName`, `deviceID` and `lastUpdated` on `GetCurrentSession`).

**Remark: what `SaveSession` also does.** When the new business day is later than the previous one, the machine's **finished** orders of earlier days (paid, dispensed, failed, cancelled, expired) move to history. Unpaid orders past their 10-minute hold are first marked expired. Orders of the current business day never move. The app doesn't need to do anything for this. It's why earlier days' orders and sales are read from reports, not live trays.

### 8.4 Tray endpoints

| Endpoint | Access | Request | Result / remark |
|---|---|---|---|
| `GET /api/MachineStock/Trays?machineID=` | Owner, operator | Query | All trays in tray order (see below). 404 `MachineNotFound`. |
| `GET /api/MachineStock/GetTrayStock?machineID=&trayID=` | Owner, operator | Query | `data`: a **list** with the tray's food (one row). An empty tray gives **404** "No stock found". |
| `POST /api/MachineStock/Load` | Owner, operator | Body `{ machineID, trayID, foodRestaurantID, loadQuantity }` | Loads food into a tray (or clears it); resumes the tray's orders. `loadQuantity` = **boxes added** (below). |
| `POST /api/MachineStock/StopOrder` | Owner, operator | Body `{ machineID, trayID, stopOrder }` | `true` stops the tray, `false` resumes it. |
| `POST /api/MachineStock/Reset?machineID=` | Owner, operator | Body `{ machineID }` (same as the query) | Empties all trays; trays with food are copied to history first. Nothing to reset: 200. |
| `POST /api/MachineStock/CorrectFood` | Owner, operator only | Body `{ machineID, trayID, foodRestaurantID, reason }` | Fixes a wrongly recorded food (below). `id` = correction ID. |

**`Trays` rows:** `{ trayID, trayName, food, freeStock, available, unavailableCode, unavailableReason }`
- `food` is `null` for an empty tray. Otherwise it has the tray stock fields: `loadQuantity`, `stock` (left), `stopOrder`, `foodRestaurantID`, `foodName`, `foodType`, `imageUrl`, `restaurantID`, `restaurantName`, `foodSessionID`, `foodSessionName`, `costPerBox`, `serviceCharge`, `platformFee`, `pricePerBox` (their sum, tax included), `taxCategoryID`, `taxCategoryName`, `foodTaxRate`.
- `freeStock`: what a customer can order right now (section 8.1). 0 for an empty tray.
- `available`, `unavailableCode`, `unavailableReason`: whether a customer can order from the tray now, and if not, why. These come from the customer menu itself, so they always match what customers see. The first reason that applies is given:

| `unavailableCode` | `unavailableReason` (as customers see it) | When |
|---|---|---|
| `MachineClosed` | "This machine is not in service." / "This machine is not taking orders yet." / "Ordering is paused at this machine." | Machine inactive / no session ever saved / session stopped |
| `Empty` | "This tray is empty" | No food on the tray |
| `NotInSession` | "Not available in this session" | The tray's session code isn't the machine's current one, or its food is of another food session |
| `OrderingPaused` | "Ordering is paused for this item" | The tray is stopped (`stopOrder`) |
| `SoldOut` | "Sold out" | `freeStock` is 0 |

**Possible use:** one `Trays` call gives the whole machine. It replaces one `GetTrayStock` call per tray.

**Rules on `Load`:**
- **`loadQuantity` is the number of boxes added, not the new total.** When the tray already holds the same food, the API adds `loadQuantity` to the tray's current load quantity (a top-up). Sending 10 twice gives a load of 20. For an empty tray or a different food, it's the starting quantity. There's no upper limit.
- **A negative `loadQuantity` removes boxes.** Tested live on 24 Dec 2026: `-1` on a tray of 10 left 9. **There's no lower limit yet:** `-11` on a tray of 10 was accepted, and the stock became −1. The app limits a removal to the tray's `freeStock` (section 20.3); the request for an API check is in `FRANCHISEE_APP_API_REQ_v1.1.md`.
- **Clearing a tray:** `foodRestaurantID` 0 removes the food from the tray. The same rule as changing the food applies (below).
- The food must come from a restaurant that's mapped to the machine, active for its franchisee, and **active itself**. Otherwise 400 with the reason, for example "RestaurantID 12 is inactive. Its food can't be loaded until it is activated", even as a top-up. An unknown tray or food gives 404.
- **`Load` doesn't check the food session.** Food of another food session (for example lunch food during breakfast) is accepted, but the tray then shows as `NotInSession` and sells nothing. `CorrectFood`, by contrast, refuses such food.
- **Changing or clearing the food** of a tray that already holds food is accepted only while the tray has **no sales and no unpaid order** of the last 10 minutes. After that, 400 ("... already has sales ..." or "... unpaid orders ..."). Use `CorrectFood` if the record is wrong, or stop, reset and save a new session.
- `Load` doesn't check whether the machine is in service or the session is open, and it doesn't change the tray's session code.

**Rules on `CorrectFood`** (for when the app shows a different food from the one physically in the tray):
- It changes **only the tray's recorded food**. Quantities, `stopOrder` and paid orders stay, and nothing goes to tray history.
- `reason` is required (max 255). The user and device are recorded.
- It works any time in the current machine session, also after sales.
- The food must be of the current food session, from an active restaurant serving the machine.
- Also refused with 400: no session saved on the machine, an empty tray ("Use Load"), a tray not in the current machine session ("Use Load instead"), and the same food the tray already shows.
- An unpaid order for the old food fails when its payment arrives and is noted for refund (the franchisee settles it).
- For two swapped trays, correct each one.

---

## 9. Restaurants, food sessions and food items

Restaurants, food items and prices are created and changed by admins. The app reads them to choose what to load.

| Endpoint | Access | Result |
|---|---|---|
| `GET /api/MachineRestaurantMapping?machineID=&includeDisabled=false` | Owner, operator | `{ "Data": [ { restaurantID, restaurantName, machineID, isActive, isActiveForFranchisee, restaurantStatus } ] }`: restaurants whose food can be loaded on the machine |
| `GET /api/FoodSessions` | Signed in | `{ "Data": [ { foodSessionID, foodSessionName } ] }` |
| `GET /api/FoodRestaurantMapping?restaurantID=&foodSessionID=` | Signed in | `{ "Data": [ food items ] }` (below) |
| `GET /api/Restaurants` | Signed in | `data`: **every** restaurant (whole table): `restaurantID`, `restaurantName`, `address`, `state`, `district`, `pinCode`, `mobile`, `email`, `regDate` (UTC, ends in `Z`), `status` |

**Food item rows** (`FoodRestaurantMapping`): `foodRestaurantID`, `restaurantID`, `foodName`, `foodSessionID`, `foodSessionName`, `foodType`, `costPerBox`, `serviceCharge`, `platformFee`, `pricePerBox`, `taxCategoryID`, `taxCategoryName`, `foodTaxRate`, `imageUrl`, `version`, `updatedAt`, `updatedByName`. Every food item of the restaurant is listed; food items have no status of their own. Without `foodSessionID`, every session's items come, ordered by food session ID and then name. `restaurantID` is required.

**Remark:** passing the machine's current `foodSessionID` (from `GetCurrentSession`) gives exactly the food that can sell in the session. `Load` accepts food of other sessions too, but it won't sell (section 8.4).

**Remarks:**
- **`restaurantStatus` `I`:** the restaurant was made inactive by an admin. It's still listed, but its food can't be loaded (`Load` and `CorrectFood` answer 400). Food already in a tray stays on sale.
- `includeDisabled=true` also returns mappings an admin has disabled, with `isActive` (for the machine) and `isActiveForFranchisee`. Disabled ones can't be loaded either.
- `GET /api/Restaurants` returns every restaurant in the system, not only the machine's. `MachineRestaurantMapping` gives the ones that matter for a machine.
- **Prices:** `pricePerBox` = `costPerBox` + `serviceCharge` + `platformFee`, all tax included. A price change applies to **new orders only**.
- **Images:** `imageUrl` is a path such as `/images/{restaurantID}/{file}`, served by the API (`http://139.59.0.133/images/...`). It can be empty.

---

## 10. Sales reports

Read-only. **Paid orders only** (failed, cancelled, expired and refund-pending orders are left out). Grouped by **business day** (section 8.1), from current and history orders. The platform fee isn't reported.

Every level carries `boxes`, `foodAmount` (cost per box × boxes, tax included), `serviceCharge` (tax included) and `total`.

| Endpoint | Access | Result `data` |
|---|---|---|
| `GET /api/Reports/Daily?machineID=&date=` | Owner, operator | `machineID`, `machineName`, `date`, totals, `foodSessions` → `items` (`foodRestaurantID`, `foodName`, `restaurantID`, `restaurantName`, totals). `date` optional: default the machine's current business day. |
| `GET /api/Reports/DateRange?machineID=&from=&to=` | Owner | `from`, `to`, totals, `days` (`date`, totals) → `foodSessions` (totals) |
| `GET /api/Reports/ByRestaurant?machineID=&from=&to=` | Owner | `from`, `to`, totals, `restaurants` (`restaurantID`, `restaurantName`, totals) → `days` |

**Remarks:**
- On `DateRange` and `ByRestaurant`, `from` and `to` are **required** (`yyyy-MM-dd`). The range is at most **31 days**, both ends included. Errors are 400 with a `message` only (no `errorCode`). An unknown machine gives 404.
- Reports are per machine. An owner with several machines calls once per machine.

---

## 11. Ratings

After paying, customers can rate **each food** (1–5 stars, optional comment up to 500 characters) and the **service at the machine** (1–5 stars, optional comment), on the day of the order. The franchisee app reads these. **Owners only**, for machines they own; operators get 403.

### 11.1 `GET /api/Feedback/Summary`

Query (all optional): `from`, `to` (business days, default the last 30 days, at most 92), `machineID`, `franchiseeID`, `restaurantID`, `minRatings` (default 5), `take` (1–100 rows per list; left out = all).

`data`:
- `foods`: `foodRestaurantID`, `foodName`, `restaurantID`, `restaurantName`, `franchiseeID`, `franchiseeName` (filled when all the food's ratings came from one franchisee's machines), and the figures below
- `restaurants`: `restaurantID`, `restaurantName` and the figures
- `machines` (service ratings): `machineID`, `machineName`, `franchiseeID`, `franchiseeName` and the figures
- `totalRatings`, `totalServiceRatings`, `foodsBelowMinimum`, `restaurantsBelowMinimum`, `machinesBelowMinimum`, and the filters used (`from`, `to`, `machineID`, `restaurantID`, `franchiseeID`, `minRatings`, `take`)

**Figures on every row:** `ratings`, `average`, `lowRatings` (1–2 stars), `lowShare` (% of ratings that are low), `stars1` … `stars5`, `commentCount`.

**Remarks:**
- Rows are **worst first** (lowest average, then highest low share).
- A row with fewer than `minRatings` ratings isn't listed; it's only counted in the `...BelowMinimum` figures.
- A restaurant's and a machine's average is over all their ratings, each counted once, not an average of averages.
- `restaurantID` filters foods and restaurants only. `machineID` together with `franchiseeID` must match (400 `MachineNotInFranchisee`).

### 11.2 `GET /api/Feedback/Food` and `GET /api/Feedback/Service`

Individual ratings, paged, newest first.

Query (all optional): `from`, `to` (as Summary), `machineID`, `franchiseeID`, `maxRating` (1–5; `2` = only 1–2 stars), `withComment=true` (only ratings with a comment), `page`, `pageSize` (default 25, max 100), `sort` (`createdAt`, `updatedAt`, `businessDate`, `rating`; `-` in front = descending; default `-createdAt`). `Feedback/Food` also takes `foodRestaurantID` and `restaurantID`.

`data`: `{ items, page, pageSize, totalCount, sort }`. Each item:
- `feedbackID`, `rating`, `comment`, `createdAt`, `updatedAt` (UTC with `Z`), `businessDate`
- `machineID`, `machineName`, `franchiseeID`, `franchiseeName`, `transactionID`, `orderID`
- `mobileNumber`: **masked for owners**, only the last 4 digits (`******1234`)
- Food ratings also have `orderDetailID`, `foodRestaurantID`, `foodName`, `restaurantID`, `restaurantName`.

**Remarks:**
- A customer can change their rating and comment again **on the same day**. `updatedAt` then moves; the latest replaces the earlier one.
- An owner naming a machine they don't own gets 403.

**Possible use:** from a row of the summary, open its ratings with `withComment=true` to read what customers wrote, or use `maxRating=2` for a "low ratings" view.

---

## 12. Complaints

Customers can complain about a purchase (up to 7 days back), with or without an order. An admin team answers them on the Admin website. **Owners** can read the complaints about their machines; operators get 403.

### `GET /api/Complaints?from=&to=&status=&machineID=`

Query (all optional): `from`, `to` (India date the complaint was made; default the last 30 days, at most 92), `status` (`Open` or `Responded`), `machineID`.

`data`: a list, newest first. Each row:
- `complaintID`, `status`, `category` (`FoodQuality`, `WrongItem`, `PaymentRefund`, `MachineFault`, `Other`, or null), `complaintText`, `createdAt` (UTC, ends in `Z`)
- `purchaseDate` (`yyyy-MM-dd`), `transactionID`, `orderID`
- `machineID`, `machineName`, `franchiseeID`, `franchiseeName`, `state`, `district` (the machine's)
- `mobileNumber`: **masked**, last 4 digits only
- The answer: `agentCode`, `responseText`, `respondedAt`, `respondedBy`, `respondedByName`, `responseEditedAt`, `responseEditedBy`, `responseEditedByName`

**Remarks:**
- Read-only for owners: they can't respond or change complaints.
- A complaint made without an order or machine is admin-only until an admin tags its machine. From then on, the machine's owner sees it.
- The `mobileNumber` filter is admin-only (owners: 403).

---

## 13. Public lists

No sign-in needed.

| Endpoint | Result |
|---|---|
| `GET /api/Lookups/FoodTypes` | `["Veg","Non-Veg","Egg","Fish"]` |
| `GET /api/Lookups/States` | Indian states and union territories, alphabetical |
| `GET /api/Images?restaurantId=&q=` | Image URLs of a restaurant (`q` filters file names) |
| `GET /api/Customer/Menu?machineID=` | Exactly what customers see at the machine (below) |

**`Customer/Menu`:** whether the machine is `open` and, if not, `closedReason`; the food session; `sessionDate`; `sessionStartedAt`; and every tray with food, image, `pricePerBox` and its parts, `freeStock`, `stopOrder`, `available`, `unavailableCode` and `unavailableReason`.

**Possible use:** a "what customers see now" preview for owners and operators. `MachineStock/Trays` already carries the same availability per tray.

---

## 14. What customers do, and how it shows in the app

The franchisee app doesn't call the customer endpoints, but customer activity changes what the app sees.

1. **Sign-in at the machine:** the customer signs in with their mobile number and an OTP, for one machine. An **inactive machine** refuses customer sign-in.
2. **Order:** the customer picks boxes from the machine's 4 trays (1–9 boxes per tray). The machine must be open (session started), the tray not stopped and the stock free. The boxes are **held for 10 minutes** while the customer pays, which lowers `freeStock`.
3. **Payment:** a paid order raises the trays' `soldQuantity`, so `stock` goes down. An unpaid order past 10 minutes **expires** and its boxes are free again.
4. **Order number and QR code:** a paid order gets a `sessionTransactionNumber` (100–999, unique for the machine's business day and food session; if the same food session is saved again on the same day, the numbers continue from where they stopped) and a dispensing QR code text, for example `10001-705497824`: the machine ID, a dash, and one number. The number holds the order number and boxes per tray, mixed with the machine code, business day and food session, so only the machine can decode it. The machine checks it and dispenses.
5. **Ratings and complaints:** on the day of the order, the customer can rate foods and the service. Within 7 days, they can file a complaint (sections 11 and 12).

**Remarks:**
- **Why a tray may sell nothing:** `MachineStock/Trays` gives the customer-side reason per tray: `MachineClosed` (session stopped or machine inactive), `Empty`, `NotInSession` (the tray belongs to an earlier machine session), `OrderingPaused` (tray stopped) or `SoldOut`.
- **The order number space is per machine session:** 900 numbers (100–999). A new session (`SaveSession`) starts again from 100.
- **Payment is temporary:** the payment gateway isn't connected yet; the customer website reports payment itself for now. Refunds (for example "refund needed" after a food correction) are settled by the franchisee outside the API.

---

## 15. Endpoints the app can't call

These are for admins (Admin website) and give **403** to owners and operators:
- creating and editing users, franchisees, machines (except GPS location), restaurants, food items, prices, tax categories and images;
- ownership transfer, adding owners, restaurant mappings;
- **order lookup** (`/api/Orders/Admin/*`), sign-in history, complaint teams, complaint responses, the complaint searches and reports.

`/api/Customer/*` (except `Menu`), `/api/Orders/*` (customer orders) and `POST /api/Complaints` / `POST /api/Feedback*` take **customer** tokens only. Staff tokens are refused there, as customer tokens are refused on staff endpoints.

**Remark:** order lookup (`Orders/Admin/Search`) is **admins only**; owners get 403. Earlier copies of the endpoint list wrongly marked it "Admin / owner".

---

## 16. Error codes the app may meet

`errorCode` is present only where listed. Elsewhere, use `returnCode` and `message`.

| Code | Status | Where | Meaning |
|---|---|---|---|
| `UserIsAdmin` | 400 | AddOperator, AddMapping | The number belongs to an admin |
| `NameRequired` | 400 | AddOperator | New user: first and last name needed |
| `NameTooLong` | 400 | AddOperator | First or last name over 50 characters |
| `MobileInvalid` | 400 | AddOperator | Not a valid 10-digit number |
| `UserInactive` | 400 | AddOperator | The user exists but is inactive |
| `EmailInvalid` | 400 | AddOperator, UpdateUser | Bad e-mail address |
| `EmailRequired` | 400 | UpdateUser | An owner's e-mail can't be removed |
| `MachineNotFound` | 404 | Trays | No such machine |
| `ValidationFailed` | 400 | Feedback, Trays | A parameter of the wrong type |
| `DateRangeInvalid` | 400 | Feedback | Bad date, range too long, or `from` after `to` |
| `MachineIDInvalid` | 400 | Feedback | `machineID` 0 or less |
| `MachineNotInFranchisee` | 400 | Feedback | `machineID` isn't of `franchiseeID` |
| `FranchiseeIDInvalid`, `RestaurantIDInvalid`, `FoodResturantIDInvalid` | 400 | Feedback | ID 0 or less |
| `MinRatingsInvalid`, `MaxRatingInvalid`, `TakeInvalid` | 400 | Feedback | Out of range |
| `PageInvalid`, `PageSizeInvalid`, `SortInvalid` | 400 | Feedback/Food, Feedback/Service | `page` below 1, `pageSize` over 100, or unknown sort field |

Reports, complaints, sessions and trays (other than `Trays`) answer errors with `message` and `returnCode` only.

**Sign-in fields (not `errorCode`):** `otpRequired: true` (switch to OTP) and `attemptsRemaining` (wrong PIN) on the sign-in responses.

---

## 17. Known quirks

These are as the API is today. They are kept for compatibility with the current app, and may be tidied up in a later version, announced first.

1. **Capital-D lists:** `GetMyMachines`, `GetOperatorsByMachine`, `MachineRestaurantMapping`, `FoodSessions` and `FoodRestaurantMapping` answer `{ "Data": [ ... ] }` with a capital `D` and no `message` / `returnCode`. All other endpoints use lower-case `data` inside the envelope.
2. **Plain-string errors** (a JSON string, not the envelope):
   - `GetOperatorsByMachine`: a bad `machineID` (`"Please enter valid MachineID"`) and a server error (`"Internal server error"`)
   - `FoodRestaurantMapping`: a bad `restaurantID` or `foodSessionID` (`"Invalid Restaurant ID"`, `"Invalid FoodSession ID"`)
3. **`GetTrayStock`** returns `data` as a **list** (one row), and an empty tray as **404**, not as an empty result. `Trays` treats an empty tray as `food: null`.
4. **`lastUpdated` without `Z`** on the machine session (section 2.5).
5. **`Load` adds** `loadQuantity` to the tray's current quantity for the same food (section 8.4). The name suggests a total.
6. **`foodResturantID`** (misspelled) is still in many responses, next to `foodRestaurantID`.
7. **`problem+json` errors** on older endpoints for wrongly typed parameters (section 2.3).

---

## 18. Testing against the development API

- **Base URL:** `http://139.59.0.133`. Its database has **no production data**.
- **OTP:** always `1234`. Remember the limits: 60 seconds between OTPs, 5 an hour per number.
- **Test data:** large sets named with the prefix **`TEST`** (about 1,000 franchisees, 3,000 machines, 50,000 orders) fill the admin lists. An owner's own lists only show their own machines. Please name any records your tests create with `TEST` too.
- **Users for testing:** ask the API team for a test owner and operator. Signing in on a new device moves that user's device binding, which signs out whoever used it before.
- **Worth testing:** an inactive machine and an inactive restaurant, a placeholder PIN code `999999`, every food type, a tray with free stock lower than stock (an unpaid order), and the 20-minute token expiry.

---

## 19. Endpoint index

Every endpoint the franchisee app can use. P = owner, S = operator.

| Method | Path | Access | Section |
|---|---|---|---|
| POST | `/api/User/LoginMethod` | Public | 4 |
| POST | `/api/User/SendOTP` | Public | 4 |
| POST | `/api/User/VerifyOTP` | Public | 4 |
| POST | `/api/User/SetPIN` | Setup token | 4 |
| POST | `/api/User/LoginWithPIN` | Public | 4 |
| POST | `/api/User/Logout` | P, S | 4 |
| GET | `/api/User/Me` | P, S | 5 |
| POST | `/api/User/UpdateUser` | P, S (own) | 5 |
| GET | `/api/MachineUsers/GetMyMachines` | P, S | 6 |
| POST | `/api/Machines/UpdateLocation` | P, S | 6 |
| GET | `/api/MachineUsers/GetOperatorsByMachine` | P | 7 |
| POST | `/api/MachineUsers/AddOperator` | P | 7 |
| POST | `/api/MachineUsers/AddMapping` | P (operators only) | 7 |
| POST | `/api/MachineUsers/DeleteMapping` | P | 7 |
| GET | `/api/MachineSession/GetCurrentSession` | P, S | 8 |
| POST | `/api/MachineSession/SaveSession` | P, S | 8 |
| POST | `/api/MachineSession/StartSession` | P, S | 8 |
| POST | `/api/MachineSession/StopSession` | P, S | 8 |
| GET | `/api/MachineStock/Trays` | P, S | 8 |
| GET | `/api/MachineStock/GetTrayStock` | P, S | 8 |
| POST | `/api/MachineStock/Load` | P, S | 8 |
| POST | `/api/MachineStock/StopOrder` | P, S | 8 |
| POST | `/api/MachineStock/Reset` | P, S | 8 |
| POST | `/api/MachineStock/CorrectFood` | P, S | 8 |
| GET | `/api/MachineRestaurantMapping` | P, S | 9 |
| GET | `/api/FoodSessions` | P, S | 9 |
| GET | `/api/FoodRestaurantMapping` | P, S | 9 |
| GET | `/api/Restaurants` | P, S | 9 |
| GET | `/api/Reports/Daily` | P, S | 10 |
| GET | `/api/Reports/DateRange` | P | 10 |
| GET | `/api/Reports/ByRestaurant` | P | 10 |
| GET | `/api/Feedback/Summary` | P | 11 |
| GET | `/api/Feedback/Food` | P | 11 |
| GET | `/api/Feedback/Service` | P | 11 |
| GET | `/api/Complaints` | P | 12 |
| GET | `/api/Lookups/FoodTypes` | Public | 13 |
| GET | `/api/Lookups/States` | Public | 13 |
| GET | `/api/Images` | Public | 13 |
| GET | `/api/Customer/Menu` | Public | 13 |

---

## 20. How the franchisee app uses the API

**Describes:** the app as of 24 Dec 2026: an Android app written in React Native, release build of 24 Dec 2026.
**Open requests from the app** are in `FRANCHISEE_APP_API_REQ_vX.Y.md`, not here. This section describes what the app does today.

### 20.1 App-wide behaviour

**Base URL and timeout:** `http://139.59.0.133`. Each call waits at most **10 seconds**.

**Token:**
- The access token is kept **in memory only**. Closing the app ends the sign-in, so opening it again asks for the PIN (`LoginMethod`, then `LoginWithPIN`).
- The mobile number and `deviceId` are stored on the phone. The `deviceId` is a random UUID made once per installation.
- Every call carries `Authorization: Bearer <access token>`, except `LoginMethod`, `LoginWithPIN`, `SendOTP` and `VerifyOTP`, which carry none. `SetPIN` carries the setup token.
- **Why `LoginWithPIN` carries no token:** a wrong PIN answers 401. Sent with the current token, that 401 would look like the end of the sign-in.

**End of the 20 minutes:** the app counts 20 minutes from sign-in, by the phone's clock. It doesn't read `accessTokenExpiresAt`. It asks for the PIN again in four cases:
- 3 minutes before the end, with a countdown. The user can renew now or later.
- At the end. The user stays on the same screen and carries on after entering the PIN.
- When any call answers **401 for the current token**. A 401 that carries an older token is ignored, because it's a late reply from before a renewal.
- Before **Start New Session** and **Save Changes** (which calls `StartSession`), if less than 3 minutes are left. These flows make several calls, and the app doesn't start them unless the sign-in will last.

The PIN prompt calls `LoginWithPIN` with the stored mobile number and `deviceId`. A new token replaces the old one, which then stops working (section 4.1).
- **401 with `attemptsRemaining`:** the prompt shows the attempts left.
- **403 with `otpRequired`:** the app goes to the sign-in screen.

**Errors:** the app shows the server's `message` as it is, and shows a plain-string body as the message. When there's neither (for example `problem+json`), it shows its own short sentence. It reads `field` on `AddOperator` and `UpdateUser`, to show the message under the input at fault. It **doesn't read `errorCode`**.

**Success:** a call has succeeded when the HTTP status is 2xx and `returnCode` is 0 or missing.

**Response shapes:** the app reads `Data` (capital) on the five list endpoints of section 17.1, and `data` everywhere else.

**Dates and times:**
- Date filters are sent as India dates (`yyyy-MM-dd`).
- Timestamps are shown in the phone's local time. A timestamp without a zone (`lastUpdated`) is read as UTC.

**Food ID:** the app sends `foodRestaurantID`. In responses it reads `foodRestaurantID`, and `foodResturantID` only when the first is missing.

**Machines:**
- The app lists the machines of `GetMyMachines`, **leaving out `machineStatus` `I`**.
- The user picks one machine on Home, and every screen works on that machine.
- The app never uses or shows a machine code. It shows the machine ID.

**Role:** the app reads `mappingType` of the selected machine. Owner-only screens (reports over a date range, operators, ratings, complaints) show "Owner only" to operators **without calling the API**. A 403 on those calls shows the same.

### 20.2 Screens and the calls they make

| Screen | Who | Calls | Purpose and remarks |
|---|---|---|---|
| Sign-in | Everyone | `LoginMethod` → `LoginWithPIN`; or `SendOTP` → `VerifyOTP` → `SetPIN` | Section 4.2. After 5 wrong PINs or a new device, the OTP flow. |
| PIN prompt (over any screen) | Signed in | `LoginWithPIN` | Renews the sign-in (20.1). |
| Home | P, S | `GetMyMachines` | Machine picker. Each machine is shown with its name, `franchiseeName` and ID. Other menu items need a machine to be picked first. |
| Set Location | P, S | `UpdateLocation` | The user scans the machine's QR code (20.4), then sends the phone's GPS position, or a point tapped on a map. |
| Update Food | P, S | Section 20.3 | Load, remove, correct and stop trays; start a new session. |
| View Food | P, S | `GetCurrentSession`, `Trays`, `MachineRestaurantMapping` | Read-only view of the 4 trays, with each tray's `unavailableReason`. No QR scan. |
| Stop Order | P, S | `GetCurrentSession`, then `StopSession` or `StartSession` | Shows whether orders are open (`stopSession`), and stops or opens them after a confirmation. |
| Machine Users | P | `GetOperatorsByMachine`, `AddOperator`, `DeleteMapping` | Lists the owner and up to 3 operators. Adding sends `{ machineID, mobileNumber, firstName, lastName, email? }`. Removing asks for confirmation first. |
| Daily Business | P, S | `Reports/Daily` | Without `date` first, which gives the current business day. Then with the date the user picks. |
| Date Range | P | `Reports/DateRange` | At most 31 days, both ends included, checked before the call. |
| By Restaurant | P | `Reports/ByRestaurant` | As Date Range. |
| Ratings | P | `Feedback/Summary`, `Feedback/Food`, `Feedback/Service` | Section 20.5. |
| Complaints | P | `Complaints` | Section 20.5. |
| My Profile | P, S | `User/Me`, `User/UpdateUser?userID=` | Section 20.6. |
| Settings | P, S | `Logout` | The app signs out on the phone even if the call fails. |

Every report can be saved as a PDF on the phone. This uses no other call.

### 20.3 Update Food

**Opening:** the user scans the machine's QR code (20.4), then picks **Update Existing Session** or **Start New Session**.

**Update Existing Session:**
1. `GetCurrentSession` and `Trays`, in parallel.
2. **No session saved (404)**, but the trays hold food: `SaveSession` with the trays' food session, so that their food can sell. This stops orders until **Save Changes**. When the trays hold no food either, the user is asked to start a new session.
3. `MachineRestaurantMapping`, then `FoodRestaurantMapping` with the session's `foodSessionID`, when a tray is opened.

**Start New Session** (after the user picks a food session and confirms):
1. `StopSession`
2. `MachineStock/Reset` (body and query `machineID`)
3. `SaveSession`
4. `GetCurrentSession`, to check the session was saved
5. `Trays`

Each step must succeed before the next runs. On a failure the app stops and shows the message, and the user can try again.

**Tray popup:**
- **Load:** `MachineStock/Load { machineID, trayID, foodRestaurantID, loadQuantity }`, sent when the user presses Add.
  - `loadQuantity` is the **change**: **+** adds a box, **−** removes one.
  - At most **25 boxes** can be added in one go.
  - **Removing** (a negative `loadQuantity`) is limited to the tray's `freeStock`, because boxes held by unpaid orders can't be taken out. The app checks this itself, as the API doesn't (section 8.4).
- **Correct Food:** picking a different food for a tray that holds food turns Add into **Correct Food**. It asks for a reason (required, at most 255 characters), then calls `MachineStock/CorrectFood`. The quantity can't be changed in the same step.
- **Restaurants:** the list leaves out restaurants with `restaurantStatus` `I`, `isActive` false or `isActiveForFranchisee` false. When a tray holds food of such a restaurant, the popup says so.
- **Stop or resume the tray:** `MachineStock/StopOrder { machineID, trayID, stopOrder }`, after a confirmation.
- After each change, the trays are read again with `Trays`.

**Customers see:**
- Each tray shows its `unavailableReason`, except for `MachineClosed` and `OrderingPaused`.
- When any tray has `MachineClosed`, its reason is shown once, above the trays.

**Save Changes** (shown only while orders are stopped):
1. The app checks that at least one tray has stock.
2. `StartSession`
3. `GetCurrentSession`, to check that orders are open (`stopSession` false, same `foodSessionID`).

### 20.4 Machine QR code

- **What the code holds:** the QR sticker on a machine holds its **machine ID**. It's either the ID alone (`10001`, optionally `#10001`) or a link with a `mid` parameter, for example `http://example.com?mid=10001` or `?mid=#10001` (`%23` is accepted for `#`).
- **The check:** the app compares the ID with the selected machine's `machineID`, and calls nothing.
- **Other codes:** a code with anything else after the number, a link without `mid`, or a dispensing code (`10001-705497824`) is refused as "not a machine QR code".
- **Used by:** Set Location and Update Food.

### 20.5 Ratings and complaints

**Ratings** (one machine at a time; the user picks a period of 7, 30 or 92 days, ending today in India):
- **Summary:** `Feedback/Summary?machineID=&from=&to=&minRatings=1`. The app shows:
  - the service rating, from `machines`, with its star counts;
  - `foods` and `restaurants`, worst first, as the API sorts them.
- **Food reviews and Service reviews:**
  - `Feedback/Food` and `Feedback/Service`, called with `machineID`, `from`, `to`, `page` and `pageSize=25`, and with `maxRating=2` when the user picks "1–2 stars".
  - **Show More** asks for the next `page`, until `totalCount` is reached.
  - Each review shows the masked `mobileNumber` and `orderID`.

**Complaints:**
- `Complaints?machineID=&from=&to=`, with `status=Open` or `status=Responded` when the user picks one. Same periods as ratings.
- The app shows the category, status, text, purchase date, order, masked mobile number and the answer.

### 20.6 My Profile

- **Showing:** `User/Me` fills the form. The mobile number is shown but can't be changed in the app.
- **Saving:** `UpdateUser?userID=` sends **only the fields the user changed**, from first name, last name, e-mail, second mobile number and address.
  - **Second mobile number and address:** `User/Me` doesn't return them, so they're sent only when the user types something.
  - **E-mail:** an emptied e-mail is sent as `""`, and the API's `EmailRequired` is shown for an owner.
- **After saving:** on success, the name shown on Home is updated.

### 20.7 Endpoints and options the app doesn't use

| Endpoint or option | Why |
|---|---|
| `MachineStock/GetTrayStock` | Replaced by `Trays` |
| `MachineUsers/AddMapping` | `AddOperator` covers new and existing users |
| `GET /api/Restaurants` | It's every restaurant in the system. The app uses `MachineRestaurantMapping` |
| `Lookups/*`, `Images`, `Customer/Menu` | Not needed: `Trays` carries what customers see |
| `includeDisabled` on `MachineRestaurantMapping` | Disabled restaurants can't be loaded |
| `franchiseeID`, `restaurantID`, `foodRestaurantID`, `withComment`, `sort`, `take` on `Feedback/*` | The app shows one machine, newest first |

### 20.8 What the app relies on

Please announce a change to any of these before it's deployed. The app reads them as they are now:
- **Response shapes and fields:**
  - the response shapes of section 2.2 and the quirks of section 17;
  - `machineStatus`, `mappingType` and `franchiseeName` on `GetMyMachines`;
  - `restaurantStatus`, `isActive` and `isActiveForFranchisee` on `MachineRestaurantMapping`;
  - the `Trays` row fields and `unavailableCode` values of section 8.4.
- **Load:** `loadQuantity` is a change, which can be negative (section 8.4).
- **Sign-in:**
  - `LoginWithPIN` works while a token is valid, and replaces it;
  - a wrong PIN answers 401 with `attemptsRemaining`;
  - `otpRequired` comes with 403;
  - the token lasts 20 minutes.
- **Errors:** `message` is fit to show to users, and `field` names the input at fault.
- **Sessions:** `GetCurrentSession` answers 404 when no session was ever saved.

### 20.9 Live tests

**24 Dec 2026**, with an operator account, machine 10002:
- **Sign-in:** OTP sign-in and PIN setup worked.
- **PIN renewal:** `LoginWithPIN` while signed in returned a new token, and the old one then answered 401.
- **Load −1 and +1:** worked (stock 10 → 9 → 10), sent with `foodRestaurantID` only.
- **Load −11 on a tray of 10:** **accepted**, and the stock went to −1. The 11 boxes were added back at once, and the tray ended as it started.
- **Food list:** `FoodRestaurantMapping` returns both spellings of the food ID.
- **Ratings and complaints as an operator:** 403 with a message, as section 3 says.
- **Logout:** the token answered 401 afterwards.

**Not yet tested live:**
- the owner screens (reports over a date range, operators, ratings, complaints, Profile as an owner);
- `CorrectFood`;
- a tray with unpaid orders.

A test owner account is needed for the owner screens.
