# Marquee · Event Ticket Booking System

A full-stack ticket booking app built as a TDD kata. Admins publish events; users search them, pick seats, pay (simulated) and manage their bookings. The main engineering focus is that **the same seat can never be sold twice**, however many people click at once.

**Live app:** https://event-ticket-booking-production-cfaf3a7e.up.railway.app (register to try it; hosted on a Railway trial, so it may stop after 30 days)

![Events page](docs/screenshots/events.png)

## Contents

- [Features](#features)
- [Tech stack](#tech-stack)
- [Setup](#setup)
- [Deployment](#deployment)
- [Tests](#tests)
- [Concurrency](#concurrency)
- [API](#api)
- [Design decisions](#design-decisions)
- [Known limits](#known-limits)
- [Screenshots](#screenshots)
- [My AI Usage](#my-ai-usage)

## Features

**Users**
- Register and log in (JWT).
- Browse upcoming events; search by name, venue, category, date range and price range.
- Open an event to see its picture and description.
- Book in one of three seating styles, chosen per event by the admin:

  | Seating | How you book | Example |
  | --- | --- | --- |
  | General | A number of tickets at one price | Concert |
  | Tiered | A tier and a number of tickets, no seat choice | Stadium |
  | Seat map | Exact seats, priced by section | Theatre |

- Pay within 60 seconds while the places are held for you.
- See bookings with ticket IDs, and cancel before the event starts.
- Get a notice when booking an event you already have tickets for (booking again is allowed).

**Admins**
- Create, edit and delete events, with a description and image.
- Add seats (tickets, tier places or whole rows).
- See every ticket ID with the user who booked it.
- History of past events with seats sold and revenue.
- Admins manage events and cannot book tickets.

## Tech stack

| Part | Choice |
| --- | --- |
| API | Node.js, Express 5 (JavaScript), Zod for validation |
| Database | MySQL 8.4 with Prisma |
| Auth | JWT, bcrypt password hashing |
| Web app | React 19, React Router, Tailwind CSS 4, Vite |
| Tests | Jest and Supertest (API), Vitest and React Testing Library (web) |

```
server/   REST API: src/{auth,events,bookings,shared}, prisma/, tests/
client/   React single-page app: src/{pages,components,lib,api,auth,test}
docs/     Test report and screenshots
prompts/  AI chat history
```

Routes handle HTTP, services hold the business rules, and each seating type has its own booking strategy (`server/src/bookings/strategies/`). The database client and the clock are passed into the app, so tests can control both.

## Setup

**You need:** Node.js 22 or newer and Docker (for MySQL).

### 1. Database

```bash
cp .env.example .env                 # then set MYSQL_ROOT_PASSWORD
docker compose up -d                 # MySQL on 127.0.0.1:3307
```

Wait until `docker compose ps` shows the database as healthy.

### 2. Backend

```bash
cd server
cp .env.example .env                 # set the same password, a JWT secret and your admin login
npm install
npx prisma migrate deploy            # create the tables
npx prisma generate
npm run seed:admin                   # creates the admin from server/.env
npm run seed:demo                    # optional sample events
npm run dev                          # http://localhost:4000
```

### 3. Frontend (second terminal)

```bash
cd client
npm install
npm run dev                          # http://localhost:5173
```

Open http://localhost:5173. Register to get a normal user, or log in with the admin email and password from `server/.env`. Registration can never create an admin.

## Deployment

In production one Node service serves both the API and the web app.

```bash
npm run build     # installs both parts and builds the web app
npm start         # applies migrations, creates the admin, starts the server
```

Set these variables on the host:

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | MySQL connection string |
| `JWT_SECRET` | A long random string |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | The first admin account |
| `SEED_DEMO` | `true` to add sample events (optional) |

## Tests

The database must be running. API tests use a separate `event_booking_test` database, which is created automatically.

```bash
cd server && npm run test:coverage
cd client && npm run test:coverage
```

| Suite | Tests | Line coverage |
| --- | --- | --- |
| Backend | 187 passing | 98.99% |
| Frontend | 48 passing | 88.54% |

Full list and coverage table: [docs/TEST_REPORT.md](docs/TEST_REPORT.md).

The work was done test-first: the history shows `test:` commits with failing tests followed by the `feat:` or `fix:` commits that make them pass (`git log --oneline`).

## Concurrency

The problem: two requests read "1 seat left", both decide to sell it, and the seat is sold twice. An early version without protection let all 50 simultaneous requests succeed on an event with only 10 seats. Each seating type now uses the lock that suits it:

| Seating | Strategy | Why |
| --- | --- | --- |
| General | **Optimistic**: a version number on the event; the update only applies if the version is unchanged, otherwise retry | One counter, short writes; no request waits holding a lock |
| Tiered | **Optimistic per tier** | People buying different tiers don't get in each other's way |
| Seat map | **Pessimistic**: `SELECT ... FOR UPDATE` on the chosen seats | A clash is about specific seats, so the second buyer should wait and then be told the seat is gone |

- Seats are locked in ID order, and tables in a fixed order, to avoid deadlocks.
- An `Idempotency-Key` header stops a double click or network retry from booking twice.
- Cancelling is guarded too, so two quick clicks can't return the same seats twice.

### The 60-second payment hold

A database lock lasts milliseconds; it would be wrong to keep a transaction open while someone types card details. So **Confirm booking** saves a `PENDING` booking with an expiry time, which takes the places. Others see them as held. Paying turns it into `CONFIRMED` and issues ticket IDs; cancelling or running out of time gives the places back.

Payment is **simulated**: no money moves and no card data is collected.

To see it: log in as two users in two browsers, open the same seat-map event, and confirm a seat in one.

![A seat held by another user shown in amber](docs/screenshots/seat-held.png)

## API

All routes except register, login and event images need `Authorization: Bearer <token>`. Errors are returned as `{ "error": "message" }`.

| Method and path | Who | Body / notes |
| --- | --- | --- |
| `POST /api/auth/register` | anyone | `{ name, email, password }`, password of 8+ characters |
| `POST /api/auth/login` | anyone | `{ email, password }` → `{ token, user }` |
| `GET /api/events` | logged in | Upcoming events |
| `GET /api/events/search` | logged in | `name`, `venue`, `category`, `from`, `to`, `minPrice`, `maxPrice` |
| `POST /api/events` | admin | Event details (below) |
| `PUT /api/events/:id` | admin | Any details; tier prices |
| `DELETE /api/events/:id` | admin | Refused if the event has bookings |
| `POST /api/events/:id/add-seats` | admin | `{ seats }`, plus `tierId` for tiers; `{ tierId, rows }` for seat maps |
| `POST /api/events/:id/book` | user | `{ tickets }`, `{ tierId, tickets }` or `{ seatIds }` |
| `GET /api/bookings/me` | user | Own bookings |
| `POST /api/bookings/:id/cancel` | owner | Only before the event starts |

Added beyond the brief:

| Method and path | Who | Purpose |
| --- | --- | --- |
| `POST /api/events/:id/hold` | user | Hold places for 60 seconds (same body as `book`) |
| `POST /api/bookings/:id/pay` | owner | Confirm a held booking |
| `POST /api/bookings/:id/release` | owner | Give up a hold |
| `GET /api/events/history` | admin | Past events, seats sold, revenue |
| `GET /api/events/:id/seats` | logged in | Seat map with availability |
| `GET /api/events/:id/tickets` | admin | Ticket IDs and who booked them |
| `PUT` / `DELETE /api/events/:id/image` | admin | `{ image: "data:image/...;base64,..." }`, up to 1 MB |
| `GET /api/events/:id/image` | anyone | The picture |

Creating a general event:

```json
{
  "code": "ROCK-01",
  "name": "Rock Night",
  "venue": "City Arena",
  "category": "concert",
  "startsAt": "2027-03-01T19:00:00+05:30",
  "price": 500,
  "seatsAvailable": 100,
  "description": "Optional"
}
```

For tiered events send `"seatingType": "tiered", "tiers": [{ "name", "price", "seats" }]`; for seat maps, `"seatingType": "seatmap", "tiers": [{ "name", "price", "rows", "seatsPerRow" }]`.

## Design decisions

- **Money** is stored as whole paise, so there are no rounding errors. A booking keeps the total paid at the time, even if the price changes later.
- **Images live in MySQL**, in their own table, because free hosting usually wipes local files on redeploy. The server checks the file's real content and refuses SVG, which can carry scripts.
- **Expired holds are released when the next request arrives**, so no background job is needed.
- **Events in the past are rejected**, since they would be invisible to users.
- **The API returns `seatsAvailable` and `price` for every seating type** (the total and the cheapest tier), so the listing and search work the same way for all three.

## Known limits

- Payment is a simulation.
- Screens refresh by polling every few seconds rather than over WebSockets.
- No pagination, rate limiting or password reset.
- The login token is kept in `localStorage`.
- Event images are public to anyone with the link.
- A production system would keep images in object storage rather than the database.
- `npm audit` reports 22 warnings in the backend's Prisma and Jest tooling (4 high, 18 moderate). Fixing them needs breaking upgrades, which were not made.

## Screenshots

| | |
| --- | --- |
| Log in ![Log in](docs/screenshots/login.png) | Event details ![Details](docs/screenshots/event-details.png) |
| General booking ![General booking](docs/screenshots/book-dialog.png) | Tiered booking ![Tiered booking](docs/screenshots/tier-booking.png) |
| Seat map ![Seat map](docs/screenshots/seat-map.png) | Payment timer ![Payment timer](docs/screenshots/payment-timer.png) |
| Booking confirmed ![Confirmed](docs/screenshots/booking-confirmed.png) | My Bookings ![My bookings](docs/screenshots/my-bookings.png) |
| Admin: events ![Admin events](docs/screenshots/admin-events.png) | Admin: add event ![Add event](docs/screenshots/admin-add-event.png) |
| Admin: tickets ![Tickets](docs/screenshots/admin-tickets.png) | Admin: history ![History](docs/screenshots/admin-history.png) |

On a phone:

<img src="docs/screenshots/mobile-events.png" alt="Events on a phone" width="300">

## My AI Usage

### Tool used

**Claude Code** (Anthropic's command-line assistant, mainly the Claude Sonnet 5.5 model). The full session is in [prompts/](prompts/).

### How I used it

1. **Understanding the brief.** Before any code, I had it explain the product and user flow.
2. **Exploring ideas.** We discussed extras such as a waiting list and QR check-in. I dropped the waiting list after working through how notifications would behave for hundreds of people.
3. **Learning concurrency.** I asked for optimistic, pessimistic and distributed locking to be explained, then chose a strategy for each seating type.
4. **Building.** Claude wrote the code, tests, styling and documentation, test-first. I directed the features, ran the app and reported what was wrong or missing.

### What I decided

- Three seating types, chosen by the admin, each with its own locking strategy.
- MySQL, Express in JavaScript, and React with Tailwind.
- Admins cannot book; they see ticket IDs, past events and revenue.
- A 60-second payment window that holds the seat, so the locking can be demonstrated.
- Event descriptions and images, and a redesign when I didn't like the first interface.

### Problems found along the way

Trying the app myself turned up things that passing tests had not:

- The admin had a Book button.
- Booked tickets left no record that the admin could look up.
- New events didn't appear, because they had been given past dates.

Claude's own work also needed correction: the server once reported it was listening on a port that was already taken, a concurrency test failed now and then because of how its data was set up, and the frontend tests passed while the production build was broken.

### Reflection

AI made it possible to build far more in two days than I could have alone, and it was most useful when I asked it to explain trade-offs before choosing. It did not remove the need to check: the gaps above appeared only when someone used the app. It also means most of the code was not typed by me, so understanding it, especially the locking and the holds, was my job rather than something the tool could do for me.
