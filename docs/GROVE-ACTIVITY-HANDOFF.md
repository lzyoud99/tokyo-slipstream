# Grove activities: combined version

This joins Claude's activity slice (v110.57, `7343e96`) with Codex's activity systems (`fa48e7e`). It was released to the branch as v110.58. The pay has not been balanced.

## Who does what

- **Course, gates, tiers, penalties, medals and best times:** `grove-activities.mjs`, `grove-activities.json` and `grove-activities-page.mjs`. These come from Claude's slice. They never pay the player. Each run event goes to `ctx.onPrecision`.
- **The activity in progress, pay and saved results:** `grove-activity-records.mjs`. This comes from Codex's branch. Only one activity can be in progress at a time.
- **The loaner, close passes, cash and returning to the office:** `playcanvas-grove-drive.mjs` (`beginPrecision`, `precisionEvent`, `finishPrecision`, `stepActivity`).

Codex's pilot course (`grove-precision-route.json`) and its gate checks are replaced by the finished course.

## Rules

- The **Precision · borrow a Civic** button works on foot at the Garage Office. The Civic starts stopped in the start box, so the countdown starts by itself. It goes back when the attempt ends, or after 180 s.
- The borrowed Civic cannot enter Master. If Master was selected, that attempt runs as Rookie.
- Runs in your own car also pay, starting when the countdown ends. Stolen cars can practise but earn nothing.
- A run with a missed gate earns nothing. Other penalties add to the score, which sets the time part of the pay. Contacts also lower the clean-driving pay.
- Pay uses the pilot's amounts, multiplied by the course's reference time (Rookie silver) over the pilot's 95 s. Each tier's own silver time is its par. Harder tiers have no bonus yet.

## Still to balance

Compare net pay per minute with the Chop Shop, including failed attempts, restarts and repairs, and measure the time to reach the garage and first car ($3,000 in Codex's notes). Then decide whether Pro and Master should pay more.
