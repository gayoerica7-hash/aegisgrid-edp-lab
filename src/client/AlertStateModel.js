/**
 * Event names shared by the client alert model and its subscribers.
 * @type {{ALERT_TRIGGERED: string, ALERT_RESOLVED: string}}
 */
export const EVENTS = Object.freeze({
  ALERT_TRIGGERED: "alert:triggered",
  ALERT_RESOLVED: "alert:resolved"
});

/**
 * DOM-independent alert state model.
 * @extends EventTarget
 */
export class AlertStateModel extends EventTarget {
  constructor() {
    super();
    /** @type {Map<string, {incidentId: string, severity: string, message: string, timestamp: string}>} */
    this.alerts = new Map();
  }

  /**
   * Store an alert and synchronously publish its event.
   * @param {string} incidentId
   * @param {"normal"|"warning"|"critical"} severity
   * @param {string} message
   * @returns {boolean} False when a listener cancels the event.
   */
  triggerAlert(incidentId, severity, message) {
    if (typeof incidentId !== "string" || !incidentId.trim()) {
      throw new TypeError("incidentId must be a non-empty string");
    }
    if (!["normal", "warning", "critical"].includes(severity)) {
      throw new TypeError("severity must be normal, warning, or critical");
    }
    if (typeof message !== "string" || !message.trim()) {
      throw new TypeError("message must be a non-empty string");
    }

    const detail = {
      incidentId,
      severity,
      message,
      timestamp: new Date().toISOString()
    };
    this.alerts.set(incidentId, detail);

    return this.dispatchEvent(new CustomEvent(EVENTS.ALERT_TRIGGERED, {
      detail,
      bubbles: true,
      cancelable: true
    }));
  }

  /**
   * Remove an alert and publish a resolution event.
   * @param {string} incidentId
   * @returns {boolean} Whether the event was not canceled.
   */
  resolveAlert(incidentId) {
    if (typeof incidentId !== "string" || !incidentId.trim()) {
      throw new TypeError("incidentId must be a non-empty string");
    }
    this.alerts.delete(incidentId);
    return this.dispatchEvent(new CustomEvent(EVENTS.ALERT_RESOLVED, {
      detail: { incidentId, timestamp: new Date().toISOString() },
      bubbles: true,
      cancelable: true
    }));
  }

  /** Return a snapshot of the current alerts. */
  getAlerts() {
    return [...this.alerts.values()];
  }
}
