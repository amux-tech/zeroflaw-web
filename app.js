const ZEROFLAW_API_BASE_URL = "https" + "://zeroflaw-core.onrender" + ".com";

(function () {
  "use strict";

  const LOCAL_API_BASE_URL = "http://localhost:8080";
  const hostname = window.location.hostname;
  const isLocalHost =
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "[::1]";
  const configuredBase =
    typeof window.ZEROFLAW_API_BASE_URL === "string"
      ? window.ZEROFLAW_API_BASE_URL.trim()
      : "";
  const fallbackBase = isLocalHost ? LOCAL_API_BASE_URL : ZEROFLAW_API_BASE_URL;
  const apiBase = (configuredBase || fallbackBase).replace(/\/+$/, "");
  const numberFormat = new Intl.NumberFormat();
  const REQUEST_TIMEOUT_MS = 15000;

  function formatNumber(value) {
    const number = Number(value);
    return Number.isFinite(number) ? numberFormat.format(number) : "0";
  }

  function setStat(name, value) {
    document
      .querySelectorAll('[data-stat="' + name + '"]')
      .forEach(function (element) {
        if (name === "cleanPassRate") {
          element.textContent = Number.isFinite(Number(value))
            ? Number(value).toFixed(1) + "%"
            : "0.0%";
        } else if (name === "avgScanSeconds") {
          element.textContent = Number.isFinite(Number(value))
            ? Number(value).toFixed(2)
            : "0.00";
        } else {
          element.textContent = formatNumber(value);
        }
      });
  }

  function fetchWithTimeout(url, options, timeoutMs) {
    const controller = new AbortController();
    const timer = window.setTimeout(function () {
      controller.abort();
    }, timeoutMs || REQUEST_TIMEOUT_MS);
    return fetch(
      url,
      Object.assign({ signal: controller.signal }, options || {})
    ).finally(function () {
      window.clearTimeout(timer);
    });
  }

  async function loadStats() {
    try {
      const response = await fetchWithTimeout(
        apiBase + "/api/v1/public/stats",
        {
          headers: { Accept: "application/json" }
        }
      );
      if (!response.ok) {
        throw new Error("Stats request returned HTTP " + response.status);
      }
      const stats = await response.json();
      [
        "totalDownloads",
        "totalScans",
        "totalFilesScanned",
        "totalVulnerabilitiesCaught",
        "cleanPassRate",
        "totalReportsGenerated",
        "totalCertificatesIssued",
        "avgScanSeconds",
        "codeRetainedBytes"
      ].forEach(function (key) {
        setStat(key, stats[key]);
      });
    } catch (error) {
      console.warn("ZeroFlaw live telemetry is not reachable yet", error);
    }
  }

  loadStats();
  window.setInterval(loadStats, 60000);
})();
