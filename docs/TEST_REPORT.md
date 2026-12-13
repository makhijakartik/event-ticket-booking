# Test report

Generated on 2026-12-13 from the code at commit `89514df`. Backend tests run against a real MySQL database.

| Suite | Files | Tests | Passed | Failed |
| --- | --- | --- | --- | --- |
| Backend | 22 | 192 | 192 | 0 |
| Frontend | 10 | 48 | 48 | 0 |

To run again: `npm run test:coverage` in `server/` and in `client/`.

## Backend (Jest and Supertest)

### Coverage

```
-------------------------|---------|----------|---------|---------|-------------------
File                     | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s 
-------------------------|---------|----------|---------|---------|-------------------
All files                |   98.25 |    93.12 |    99.4 |      99 |                   
 src                     |   98.07 |    92.85 |     100 |     100 |                   
  app.js                 |   97.77 |    91.66 |     100 |     100 | 29                
  db.js                  |     100 |      100 |     100 |     100 |                   
  listen.js              |     100 |      100 |     100 |     100 |                   
 src/auth                |   98.57 |    94.44 |     100 |   98.43 |                   
  auth.middleware.js     |     100 |      100 |     100 |     100 |                   
  auth.routes.js         |     100 |      100 |     100 |     100 |                   
  auth.schemas.js        |     100 |      100 |     100 |     100 |                   
  auth.service.js        |   95.65 |     87.5 |     100 |      95 | 28                
  ensureAdmin.js         |     100 |      100 |     100 |     100 |                   
  password.js            |     100 |      100 |     100 |     100 |                   
 src/bookings            |   97.88 |    91.35 |   97.82 |     100 |                   
  booking.mapper.js      |     100 |      100 |     100 |     100 |                   
  booking.routes.js      |     100 |      100 |     100 |     100 |                   
  booking.rules.js       |     100 |    95.45 |     100 |     100 | 23                
  booking.schemas.js     |     100 |      100 |     100 |     100 |                   
  booking.service.js     |   97.72 |    85.71 |     100 |     100 | 32                
  cancelBooking.js       |   93.75 |      100 |   66.66 |     100 |                   
  hold.service.js        |   96.15 |       75 |     100 |     100 | 26,61,86-92       
  replay.js              |     100 |      100 |     100 |     100 |                   
  tickets.js             |     100 |      100 |     100 |     100 |                   
 src/bookings/strategies |     100 |      100 |     100 |     100 |                   
  general.js             |     100 |      100 |     100 |     100 |                   
  seatmap.js             |     100 |      100 |     100 |     100 |                   
  tiered.js              |     100 |      100 |     100 |     100 |                   
 src/events              |   99.56 |    96.15 |     100 |     100 |                   
  event.mapper.js        |     100 |      100 |     100 |     100 |                   
  event.routes.js        |     100 |     87.5 |     100 |     100 | 75                
  event.schemas.js       |     100 |      100 |     100 |     100 |                   
  event.service.js       |   99.09 |    98.55 |     100 |     100 | 186               
  image.js               |     100 |    91.66 |     100 |     100 | 15                
  search.schema.js       |     100 |     87.5 |     100 |     100 | 12                
  seats.js               |     100 |      100 |     100 |     100 |                   
 src/shared              |   88.63 |    73.68 |     100 |   86.48 |                   
  errorHandler.js        |      60 |       50 |     100 |      60 | 13-17             
  errors.js              |     100 |      100 |     100 |     100 |                   
  optimistic.js          |   94.44 |    85.71 |     100 |    92.3 | 31                
  parseId.js             |     100 |      100 |     100 |     100 |                   
  transaction.js         |     100 |      100 |     100 |     100 |                   
  validate.js            |     100 |       75 |     100 |     100 | 10                
-------------------------|---------|----------|---------|---------|-------------------
```

### Tests

#### tests/auth.ensureAdmin.test.js (3)

