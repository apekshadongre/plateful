# Plateful

Plateful connects places that end up with extra cooked food (restaurants, hostel messes, wedding caterers) with NGOs that can distribute it the same day.

A donor posts what the food is, roughly how many people it feeds and a pickup window. NGOs in the city see the post and claim it. Two rules keep it reliable:

- Only one NGO can get a post. If two NGOs press Claim at the same moment, exactly one succeeds and the other is told straight away. MongoDB enforces this with a single atomic update on the post.
- Posts close on their own when the pickup window ends, so nobody travels for food that's no longer there.

Built with MongoDB, Express, React and Node.js.

## Features

Donors (restaurants, messes, caterers)
- Sign up and log in as a donor
- Post surplus food with type (veg, non-veg, mixed), servings, address and a pickup window of up to 24 hours
- Dashboard with counts (waiting for an NGO, awaiting pickup, meals handed over) and tabs by status
- See which NGO claimed a post, with their contact number
- Mark a claimed post as picked up, or cancel a post nobody has claimed yet

NGOs
- Sign up and log in as an NGO
- Feed of open posts, soonest deadline first, filterable by city and food type, refreshing every 20 seconds
- Claim a post in one click and get the donor's phone number immediately
- "My pickups" page with upcoming pickups and history
- Release a claim if plans change, which puts the post back in the feed for other NGOs

Across the app
- JWT authentication with hashed passwords, and role checks on every donation route
- Validation on both sides: the React forms catch obvious mistakes, the API validates everything again and returns field-level errors
- Consistent JSON error format and clear messages for every failure (409 when someone else claimed first, 410 when the window has ended, and so on)
- Phone numbers are only shared between a donor and an NGO once a claim links them
- Responsive layout that works on a phone

## Tech stack

| Layer | Technology |
|---|---|
| Database | MongoDB (Atlas or local) with Mongoose 9 |
| API | Node.js 20.19+, Express 5 |
| Auth | jsonwebtoken, bcryptjs |
| Validation | express-validator |
| Security | helmet, cors, express-rate-limit on login and register |
| Background job | node-cron |
| Frontend | React 19, React Router 7, Axios, Vite |
| Testing and linting | Jest, Supertest, mongodb-memory-server, ESLint |

## Architecture

```
 React (Vite, :5173)
   pages -> api/client.js (Axios, adds JWT, maps errors)
        |
        |  /api/*  (Vite proxies to :4000 in development)
        v
 Express API (:4000)
   routes -> auth / role middleware -> validators -> controllers
                                                     |
   node-cron job (every minute) ----------------------+
                                                     v
                                          MongoDB: users, donations
```

```
plateful/
  server/
    src/
      config/        env loading, database connection
      models/        User, Donation (schemas, indexes, JSON output)
      validators/    express-validator rules per route
      middleware/    requireAuth, requireRole, validate, error handler
      controllers/   auth and donation logic
      routes/        URL to controller wiring
      jobs/          expiry job
      app.js         Express app (no listen, so tests can import it)
      server.js      connects to MongoDB, starts the job, listens
    tests/           Jest + Supertest suites
  client/
    src/
      api/           Axios instance and API calls
      context/       AuthContext (current user, login, logout)
      components/    Navbar, DonationCard, Field, Notice, ProtectedRoute, StatusBadge
      pages/         Landing, Login, Register, DonorDashboard, NewDonation, NgoFeed, NgoClaims
      utils/         date formatting, useNow hook
  docs/
    screenshots/     app screenshots used below
    code0/           screenshots from the Code0 tasks
```

### Data model

`users`: name, email (unique), password (bcrypt hash, never returned), role (`donor` or `ngo`), organization, phone, city.

`donations`: donor, title, description, foodType, servings, pickupAddress, city, pickupStart, pickupEnd, status, claimedBy, claimedAt, pickedUpAt.

Status moves like this:

```
available --claim--> claimed --picked up--> picked_up
    |   ^              |
    |   +---release----+
    +--cancel--> cancelled
    +--window ends--> expired
```

