# AmpFair Devpost Submission & Demo Guide

## Project Story

### 1. Problem
Shared EV charging facilities—apartments, university campuses, and workplace parking decks—must allocate limited chargers and a shared electrical grid capacity (after accounting for building base load) across vehicles with different arrival times, departure deadlines, battery sizes, charge targets, and priorities. A naive First-In-First-Out (FIFO) scheduler ignores departure deadlines and time-of-use tariffs, leaving urgent vehicles undercharged while long-stay vehicles occupy chargers unnecessarily.

### 2. Inspiration
As EV adoption scales in multi-unit housing and workplaces, upgrading site transformers is slow and expensive. Smarter deterministic scheduling can extract significantly higher deadline satisfaction and fairness from existing electrical infrastructure—with transparent explanations that facility managers and drivers can trust.

### 3. Solution
**AmpFair** is a deterministic, deadline-aware, fairness-conscious, and grid-constrained EV charging simulation and planning prototype. It compares AmpFair side-by-side against a genuine FIFO baseline on identical inputs, enforces every physical and grid constraint, and generates per-vehicle causal explanations for every allocation and unmet-demand bottleneck.

### 4. Technical Implementation
- **Pure TypeScript Engine (`src/engine/`)**: Zero UI dependencies, 96 x 15-minute slots (`00:00–24:00`), strict TypeScript, bit-for-bit deterministic.
- **Interactive Dashboard**: React 19, Vite 6, Tailwind CSS v4, Recharts (lazy-loaded), LocalStorage persistence, CSV & Markdown exports, and grid/charger sensitivity sweeps.

### 5. Scheduling Methodology
Two-stage deterministic heuristic at each 15-minute slot:
1. **Opportunity-Aware Laxity**: Computes `feasibleSlotsRemaining - slotsNeeded`, counting only future slots with positive grid headroom (`gridLimit - baseLoad > 0`).
2. **Composite Priority & Safe Tariff Deferral**: Scores vehicles by deadline urgency (`40`), fairness deficit (`32`), log-scaled anti-starvation wait time (`18`), and priority tier (`14`), while deferring slack-heavy vehicles (`laxity >= 4` and `cheapFeasibleFutureSlots >= slotsNeeded + 2`) out of high-tariff slots.

### 6. Testing & Verification
- **18 Tests across 5 Suites**: Engine unit tests, 8-invariant property checks, 18-scenario adversarial benchmark suite, 120-seed randomized property tests with an independent verifier (`verifyHelper.ts`), performance benchmarks (`10` to `250` EVs in `1.41–13.84 ms`), and React Testing Library UI workflow tests.

### 7. Limitations
- Simulation & planning prototype (not a certified real-time OCPP/grid controller); 24-hour non-wrapping horizon; 15-minute discrete slots; constant-power charging without CC-CV battery taper.

### 8. Future Improvements
- Multi-day overnight wrap-around horizons, stochastic arrival/base-load uncertainty, CC-CV taper modeling, and OCPP 2.0.1 smart charging profile export.

---

## Reproducible Visual Demo Walkthrough
1. **Load `University Campus` preset** in the header dropdown (`6 x 11 kW` chargers, `145 kW` grid limit, `12 EVs`, midday campus base load peak).
2. **Observe `Strategy Comparison`** (FIFO vs. AmpFair):
   - Toggle between **AmpFair** and **FIFO Baseline** in the header to watch the **24-Hour Charging Timeline** shift urgent short-stay vehicles (`Student — Leaf`, `Visiting — Ioniq 6`, `Student — Mini SE`) ahead of all-day parkers, raising Jain's Fairness Index (`0.938` vs. lower FIFO fairness under contention).
3. **Inspect `Vehicle-Level Details & Causal Explanations`**:
   - Click any vehicle row in the timeline to view its exact charging sessions, SoC progression, start-time rationale, and bottleneck (`grid`, `charger`, `window`, or `none`).
4. **Run `Infrastructure Sensitivity Analysis`**:
   - Toggle between `Grid Limit (kW)` and `Charger Count` to see how deadline satisfaction scales as infrastructure expands.
5. **Export Results**:
   - Click **Export CSV** or **Summary** to download the full schedule or Markdown comparison report.
