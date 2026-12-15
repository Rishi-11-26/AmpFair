# Known Limitations & Simulation Assumptions

1. **Planning & Simulation Prototype**: AmpFair is a deterministic simulation and planning tool, not a certified real-time OCPP/OCPI or hardware grid controller.
2. **24-Hour Non-Wrapping Horizon**: Vehicle windows must satisfy `00:00 <= arrival < departure <= 24:00` within a single 24-hour operational cycle. Overnight multi-day wrap-around (e.g., `22:00` to `08:00` next day) is represented by splitting or shifting into the 24-hour cycle.
3. **15-Minute Discrete Slots**: Arrivals, departures, and power levels are quantized to 15-minute intervals. Sub-15-minute transients are not modeled.
4. **Constant-Power Charging Approximation**: Models charging power up to `min(vehicleMaxKw, chargerMaxKw)` without battery taper curves (CC-CV) above ~80% SoC or thermal derating.
5. **Deterministic Known Arrivals**: Both FIFO and AmpFair operate over known scenario inputs; stochastic real-time arrival uncertainty and forecast errors in building base load are not modeled.
6. **Tariff Deferral Trade-Off**: Deferring slack-heavy vehicles during high-tariff slots lowers cost, but if an unexpected late surge occurs, deferred vehicles may face tighter competition later in their window.
