/**
 * @jest-environment jsdom
 */

const fs = require('fs');
const path = require('path');

// Mock localStorage
const localStorageMock = (() => {
  let store = {};
  return {
    getItem: jest.fn((key) => store[key] || null),
    setItem: jest.fn((key, value) => {
      store[key] = value.toString();
    }),
    clear: jest.fn(() => {
      store = {};
    }),
    removeItem: jest.fn((key) => {
      delete store[key];
    }),
  };
})();
Object.defineProperty(window, 'localStorage', { value: localStorageMock });

// Spy on window.open
window.open = jest.fn();

const scriptContent = fs.readFileSync(path.resolve(__dirname, '../public/script.js'), 'utf8');

// Helper function to set up DOM for filter tests
function setupFilterDOM() {
  document.body.innerHTML = `
    <button id="filter-menu-button"></button>
    <div id="filter-panel" class="hidden">
      <div id="filter-options"></div>
    </div>
    <table id="deals-table-container">
      <tbody id="deals-table"></tbody>
    </table>
  `;
}

describe('Frontend Script Logic - script.js', () => {
  const mockPlatforms = [
    { emoji: '🔀', label: 'Nintendo' },
    { emoji: '🟢', label: 'Xbox' },
    { emoji: '💻', label: 'PC & Hardware' },
    { emoji: '🎮', label: 'PlayStation' },
  ];

  beforeEach(() => {
    setupFilterDOM();
    // Use jest.fn() on window.fetch for clean mocks in each test
    window.fetch = jest.fn();
    
    // Clear mocks from other global objects
    jest.clearAllMocks();
    jest.useFakeTimers();

    // Reset the script's initialization state
    delete window.dealsScriptInitialized;
    
    const scriptElement = document.createElement('script');
    scriptElement.textContent = scriptContent;
    document.head.appendChild(scriptElement);

    window.currentScriptElement = scriptElement;
  });

  afterEach(() => {
    if (window.currentScriptElement && window.currentScriptElement.parentNode) {
      window.currentScriptElement.parentNode.removeChild(window.currentScriptElement);
    }
    document.cookie.split(";").forEach(function(c) { document.cookie = c.replace(/^ +/, "").replace(/=.*/, "=;expires=" + new Date().toUTCString() + ";path=/"); });
  });

  // HLR-015, HLR-016, HLR-017, HLR-018
  test('HLR-015, HLR-016, HLR-017, HLR-018: should render fetched deals correctly in the table', async () => {
    const mockDeals = [
      { id: 'd1', name: 'Switch Game', platform: '🔀', price: '$59.99', url: 'http://switch.com', timestamp: '2023-01-01T00:00:00Z' },
      { id: 'd2', name: 'PC Deal', platform: '💻', price: '', url: '', timestamp: '2023-01-02T00:00:00Z' },
    ];
    window.fetch
      .mockResolvedValueOnce({ ok: true, json: async () => mockPlatforms }) // /platforms
      .mockResolvedValueOnce({ ok: true, json: async () => mockDeals });   // /deals

    await window.fetchAndRenderForTest();

    const tableBody = document.querySelector('#deals-table');
    const rows = tableBody.querySelectorAll('tr');
    expect(rows.length).toBe(2);

    const cells1 = rows[0].querySelectorAll('td');
    expect(cells1[0].textContent).toBe('🔀');
    expect(cells1[1].textContent).toBe('$59.99');
    expect(cells1[2].textContent).toBe('Switch Game');

    const cells2 = rows[1].querySelectorAll('td');
    expect(cells2[0].textContent).toBe('💻');
    expect(cells2[1].textContent).toBe('N/A');
    expect(cells2[2].textContent).toBe('PC Deal');
  });

  // HLR-019, HLR-020: Clickable rows with URL
  test('HLR-019, HLR-020: should make rows with URLs clickable and open URL in new tab', async () => {
    const dealUrl = 'http://clickable.com';
    const mockDeals = [{ id: 'c1', name: 'Clickable Deal', platform: '🔗', price: '$5', url: dealUrl, timestamp: '2023-01-01T00:00:00Z' }];
    window.fetch
      .mockResolvedValueOnce({ ok: true, json: async () => [] }) // /platforms
      .mockResolvedValueOnce({ ok: true, json: async () => mockDeals }); // /deals

    await window.fetchAndRenderForTest();

    const row = document.querySelector('#deals-table tr');
    expect(row.classList.contains('cursor-pointer')).toBe(true);

    row.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(window.open).toHaveBeenCalledTimes(1);
    expect(window.open).toHaveBeenCalledWith(dealUrl, '_blank');
  });

  // HLR-021: Non-clickable rows without URL
  test('HLR-021: should make rows without URLs not clickable', async () => {
    const mockDeals = [{ id: 'nc1', name: 'Non-Clickable Deal', platform: '⛔', price: '$5', url: '', timestamp: '2023-01-01T00:00:00Z' }];
    window.fetch
      .mockResolvedValueOnce({ ok: true, json: async () => [] }) // /platforms
      .mockResolvedValueOnce({ ok: true, json: async () => mockDeals }); // /deals

    await window.fetchAndRenderForTest();

    const row = document.querySelector('#deals-table tr');
    expect(row.style.cursor).not.toBe('pointer');

    row.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(window.open).not.toHaveBeenCalled();
  });

  // HLR-022, HLR-023, HLR-024, HLR-025: Seen deals logic
  test('HLR-022, HLR-023, HLR-024, HLR-025: should handle seen deals using localStorage and opacity', async () => {
    localStorageMock.setItem('seenDeals', JSON.stringify(['s1']));

    const mockDeals = [
      { id: 's1', name: 'Seen Deal', platform: '👀', price: '$1', url: '', timestamp: '2023-01-01T00:00:00Z' },
      { id: 'n1', name: 'New Deal', platform: '✨', price: '$2', url: '', timestamp: '2023-01-02T00:00:00Z' },
    ];
    window.fetch
      .mockResolvedValueOnce({ ok: true, json: async () => [] }) // /platforms
      .mockResolvedValueOnce({ ok: true, json: async () => mockDeals }); // /deals

    await window.fetchAndRenderForTest();

    const newDealRow = document.querySelector('tr[data-deal-id="n1"]');
    const seenDealRow = document.querySelector('tr[data-deal-id="s1"]');

    expect(newDealRow.classList.contains('opacity-50')).toBe(false);
    expect(seenDealRow.classList.contains('opacity-50')).toBe(true);

    const lastSetItemCall = localStorageMock.setItem.mock.calls.pop();
    const storedSeenIDs = JSON.parse(lastSetItemCall[1]);
    expect(storedSeenIDs).toContain('s1');
    expect(storedSeenIDs).toContain('n1');
  });

  test('should handle fetch error gracefully', async () => {
    window.fetch.mockRejectedValueOnce(new Error('Network error'));
    const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

    await window.fetchAndRenderForTest();

    expect(window.fetch).toHaveBeenCalledTimes(1);
    expect(consoleErrorSpy).toHaveBeenCalledWith('[script.js] Error fetching data:', expect.any(Error));

    const tableBody = document.querySelector('#deals-table');
    expect(tableBody.innerHTML).toBe('');

    consoleErrorSpy.mockRestore();
  });

  // HLR-029: Display filter control (hamburger menu)
  test('HLR-029: should toggle filter panel visibility on menu button click', () => {
    const filterMenuButton = document.getElementById('filter-menu-button');
    const filterPanel = document.getElementById('filter-panel');
    expect(filterPanel.classList.contains('hidden')).toBe(true);
    filterMenuButton.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(filterPanel.classList.contains('hidden')).toBe(false);
    filterMenuButton.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(filterPanel.classList.contains('hidden')).toBe(true);
  });

  describe('Filter Panel Logic', () => {
    // HLR-035, HLR-036, HLR-037, HLR-038, HLR-039
    test('HLR-035 to HLR-039: should populate, label, sort, and include all platforms', async () => {
      const unsortedPlatforms = [
        { emoji: '🟢', label: 'Xbox' },
        { emoji: '🔀', label: 'Nintendo' },
        { emoji: '💻', label: 'PC & Hardware' },
      ];
      window.fetch
        .mockResolvedValueOnce({ ok: true, json: async () => unsortedPlatforms }) // /platforms
        .mockResolvedValueOnce({ ok: true, json: async () => [] });             // /deals

      await window.fetchAndRenderForTest();

      const filterOptions = document.querySelectorAll('#filter-options label');
      expect(filterOptions.length).toBe(4); // 3 platforms + "Uncategorized"

      // HLR-037 (labeling), HLR-038 (sorting)
      const expectedOrder = [
        '🔀 Nintendo',
        '💻 PC & Hardware',
        'Uncategorized', // From hardcoded logic
        '🟢 Xbox',
      ];
      const actualLabels = Array.from(filterOptions).map(label => label.textContent.trim());
      expect(actualLabels).toEqual(expectedOrder);

      // HLR-036 (all platforms shown), HLR-039 (uncategorized shown)
      expect(actualLabels).toContain('Uncategorized');
      expect(actualLabels).toContain('🔀 Nintendo');
    });
  });

  // HLR-030, HLR-031: Select/deselect filters and filter deals
  test('HLR-030, HLR-031: should filter deals based on platform selection', async () => {
    const mockDeals = [
      { id: 'd1', name: 'Switch Game', platform: '🔀', price: '$59.99', url: '', timestamp: '2023-01-01T00:00:00Z' },
      { id: 'd2', name: 'Xbox Game', platform: '🟢', price: '$49.99', url: '', timestamp: '2023-01-02T00:00:00Z' },
      { id: 'd3', name: 'PC Deal', platform: '💻', price: '$39.99', url: '', timestamp: '2023-01-03T00:00:00Z' },
      { id: 'd4', name: 'Another Switch Game', platform: '🔀', price: '$29.99', url: '', timestamp: '2023-01-04T00:00:00Z' },
      { id: 'd5', name: 'Uncategorized Item', platform: '', price: '$9.99', url: '', timestamp: '2023-01-05T00:00:00Z' },
    ];
    window.fetch
      .mockResolvedValueOnce({ ok: true, json: async () => mockPlatforms }) // /platforms
      .mockResolvedValueOnce({ ok: true, json: async () => mockDeals });   // /deals

    await window.fetchAndRenderForTest();

    const switchCheckbox = document.querySelector('input[value="🔀"]');
    const uncategorizedCheckbox = document.querySelector('input[value=""]');

    // Initially, no filters active, all 5 deals shown
    expect(document.querySelectorAll('#deals-table tr').length).toBe(5);

    // Select "Switch" filter
    switchCheckbox.checked = true;
    switchCheckbox.dispatchEvent(new Event('change', { bubbles: true }));
    let rows = document.querySelectorAll('#deals-table tr');
    expect(rows.length).toBe(2);
    expect(Array.from(rows).every(row => row.querySelector('td').textContent === '🔀')).toBe(true);

    // Also select "Uncategorized"
    uncategorizedCheckbox.checked = true;
    uncategorizedCheckbox.dispatchEvent(new Event('change', { bubbles: true }));
    rows = document.querySelectorAll('#deals-table tr');
    expect(rows.length).toBe(3); // 2 Switch + 1 Uncategorized
  });

  // HLR-032, HLR-033: Persist and load filter preferences using cookies
  describe('HLR-032, HLR-033: Cookie Persistence for Filters', () => {
    const mockDealsForCookieTest = [
      { id: 'd1', name: 'Nintendo Game', platform: '🔀', price: '$50', url: '', timestamp: '2023-01-01T00:00:00Z' },
      { id: 'd2', name: 'PC Game', platform: '💻', price: '$40', url: '', timestamp: '2023-01-02T00:00:00Z' },
    ];

    test('should save filter preferences to a cookie', async () => {
      window.fetch
        .mockResolvedValueOnce({ ok: true, json: async () => mockPlatforms })
        .mockResolvedValueOnce({ ok: true, json: async () => mockDealsForCookieTest });

      await window.fetchAndRenderForTest();

      const switchCheckbox = document.querySelector('input[value="🔀"]');
      switchCheckbox.checked = true;
      switchCheckbox.dispatchEvent(new Event('change', { bubbles: true }));

      const cookieValue = window.getCookieForTest("platformFilters");
      const savedFilters = JSON.parse(cookieValue);
      expect(savedFilters).toEqual(['🔀']);
    });

    test('should load and apply filter preferences from a cookie on page load', async () => {
      const initialFilters = ['💻'];
      window.setCookieForTest("platformFilters", JSON.stringify(initialFilters), 1);

      // Manually call the functions that would run on a fresh page load
      // to ensure the cookie is read into the activeFilters set.
      window.loadFiltersFromCookieForTest();
      
      window.fetch
        .mockResolvedValueOnce({ ok: true, json: async () => mockPlatforms })
        .mockResolvedValueOnce({ ok: true, json: async () => mockDealsForCookieTest });

      await window.fetchAndRenderForTest();

      const rows = document.querySelectorAll('#deals-table tr');
      expect(rows.length).toBe(1); // Only PC game should be rendered
      expect(rows[0].querySelector('td').textContent).toBe('💻');

      const pcCheckbox = document.querySelector('input[value="💻"]');
      expect(pcCheckbox.checked).toBe(true);
    });
  });
});