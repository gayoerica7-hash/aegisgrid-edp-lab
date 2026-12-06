# AegisGrid – Decoupled Incident Telemetry & Alert System

IT 307 / 307L – Event-Driven Programming, Module IV Capstone Lab.

## Architecture

```text
Sensor packet
    |
    v
TelemetryBroker (Node.js EventEmitter)
    |-- telemetry:normal
    |-- telemetry:critical
    `-- error (safe fallback handler)

Browser form
    |
    v
AlertStateModel (EventTarget)
    |-- alert:triggered
    `-- alert:resolved
            |
            v
      IncidentWidget
      (textContent, ARIA live region,
       cached listeners, destroy())
```

## Event topic contract

| Layer | Event | Detail / payload |
|---|---|---|
| Client | `alert:triggered` | `{ incidentId, severity, message, timestamp }` |
| Client | `alert:resolved` | `{ incidentId, timestamp }` |
| Server | `telemetry:critical` | `{ sensorId, reading, unit, timestamp }` |
| Server | `telemetry:normal` | `{ sensorId, reading, unit, timestamp }` |
| Server | `error` | Descriptive `TypeError` for invalid packets |

The default critical telemetry threshold is `80` (configurable in the broker constructor).

## Requirements

- Node.js 20 or newer
- npm
- Git

## Setup and run tests

```bash
npm install
npm test
```

Open `src/client/index.html` in a local static web server (for example, VS Code Live Server) to try the dashboard. The client uses native ES modules.

## Implementation notes

- `AlertStateModel` extends `EventTarget` and has no DOM/view dependency.
- `TelemetryBroker` extends `EventEmitter`, validates `sensorId`, `reading`, and `unit`, and has an explicit safe `error` listener.
- `IncidentWidget` caches bound model listeners and removes them in `destroy()`.
- Dismiss listeners use `{ once: true }`.
- Dynamic user/sensor values are written through `textContent`; no `innerHTML` is used.
- Critical alerts use `role="alert"`; resolved notices use `role="status"`.
- Tests use Node's built-in `node:test` and `node:assert/strict`; no third-party test framework is used.
- Network behavior is simulated by replacing `globalThis.fetch` during tests.

## Git workflow

Use short-lived branches such as `feat/custom-events`, `feat/telemetry-broker`, and `feat/async-tests`. Open pull requests into `main`, review, and merge them. Protect `main` in GitHub repository settings.