- ✅ ensureAdmin › creates an admin who can log in
- ✅ ensureAdmin › can run again without creating a duplicate
- ✅ ensureAdmin › refuses a weak password

#### tests/auth.login.test.js (5)

- ✅ POST /api/auth/login › returns a signed token that identifies the user and role
- ✅ POST /api/auth/login › accepts the email in any letter case
- ✅ POST /api/auth/login › gives the same answer for a wrong password
- ✅ POST /api/auth/login › gives the same answer for an unknown email
- ✅ POST /api/auth/login › rejects a request without a password

#### tests/auth.middleware.test.js (8)

- ✅ authenticate › passes the user id and role to the route
- ✅ authenticate › rejects no token
- ✅ authenticate › rejects a garbled token
- ✅ authenticate › rejects a token signed with another secret
- ✅ authenticate › rejects an expired token
- ✅ authenticate › rejects an unsigned token
- ✅ requireAdmin › lets an admin through
- ✅ requireAdmin › forbids an ordinary user

#### tests/auth.register.test.js (9)

- ✅ POST /api/auth/register › creates a user and never returns the password
- ✅ POST /api/auth/register › stores a hash, not the password
- ✅ POST /api/auth/register › ignores a role sent by the client
- ✅ POST /api/auth/register › rejects an email that is already registered, ignoring case
- ✅ POST /api/auth/register › rejects a missing name
- ✅ POST /api/auth/register › rejects an invalid email
- ✅ POST /api/auth/register › rejects a short password
- ✅ POST /api/auth/register › rejects a password bcrypt would truncate
- ✅ POST /api/auth/register › rejects malformed JSON with a clear error

#### tests/bookings.book.test.js (16)

- ✅ POST /api/events/:id/book › books tickets and reduces the seats available
- ✅ POST /api/events/:id/book › stores the booking against the user
- ✅ POST /api/events/:id/book › keeps the price paid when the event price changes later
- ✅ POST /api/events/:id/book › allows booking every remaining seat
- ✅ POST /api/events/:id/book › rejects tickets = 0
- ✅ POST /api/events/:id/book › rejects tickets = -1
- ✅ POST /api/events/:id/book › rejects tickets = 1.5
- ✅ POST /api/events/:id/book › rejects tickets = "2"
- ✅ POST /api/events/:id/book › rejects tickets = null
- ✅ POST /api/events/:id/book › rejects tickets = undefined
- ✅ POST /api/events/:id/book › rejects more tickets than are left and changes nothing
- ✅ POST /api/events/:id/book › says when an event is sold out
- ✅ POST /api/events/:id/book › rejects an event that has passed
- ✅ POST /api/events/:id/book › rejects an event that starts exactly now
- ✅ POST /api/events/:id/book › returns 404 for a missing event and requires login
- ✅ admins and booking › does not let an admin book, and changes nothing

#### tests/bookings.cancel.test.js (9)

- ✅ GET /api/bookings/me › lists only the user's bookings, newest first, with event details
- ✅ GET /api/bookings/me › marks cancelled and started bookings as not cancellable
- ✅ POST /api/bookings/:id/cancel › cancels the booking and returns the seats
- ✅ POST /api/bookings/:id/cancel › cannot be done twice
- ✅ POST /api/bookings/:id/cancel › returns the seats once when clicked many times at once
- ✅ POST /api/bookings/:id/cancel › is refused to another USER
- ✅ POST /api/bookings/:id/cancel › is refused to another ADMIN
- ✅ POST /api/bookings/:id/cancel › is refused once the event has started
- ✅ POST /api/bookings/:id/cancel › returns 404 for a missing booking

#### tests/bookings.concurrency.test.js (2)

- ✅ booking under concurrency › sells exactly 10 seats when 50 people ask at once
- ✅ booking under concurrency › never oversells when people ask for several tickets

#### tests/bookings.idempotency.test.js (7)

