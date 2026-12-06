import { EVENTS } from "./AlertStateModel.js";

/**
 * Accessible, memory-safe view for alerts.
 */
export class IncidentWidget {
  /**
   * @param {EventTarget} model Alert domain model.
   * @param {HTMLElement} container Parent element for the widget.
   * @param {Document} documentRef Document dependency (injectable for tests).
   */
  constructor(model, container, documentRef = globalThis.document) {
    if (!model || !container || !documentRef) {
      throw new TypeError("model, container, and document are required");
    }
    this.model = model;
    this.container = container;
    this.documentRef = documentRef;
    this.element = this.documentRef.createElement("section");
    this.element.className = "incident-widget";
    this.element.setAttribute("aria-label", "Incident alerts");
    this.status = this.documentRef.createElement("div");
    this.status.className = "sr-status";
    this.status.setAttribute("aria-live", "polite");
    this.element.append(this.status);
    this.container.append(this.element);

    // Cache exact bound references so destroy() can remove them.
    this._onAlert = this.renderAlert.bind(this);
    this._onResolved = this.renderResolved.bind(this);
    this.model.addEventListener(EVENTS.ALERT_TRIGGERED, this._onAlert);
    this.model.addEventListener(EVENTS.ALERT_RESOLVED, this._onResolved);
  }

  /**
   * Render untrusted alert values using textContent, never innerHTML.
   * @param {CustomEvent} event
   */
  renderAlert(event) {
    const { incidentId, severity, message } = event.detail;
    const card = this.documentRef.createElement("article");
    card.className = `alert-card ${severity}`;
    card.setAttribute("data-incident-id", incidentId);

    const heading = this.documentRef.createElement("h2");
    heading.textContent = `${severity.toUpperCase()} INCIDENT`;
    const id = this.documentRef.createElement("p");
    id.textContent = `Incident ID: ${incidentId}`;
    const body = this.documentRef.createElement("p");
    body.textContent = message;

    const dismiss = this.documentRef.createElement("button");
    dismiss.type = "button";
    dismiss.textContent = "Acknowledge / Dismiss";
    dismiss.setAttribute("aria-label", `Acknowledge incident ${incidentId}`);
    dismiss.addEventListener("click", (clickEvent) => {
      clickEvent.preventDefault();
      card.remove();
    }, { once: true });

    card.append(heading, id, body, dismiss);
    const isCritical = severity === "critical";
    this.status.setAttribute("role", isCritical ? "alert" : "status");
    this.status.setAttribute("aria-live", isCritical ? "assertive" : "polite");
    this.status.textContent = `${severity} incident ${incidentId}: ${message}`;
    this.element.append(card);
  }

  /**
   * Announce a resolved alert to assistive technology.
   * @param {CustomEvent} event
   */
  renderResolved(event) {
    const { incidentId } = event.detail;
    this.status.setAttribute("role", "status");
    this.status.setAttribute("aria-live", "polite");
    this.status.textContent = `Incident ${incidentId} has been resolved.`;
    const cards = this.element.querySelectorAll("[data-incident-id]");
    for (const card of cards) {
      if (card.getAttribute("data-incident-id") === incidentId) card.remove();
    }
  }

  /** Detach subscriptions and remove DOM references. */
  destroy() {
    if (!this.model) return;
    this.model.removeEventListener(EVENTS.ALERT_TRIGGERED, this._onAlert);
    this.model.removeEventListener(EVENTS.ALERT_RESOLVED, this._onResolved);
    this.element?.remove();
    this.model = null;
    this.container = null;
    this.documentRef = null;
    this.element = null;
    this.status = null;
    this._onAlert = null;
    this._onResolved = null;
  }
}
