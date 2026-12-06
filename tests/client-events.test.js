import test from "node:test";
import assert from "node:assert/strict";

import {
  AlertStateModel,
  EVENTS
} from "../src/client/AlertStateModel.js";

import {
  IncidentWidget
} from "../src/client/IncidentWidget.js";

// Small DOM test double for dependency-free testing.
class FakeElement {
  constructor(tagName = "div") {
    this.tagName = tagName;
    this.children = [];
    this.attributes = {};
    this.listeners = new Map();
    this.textContent = "";
    this.className = "";
    this.parent = null;
  }

  append(...nodes) {
    for (const node of nodes) {
      node.parent = this;
      this.children.push(node);
    }
  }

  setAttribute(name, value) {
    this.attributes[name] = String(value);
  }

  getAttribute(name) {
    return this.attributes[name] ?? null;
  }

  addEventListener(type, handler, options = {}) {
    const list = this.listeners.get(type) ?? [];

    list.push({
      handler,
      once: Boolean(options.once)
    });

    this.listeners.set(type, list);
  }

  removeEventListener(type, handler) {
    this.listeners.set(
      type,
      (this.listeners.get(type) ?? []).filter(
        item => item.handler !== handler
      )
    );
  }

  dispatch(type, event = {}) {
    const list = [...(this.listeners.get(type) ?? [])];

    for (const item of list) {
      item.handler(event);

      if (item.once) {
        this.removeEventListener(type, item.handler);
      }
    }
  }

  remove() {
    if (this.parent) {
      this.parent.children = this.parent.children.filter(
        child => child !== this
      );
    }

    this.parent = null;
  }

  querySelectorAll(selector) {
    if (selector !== "[data-incident-id]") {
      return [];
    }

    const found = [];

    const visit = node => {
      for (const child of node.children) {
        if (child.attributes["data-incident-id"] !== undefined) {
          found.push(child);
        }

        visit(child);
      }
    };

    visit(this);
    return found;
  }
}

const fakeDocument = {
  createElement: tag => new FakeElement(tag)
};

// TEST 1: Alert triggering and structured event details.
test("triggerAlert dispatches a synchronous CustomEvent with structured detail", () => {
  const model = new AlertStateModel();

  let received = null;

  model.addEventListener(EVENTS.ALERT_TRIGGERED, event => {
    received = event;
  });

  model.triggerAlert(
    "INC-1",
    "critical",
    "Pressure high"
  );

  assert.ok(received);
  assert.equal(received.detail.incidentId, "INC-1");
  assert.equal(received.detail.severity, "critical");
  assert.equal(received.detail.message, "Pressure high");
  assert.ok(received.detail.timestamp);
  assert.equal(model.getAlerts().length, 1);
});

// TEST 2: Cancelable synthetic events.
test("a cancelable synthetic event allows a listener to call preventDefault", () => {
  const model = new AlertStateModel();

  let preventDefaultCalled = false;

  model.addEventListener(EVENTS.ALERT_TRIGGERED, event => {
    event.preventDefault();
    preventDefaultCalled = event.defaultPrevented;
  });

  const notCanceled = model.triggerAlert(
    "INC-2",
    "warning",
    "Battery low"
  );

  assert.equal(preventDefaultCalled, true);
  assert.equal(notCanceled, false);
});

// TEST 3: Safe text rendering and widget cleanup.
test("widget uses textContent and destroy prevents later handler execution", () => {
  const model = new AlertStateModel();
  const container = new FakeElement("main");

  const widget = new IncidentWidget(
    model,
    container,
    fakeDocument
  );

  model.triggerAlert(
    "INC-XSS",
    "critical",
    "<img src=x onerror=alert(1)>"
  );

  assert.equal(
    widget.status.textContent.includes("<img"),
    true
  );

  assert.equal(widget.element.children.length, 2);

  const oldElement = widget.element;

  widget.destroy();

  assert.equal(container.children.length, 0);

  model.triggerAlert(
    "INC-AFTER-DESTROY",
    "normal",
    "Should not render"
  );

  assert.equal(oldElement.children.length, 2);
});

// TEST 4: Dismiss button behavior.
test("dismiss control calls preventDefault and is registered once", () => {
  const model = new AlertStateModel();
  const container = new FakeElement("main");

  const widget = new IncidentWidget(
    model,
    container,
    fakeDocument
  );

  model.triggerAlert(
    "INC-3",
    "normal",
    "Test"
  );

  const card = widget.element.children[1];
  const button = card.children[3];

  let prevented = false;

  button.dispatch("click", {
    preventDefault() {
      prevented = true;
    }
  });

  assert.equal(prevented, true);
  assert.equal(
    widget.element.children.includes(card),
    false
  );

  widget.destroy();
});

// TEST 5: Accessibility live-region updates.
test("live region urgency matches normal, critical, and resolved updates", () => {
  const model = new AlertStateModel();
  const container = new FakeElement("main");

  const widget = new IncidentWidget(
    model,
    container,
    fakeDocument
  );

  model.triggerAlert(
    "INC-NORMAL",
    "normal",
    "Routine reading"
  );

  assert.equal(
    widget.status.getAttribute("role"),
    "status"
  );

  assert.equal(
    widget.status.getAttribute("aria-live"),
    "polite"
  );

  model.triggerAlert(
    "INC-CRITICAL",
    "critical",
    "Pressure high"
  );

  assert.equal(
    widget.status.getAttribute("role"),
    "alert"
  );

  assert.equal(
    widget.status.getAttribute("aria-live"),
    "assertive"
  );

  model.resolveAlert("INC-CRITICAL");

  assert.equal(
    widget.status.getAttribute("role"),
    "status"
  );

  assert.equal(
    widget.status.getAttribute("aria-live"),
    "polite"
  );

  widget.destroy();
});

// TEST 6: Alert resolution and resolved event.
test("resolveAlert removes an existing alert and dispatches resolved event", () => {
  const model = new AlertStateModel();

  let resolvedIncident = null;

  model.addEventListener(EVENTS.ALERT_RESOLVED, event => {
    resolvedIncident = event.detail.incidentId;
  });

  model.triggerAlert(
    "INC-100",
    "critical",
    "High pressure detected"
  );

  const result = model.resolveAlert("INC-100");

  assert.equal(result, true);
  assert.equal(resolvedIncident, "INC-100");

  const remainingAlerts = model.getAlerts();

  assert.equal(
    remainingAlerts.some(
      alert => alert.incidentId === "INC-100"
    ),
    false
  );
});
