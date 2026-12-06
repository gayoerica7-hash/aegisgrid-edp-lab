import { EventEmitter } from "node:events";

/**
 * Server-side event broker for incoming sensor telemetry.
 * @extends EventEmitter
 */
export class TelemetryBroker extends EventEmitter {
  /**
   * @param {{criticalThreshold?: number, onError?: (error: Error) => void}} options
   */
  constructor({ criticalThreshold = 80, onError = (error) => {
    console.error("[TelemetryBroker]", error.message);
  }} = {}) {
    super();
    this.criticalThreshold = criticalThreshold;
    this._fallbackErrorHandler = onError;
    // EventEmitter treats an unhandled 'error' event specially; this safe
    // listener ensures malformed packets do not terminate the process.
    this.on("error", this._fallbackErrorHandler);
  }

  /**
   * Validate a sensor packet and emit the appropriate telemetry topic.
   * @param {{sensorId: string, reading: number, unit: string}} packet
   * @returns {boolean} True when accepted.
   */
  ingestPacket(packet) {
    const valid = packet &&
      typeof packet.sensorId === "string" && packet.sensorId.trim() &&
      typeof packet.reading === "number" && Number.isFinite(packet.reading) &&
      typeof packet.unit === "string" && packet.unit.trim();

    if (!valid) {
      this.emit("error", new TypeError(
        "Invalid telemetry packet: sensorId, finite numeric reading, and unit are required"
      ));
      return false;
    }

    const payload = {
      sensorId: packet.sensorId,
      reading: packet.reading,
      unit: packet.unit,
      timestamp: new Date().toISOString()
    };
    if (packet.reading >= this.criticalThreshold) {
      this.emit("telemetry:critical", payload);
    } else {
      this.emit("telemetry:normal", payload);
    }
    return true;
  }

  /**
   * Forward telemetry to a remote endpoint.
   * @param {string} url
   * @param {object} packet
   * @returns {Promise<object>} Parsed response body.
   */
  async forwardTelemetry(url, packet) {
    const response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(packet)
    });
    if (!response.ok) {
      throw new Error(`Telemetry forwarding failed with HTTP ${response.status}`);
    }
    return response.json();
  }

  /** Remove active subscriptions during worker shutdown. */
  shutdown() {
    this.removeAllListeners();
  }
}
