import { TelemetryBroker } from "./TelemetryBroker.js";

/** Example ingestion worker runner with explicit event subscriptions. */
const broker = new TelemetryBroker({
  criticalThreshold: 80,
  onError: (error) => console.error("Rejected sensor packet:", error.message)
});

broker.on("telemetry:critical", packet => {
  console.log("CRITICAL TELEMETRY:", packet);
});
broker.on("telemetry:normal", packet => {
  console.log("Normal telemetry:", packet);
});

broker.ingestPacket({ sensorId: "PUMP-01", reading: 92, unit: "kPa" });
broker.ingestPacket({ sensorId: "TANK-02", reading: 42, unit: "cm" });
broker.ingestPacket({ sensorId: "", reading: "invalid", unit: "" });

process.on("SIGINT", () => {
  broker.shutdown();
  process.exit(0);
});
