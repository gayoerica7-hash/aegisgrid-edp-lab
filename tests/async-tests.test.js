
import test from "node:test";
import assert from "node:assert/strict";
import { TelemetryBroker } from "../src/server/TelemetryBroker.js";

test("forwardTelemetry sends a POST request with JSON data", async () => {
  const originalFetch = globalThis.fetch;
  let capturedOptions;

  globalThis.fetch = async (url, options) => {
    capturedOptions = options;

    assert.equal(url, "https://example.test/telemetry");

    return {
      ok: true,
      status: 200,
      json: async () => ({ accepted: true })
    };
  };

  try {
    const broker = new TelemetryBroker({ onError: () => {} });

    const packet = {
      sensorId: "S-10",
      reading: 85,
      unit: "kPa"
    };

    const result = await broker.forwardTelemetry(
      "https://example.test/telemetry",
      packet
    );

    assert.equal(capturedOptions.method, "POST");
    assert.equal(
      capturedOptions.headers["Content-Type"],
      "application/json"
    );
    assert.deepEqual(JSON.parse(capturedOptions.body), packet);
    assert.deepEqual(result, { accepted: true });

    broker.shutdown();
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("forwardTelemetry reports a network failure", async () => {
  const originalFetch = globalThis.fetch;
  let reportedError;

  globalThis.fetch = async () => {
    throw new Error("Network unavailable");
  };

  try {
    const broker = new TelemetryBroker({
      onError: error => {
        reportedError = error;
      }
    });

    await assert.rejects(
      broker.forwardTelemetry(
        "https://example.test/telemetry",
        { sensorId: "S-11", reading: 30, unit: "C" }
      ),
      /Network unavailable/
    );

    assert.match(reportedError.message, /Network unavailable/);

    broker.shutdown();
  } finally {
    globalThis.fetch = originalFetch;
  }
});
