import test from "node:test";
import assert from "node:assert/strict";
import { TelemetryBroker } from "../src/server/TelemetryBroker.js";

test("valid critical telemetry emits telemetry:critical", () => {
  const broker = new TelemetryBroker({ onError: () => {} });
  let received;
  broker.on("telemetry:critical", packet => { received = packet; });
  assert.equal(broker.ingestPacket({ sensorId: "S-01", reading: 95, unit: "kPa" }), true);
  assert.equal(received.sensorId, "S-01");
  assert.equal(received.reading, 95);
  assert.ok(received.timestamp);
  broker.shutdown();
});

test("valid normal telemetry emits telemetry:normal", () => {
  const broker = new TelemetryBroker({ onError: () => {} });
  let received;
  broker.on("telemetry:normal", packet => { received = packet; });
  assert.equal(broker.ingestPacket({ sensorId: "S-02", reading: 42, unit: "kPa" }), true);
  assert.equal(received.reading, 42);
  broker.shutdown();
});

test("invalid telemetry emits a descriptive TypeError without crashing", () => {
  let reported;
  const broker = new TelemetryBroker({ onError: error => { reported = error; } });
  assert.equal(broker.ingestPacket({ sensorId: "", reading: "bad", unit: "" }), false);
  assert.ok(reported instanceof TypeError);
  assert.match(reported.message, /Invalid telemetry packet/);
  broker.shutdown();
});

test("forwardTelemetry forwards a successful HTTP 200 response", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    assert.equal(url, "https://example.test/telemetry");
    assert.equal(options.method, "POST");
    return { ok: true, status: 200, json: async () => ({ accepted: true }) };
  };
  try {
    const broker = new TelemetryBroker({ onError: () => {} });
    const result = await broker.forwardTelemetry("https://example.test/telemetry", {
      sensorId: "S-03", reading: 20, unit: "C"
    });
    assert.deepEqual(result, { accepted: true });
    broker.shutdown();
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("forwardTelemetry rejects an HTTP 500 response", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => ({
    ok: false, status: 500, json: async () => ({})
  });
  try {
    const broker = new TelemetryBroker({ onError: () => {} });
    await assert.rejects(
      broker.forwardTelemetry("https://example.test/telemetry", {}),
      /HTTP 500/
    );
    broker.shutdown();
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("shutdown removes broker listeners", () => {
  const broker = new TelemetryBroker({ onError: () => {} });
  broker.on("telemetry:normal", () => {});
  broker.shutdown();
  assert.equal(broker.listenerCount("telemetry:normal"), 0);
  assert.equal(broker.listenerCount("error"), 0);
});