- ✅ Idempotency-Key on booking › returns the first booking when a request is repeated
- ✅ Idempotency-Key on booking › books once when the copies arrive together
- ✅ Idempotency-Key on booking › replays even after the booking used the last seats
- ✅ Idempotency-Key on booking › books again with a new key or no key
- ✅ Idempotency-Key on booking › keeps the keys of different users apart
- ✅ Idempotency-Key on booking › rejects a key reused for a different request
- ✅ Idempotency-Key on booking › rejects a key that is too long

#### tests/bookings.seatmap.test.js (11)

- ✅ booking exact seats › books the chosen seats at their section prices
- ✅ booking exact seats › rejects no seats
- ✅ booking exact seats › rejects an empty list
- ✅ booking exact seats › rejects the same seat twice
- ✅ booking exact seats › rejects a seat that does not exist
- ✅ booking exact seats › rejects a count that differs from the seats
- ✅ booking exact seats › books nothing if any chosen seat is taken
- ✅ booking exact seats › frees the seats on cancel but remembers them on the booking
- ✅ booking exact seats › gives one seat to exactly one of 20 people
- ✅ booking exact seats › gives overlapping choices all of their seats or none
- ✅ booking exact seats › books once when the same request arrives several times

#### tests/bookings.tickets.test.js (8)

- ✅ ticket IDs › issues one unique ID for every ticket booked
- ✅ ticket IDs › issues none when a booking is rejected
- ✅ ticket IDs › does not issue more when a request is repeated
- ✅ ticket IDs › shows the user their IDs in my bookings
- ✅ ticket IDs › gives each seat of a seat map its own ID
- ✅ GET /api/events/:id/tickets › shows the admin each ticket ID with the user who booked it
- ✅ GET /api/events/:id/tickets › marks tickets of a cancelled booking
- ✅ GET /api/events/:id/tickets › is only for admins and existing events

#### tests/bookings.tiered.test.js (9)

- ✅ booking a tier › charges the tier price and reduces only that tier
- ✅ booking a tier › rejects no tier
- ✅ booking a tier › rejects an unknown tier
- ✅ booking a tier › rejects no ticket count
- ✅ booking a tier › rejects more than the tier has, even if the event has more
- ✅ booking a tier › returns the seats to the same tier on cancel
- ✅ booking a tier › lists the tier in my bookings
- ✅ booking a tier › treats the same key with another tier as a different request
- ✅ booking a tier › never oversells a tier, and other tiers are unaffected

#### tests/client.serving.test.js (5)

- ✅ serving the built web app › serves its files
- ✅ serving the built web app › serves the page at /, so reloading works
- ✅ serving the built web app › serves the page at /bookings, so reloading works
- ✅ serving the built web app › serves the page at /login, so reloading works
- ✅ serving the built web app › does not answer unknown API addresses with the page

#### tests/events.addSeats.test.js (9)

- ✅ POST /api/events/:id/add-seats › adds to the seats available
- ✅ POST /api/events/:id/add-seats › keeps every addition when several arrive at once
- ✅ POST /api/events/:id/add-seats › rejects seats = 0
- ✅ POST /api/events/:id/add-seats › rejects seats = -5
- ✅ POST /api/events/:id/add-seats › rejects seats = 2.5
- ✅ POST /api/events/:id/add-seats › rejects seats = "50"
- ✅ POST /api/events/:id/add-seats › rejects seats = undefined
- ✅ POST /api/events/:id/add-seats › returns 404 for a missing event
- ✅ POST /api/events/:id/add-seats › is forbidden to ordinary users

#### tests/events.futureDate.test.js (4)

- ✅ event dates › cannot add an event starting yesterday
- ✅ event dates › cannot add an event starting exactly now
- ✅ event dates › can add an event starting a minute from now
- ✅ event dates › cannot move an event into the past

#### tests/events.history.test.js (6)

- ✅ GET /api/events/history › lists past events, most recent first, without upcoming ones
- ✅ GET /api/events/history › counts seats sold from confirmed bookings only
- ✅ GET /api/events/history › shows zero for an event nobody booked
- ✅ GET /api/events/history › is only for admins
- ✅ revenue in the history › adds up what confirmed bookings paid, not the current price
- ✅ revenue in the history › is zero for an event nobody booked

