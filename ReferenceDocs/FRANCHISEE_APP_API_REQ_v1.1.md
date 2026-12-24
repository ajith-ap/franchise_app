# Franchisee app: requests for the API

**For:** the API development team, and the Claude session working on the API.
**From:** the franchisee mobile app. Kept by the app project only; the API team answers through `API_ENDPOINTS_vX.Y.md` or directly.
**Version:** 1.1 (24 Dec 2026).
**Based on:** `FRANCHISEE_APP_API_REFERENCE_v1.0.md` and `API_ENDPOINTS_v1.2.md` (both 24 Dec 2026), and the live Swagger on the development API.

## Version history

| Version | Date | Changes |
|---|---|---|
| 1.1 | 24 Dec 2026 | 1: the API now takes a negative `loadQuantity`; tested live, but it has no lower limit (please add one). 3: solved in the app by asking for the PIN again, so nothing is needed from the API. 4: no action for now. |
| 1.0 | 24 Dec 2026 | First version. |

**Keeping this history:** when a request is done, changed or dropped, raise the version in the file name and on the Version line, and add a row at the top of this table. Don't delete older rows.

## How to read this

Each item says what the app needs, why, and what the app does until then. The API team decides how to build it. Items are in order of priority.

---

## 1. Removing boxes from a tray (high) — works, lower limit missing

**Need:** a way for an operator to lower a tray's quantity, for example after taking out damaged boxes or after a miscount.

**Why:** `MachineStock/Load` only adds (`loadQuantity` is the number of boxes added) and refuses negative numbers. The app's tray popup has a "−" button. Today it sends a negative `loadQuantity`, and the API answers 400.

**Possible shapes** (the API team decides):
- `Load` accepts a negative `loadQuantity`, down to the boxes still free (stock minus boxes held by unpaid orders), or
- a separate endpoint, for example `POST /api/MachineStock/Unload { machineID, trayID, quantity, reason }`, with the reason recorded the way `CorrectFood` does.

**Status (v1.1):** `Load` now accepts a negative `loadQuantity`. Tested live on 24 Dec 2026, machine 10002, tray 1, which had 10 boxes, all free. The tray ended with 10 boxes, as it started.
- `-1`: 200, and the stock went from 10 to 9. `+1` put it back to 10.
- `-11`: **200 as well, so the stock went to −1.** Adding the 11 back gave exactly 10, so the server stored −1 and didn't stop at 0.

**Request:** refuse a removal of more than the free stock (stock minus boxes held by unpaid orders), with a 400 and a message the app can show. Removing held boxes means selling food that isn't there.

**What the app does:** the "−" button now stops at the free stock, from `freeStock` in `MachineStock/Trays`, so the app doesn't depend on the API's check. Another client could still send any number.

**Please also say:** whether a removal is recorded in the loading history, and how it can be told apart from a load. Swagger doesn't mention negative values yet.

## 2. Profile: `User/Me` without the address and second mobile number (medium)

**Need:** `GET /api/User/Me` to also return `address` and `secondaryMobileNumber`.

**Why:** the app now has a profile screen that edits these through `UpdateUser`. Without the current values it can't show them, so it leaves the fields empty and sends them only when the user types something.

**Until then:** the app shows these two fields empty and doesn't change them unless the user types a new value.

## 3. Session length — solved in the app, nothing needed

**Need:** a way to keep working beyond 20 minutes without typing the PIN again: a refresh token, or a token extended by use.

**Why:** loading a machine takes several steps (scan, stop, reset, save the session, load four trays, start the session). An operator at the machine can easily pass 20 minutes. The token then ends part way, which leaves the machine half set up.

**Status (v1.1):** solved in the app; no API change is needed. Three minutes before the 20 minutes end, the app asks for the PIN and gets a new token from `LoginWithPIN`, with the same mobile number and device ID. The user stays on the same screen. The app also asks:
- when the 20 minutes have ended;
- when a call returns 401 for the current token;
- before Start New Session and Start Session, if less than 3 minutes are left.

`LoginWithPIN` is sent without the current token, so a wrong PIN (401) isn't mistaken for the end of the sign-in. When it answers `otpRequired`, the app goes to the sign-in screen.

The app relies on two things here. Please keep them as they are, or tell us before changing them:
- `LoginWithPIN` can be called while a token is still valid;
- it answers 401 with `attemptsRemaining`, or 403 with `otpRequired`.

Tested live on 24 Dec 2026: `LoginWithPIN` with a valid token still in use returned a new token, and the old one then returned 401 straight away. The app expects this. A reply that comes back for the old token is ignored, so any call still in flight at that moment just fails.

## 4. Verifying the machine's QR code (low; no action for now)

**What the app does now:** the QR sticker on a machine is to hold the machine ID, either as the ID alone or as a link with it in a `mid` parameter (`http://example.com?mid=10001`). The app compares it with the machine ID from `GetMyMachines`. (It used `machineCode` until 24 Dec 2026, when `GetMyMachines` stopped returning it.)

**Remark:** the machine ID isn't secret: it appears in the dispensing QR code (`10001-...`) and in the app. So the scan shows that the user picked the right machine, but not that they are standing at it. If that matters, a later version could give each machine a sticker code that only the API can check (for example `POST /api/Machines/VerifySticker { machineID, code }`).

## 5. Response shapes (low)

The app already handles these, so nothing is urgent. They are listed because the reference document says they may be tidied up:
- The lists with a capital `Data` and no envelope (`GetMyMachines`, `GetOperatorsByMachine`, `MachineRestaurantMapping`, `FoodSessions`, `FoodRestaurantMapping`).
- Plain-string errors on `GetOperatorsByMachine` and `FoodRestaurantMapping`. The app shows the string as the message.
- `lastUpdated` without `Z` on `GetCurrentSession`. The app reads it as UTC.

Please announce a change to any of these before it is deployed: the app reads them as they are now.

---

## What the app uses since this version

For reference, so the API team knows which behaviour the app now relies on:
- `MachineStock/Trays`, which replaces the four `GetTrayStock` calls. The app uses `freeStock`, `available`, `unavailableCode` and `unavailableReason`, and reads a closed machine from `MachineClosed`.
- `MachineStock/CorrectFood`, from the tray popup when another food is picked for a tray that holds food. The reason is required.
- A negative `loadQuantity` on `Load`, to remove boxes (item 1).
- `foodRestaurantID` in requests (`Load`, `CorrectFood`) and responses, with `foodResturantID` read only as a fallback.
- `restaurantStatus`, `isActive` and `isActiveForFranchisee` on `MachineRestaurantMapping`: inactive restaurants aren't offered for loading.
- `machineStatus` on `GetMyMachines`: machines with `I` aren't shown.
- `errorCode` is not used. The app shows `message`, and uses `field` to put the message under the input at fault (Add Operator, Profile).
- `User/LoginWithPIN` again during a session, to renew it (item 3).
- `User/Me` and `User/UpdateUser` (Profile); `Feedback/Summary`, `Feedback/Food` and `Feedback/Service` (Ratings, one machine at a time, `minRatings=1`); and `Complaints` (one machine at a time).
