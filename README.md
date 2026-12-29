# SpaceLeet

1. Open `chrome://extensions` in Chrome and enable Developer mode.
2. Click **Load unpacked** and select the **extension** folder in this project.
3. Pin SpaceLeet from the Extensions menu. Sign in to LeetCode and refresh any open LeetCode tabs.

Click **↻ Reviews** on the right side of LeetCode or open the toolbar popup from any tab. Start with the first problem under **Practice now**. Click a title to practice or expand its date line to see solve history. **Other problems** holds the rest of your library.

## Daily practice

Each local day has up to two review slots. Unfinished picks carry over, even after a long break. Completing a pick keeps its slot filled until tomorrow. If fewer than two problems are ready, the session is shorter. New solves outside the session still count toward their own schedules.

The latest solve determines the interval. Normal reviews start at 1, 3, 7, 14, then 30 days, counting distinct solve dates. Hard reviews take one third as long, rounded up and capped at 3 days. Easy doubles the normal interval. A failed submission before a same-day acceptance in the recent feed automatically marks that solve Hard. Otherwise it defaults to Normal. Change **Last solve** to override the estimate for that solve. Today's picks stay fixed.

Available slots go to the highest scores. The score is days overdue divided by the review interval, plus two for Hard. This prioritizes struggles while letting waiting problems rise over time. An eligibility date is the earliest a problem can be selected.

## Tracking and privacy

On LeetCode, the extension checks the signed-in username and requests up to 20 recent accepted submissions and 20 recent attempts from LeetCode. It checks when a page opens, when returning to a tab, when opening the floating panel, after submission checks, and every minute on a visible problem page. The toolbar popup reads saved data. Open LeetCode to refresh it.

Older submissions outside that window cannot be imported. Solves can be missed if more than 20 submissions occur between syncs. Recorded dates stay in this Chrome profile, grouped by LeetCode username, until extension data is cleared or the extension is removed. Anyone sharing the browser profile may see saved history. No solution code or credentials are stored. Changes to LeetCode's GraphQL API could interrupt tracking.

## Browser test

With Node 22 and Playwright installed, run `npx playwright install chromium` and `node test.cjs` from the project root. The test loads the unpacked extension in an isolated Chromium profile with simulated LeetCode responses.