Indexes: `{ status, pickupEnd }` for the NGO feed, `{ donor, createdAt }` for the donor dashboard, `{ claimedBy, claimedAt }` for an NGO's pickups.

### How "first NGO wins" works

The claim route does the check and the write in one MongoDB operation:

```js
Donation.findOneAndUpdate(
  { _id: id, status: 'available', pickupEnd: { $gt: now } },
  { $set: { status: 'claimed', claimedBy: ngoId, claimedAt: now } },
  { returnDocument: 'after' }
);
```

MongoDB applies a single-document update atomically. When ten requests arrive together, the first one changes the status to `claimed`. The other nine no longer match `status: 'available'`, get `null` back, and the API answers 409. The naive version (read the post, check the status in JavaScript, then save) has a gap between the read and the write where two requests can both see "available". There's a test that fires ten simultaneous claims and checks that exactly one succeeds.

The same pattern guards release, cancel and picked-up, so for example a donor cancelling and an NGO claiming at the same moment can't both succeed.

### How expiry works

There are two layers:

1. The claim filter includes `pickupEnd > now`, so an expired post can never be claimed, even for a second.
2. A node-cron job runs every minute and sets `status: 'expired'` on open posts past their window. It also runs once at startup to catch anything that expired while the server was down. The API's JSON output also reports a stale open post as `expired` in case the job hasn't run yet.

I considered a MongoDB TTL index but it deletes documents, which would wipe the donor's history and the "meals handed over" count. Changing the status keeps the record.

## API

All responses are JSON. Errors look like `{ "error": { "message": "...", "details": [{ "field": "...", "message": "..." }] } }`, where `details` only appears for validation errors.

| Method | Route | Who | What it does |
|---|---|---|---|
| POST | `/api/auth/register` | public | Create account, returns `{ token, user }` |
| POST | `/api/auth/login` | public | Log in, returns `{ token, user }` |
| GET | `/api/auth/me` | logged in | Current user |
| GET | `/api/donations/available?city=&foodType=` | NGO | Open, unexpired posts |
| GET | `/api/donations/mine` | logged in | Donor: own posts. NGO: own claims |
| POST | `/api/donations` | donor | Create a post |
| PATCH | `/api/donations/:id/claim` | NGO | Atomic claim (409 taken, 410 expired) |
| PATCH | `/api/donations/:id/release` | NGO who claimed | Give the post back |
| PATCH | `/api/donations/:id/picked-up` | donor who posted | Close a claimed post |
| PATCH | `/api/donations/:id/cancel` | donor who posted | Cancel an open post |
| GET | `/api/health` | public | API and database status |

## Setup

You need Node.js 20.19 or newer (22 LTS recommended) and a MongoDB database. A free MongoDB Atlas cluster works, or a local `mongod`.

```bash
git clone https://github.com/apekshadongre/plateful.git
cd plateful
npm run install:all
cp server/.env.example server/.env
```

Then open `server/.env` and set:

- `MONGODB_URI`: your Atlas connection string (or `mongodb://127.0.0.1:27017/plateful`)
- `JWT_SECRET`: any long random string, for example the output of `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`

If you use Atlas, add your IP address under Network Access.

## Running the app

```bash
npm run dev
```

This starts the API on http://localhost:4000 and the React app on http://localhost:5173. Open the React URL. To run them separately, use `npm run dev` inside `server/` and inside `client/`.

To try the whole flow, register a donor in one browser and an NGO in a private window, post food as the donor and claim it as the NGO.

The API uses port 4000 rather than 5000 because macOS uses 5000 for AirPlay Receiver. If you change `PORT`, change the proxy target in `client/vite.config.js` too.

Production build of the frontend:

```bash
npm run build --prefix client
```

In production the frontend calls `/api` on its own domain. If the API lives elsewhere, set `VITE_API_URL` (for example `https://api.example.com/api`) before building, and set `CLIENT_ORIGIN` on the server to the frontend's URL for CORS.

