/**
 * @jest-environment jsdom
 */

// Mock global fetch
global.fetch = jest.fn();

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

// Mock document.cookie
let cookieStore = {};
Object.defineProperty(document, 'cookie', {
    get() {
        return Object.entries(cookieStore)
            .map(([key, value]) => `${key}=${value}`)
            .join('; ');
    },
    set(cookie) {
        const parts = cookie.split(';');
        const [name, value] = parts[0].split('=');
        cookieStore[name] = value;
    },
    configurable: true,
});

const clearCookies = () => {
    cookieStore = {};
};


// Spy on window.open
window.open = jest.fn();

// Function to load script.js into the JSDOM environment
const fs = require('fs');
const path = require('path');

const scriptContent = fs.readFileSync(path.resolve(__dirname, '../public/script.js'), 'utf8');

// Helper function to set up the DOM for tests
function setupDOM() {
  document.body.innerHTML = `
    <div id="filter-sidebar" class="fixed top-0 left-0 w-64 h-full bg-white shadow-lg z-20 transform -translate-x-full transition-transform duration-300 ease-in-out">
      <h2 class="text-xl font-bold p-4 border-b">Filter Platforms</h2>
      <div id="platform-filter-options" class="p-4"></div>
    </div>
    <div id="main-content" class="max-w-4xl mx-auto p-6 transition-transform duration-300 ease-in-out">
      <div class="flex justify-between items-center mb-4">
        <button id="hamburger-menu" class="p-2 rounded-md focus:outline-none focus:ring-2 focus:ring-inset focus:ring-blue-500 z-30">
          <svg class="h-6 w-6" stroke="currentColor" fill="none" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6h16M4 12h16m-7 6h7"></path>
          </svg>
        </button>
        <h1 class="text-3xl font-bold text-center">Wario64 Deals</h1>
        <div class="w-6"></div> <!-- Spacer -->
      </div>
      <table class="min-w-full bg-white shadow-md rounded-lg overflow-hidden">
        <thead class="bg-gray-100">
          <tr>
            <th class="px-6 py-3 text-center text-sm font-semibold uppercase"></th>
            <th class="px-6 py-3 text-left text-sm font-semibold uppercase min-w-[6rem]">Price</th>
            <th class="px-6 py-3 text-left text-sm font-semibold uppercase">Item</th>
          </tr>
        </thead>
        <tbody id="deals-table" class="divide-y divide-gray-200"></tbody>
      </table>
    </div>
    <div id="overlay" class="fixed inset-0 bg-black opacity-50 z-10 hidden"></div>
  `;
}

describe('Frontend Script Logic - script.js', () => {
  beforeEach(() => {
    setupDOM();
    fetch.mockClear();
    localStorageMock.setItem.mockClear();
    localStorageMock.getItem.mockClear();
    window.open.mockClear();
    clearCookies();
    jest.useFakeTimers();

    // Mock the initial fetch that happens on script load.
    fetch.mockResolvedValue({
      ok: true,
      json: async () => [],
    });

    const scriptElement = document.createElement('script');
    scriptElement.textContent = scriptContent;
    document.head.appendChild(scriptElement);
    
    window.currentScriptElement = scriptElement;

    // Clear the mock so that tests can set their own specific mocks.
    fetch.mockClear();
  });

  afterEach(() => {
    jest.clearAllTimers();
    if (window.currentScriptElement && window.currentScriptElement.parentNode) {
      window.currentScriptElement.parentNode.removeChild(window.currentScriptElement);
    }
    window.currentScriptElement = null;
    delete window.dealsScriptInitialized;
  });

  test('HLR-015, HLR-016, HLR-017, HLR-018: should render fetched deals correctly', async () => {
    const mockDeals = [
      { id: 'd1', name: 'Switch Game', platform: '🔀', price: '$59.99', url: 'http://switch.com' },
      { id: 'd2', name: 'PC Deal', platform: '💻', price: '', url: '' },
    ];
    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => mockDeals,
    });

    await window.fetchAndRenderForTest();

    const rows = document.querySelectorAll('#deals-table tr');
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

  test('HLR-019, HLR-020: should make rows with URLs clickable and open URL', async () => {
    const dealUrl = 'http://clickable.com';
    const mockDeals = [{ id: 'c1', name: 'Clickable', platform: '🔗', price: '$5', url: dealUrl }];
    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => mockDeals,
    });

    await window.fetchAndRenderForTest();

    const row = document.querySelector('#deals-table tr');
    expect(row.classList.contains('cursor-pointer')).toBe(true);
    row.click();
    expect(window.open).toHaveBeenCalledWith(dealUrl, '_blank');
  });

  test('HLR-021: should make rows without URLs not clickable', async () => {
    const mockDeals = [{ id: 'nc1', name: 'Non-Clickable', platform: '⛔', price: '$5', url: '' }];
    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => mockDeals,
    });

    await window.fetchAndRenderForTest();

    const row = document.querySelector('#deals-table tr');
    expect(row.classList.contains('cursor-pointer')).toBe(false);
    row.click();
    expect(window.open).not.toHaveBeenCalled();
  });

  test('HLR-022, HLR-023, HLR-024, HLR-025: should handle seen deals', async () => {
    localStorageMock.setItem('seenDeals', JSON.stringify(['s1']));
    const mockDeals = [
      { id: 's1', name: 'Seen Deal', platform: '👀', price: '$1', url: '' },
      { id: 'n1', name: 'New Deal', platform: '✨', price: '$2', url: '' },
    ];
    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => mockDeals,
    });

    await window.fetchAndRenderForTest();

    const seenDealRow = document.querySelector('tr[data-deal-id="s1"]');
    const newDealRow = document.querySelector('tr[data-deal-id="n1"]');
    expect(seenDealRow.classList.contains('opacity-50')).toBe(true);
    expect(newDealRow.classList.contains('opacity-100')).toBe(true);

    const lastSetItemCall = localStorageMock.setItem.mock.calls.pop();
    const storedSeenIDs = JSON.parse(lastSetItemCall[1]);
    expect(storedSeenIDs).toEqual(expect.arrayContaining(['s1', 'n1']));
  });

  test('should handle fetch error gracefully', async () => {
    fetch.mockRejectedValueOnce(new Error('Network error'));
    const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

    await window.fetchAndRenderForTest();

    expect(consoleErrorSpy).toHaveBeenCalledWith('[script.js] Error fetching deals:', expect.any(Error));
    const tableBody = document.querySelector('#deals-table');
    expect(tableBody.innerHTML).toBe('');
    consoleErrorSpy.mockRestore();
  });
});