#### tests/events.manage.test.js (20)

- ✅ POST /api/events › lets an admin add an event
- ✅ POST /api/events › rejects a duplicate event code, ignoring case
- ✅ POST /api/events › rejects a missing name
- ✅ POST /api/events › rejects an unknown category
- ✅ POST /api/events › rejects a date without a time zone
- ✅ POST /api/events › rejects a negative price
- ✅ POST /api/events › rejects a price with three decimals
- ✅ POST /api/events › rejects fractional seats
- ✅ POST /api/events › rejects seats as text
- ✅ POST /api/events › is forbidden to ordinary users and requires login
- ✅ PUT /api/events/:id › updates only the fields that are sent
- ✅ PUT /api/events/:id › rejects a code that another event uses
- ✅ PUT /api/events/:id › does not allow changing seats
- ✅ PUT /api/events/:id › rejects an empty update
- ✅ PUT /api/events/:id › returns 404 for event "999999"
- ✅ PUT /api/events/:id › returns 404 for event "abc"
- ✅ PUT /api/events/:id › is forbidden to ordinary users
- ✅ DELETE /api/events/:id › deletes an event without bookings
- ✅ DELETE /api/events/:id › refuses to delete an event that has bookings
- ✅ DELETE /api/events/:id › returns 404 for a missing event and 403 for ordinary users

#### tests/events.media.test.js (13)

- ✅ event descriptions › saves a description and shows it to users
- ✅ event descriptions › can be changed and removed
- ✅ event descriptions › rejects a description that is too long
- ✅ event images › stores and serves a image/png
- ✅ event images › stores and serves a image/jpeg
- ✅ event images › stores and serves a image/webp
- ✅ event images › accepts a photo larger than the usual request limit
- ✅ event images › rejects text
- ✅ event images › rejects an SVG, which can carry scripts
- ✅ event images › rejects content that is not what it claims
- ✅ event images › rejects an image over 1 MB
- ✅ event images › can be removed, and goes when the event is deleted
- ✅ event images › can only be changed by an admin, for an event that exists

#### tests/events.search.test.js (17)

- ✅ GET /api/events › lists only upcoming events, soonest first
- ✅ GET /api/events › requires login
- ✅ GET /api/events/search › filters by part of a name, any case
- ✅ GET /api/events/search › filters by part of a venue
- ✅ GET /api/events/search › filters by a category
- ✅ GET /api/events/search › filters by a date range with whole end day
- ✅ GET /api/events/search › filters by a price range, ends included
- ✅ GET /api/events/search › filters by several filters together
- ✅ GET /api/events/search › filters by no filters
- ✅ GET /api/events/search › filters by empty values from a form
- ✅ GET /api/events/search › filters by a past date range
- ✅ GET /api/events/search › rejects "category=circus"
- ✅ GET /api/events/search › rejects "minPrice=abc"
- ✅ GET /api/events/search › rejects "minPrice=10&maxPrice=5"
- ✅ GET /api/events/search › rejects "from=tomorrow"
- ✅ GET /api/events/search › rejects "from=2030-03-01&to=2030-02-01"
- ✅ GET /api/events/search › rejects "name=a&name=b"

#### tests/events.seating.test.js (19)