## Testing

```bash
npm test        # API tests
npm run lint    # ESLint on server and client
```

By default the tests start an in-memory MongoDB, so they don't touch your real database. The first run downloads a MongoDB binary, which can take a few minutes. To skip the download, set `MONGODB_TEST_URI` in `server/.env` to a separate database whose name contains `test` (for example `.../plateful_test` on the same Atlas cluster). Everything in that database is deleted between tests.

The 28 tests cover:

- Registration, duplicate emails, field-level validation errors, login with right and wrong passwords, and identical messages for "wrong password" and "unknown email"
- Token checks: missing token, tampered token
- Role checks: an NGO can't post or cancel food, a donor can't claim
- Pickup window rules: end before start, window over 24 hours, zero servings
- The NGO feed hiding claimed and expired posts, and the case-insensitive city filter
- Ten NGOs claiming the same post at once, with exactly one success and nine 409s
- Claiming an expired post before the cron job has run (410)
- Releasing a claim after its pickup window has ended (409, claim stays in place)
- The expiry job changing only open posts that are past their window

Manual checklist for the browser: both sign-up flows, client-side and server-side form errors, posting and cancelling food, claiming from two NGO accounts in two windows, releasing a claim, marking a pickup, logging out and restoring a session on refresh, and the layout at phone width.

## Bugs found and fixed during development

- Port 5000 clashes with macOS AirPlay Receiver, so the API couldn't start on a Mac. The API now uses port 4000.
- `server/.env` only loaded when the server was started from inside `server/`. It's now loaded by absolute path, so `npm run dev` from the root works.
- If the API was unreachable when the page loaded, the app logged the user out. The saved session is now cleared only on a 401.
- The "Posted" message on the donor dashboard came back on every refresh because it lived in router state. The state is now cleared after it's shown.
- ESLint's React hooks rules flagged three pages that set state directly inside effects. Data loading now updates state only in promise callbacks.
- On the first `npm test`, downloading the in-memory MongoDB took longer than Jest's 30-second hook timeout, so every test failed in setup. The setup timeout is now 5 minutes, and `MONGODB_TEST_URI` can point the tests at a separate database instead.

## Screenshots

Landing page
![Landing](docs/screenshots/landing.png)

Donor dashboard
![Donor dashboard](docs/screenshots/donor-dashboard.png)

Posting food, with validation
![Post food](docs/screenshots/post-food-validation.png)

NGO feed
![NGO feed](docs/screenshots/ngo-feed.png)

What an NGO sees when another NGO claimed first
![Claim conflict](docs/screenshots/ngo-claim-conflict.png)

NGO pickups
![NGO pickups](docs/screenshots/ngo-pickups.png)

Test run from the first build (25 tests, including ten NGOs claiming the same post at once). Code0 tasks 3 and 5 later added three more.
![Tests passing](docs/screenshots/tests-passing.png)

## AI development experience (Code0)

I used the Code0 VS Code extension with Claude as the coding agent underneath it. It was most useful for tracing a feature across the frontend and backend and for explaining test failures. I checked its answers against the code before relying on them, and a few times it was wrong or overstated something. I also used Claude separately to help scaffold the first version of the app.

### Tasks where I used Code0

1. Understanding the claim flow
   - What I asked: how claiming a donation works, from the Claim button in `NgoFeed.jsx` to the database, and what stops two NGOs from getting the same post.
   - How it helped: it traced the request from the React handler through the API client, route and controller to the single `findOneAndUpdate` whose filter includes `status: 'available'`.
   - What I checked myself: I read `claimDonation` and confirmed the flow. Code0 said the `{ status, pickupEnd }` index speeds up the claim lookup. That's wrong: the claim filters by `_id`, so it uses the default `_id` index. The compound index is there for the NGO feed query in `listAvailable`.
   - Outcome: no code change.

   ![Code0 explaining the claim flow](docs/code0/task1.png)

