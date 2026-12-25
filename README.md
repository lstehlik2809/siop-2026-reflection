# SIOP 2026 · Topic & Session Dashboard

Open `index.html` in a browser with `dashboard.css` and `dashboard.js` in the same folder. The dashboard reads its embedded Whova snapshot locally. No build, server or API is required.

The [conference reflection](https://blog-about-people-analytics.netlify.app/posts/2026-05-06-siop-2026-reflection/) asks what might be worth revisiting. Compare the 30 topics by typical adjusted interest and check the number of sessions behind each result. Use the map to explore similarity of topic names. Select one or more topics to inspect matching sessions and download the sorted results.

## Data and interpretation

- The snapshot covers 473 sessions on the three main days. A title can recur at different times. Topic tags overlap. One session contributes once per relevant topic and only once to filtered results.
- Agenda adds measure bookmarking activity. Counts do not establish attendance, unique audience size, quality or causal effects. The internal field `attendees` stores agenda adds.
- The existing model fits `ln(adds + 1) ~ day + start_time` with categorical effects. A session ratio is `exp(residual)`. A topic ratio is `exp(median(residual))` across its sessions. The fixed baseline is 1×. The ranking displays deviations from that baseline. Other measures use a zero baseline.
- Topic measures, MDS coordinates and fitted values are precomputed for the whole program. Filter changes apply to session results and CSV only. The mobile map offsets some numbered markers to prevent collisions. Its keyed list contains exact values.
- The CSV retains the six original fields in order. The last two headers now describe agenda adds and time-adjusted interest. Ratios are exported to three decimal places.
- If the snapshot changes, recheck chart domains, coverage counts, small-group notes and worked examples against the new data.