- ✅ creating events with a seating type › derives the total seats and starting price of a tiered event
- ✅ creating events with a seating type › creates every seat of a seat map
- ✅ creating events with a seating type › defaults to general admission
- ✅ creating events with a seating type › rejects tiers missing
- ✅ creating events with a seating type › rejects two tiers with one name
- ✅ creating events with a seating type › rejects a tier without seats
- ✅ creating events with a seating type › rejects more than 26 rows
- ✅ creating events with a seating type › rejects more than 40 seats per row
- ✅ creating events with a seating type › rejects an unknown seating type
- ✅ GET /api/events/:id/seats › returns the layout with labels and availability
- ✅ GET /api/events/:id/seats › is only for seat map events
- ✅ managing tiered and seat map events › changes tier prices and the starting price with them
- ✅ managing tiered and seat map events › does not allow changing the seating type
- ✅ managing tiered and seat map events › does not allow changing a single price
- ✅ managing tiered and seat map events › does not allow changing a tier of another event
- ✅ managing tiered and seat map events › adds seats to one tier
- ✅ managing tiered and seat map events › adds rows to a seat map section
- ✅ managing tiered and seat map events › needs a tier to add seats to, and no more than 26 rows
- ✅ managing tiered and seat map events › deletes an event without bookings, including its seats

#### tests/health.test.js (1)

- ✅ GET /api/health › reports that the API is running

#### tests/holds.test.js (10)

- ✅ holding seats while paying › reserves without confirming, and gives 60 seconds
- ✅ holding seats while paying › stops a second user from taking a held seat
- ✅ holding seats while paying › confirms on payment and issues the ticket IDs
- ✅ holding seats while paying › frees the seats when the user cancels the payment
- ✅ holding seats while paying › frees the seats after 60 seconds and then refuses payment
- ✅ holding seats while paying › holds general and tier places the same way
- ✅ holding seats while paying › keeps only the latest hold of a user for an event
- ✅ holding seats while paying › pays once even when the button is pressed twice
- ✅ holding seats while paying › does not let another user pay, release or cancel someone's hold
- ✅ holding seats while paying › gives one seat to exactly one of 20 people pressing Confirm together

#### tests/listen.test.js (1)

- ✅ listen › rejects when the port is already in use

## Frontend (Vitest and React Testing Library)

### Coverage

```
-------------------|---------|----------|---------|---------|-------------------
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s 
-------------------|---------|----------|---------|---------|-------------------
All files          |   87.42 |    90.32 |   85.63 |   88.54 |                   
 src/api           |   91.66 |    93.33 |   66.66 |     100 |                   
  client.js        |   91.66 |    93.33 |   66.66 |     100 | 27                
 src/auth          |   92.85 |       75 |     100 |   96.15 |                   
  AuthContext.jsx  |   92.85 |       75 |     100 |   96.15 | 11                
 src/components    |   86.92 |    91.22 |   82.24 |    87.4 |                   
  ...atsDialog.jsx |   88.23 |      100 |     100 |   88.23 | 27-28             
  BookDialog.jsx   |   91.17 |    93.75 |      90 |   90.32 | 52-54             
  Checkout.jsx     |   86.04 |    86.36 |   84.61 |   88.57 | 47-48,127-128     
  ...ilsDialog.jsx |      50 |       75 |   33.33 |      50 | 34-45             
  EventArt.jsx     |     100 |       80 |     100 |     100 | 18                
  EventForm.jsx    |   85.71 |      100 |   88.88 |   85.71 | 52-54,61,121      
  Icon.jsx         |     100 |    66.66 |     100 |     100 | 27                
  Modal.jsx        |     100 |    71.42 |     100 |     100 | 6-14              
  ...chFilters.jsx |    62.5 |    83.33 |      50 |    62.5 | 21-22,31-32,67,79 
  SeatGrid.jsx     |     100 |       80 |     100 |     100 | 18,20             
  ...MapDialog.jsx |   84.21 |    84.21 |   76.19 |   85.71 | 31,54,92-98       
  ...etsDialog.jsx |      90 |    83.33 |   83.33 |      90 | 16                
  TierFields.jsx   |    62.5 |    83.33 |      40 |   71.42 | 31-40             
 src/lib           |   78.37 |    83.33 |      85 |   78.84 |                   
  eventPayload.js  |   90.47 |    94.44 |      80 |   92.85 | 27                
  format.js        |     100 |       75 |     100 |     100 | 9                 
  ...potencyKey.js |     100 |       50 |     100 |     100 | 2                 
  image.js         |   45.45 |       50 |   66.66 |   44.44 | 6-16              
  searchQuery.js   |   81.81 |    66.66 |     100 |     100 | 10-11             
 src/pages         |   91.34 |    90.14 |    92.1 |      92 |                   
  BookingsPage.jsx |   88.46 |    78.94 |     100 |      88 | 17-18,33          
  EventsPage.jsx   |   91.66 |    90.32 |   93.75 |   94.28 | 51,120            
  HistoryPage.jsx  |   84.61 |      100 |      75 |   84.61 | 17,67             
  useEvents.js     |    92.3 |      100 |     100 |   91.66 | 14                
 src/test          |     100 |    92.85 |     100 |     100 |                   
  fakeApi.js       |     100 |       90 |     100 |     100 | 10                
-------------------|---------|----------|---------|---------|-------------------
```

