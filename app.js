// ZeroFlaw by AMUX — standalone static dashboard (0 build steps).
//
// 1) Point the site at your live backend by editing ZEROFLAW_API_BASE_URL below,
//    or by defining window.ZEROFLAW_API_BASE_URL in api-config.js (highest priority).
// 2) Local development automatically falls back to http://localhost:8080.
const ZEROFLAW_API_BASE_URL = "https://zeroflaw-core.onrender.com";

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
    return Number.isFinite(number) ? numberFormat.format(number) : "—";
  }

  function setStat(name, value) {
    document
      .querySelectorAll('[data-stat="' + name + '"]')
      .forEach(function (element) {
        if (name === "cleanPassRate") {
          element.textContent = Number.isFinite(Number(value))
            ? Number(value).toFixed(1) + "%"
            : "—";
        } else if (name === "avgScanSeconds") {
          element.textContent = Number.isFinite(Number(value))
            ? Number(value).toFixed(2)
            : "—";
        } else if (name === "latestReleaseTag") {
          element.textContent = value || "—";
        } else {
          element.textContent = formatNumber(value);
        }
      });
  }

  function setStatsStatus(state, message) {
    const status = document.getElementById("stats-status");
    if (!status) return;
    status.dataset.state = state;
    status.lastElementChild.textContent = message;
  }

  function fetchWithTimeout(url, options, timeoutMs) {
    const controller = new AbortController();
    const timer = window.setTimeout(function () {
      controller.abort();
    }, timeoutMs || REQUEST_TIMEOUT_MS);
    return fetch(
      url,
      Object.assign({ signal: controller.signal }, options || {}),
    ).finally(function () {
      window.clearTimeout(timer);
    });
  }

  // The backend is healthy as soon as /api/v1/health answers, even if its
  // database is still cold or temporarily unreachable (in which case the stats
  // endpoint returns zero-defaults and the dashboard still renders cleanly).
  async function loadStats() {
    setStatsStatus("connecting", "Connecting to live telemetry...");
    try {
      const response = await fetchWithTimeout(
        apiBase + "/api/v1/public/stats",
        {
          headers: { Accept: "application/json" },
        },
      );
      if (!response.ok) {
        // A 500/503 almost always means the backend is still waking up.
        throw new Error("Stats request returned HTTP " + response.status);
      }
      const stats = await response.json();
      [
        "totalDownloads",
        "githubWindowsDownloads",
        "githubMacDownloads",
        "githubLinuxDownloads",
        "totalScans",
        "totalFilesScanned",
        "totalVulnerabilitiesCaught",
        "cleanPassRate",
        "totalReportsGenerated",
        "totalCertificatesIssued",
        "avgScanSeconds",
        "codeRetainedBytes",
        "latestReleaseTag",
        "githubStars",
      ].forEach(function (key) {
        setStat(key, stats[key]);
      });
      setStatsStatus("connected", "Live stats · updated");
    } catch (error) {
      // Keep the UI calm and functional during Render cold starts / offline periods.
      setStatsStatus("connecting", "Connecting to live telemetry...");
      console.warn("ZeroFlaw live telemetry is not reachable yet", error);
    }
  }

  const copyButton = document.getElementById("copy-command");
  if (copyButton) {
    copyButton.addEventListener("click", async function () {
      const label = document.getElementById("copy-label");
      try {
        await navigator.clipboard.writeText("npx zeroflaw@latest scan .");
        label.textContent = "Copied";
        window.setTimeout(function () {
          label.textContent = "Copy";
        }, 1600);
      } catch (error) {
        label.textContent = "Select command";
        console.error("Could not copy the CLI command", error);
      }
    });
  }

  const scanForm = document.getElementById("scan-form");
  if (scanForm) {
    scanForm.addEventListener("submit", async function (event) {
      event.preventDefault();
      const sourceCode = document.getElementById("source-code").value;
      const language = document.getElementById("language").value;
      const button = document.getElementById("scan-button");
      const result = document.getElementById("scan-result");
      button.disabled = true;
      result.hidden = false;
      result.dataset.state = "";
      result.textContent = "Scanning…";

      try {
        const response = await fetchWithTimeout(
          apiBase + "/api/v1/scans/validate",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Accept: "application/json",
            },
            body: JSON.stringify({
              sourceCode: sourceCode,
              language: language,
              inputType: "PASTE",
            }),
          },
        );
        const body = await response.json().catch(function () {
          return {};
        });
        if (!response.ok) {
          throw new Error(
            body.message ||
              body.error ||
              "Scan request returned HTTP " + response.status,
          );
        }
        if (body.status === "UNSUPPORTED_LANGUAGE") {
          result.dataset.state = "error";
          result.textContent =
            "This language is not supported by the configured scanner.";
        } else if (Number(body.vulnerabilityCount) > 0) {
          result.dataset.state = "vulnerable";
          result.textContent =
            "Potential SQL injection risk found (" +
            formatNumber(body.vulnerabilityCount) +
            "). Review the code and use parameterized queries with bound values.";
        } else {
          result.dataset.state = "safe";
          result.textContent =
            "No SQL injection findings detected in this sample.";
        }
        loadStats();
      } catch (error) {
        result.dataset.state = "error";
        result.textContent =
          error && error.name === "AbortError"
            ? "The scanner is taking longer than expected to respond. Please try again in a moment."
            : error.message ||
              "The scan could not be completed. Check the API configuration and try again.";
        console.warn("ZeroFlaw scan request failed", error);
      } finally {
        button.disabled = false;
      }
    });
  }

  loadStats();
  window.setInterval(loadStats, 60_000);
})();
