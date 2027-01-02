# MA V4.14.87 CI regression diagnostics

Branch: feature/v4.14-monitored-areas
Workflow: ma-v41426-dev-build-sync.yml
These are test results, not operator database data.

~~~
    - element is visible, enabled and stable
    - scrolling into view if needed
    - done scrolling
    - <div class="gr-ma-tools">…</div> intercepts pointer events
  - retrying click action
    - waiting 20ms
    - waiting for element to be visible, enabled and stable
    - element is visible, enabled and stable
    - scrolling into view if needed
    - done scrolling
    - <div class="gr-ma-workspace">…</div> intercepts pointer events
  2 × retrying click action
      - waiting 100ms
      - waiting for element to be visible, enabled and stable
      - element is visible, enabled and stable
      - scrolling into view if needed
      - done scrolling
      - <footer class="gr-ma-footer">…</footer> intercepts pointer events
  5 × retrying click action
      - waiting 500ms
      - waiting for element to be visible, enabled and stable
      - element is visible, enabled and stable
      - scrolling into view if needed
      - done scrolling
      - <div class="gr-ma-tools">…</div> intercepts pointer events
    - retrying click action
      - waiting 500ms
      - waiting for element to be visible, enabled and stable
      - element is visible, enabled and stable
      - scrolling into view if needed
      - done scrolling
      - <div class="gr-ma-workspace">…</div> intercepts pointer events
    - retrying click action
      - waiting 500ms
      - waiting for element to be visible, enabled and stable
      - element is visible, enabled and stable
      - scrolling into view if needed
      - done scrolling
      - <footer class="gr-ma-footer">…</footer> intercepts pointer events
    - retrying click action
      - waiting 500ms
      - waiting for element to be visible, enabled and stable
      - element is visible, enabled and stable
      - scrolling into view if needed
      - done scrolling
      - <footer class="gr-ma-footer">…</footer> intercepts pointer events
  - retrying click action
    - waiting 500ms
    - waiting for element to be visible, enabled and stable
    - element is visible, enabled and stable
    - scrolling into view if needed
    - done scrolling
    - <div class="gr-ma-tools">…</div> intercepts pointer events
  - retrying click action
    - waiting 500ms
    - waiting for element to be visible, enabled and stable
    - element is visible, enabled and stable
    - scrolling into view if needed
    - done scrolling
    - <div class="gr-ma-workspace">…</div> intercepts pointer events
  - retrying click action
    - waiting 500ms

    at /home/runner/work/gewitterradar/gewitterradar/scripts/test-ma-036-browser.cjs:102:109 {
  log: [
    "  - waiting for locator('#gr-ma-location-manager').locator('.gr-ma-panel').locator('.gr-ma-row').filter({ hasText: 'Berlin' }).locator('.gr-ma-place-name')",
    '    - locator resolved to <button type="button" title="Berlin" aria-label="Berlin" class="gr-ma-place-name">Berlin</button>',
    '  - attempting click action',
    '    - waiting for element to be visible, enabled and stable',
    '    - element is visible, enabled and stable',
    '    - scrolling into view if needed',
    '    - done scrolling',
    '    - <div class="gr-ma-workspace">…</div> intercepts pointer events',
    '  - retrying click action',
    '    - waiting for element to be visible, enabled and stable',
    '    - element is visible, enabled and stable',
    '    - scrolling into view if needed',
    '    - done scrolling',
    '    - <div class="gr-ma-tools">…</div> intercepts pointer events',
    '  - retrying click action',
    '    - waiting 20ms',
    '    - waiting for element to be visible, enabled and stable',
    '    - element is visible, enabled and stable',
    '    - scrolling into view if needed',
    '    - done scrolling',
    '    - <div class="gr-ma-workspace">…</div> intercepts pointer events',
    '  2 × retrying click action',
    '      - waiting 100ms',
    '      - waiting for element to be visible, enabled and stable',
    '      - element is visible, enabled and stable',
    '      - scrolling into view if needed',
    '      - done scrolling',
    '      - <footer class="gr-ma-footer">…</footer> intercepts pointer events',
    '  5 × retrying click action',
    '      - waiting 500ms',
    '      - waiting for element to be visible, enabled and stable',
    '      - element is visible, enabled and stable',
    '      - scrolling into view if needed',
    '      - done scrolling',
    '      - <div class="gr-ma-tools">…</div> intercepts pointer events',
    '    - retrying click action',
    '      - waiting 500ms',
    '      - waiting for element to be visible, enabled and stable',
    '      - element is visible, enabled and stable',
    '      - scrolling into view if needed',
    '      - done scrolling',
    '      - <div class="gr-ma-workspace">…</div> intercepts pointer events',
    '    - retrying click action',
    '      - waiting 500ms',
    '      - waiting for element to be visible, enabled and stable',
    '      - element is visible, enabled and stable',
    '      - scrolling into view if needed',
    '      - done scrolling',
    '      - <footer class="gr-ma-footer">…</footer> intercepts pointer events',
    '    - retrying click action',
    '      - waiting 500ms',
    '      - waiting for element to be visible, enabled and stable',
    '      - element is visible, enabled and stable',
    '      - scrolling into view if needed',
    '      - done scrolling',
    '      - <footer class="gr-ma-footer">…</footer> intercepts pointer events',
    '  - retrying click action',
    '    - waiting 500ms',
    '    - waiting for element to be visible, enabled and stable',
    '    - element is visible, enabled and stable',
    '    - scrolling into view if needed',
    '    - done scrolling',
    '    - <div class="gr-ma-tools">…</div> intercepts pointer events',
    '  - retrying click action',
    '    - waiting 500ms',
    '    - waiting for element to be visible, enabled and stable',
    '    - element is visible, enabled and stable',
    '    - scrolling into view if needed',
    '    - done scrolling',
    '    - <div class="gr-ma-workspace">…</div> intercepts pointer events',
    '  - retrying click action',
    '    - waiting 500ms'
  ],
  name: 'TimeoutError'
}
~~~