### Tests

#### src/test/admin.test.jsx (8)

- ✅ admin controls › are hidden from ordinary users
- ✅ admin controls › adds an event
- ✅ admin controls › edits an event without sending the seat count
- ✅ admin controls › adds seats
- ✅ admin controls › deletes after confirmation and shows why when refused
- ✅ booking is not offered to admins › shows no Book button and no My Bookings link
- ✅ booking is not offered to admins › sends an admin who opens My Bookings back to the events
- ✅ event date › does not offer past dates in the picker

#### src/test/alreadyBooked.test.jsx (4)

- ✅ already booked notice › tells the user how many tickets they have, and still lets them book
- ✅ already booked notice › lists the seats already held on a seat map
- ✅ already booked notice › ignores cancelled bookings
- ✅ already booked notice › ignores other events

#### src/test/auth.test.jsx (5)

- ✅ authentication screens › sends visitors to the login page
- ✅ authentication screens › logs in and shows the events
- ✅ authentication screens › shows the error from the server
- ✅ authentication screens › registers, then logs in
- ✅ authentication screens › logs out

#### src/test/bookings.test.jsx (3)

- ✅ My Bookings page › offers Cancel only on bookings that can still be cancelled
- ✅ My Bookings page › cancels after the user confirms, then refreshes
- ✅ My Bookings page › does nothing when the user declines

#### src/test/checkout.test.jsx (4)

- ✅ simulated payment › starts a countdown after Confirm, without booking yet
- ✅ simulated payment › confirms the booking when paid and shows the ticket IDs
- ✅ simulated payment › releases the hold when the payment is cancelled
- ✅ simulated payment › says when the time has run out

#### src/test/events.test.jsx (7)

- ✅ events page › shows each event with its price and seats
- ✅ events page › disables booking when sold out
- ✅ events page › disables booking when already started
- ✅ events page › searches with the filled-in filters
- ✅ events page › says when nothing matches
- ✅ events page › books the chosen number of tickets and shows the total first
- ✅ events page › keeps the box open with the reason when booking fails

#### src/test/history.test.jsx (4)

- ✅ event history › is reached from the menu and shows seats sold
- ✅ event history › opens the tickets of a past event
- ✅ event history › says when there is no history yet
- ✅ event history › is not available to users

#### src/test/media.test.jsx (3)

- ✅ event details for users › shows the picture and description in a details box
- ✅ admin adds details and a picture › sends the description, then uploads the image
- ✅ admin adds details and a picture › can remove the current image

#### src/test/seating.test.jsx (7)

- ✅ tiered events › shows the starting price
- ✅ tiered events › books the chosen tier at its price
- ✅ seat map events › lets the user pick free seats and totals them
- ✅ seat map events › reloads the map and clears the choice when a seat was just taken
- ✅ admin seating options › creates a tiered event
- ✅ admin seating options › suggests a seat map for theatre and sends rows and seats per row
- ✅ admin seating options › adds rows to a seat map section

#### src/test/tickets.test.jsx (3)

- ✅ ticket IDs › shows the admin each ticket with the user who booked it
- ✅ ticket IDs › says when no tickets have been booked
- ✅ ticket IDs › shows a user the IDs of their booking
