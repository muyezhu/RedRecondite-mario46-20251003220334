if (typeof window.dealsScriptInitialized === 'undefined') {
  window.dealsScriptInitialized = true;

  // Platform configuration - matches backend PLATFORM_MAP
  const PLATFORMS = [
    { emoji: '🔀', name: 'Nintendo Switch', keywords: ['nintendo', 'switch', 'eshop', 'game-key'] },
    { emoji: '🟢', name: 'Xbox', keywords: ['xbox'] },
    { emoji: '♨', name: 'Steam', keywords: ['steam'] },
    { emoji: '👴', name: 'GOG', keywords: ['gog', 'good old games'] },
    { emoji: '🎮', name: 'PlayStation', keywords: ['ps4', 'ps5', 'playstation', 'psn', 'ps+'] },
    { emoji: '📀', name: 'DVD/Blu-ray', keywords: ['dvd', 'blu-ray', 'bluray', '4k', 'uhd', 'film'] },
    { emoji: '👕', name: 'Merch', keywords: ['shirt', 'merch'] },
    { emoji: '💻', name: 'PC/Computer', keywords: ['pc', 'computer', 'controller', 'windows', 'cable', 'laptop'] },
    { emoji: '📚', name: 'Books', keywords: ['book'] },
    { emoji: '📦', name: 'Bundles', keywords: ['humble', 'bundle'] },
    { emoji: '🕴', name: 'Figures', keywords: ['figure'] },
    { emoji: '🧱', name: 'LEGO', keywords: ['lego'] }
  ];

  // Cookie utility functions
  function setCookie(name, value, days = 365) {
    const expires = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toUTCString();
    document.cookie = `${name}=${encodeURIComponent(value)}; expires=${expires}; path=/`;
  }

  function getCookie(name) {
    const nameEQ = name + "=";
    const ca = document.cookie.split(';');
    for(let i = 0; i < ca.length; i++) {
      let c = ca[i];
      while (c.charAt(0) === ' ') c = c.substring(1, c.length);
      if (c.indexOf(nameEQ) === 0) {
        return decodeURIComponent(c.substring(nameEQ.length, c.length));
      }
    }
    return null;
  }

  // Platform filter state
  let platformFilters = {};
  
  // Initialize platform filters from cookie or default to all enabled
  function initializePlatformFilters() {
    const savedFilters = getCookie('platformFilters');
    if (savedFilters) {
      try {
        platformFilters = JSON.parse(savedFilters);
      } catch (e) {
        console.error('Error parsing platform filters from cookie:', e);
        platformFilters = {};
      }
    }
    
    // Ensure all platforms have a filter state (default to true for new platforms)
    PLATFORMS.forEach(platform => {
      if (!(platform.emoji in platformFilters)) {
        platformFilters[platform.emoji] = true;
      }
    });
    
    // Also include a filter for "no platform" (empty emoji)
    if (!('' in platformFilters)) {
      platformFilters[''] = true;
    }
    
    savePlatformFilters();
  }

  function savePlatformFilters() {
    setCookie('platformFilters', JSON.stringify(platformFilters));
  }

  // Setup filter UI
  function setupFilterUI() {
    const filtersContainer = document.getElementById('platform-filters');
    const hamburgerBtn = document.getElementById('hamburger-btn');
    const filterMenu = document.getElementById('filter-menu');
    const selectAllBtn = document.getElementById('select-all-btn');
    const clearAllBtn = document.getElementById('clear-all-btn');
    
    if (!filtersContainer || !hamburgerBtn || !filterMenu) {
      console.error('[script.js] Filter UI elements not found');
      return;
    }
    
    // Create checkboxes for each platform
    PLATFORMS.forEach(platform => {
      const label = document.createElement('label');
      label.className = 'flex items-center space-x-2 cursor-pointer hover:bg-gray-50 p-1 rounded';
      
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.className = 'rounded text-blue-500';
      checkbox.checked = platformFilters[platform.emoji] !== false;
      checkbox.dataset.platformEmoji = platform.emoji;
      
      const span = document.createElement('span');
      span.className = 'flex items-center space-x-1';
      span.innerHTML = `<span class="text-lg">${platform.emoji}</span><span class="text-sm">${platform.name}</span>`;
      
      label.appendChild(checkbox);
      label.appendChild(span);
      filtersContainer.appendChild(label);
      
      // Add event listener for checkbox change
      checkbox.addEventListener('change', () => {
        platformFilters[platform.emoji] = checkbox.checked;
        savePlatformFilters();
        applyFilters();
      });
    });
    
    // Add "Other/No Platform" checkbox
    const otherLabel = document.createElement('label');
    otherLabel.className = 'flex items-center space-x-2 cursor-pointer hover:bg-gray-50 p-1 rounded';
    
    const otherCheckbox = document.createElement('input');
    otherCheckbox.type = 'checkbox';
    otherCheckbox.className = 'rounded text-blue-500';
    otherCheckbox.checked = platformFilters[''] !== false;
    otherCheckbox.dataset.platformEmoji = '';
    
    const otherSpan = document.createElement('span');
    otherSpan.className = 'flex items-center space-x-1';
    otherSpan.innerHTML = `<span class="text-lg">❓</span><span class="text-sm">Other</span>`;
    
    otherLabel.appendChild(otherCheckbox);
    otherLabel.appendChild(otherSpan);
    filtersContainer.appendChild(otherLabel);
    
    otherCheckbox.addEventListener('change', () => {
      platformFilters[''] = otherCheckbox.checked;
      savePlatformFilters();
      applyFilters();
    });
    
    // Hamburger menu toggle
    hamburgerBtn.addEventListener('click', () => {
      hamburgerBtn.classList.toggle('active');
      filterMenu.classList.toggle('active');
    });
    
    // Select All button
    if (selectAllBtn) {
      selectAllBtn.addEventListener('click', () => {
        const checkboxes = filtersContainer.querySelectorAll('input[type="checkbox"]');
        checkboxes.forEach(cb => {
          cb.checked = true;
          const emoji = cb.dataset.platformEmoji;
          platformFilters[emoji] = true;
        });
        savePlatformFilters();
        applyFilters();
      });
    }
    
    // Clear All button
    if (clearAllBtn) {
      clearAllBtn.addEventListener('click', () => {
        const checkboxes = filtersContainer.querySelectorAll('input[type="checkbox"]');
        checkboxes.forEach(cb => {
          cb.checked = false;
          const emoji = cb.dataset.platformEmoji;
          platformFilters[emoji] = false;
        });
        savePlatformFilters();
        applyFilters();
      });
    }
  }

  // Apply filters to the table
  function applyFilters() {
    const tbody = document.getElementById("deals-table");
    if (!tbody) return;
    
    const rows = tbody.querySelectorAll('tr');
    rows.forEach(row => {
      const platformCell = row.querySelector('td:first-child');
      if (platformCell) {
        const platform = platformCell.textContent || '';
        const shouldShow = platformFilters[platform] !== false;
        row.style.display = shouldShow ? '' : 'none';
      }
    });
  }

  // Polls /deals and renders with Tailwind styling + fade in/out
  const API = "/deals";
  const tbody = document.getElementById("deals-table"); // Use specific ID for tbody
  let seen; // Declare, initialize in fetchAndRender
  let allDeals = []; // Store all deals for filtering

  async function fetchAndRender() {
    // Re-initialize 'seen' from localStorage each time deals are fetched
    seen = new Set(JSON.parse(localStorage.getItem("seenDeals") || "[]"));
    try {
      const data = await fetch(API).then((r) => r.json());
      allDeals = data; // Store all deals
      render(data);
    } catch (e) {
      console.error("[script.js] Error fetching deals:", e);
    }
  }

  function render(deals) {
    if (!tbody) {
      console.error("[script.js] Table body ('tbody' variable) is null in render(). Ensure #deals-table exists when script loads.");
      return;
    }
    tbody.innerHTML = "";
    const newSeen = [...seen]; // Create a new array to avoid modifying the set while iterating indirectly

    deals.forEach((d) => {
      const tr = document.createElement("tr");
      tr.dataset.dealId = d.id; // Add data-id for easier selection in tests

      // Base classes without cursor-pointer
      let rowClasses = "transition-opacity duration-1000 hover:bg-gray-50"; // Reduced duration for faster tests if it was an issue

      if (seen.has(d.id)) {
        rowClasses += " opacity-50"; // Made it more distinct for testing
      } else {
        rowClasses += " opacity-100";
      }

      // Conditional click handler and cursor style based on d.url
      if (d.url && d.url.trim() !== "") {
        tr.onclick = () => window.open(d.url, "_blank");
        rowClasses += " cursor-pointer";
      } else {
        tr.style.cursor = "default"; // Explicitly set default cursor
      }

      tr.className = rowClasses;

      const platformTd = document.createElement("td");
      platformTd.className = "p-0 whitespace-nowrap text-2xl text-center";
      platformTd.textContent = d.platform;

      const priceTd = document.createElement("td");
      priceTd.className = "px-6 py-4 whitespace-nowrap text-sm text-gray-700 min-w-[6rem]";
      priceTd.textContent = (d.price && d.price.trim() !== "") ? d.price : "N/A";

      const nameTd = document.createElement("td");
      nameTd.className = "px-6 py-4 whitespace-nowrap text-sm text-gray-900";
      nameTd.textContent = d.name;

      tr.append(platformTd, priceTd, nameTd);
      tbody.appendChild(tr);

      // Mark as seen after rendering
      if (!seen.has(d.id)) {
        // For testing, we might want to avoid setTimeout if it complicates things,
        // but for now, let's keep it to reflect original behavior.
        // The visual update will happen, then seen status.
        seen.add(d.id);
        newSeen.push(d.id);
      }
    });
    // Update localStorage once after processing all deals for the current render cycle
    localStorage.setItem("seenDeals", JSON.stringify(Array.from(newSeen)));
    
    // Apply filters after rendering
    applyFilters();
  }

  // Initialize platform filters
  initializePlatformFilters();
  
  // Setup filter UI
  setupFilterUI();

  // Initial fetch and render
  fetchAndRender();
  // Set up polling if not in a test environment or if explicitly allowed
  if (typeof jest === 'undefined') { // Simple check; could be more robust
    setInterval(fetchAndRender, 60 * 1000);
  }

  // Expose for testing
  window.fetchAndRenderForTest = fetchAndRender;
  window.platformFilters = platformFilters;
  window.applyFilters = applyFilters;
  window.setCookie = setCookie;
  window.getCookie = getCookie;

} // End of initialization check