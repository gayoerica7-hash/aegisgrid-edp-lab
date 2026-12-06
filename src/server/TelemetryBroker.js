
import { EventEmitter } from "node:events";

export const TELEMETRY_EVENTS = {
  NORMAL: "telemetry:normal",
  CRITICAL: "telemetry:critical",
  ERROR: "telemetry:error"
};

export class TelemetryBroker extends EventEmitter {
  constructor(options = {}) {
    super();

    this.isRunning = true;
    this.onError =
      typeof options.onError === "function"
        ? options.onError
        : () => {};

    this.criticalThreshold = 80;
  }

  validatePacket(packet) {
    if (
      !packet ||
      typeof packet !== "object" ||
      Array.isArray(packet) ||
      typeof packet.sensorId !== "string" ||
      packet.sensorId.trim() === "" ||
      typeof packet.reading !== "number" ||
      !Number.isFinite(packet.reading) ||
      typeof packet.unit !== "string" ||
      packet.unit.trim() === ""
    ) {
      throw new TypeError("Invalid telemetry packet");
    }

    return true;
  }

  // Accept and process an incoming telemetry packet.
  ingestPacket(packet) {
    if (!this.isRunning) {
      throw new Error("Telemetry broker is shut down");
    }

    try {
      this.validatePacket(packet);

      const telemetry = {
        sensorId: packet.sensorId,
        reading: packet.reading,
        unit: packet.unit,
        timestamp: new Date().toISOString()
      };

      if (telemetry.reading >= this.criticalThreshold) {
        this.emit(TELEMETRY_EVENTS.CRITICAL, telemetry);
      } else {
        this.emit(TELEMETRY_EVENTS.NORMAL, telemetry);
      }

      return true;
    } catch (error) {
      this.onError(error);

      this.emit(TELEMETRY_EVENTS.ERROR, {
        message: error.message,
        error,
        packet
      });

      return false;
    }
  }

  // Backward-compatible method for processing packets.
  processPacket(packet) {
    if (!this.isRunning) {
      throw new Error("Telemetry broker is shut down");
    }

    const accepted = this.ingestPacket(packet);

    if (!accepted) {
      return null;
    }

    return {
      sensorId: packet.sensorId,
      reading: packet.reading,
      unit: packet.unit,
      timestamp: undefined
    };
  }

  // Forward telemetry to an external HTTP endpoint.
  async forwardTelemetry(url, packet) {
    if (!this.isRunning) {
      throw new Error("Telemetry broker is shut down");
    }

    try {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json"
        },
        body: JSON.stringify(packet)
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      this.onError(error);
      throw error;
    }
  }

  // Remove listeners and stop the broker.
  shutdown() {
    this.isRunning = false;
    this.removeAllListeners();
  }
}
