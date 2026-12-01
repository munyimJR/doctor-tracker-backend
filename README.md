# Doctor Tracker — API

## Description

Doctor Tracker is a secure administrative web application for medical practices, where
an administrator manages doctors and their patients, finds any record with search,
filters and pagination, and follows the growth of the practice on a dashboard. This
repository is its REST API, built with Node.js, Express, TypeScript and MongoDB. It
authenticates users, validates every request and does all filtering, pagination and
aggregation inside the database. The web client lives in
[doctor-tracker-frontend](https://github.com/munyimJR/doctor-tracker-frontend).

## Live demo

- API: <https://doctor-tracker-backend-udpl.onrender.com/api/v1/health>
- Website that uses it: <https://doctor-tracker-frontend-sand.vercel.app>

Every endpoint except health, sign-in and sign-out needs an administrator session, so
open the website to see the data. The API runs on a free plan that sleeps when idle,
so the first request after a pause can take about a minute.

## Tech stack

| Area                  | Choice                                                   |
| --------------------- | -------------------------------------------------------- |
| Runtime and framework | Node.js 22, Express 5, TypeScript                        |
| Database              | MongoDB with Mongoose 9                                  |
| Validation            | Zod                                                      |
| Security              | JWT in an httpOnly cookie, bcrypt, Helmet, rate limiting |
| Tests                 | Vitest and Supertest against a real MongoDB              |

## Setup guide

You need Node.js 22.13 or newer and MongoDB 6 or newer (local or Atlas).

1. Clone the repository and install the packages.

   ```bash
   git clone https://github.com/munyimJR/doctor-tracker-backend.git
   cd doctor-tracker-backend
   npm install
   ```

2. Create your environment file, then set `JWT_SECRET` and `ADMIN_PASSWORD` in it.
   Every variable is explained in [.env.example](.env.example).

   ```bash
   cp .env.example .env
   ```

3. Create the indexes, the administrator and the sample data.

   ```bash
   npm run seed
   ```

4. Start the API on <http://localhost:5000>.

   ```bash
   npm run dev
   ```

5. Start the web client with `API_URL=http://localhost:5000` and sign in with the
   `ADMIN_EMAIL` and `ADMIN_PASSWORD` you set.

### Scripts

| Command                              | Purpose                                             |
| ------------------------------------ | --------------------------------------------------- |
| `npm run dev`                        | Development server that restarts on changes         |
| `npm run build` / `npm start`        | Compile and run for production                      |
| `npm run seed`                       | Indexes, administrator and sample data              |
| `npm run seed -- --reset`            | Replace all doctors and patients with sample data   |
| `npm run db:explain`                 | Show which index each main query uses               |
| `npm test`                           | API tests, using the database `doctor_tracker_test` |
| `npm run lint` / `npm run typecheck` | Code checks                                         |

## System architecture

```mermaid
flowchart LR
  B[Browser] --> N[Next.js]
  N -->|"/api/* rewrite"| M

  subgraph API[Express API]
    M[Middleware: headers, JSON limit, origin check, session] --> R[Routes]
    R --> C[Controllers: validate input]
    C --> S[Services: business rules]
    S --> Q[Mongoose models and queries]
  end

  Q --> D[(MongoDB)]
```

A request passes through shared middleware, then its route. The controller validates
input with Zod, the service applies the rules, and the model or query builder talks to
MongoDB. Errors from any layer reach one handler, which answers in a single format.

```text
src/
├── config/      Environment checks and medical constants
├── db/          Connection
├── lib/         Errors, validation, dates, search, pagination
├── middleware/  Authentication, rate limit, origin check, errors
├── modules/     auth, doctors, patients, dashboard, options, counters
│                (routes, controller, schema, service, model)
├── scripts/     Seed and query-plan report
├── app.ts       Express application
└── server.ts    Startup and shutdown
tests/           API and date tests
```

## API

Base path `/api/v1`. All endpoints except health, login and logout require an
administrator session.

| Method        | Path                    | Purpose                                |
| ------------- | ----------------------- | -------------------------------------- |
| GET           | `/health`               | Service and database status            |
| POST          | `/auth/login`           | Sign in, sets the session cookie       |
| POST          | `/auth/logout`          | Sign out                               |
| GET           | `/auth/me`              | Current user                           |
| GET, POST     | `/doctors`              | List or create                         |
| GET           | `/doctors/options`      | Names for dropdowns                    |
| GET           | `/doctors/:id`          | One doctor                             |
| GET, POST     | `/doctors/:id/patients` | A doctor's patients                    |
| GET           | `/patients`             | List                                   |
| PATCH, DELETE | `/patients/:id`         | Edit, reassign or delete               |
| GET           | `/dashboard/stats`      | Analytics                              |
| GET           | `/meta/options`         | Specializations, hospitals, conditions |

Lists accept `page`, `limit` (up to 100), `search`, `from` and `to`. Doctors also
filter by `specialization` and `hospital`; patients by `condition`, `status` and
`doctorId`. The dashboard accepts `from`, `to` and `interval` (`day`, `week`,
`month`). Search matches the beginning of any word in a name, email or record code.

Lists can be ordered with `sort` and `order` (`asc` or `desc`, from A to Z when left
out). Doctors sort by `name`, `specialization`, `hospital` or `createdAt`; patients by
`name`, `age`, `condition`, `status` or `createdAt`. Any other column is refused with a
`400`. Without `sort`, the newest records come first. Every sortable column has an
index that ends in `_id`, so equal values keep a steady order between pages.

```jsonc
// Success
{ "data": [], "meta": { "page": 1, "limit": 10, "total": 48, "totalPages": 5 } }
// Failure
{ "error": { "code": "VALIDATION_ERROR", "message": "…", "details": [] } }
```

## Query optimization

Indexes follow the queries: the equality filter first, then the sort, which also
serves the date range. This is the output of `npm run db:explain` on the sample data
(48 doctors, 1,248 patients), measured on 2 December 2026.

| Query                          | Index                            | Keys read | Records read |  Returned |
| ------------------------------ | -------------------------------- | --------: | -----------: | --------: |
| Doctors, first page            | `createdAt, _id`                 |        10 |           10 |        10 |
| Doctors by specialization      | `specialization, createdAt, _id` |        10 |           10 |        10 |
| Doctor search                  | `searchTokens`                   |         4 |            3 |         3 |
| Doctors sorted by name         | `name, _id`                      |        10 |           10 |        10 |
| Patients, first page           | `createdAt, _id`                 |        10 |           10 |        10 |
| Patients by status             | `status, createdAt, _id`         |        10 |           10 |        10 |
| Patients by condition and date | `condition, createdAt, _id`      |        10 |           10 |        10 |
| One doctor's patients          | `doctor, createdAt, _id`         |         7 |            7 |         7 |
| Patient search                 | `searchTokens`                   |        62 |           61 |        10 |
| Patients sorted by age         | `age, _id`                       |        10 |           10 |        10 |
| Patient counts for a page      | `doctor, createdAt, _id`         |        87 |        **0** |        10 |
| Dashboard, patients per day    | `createdAt, _id`                 |       261 |        **0** |        29 |
| Dashboard, top doctors         | `doctor, createdAt, _id`         |     1,248 |        **0** | 48 groups |
| Dashboard, patients by age     | `createdAt, doctor, age`         |       261 |        **0** |  4 groups |
| Dashboard, patients by field   | `createdAt, doctor, age`         |       261 |        **0** | 48 groups |

None scans the whole collection. "0 records read" means the index alone answered.
The script also prints a `memorySort` column. It is "no" for every list and sorted
list above. A search is the one exception: it reads every match before sorting them,
so very common prefixes cost more.

## Technical decisions

### 1. Indexed word search instead of "contains" matching

A case-insensitive "contains" pattern such as `/rahman/i` cannot use an index
efficiently, so every search would grow slower with the data. MongoDB's text index
matches whole words only, so typing "rah" would find nothing.

Each record therefore stores its lower-case words in `searchTokens` (name parts,
email and code), and a query anchors every typed word to the start of a token:
`/^rah/`. MongoDB turns that into a small index range. Surnames work, word order does
not matter, and user input is escaped, so it is never run as a pattern.

**Trade-off:** letters from the middle of a word do not match, and the tokens take a
little extra space. For typo tolerance or ranking, Atlas Search would be the next step.

### 2. Calculating counts instead of storing them

Patient counts and dashboard figures could be saved on each doctor and updated on
every change. That makes reads cheap, but several writes must then stay consistent,
which needs transactions, and one missed update leaves wrong numbers.

The API calculates them with aggregation pipelines. A list page needs one grouped
query for its ten doctors rather than one per row, and the counting is answered from
the index. Dashboard queries run in parallel instead of in one `$facet`, whose inner
stages cannot use indexes.

**Trade-off:** "top doctors" reads one index key per patient. At hundreds of thousands
of patients, a stored counter or a cached dashboard result would be worth its cost.

## Security

- Passwords are hashed with bcrypt. Unknown emails and wrong passwords look the same.
- The session is a signed JWT in an `HttpOnly`, `SameSite=Lax` cookie, `Secure` in
  production. Protected routes check both the session and the role.
- Changes from unknown origins are refused, and repeated failed sign-ins are limited.
- Zod accepts only expected fields and types, which blocks query-operator injection.
- Security headers, a 10 kB body limit, no caching of responses, and errors that never
  expose internal details.

**Known limits:** sign-out removes the cookie, but a copied token stays valid until it
expires (`SESSION_HOURS`). Revoking it would need a server-side session list. The
sign-in limit is kept in each server's memory.

## Scalability

- The API keeps no session in memory, so more instances can run behind a load
  balancer. The sign-in limiter would then move to a shared store such as Redis.
- Pagination uses skip and limit, which suits page numbers. Very deep pages would
  benefit from cursor pagination on `createdAt, _id`, which the indexes support.
- The doctor dropdown loads every doctor; thousands would call for a searchable picker.
- Reports could be cached for a short time or read from a secondary replica.

## Deployment (Render and MongoDB Atlas)

1. Create a free Atlas cluster and a database user, allow Render to connect, and copy
   the connection string with the database name `doctor_tracker`.
2. In Render, create a Blueprint from this repository ([render.yaml](render.yaml)), or
   a web service with the same commands. Set `MONGODB_URI` and `APP_ORIGINS` (the web
   app's address, without a trailing slash).
3. Seed the live database once from your computer, with `MONGODB_URI`,
   `ADMIN_EMAIL` and `ADMIN_PASSWORD` set to the live values. This also builds the
   indexes, which production does not build on startup. After an update that adds
   indexes, run the seed command again, or set `AUTO_INDEX=true` once, restart the
   service, and remove the setting.
4. Set `API_URL` in the web app to the Render address and deploy it.

A free Render service sleeps when idle, so its first request afterwards is slow.

## Screenshots

This repository has no user interface. Screens are shown in the
[frontend repository](https://github.com/munyimJR/doctor-tracker-frontend).
