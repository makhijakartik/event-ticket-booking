# Marquee · Event Ticket Booking System

A full-stack ticket booking app built as a TDD kata. Admins publish events; users search them, pick seats, pay (simulated) and manage their bookings. The main engineering focus is that **the same seat can never be sold twice**, however many people click at once.

> [!IMPORTANT]
> ### 🎥 [Watch the walkthrough video](https://kommodo.ai/recordings/ihcMVjNqojEtCS0pZDF1)
> Explains pessimistic and optimistic locking and all three booking types.
>
> ### 🚀 [Open the live app](https://event-ticket-booking-production-cfaf3a7e.up.railway.app)
> Register to try it. It runs on a Railway trial, so it may stop after 30 days.

![Events page](docs/screenshots/events.png)

## Contents

- [How it works](#how-it-works)
- [Features](#features)
- [The three booking types](#the-three-booking-types)
- [Optimistic and pessimistic locking](#optimistic-and-pessimistic-locking)
- [Tech stack](#tech-stack)
- [Run it locally](#run-it-locally)
- [Tests](#tests)
- [Deployment](#deployment)
- [API](#api)
- [Design decisions](#design-decisions)
- [Known limits](#known-limits)
- [Screenshots](#screenshots)
- [My AI Usage](#my-ai-usage)

**Other documents:** [test report](docs/TEST_REPORT.md) · [workflow diagram](docs/workflow.png) · [AI chat history](prompts/)

## How it works

![Workflow: log in, then the admin path or the user path through booking, payment and cancellation](docs/workflow.png)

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

## The three booking types

The admin chooses one type when creating an event. It decides what the user picks and how the booking is protected.

| | General | Tiered | Seat map |
| --- | --- | --- | --- |
| Typical event | Concert, conference | Stadium | Theatre |
| The admin sets | One price, number of seats | Tiers, each with a price and number of places | Sections, each with a price, rows and seats per row |
| The user picks | How many tickets | A tier, then how many tickets | The exact seats, such as Premium A1 |
| What two buyers can clash over | The event's seat count | One tier's seat count | A particular seat |
| Locking | Optimistic, on the event | Optimistic, on the tier | Pessimistic, on the seat rows |
| Admin adds capacity by | Adding seats | Adding places to a tier | Adding rows to a section |
| Code | [general.js](server/src/bookings/strategies/general.js) | [tiered.js](server/src/bookings/strategies/tiered.js) | [seatmap.js](server/src/bookings/strategies/seatmap.js) |

| General | Tiered | Seat map |
| --- | --- | --- |
| ![General booking](docs/screenshots/book-dialog.png) | ![Tiered booking](docs/screenshots/tier-booking.png) | ![Seat map](docs/screenshots/seat-map.png) |

## Optimistic and pessimistic locking

### The problem

Two requests read "1 seat left", both decide to sell it, and the seat is sold twice. An early version without protection let all 50 simultaneous requests succeed on an event with only 10 seats.

Both kinds of lock prevent this. They differ in **when** they protect the data.

| | Optimistic | Pessimistic |
| --- | --- | --- |
| Assumes | A clash is unlikely | A clash is likely, or costly to redo |
| How | Read freely, then write only if nothing changed in between | Lock the rows first, then read and write |
| The second buyer | Finds the data changed and retries | Waits, then sees the result of the first |
| Cost | Repeated attempts when many people clash | Requests queue, and deadlocks need care |
| Used here for | General and tiered | Seat map |

### Optimistic: general and tiered events

Each event and each tier has a `version` number. The write applies only if the version is still the one that was read:

```sql
UPDATE Event
SET seatsAvailable = seatsAvailable - 2, version = version + 1
WHERE id = 1 AND version = 7;   -- 0 rows changed means someone else got there first
```

```mermaid
sequenceDiagram
    participant A as Asha
    participant DB as MySQL
    participant B as Ben
    A->>DB: Read the event (1 seat left, version 7)
    B->>DB: Read the event (1 seat left, version 7)
    A->>DB: Take 1 seat if the version is still 7
    DB-->>A: 1 row changed, booked (version is now 8)
    B->>DB: Take 1 seat if the version is still 7
    DB-->>B: 0 rows changed
    B->>DB: Read again (0 seats left)
    DB-->>B: Sold out
```

A request that loses reads again and retries after a short random pause, up to 100 times ([optimistic.js](server/src/shared/optimistic.js)). Tiered events keep a version **per tier**, so people buying Pavilion never force people buying North Stand to retry. The event's total is also reduced, with a plain decrement.

**Why optimistic here:** there is only one counter to protect, the write is very short, and no request holds a lock while it is still deciding.

### Pessimistic: seat maps

The chosen seats are locked **before** they are checked:

```sql
SELECT id, bookingId FROM Seat WHERE id IN (11, 12) ORDER BY id FOR UPDATE;
```

```mermaid
sequenceDiagram
    participant A as Asha
    participant DB as MySQL
    participant B as Ben
    A->>DB: Lock seat A1
    DB-->>A: Locked, the seat is free
    B->>DB: Lock seat A1
    Note over B,DB: Ben waits
    A->>DB: Book A1 and commit
    DB-->>B: Lock granted, A1 is taken
    DB-->>B: "Already booked: Premium A1"
```

**Why pessimistic here:** a clash is about specific seats. Retrying cannot help, because the seat is gone, so the second buyer should wait a moment and be told exactly which seat they lost. Either every chosen seat is booked or none is.

**Avoiding deadlocks:** seats are always locked in ID order, and tables are updated in one fixed order (seats, tiers, event). If the database still reports a deadlock, the booking is retried.

### Other protections

| Risk | Protection |
| --- | --- |
| Double click or network retry books twice | An `Idempotency-Key` header returns the first booking again |
| Two quick cancels return the same seats twice | Status changes from `CONFIRMED` to `CANCELLED` only once |
| Payment and hold expiry happen together | Both claim the `PENDING` booking by its status, so only one wins |
| Admin adds seats while people book | The change also bumps the version |

The locks live in the database, so they still work if several copies of the server run.

### The 60-second payment hold

A database lock lasts milliseconds; it would be wrong to keep a transaction open while someone types card details. So **Confirm booking** uses the locks above to save a `PENDING` booking with an expiry time, which takes the places. Others see them as held. Paying turns it into `CONFIRMED` and issues ticket IDs; cancelling or running out of time gives the places back.

Payment is **simulated**: no money moves and no card data is collected.

![A seat held by another user shown in amber](docs/screenshots/seat-held.png)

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

## Run it locally

### What you need

| Tool | Version | Check with |
| --- | --- | --- |
| [Node.js](https://nodejs.org/) (includes npm) | 22 or newer | `node -v` |
| [Docker Desktop](https://www.docker.com/products/docker-desktop/) | Any recent version, **running** | `docker compose version` |
| [Git](https://git-scm.com/) | Any | `git --version` |

Ports 3307, 4000 and 5173 must be free. The commands work in PowerShell, macOS and Linux shells. In the old Windows Command Prompt, use `copy` in place of `cp`.

### 1. Get the code

```bash
git clone https://github.com/makhijakartik/event-ticket-booking.git
cd event-ticket-booking
```

### 2. Start the database

```bash
cp .env.example .env
```

Open `.env` and set `MYSQL_ROOT_PASSWORD`. Use letters and numbers only, because the password also goes into a connection address. Then:

```bash
docker compose up -d
docker compose ps          # wait until the status says "healthy"
```

### 3. Configure and start the backend

```bash
cd server
cp .env.example .env
```

Open `server/.env` and set:

| Setting | Value |
| --- | --- |
| `DATABASE_URL` | Replace `change-me` with your password from step 2 |
| `JWT_SECRET` | Any long random text |
| `PORT` | Leave as `4000` |
| `ADMIN_EMAIL` | The admin login you want |
| `ADMIN_PASSWORD` | A password of 8 or more characters |

```bash
npm install
npx prisma migrate deploy  # creates the database tables
npx prisma generate        # creates the database client
npm run seed:admin         # creates your admin account
npm run seed:demo          # optional: sample events of all three types
npm run dev
```

Leave it running. It should print `API listening on port 4000`.

### 4. Start the frontend

In a **second terminal**, from the project folder:

```bash
cd client
npm install
npm run dev
```

Open **http://localhost:5173**.

### 5. Try it

1. Log in with `ADMIN_EMAIL` and `ADMIN_PASSWORD` to create and manage events. Admins cannot book.
2. Log out and register a normal user, then book one event of each type.
3. To see locking: log in as two users in two browsers (or one normal and one private window), open the same seat-map event, and confirm the same seat in one and then the other.

### Stopping and starting again

Press `Ctrl+C` in both terminals, then run `docker compose stop` in the project folder. Your data is kept. Next time, run `docker compose up -d` and `npm run dev` in `server` and in `client`.

### If something goes wrong

| What you see | What to do |
| --- | --- |
| `set MYSQL_ROOT_PASSWORD in .env` | Create `.env` in the project folder (step 2) |
| Docker cannot connect | Start Docker Desktop and wait until it is ready |
| `Authentication failed` or `Can't reach database server` | Check that the database is healthy and that both `.env` files have the same password. The password is fixed when the database is first created; `docker compose down -v` deletes the data so it can be set again |
| The page loads but nothing works | The backend is not running (step 3) |
| Port already in use | Close the program using it, or an earlier copy of this app |

### Using your own MySQL instead of Docker

Skip step 2, and point `DATABASE_URL` at a MySQL 8 server with a user that may create databases.

## Tests

The database must be running (step 2) and `server/.env` must exist. API tests use a separate `event_booking_test` database, which is created automatically, so your own data is not touched.

```bash
cd server
npm test                   # or: npm run test:coverage
```

```bash
cd client
npm test                   # or: npm run test:coverage
```

| Suite | Tests | Line coverage |
| --- | --- | --- |
| Backend | 192 passing | 99% |
| Frontend | 48 passing | 88.54% |

Full list and coverage table: [docs/TEST_REPORT.md](docs/TEST_REPORT.md). The locking behaviour is tested with simultaneous requests, for example 50 people asking for 10 seats ([bookings.concurrency.test.js](server/tests/bookings.concurrency.test.js), [bookings.seatmap.test.js](server/tests/bookings.seatmap.test.js)).

The work was done test-first: the history shows `test:` commits with failing tests followed by the `feat:` or `fix:` commits that make them pass (`git log --oneline`).

## Deployment

In production one Node service serves both the API and the web app. From the project folder:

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