2. Debugging the race condition
   - What I asked: I replaced the atomic update with `findById`, a status check and `save()`, with a 50 ms delay in between, ran the tests, and gave Code0 the four failures.
   - How it helped: it explained that the read and the write were now separate database calls, so all ten concurrent requests read "available" before any of them wrote. 8 of 10 NGOs got a 200 for the same post. It also explained the other three failures: the missing `populate`, the dropped `pickupEnd` check, and 404 and 409 collapsing into one branch.
   - What I checked myself: I matched each failure to the line that caused it. Code0 said a transaction was the only alternative to `findOneAndUpdate`. Mongoose's optimistic concurrency would also reject the stale `save()`. I kept `findOneAndUpdate` because it's one query with no retry logic.
   - Outcome: restored the original code and all 25 tests passed again.

   ![Code0 explaining the race condition](docs/code0/task2.png)
   ![Code0's summary of the four failures](docs/code0/task2-summary.png)

3. Writing role tests
   - What I asked: add tests where a donor tries to claim a donation and an NGO tries to cancel one, both expecting 403.
   - How it helped: it added two tests in the same style as the existing ones, one in the claiming section and one in the donor actions section.
   - What I checked myself: the suite passed with 27 tests. Then I removed `ngoOnly` from the claim route to make sure the donor test fails without it, and put it back.
   - Outcome: both tests are in `server/tests/donations.test.js`.

   ![Code0 adding the role tests](docs/code0/task3.png)

4. Reviewing the donation controller
   - What I asked: review `donationController.js` for edge cases, without changing any code.
   - How it helped: it listed six issues.
   - What I checked myself: I accepted that claimed posts never close if the NGO doesn't turn up and the donor never confirms, because the expiry job only touches open posts. I rejected its point that a donor could see an "open" post they can't cancel: the model's `toJSON` already reports an open post past its window as `expired`, and the dashboard only shows Cancel for open posts. I also left the generic "no longer available" message as it is, since an NGO doesn't need to know whether a post was cancelled or picked up.
   - Outcome: added the unclosed-claim issue to known limitations. Fixing it means deciding what counts as a no-show, since the NGO may have collected the food and the donor forgot to confirm.

   ![Code0 reviewing the controller](docs/code0/task4.png)

5. Testing the release rule after the pickup window
   - What I asked: add a test that an NGO can't release its claim once the pickup window has ended. It should get 409, and the donation should stay claimed by that NGO.
   - How it helped: it built the test by creating an already-claimed donation directly with `Donation.create`, with `pickupEnd` in the past, and explained where the 409 comes from in `releaseClaim`.
   - What I checked myself: I traced its explanation through `releaseClaim` and it was right. Then I removed the `pickupEnd` condition from the release filter. The new test failed because the release went through, while the other 27 still passed, so this test is the only one covering that rule. I restored the filter and all 28 passed.
   - Outcome: the test is in `server/tests/donations.test.js`.

   ![Code0 writing the release test](docs/code0/task5.png)
   ![The new test failing when the window check is removed](docs/code0/task5-check.png)

## Known limitations

- The JWT is kept in localStorage. An httpOnly cookie would be safer against XSS; I kept the header approach to keep the API simple to test.
- A post goes to one NGO as a whole. Splitting a large donation between several NGOs would need a separate claims collection.
- There is no map or distance sorting. The feed filters by city name.
- No real-time push. The NGO feed polls every 20 seconds and the donor dashboard every 30 seconds; WebSockets would make claims show up instantly.
- The expiry job runs inside the API process. With several API instances each would run it. That's harmless because the update only touches expired posts, but a separate worker would be cleaner.
- Food quality and safety can't be verified by the app. It relies on donors describing the food honestly.
- No email verification or password reset.
- A claimed post stays "claimed" after its window if the NGO doesn't turn up and the donor never confirms. The expiry job only closes open posts. A fix would mark such claims as no-shows a few hours after the window ends.