describe('Filter Functionality', () => {
    const mockDeals = [
      { id: 'd1', name: 'Switch Game', platform: '🔀', price: '$59.99', url: 'http://switch.com' },
      { id: 'd2', name: 'Xbox Deal', platform: '🟢', price: '$49.99', url: 'http://xbox.com' },
      { id: 'd3', name: 'PC Deal', platform: '💻', price: '$39.99', url: 'http://pc.com' },
      { id: 'd4', name: 'Another Switch Game', platform: '🔀', price: '$29.99', url: 'http://switch2.com' },
    ];

    beforeEach(async () => {
      // Re-setup DOM and script for each filter test
      setupDOM();
      clearCookies();
      const scriptElement = document.createElement('script');
      scriptElement.textContent = scriptContent;
      document.head.appendChild(scriptElement);
      window.currentScriptElement = scriptElement;

      fetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockDeals,
      });
      await window.fetchAndRenderForTest();
    });

    afterEach(() => {
        if (window.currentScriptElement && window.currentScriptElement.parentNode) {
            window.currentScriptElement.parentNode.removeChild(window.currentScriptElement);
        }
        delete window.dealsScriptInitialized;
    });

    test('HLR-029: should toggle sidebar visibility', () => {
      const sidebar = document.getElementById('filter-sidebar');
      const overlay = document.getElementById('overlay');
      const hamburgerMenu = document.getElementById('hamburger-menu');

      expect(sidebar.classList.contains('-translate-x-full')).toBe(true);
      hamburgerMenu.click();
      expect(sidebar.classList.contains('-translate-x-full')).toBe(false);
      overlay.click();
      expect(sidebar.classList.contains('-translate-x-full')).toBe(true);
    });

    test('HLR-030: should populate platform filters', () => {
      const filterOptions = document.getElementById('platform-filter-options');
      const checkboxes = filterOptions.querySelectorAll('input[type="checkbox"]');
      const uniquePlatforms = [...new Set(mockDeals.map(d => d.platform))].sort();
      expect(checkboxes.length).toBe(uniquePlatforms.length);
    });

    test('HLR-031 & HLR-032: should filter deals and save to cookie', () => {
      const switchCheckbox = document.querySelector('input[value="🔀"]');
      
      switchCheckbox.checked = true;
      switchCheckbox.dispatchEvent(new Event('change'));

      expect(document.cookie).toContain('platformFilters=%5B%22%F0%9F%94%80%22%5D');

      let rows = document.querySelectorAll('#deals-table tr');
      expect(rows.length).toBe(2);
      
      switchCheckbox.checked = false;
      switchCheckbox.dispatchEvent(new Event('change'));

      rows = document.querySelectorAll('#deals-table tr');
      expect(rows.length).toBe(4);
    });

    test('HLR-031: should load filter preferences from cookie', async () => {
        clearCookies();
        document.cookie = 'platformFilters=' + encodeURIComponent(JSON.stringify(['🟢', '💻']));
        
        // Re-initialize and render
        delete window.dealsScriptInitialized; // allow script to re-init
        const scriptElement = document.createElement('script');
        scriptElement.textContent = scriptContent;
        document.head.appendChild(scriptElement);

        fetch.mockResolvedValueOnce({ ok: true, json: async () => mockDeals });
        await window.fetchAndRenderForTest();

        const rows = document.querySelectorAll('#deals-table tr');
        expect(rows.length).toBe(2);
        const platforms = Array.from(rows).map(row => row.querySelector('td').textContent);
        expect(platforms).toContain('🟢');
        expect(platforms).toContain('💻');
    });
});