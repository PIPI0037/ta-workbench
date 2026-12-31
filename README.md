# TA Workbench

I built TA Workbench to coordinate teaching across courses. When a workshop moves, I need to see the revised session, the materials still missing and the person I’m waiting to hear from. The workbench keeps those records linked and brings the next seven days into one view.

**[Download the offline application](https://github.com/PIPI0037/ta-workbench/raw/refs/heads/main/TA-Workbench.html)** · [Browse the source](./src) · [See the browser tests](./e2e)

Open the downloaded HTML file in Chrome. The full application runs locally without an account, installation or server. The interface is primarily in Chinese. **New workspaces start empty.** The screenshots show a fictional drawing course created in an isolated browser test.

![Weekly dashboard with dated tasks and classes in a single timeline](./docs/dashboard.jpg)

## Set up your first teaching week

1. Open **设置** (Settings) → **新建学期** (New semester). Enter a name and dates, select **设为当前学期** (Set as current) and save. You can add teaching staff here too.
2. Open **课程** (Courses) → **新建课程** (New course). Enter the course code and name. Open the saved course to assign staff and roles.
3. In **日程** (Schedule), select a day to add a class or workshop. Switch between week, month and list views to check dates and times.
4. Use **任务** (Tasks) to record a deadline and next action. Add a progress entry when you send a request. Set the status to **Waiting** and record who owes a reply.
5. Under **资源** (Resources), link materials to a course, session or task. Mark missing items for follow-up. Return to **工作台** (Dashboard) to review the week.

![Weekly calendar with four fictional teaching sessions and course filters](./docs/calendar.jpg)

## Why a task can be due and waiting

Suppose a field trip brief is due this Friday and the lecturer still needs to approve it. The dashboard counts it once under **Due This Week**. Its saved status remains **Waiting**, so the status view still finds it alongside other outstanding replies. If Friday passes, the priority changes to **Overdue** without rewriting the task or its history.

I designed the workflow and built the application with AI coding assistance. The [dashboard selectors](./src/lib/dashboard.ts) compute urgency and status separately from the same records. The [unit tests](./src/lib/dashboard.test.ts) document the ordering rules.

## Architecture and data

- [React and TypeScript](./src/App.tsx) provide the dashboard, forms, calendar and detail pages. [The entry point](./src/main.tsx) uses hash navigation for the offline file and browser routes on a web server.
- [Dexie and IndexedDB](./src/db.ts) store eight related tables in the browser. The public build uses its own database, `ta-workbench-public-v1`. It ships without institutional records or automatic imports. Calendar dates use Hong Kong time.
- [Zod schemas](./src/schemas.ts) validate records. [Backup and restore](./src/lib/backup.ts) checks relationships and replaces data in a transaction. The settings screen previews record counts and initiates a download of the current data before a confirmed restore.
- [Six CSV exports](./src/lib/csv.ts) cover semesters, courses, sessions, tasks, progress updates and resources. Resource URLs marked sensitive are redacted in CSV. Full JSON backups include all fields.

**Keep your backups private.** Data stays in the current browser profile. There is no cloud sync. Export a JSON backup in **设置** before moving the file, changing browsers or clearing site data. Confirm that the download completed before replacing records.

## Run from source

Tested with Node.js 22.22 and npm. From the repository root, run

```sh
npm ci
npm run dev
```

To check the code, rebuild the standalone file and exercise both versions in Chromium, run

```sh
npm run lint
npm test
npm run offline
npx playwright install chromium
npm run e2e
```

The [offline build script](./offline.mjs) packages the Vite bundle, styles and third-party notices into `TA-Workbench.html`. The [screenshot test](./e2e/preview.spec.ts) creates fictional records only in its temporary browser profile.
