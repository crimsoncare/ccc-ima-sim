# ccc-ima-sim

Simulates an evening session of the Crimson Care Collaborative IMA clinic and
mines the simulated visits to show where patients wait and what changes with
a different number of clinical teams.

Try it out [here](https://crimsoncare.github.io/ccc-ima-sim)

## Development

```bash
pnpm install
pnpm dev        # local dev server
pnpm test       # unit tests
pnpm run build  # typecheck + production build
```

- **Dashboard**: the staffing question, answered from 10,000 simulated sessions per scenario.
- **Analysis**: process explorer (graph, variants, throughput times, activity coverage) with click-to-filter.
- **Simulation**: edit parameters, import/export JSON, inspect single sessions.

All results come from the model and its assumed duration distributions
(`example.json`); they are not clinic records. The original ES5 version is
kept in `legacy/`.

Contact:
 - Chi Feng (chifeng@mit.edu)
 - Jingzhi An (jzan@mit.edu)
 
Presentations:
 - [Slides from SSRFC 2017](/doc/20170204-SSFRC-presentation.pdf) [pdf]

### Screenshot
![Process explorer with the animation paused mid-evening: dots are patients on the move, dark badges count who is at each step](/doc/screenshot.png?raw=true)
