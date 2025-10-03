if (typeof window.dealsScriptInitialized === 'undefined') {
  window.dealsScriptInitialized = true;

  // Polls /deals and renders with Tailwind styling + fade in/out
  const API = "/deals";
  const tbody = document.getElementById("deals-table"); // Use specific ID for tbody
  const filterToggleButton = document.getElementById("filter-toggle");
  const filterMenu = document.getElementById("filter-menu");
  const platformFiltersContainer = document.getElementById("platform-filters");

  const FILTER_COOKIE_NAME = "platformFilterPreferences";

  let seen; // Declare, initialize in fetchAndRender
  let latestDeals = [];
  let selectedPlatforms = new Set();
  let filterTouched = false;

  function loadFilterPreferences() {
    const cookieString = document.cookie || "";
    const cookie = cookieString
      .split(";")
      .map((part) => part.trim())
      .find((part) => part.startsWith(`${FILTER_COOKIE_NAME}=`));

    if (!cookie) {
      selectedPlatforms = new Set();
      filterTouched = false;
      return;
    }

    try {
      const value = decodeURIComponent(cookie.split("=")[1]);
      const parsed = JSON.parse(value);
      if (parsed && Array.isArray(parsed.selected)) {
        selectedPlatforms = new Set(parsed.selected);
        filterTouched = Boolean(parsed.touched);
        return;
      }
    } catch (error) {
      console.error("[script.js] Unable to parse filter cookie:", error);
    }

    selectedPlatforms = new Set();
    filterTouched = false;
  }

  function saveFilterPreferences() {
    try {
      const payload = {
        selected: Array.from(selectedPlatforms),
        touched: true,
      };
      const encoded = encodeURIComponent(JSON.stringify(payload));
      const expiresInSeconds = 60 * 60 * 24 * 365; // 1 year
      document.cookie = `${FILTER_COOKIE_NAME}=${encoded}; Max-Age=${expiresInSeconds}; Path=/; SameSite=Lax`;
      filterTouched = true;
    } catch (error) {
      console.error("[script.js] Unable to save filter cookie:", error);
    }
  }

  loadFilterPreferences();

  function isPlatformVisible(platform) {
    if (selectedPlatforms.size === 0) {
      return !filterTouched;
    }
    return selectedPlatforms.has(platform);
  }

  function applyFiltersAndRender() {
    render(latestDeals);
  }

  function handlePlatformToggle(event) {
    const { target } = event;
    if (!target || target.type !== "checkbox") {
      return;
    }
    const { value, checked } = target;
    if (!value) {
      return;
    }

    if (checked) {
      selectedPlatforms.add(value);
    } else {
      selectedPlatforms.delete(value);
    }

    saveFilterPreferences();
    applyFiltersAndRender();
  }

  function updatePlatformFilterOptions(deals) {
    if (!platformFiltersContainer) {
      return;
    }

    const uniquePlatforms = Array.from(
      new Set(
        (deals || [])
          .map((deal) => deal && deal.platform)
          .filter((platform) => typeof platform === "string" && platform.trim() !== "")
      )
    );

    uniquePlatforms.sort((a, b) => a.localeCompare(b));

    if (!filterTouched) {
      selectedPlatforms = new Set(uniquePlatforms);
    } else {
      const filteredSelection = Array.from(selectedPlatforms).filter((platform) => uniquePlatforms.includes(platform));
      selectedPlatforms = new Set(filteredSelection);
    }

    platformFiltersContainer.innerHTML = "";

    if (uniquePlatforms.length === 0) {
      const emptyState = document.createElement("p");
      emptyState.className = "text-sm text-gray-500";
      emptyState.textContent = "No platform filters available.";
      platformFiltersContainer.appendChild(emptyState);
      return;
    }

    uniquePlatforms.forEach((platform) => {
      const label = document.createElement("label");
      label.className = "flex items-center space-x-2 text-sm text-gray-700";

      const input = document.createElement("input");
      input.type = "checkbox";
      input.value = platform;
      input.className = "h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500";
      input.checked = selectedPlatforms.has(platform);
      input.addEventListener("change", handlePlatformToggle);

      const span = document.createElement("span");
      span.textContent = platform;

      label.append(input, span);
      platformFiltersContainer.appendChild(label);
    });
  }

  function hideFilterMenu() {
    if (!filterMenu || !filterToggleButton) {
      return;
    }
    if (!filterMenu.classList.contains("hidden")) {
      filterMenu.classList.add("hidden");
      filterToggleButton.setAttribute("aria-expanded", "false");
    }
  }

  function toggleFilterMenu() {
    if (!filterMenu || !filterToggleButton) {
      return;
    }
    const isHidden = filterMenu.classList.contains("hidden");
    if (isHidden) {
      filterMenu.classList.remove("hidden");
      filterToggleButton.setAttribute("aria-expanded", "true");
    } else {
      filterMenu.classList.add("hidden");
      filterToggleButton.setAttribute("aria-expanded", "false");
    }
  }

  function handleDocumentClick(event) {
    if (!filterMenu || !filterToggleButton) {
      return;
    }
    const target = event.target;
    if (!filterMenu.contains(target) && !filterToggleButton.contains(target)) {
      hideFilterMenu();
    }
  }

  if (filterToggleButton) {
    filterToggleButton.addEventListener("click", (event) => {
      event.stopPropagation();
      toggleFilterMenu();
    });
  }

  if (filterMenu && !document.dealsFilterOutsideClickListener) {
    document.dealsFilterOutsideClickListener = handleDocumentClick;
    document.addEventListener("click", document.dealsFilterOutsideClickListener);
  }

  async function fetchAndRender() {
    // Re-initialize 'seen' from localStorage each time deals are fetched
    seen = new Set(JSON.parse(localStorage.getItem("seenDeals") || "[]"));
    try {
      const data = await fetch(API).then((r) => r.json());
      latestDeals = Array.isArray(data) ? data : [];
      updatePlatformFilterOptions(latestDeals);
      applyFiltersAndRender();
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
    const newSeen = new Set(seen);

    const dealsToRender = (deals || []).filter((deal) => {
      if (!deal) {
        return false;
      }
      return isPlatformVisible(deal.platform);
    });

    dealsToRender.forEach((d) => {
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
        seen.add(d.id);
        newSeen.add(d.id);
      }
    });
    // Update localStorage once after processing all deals for the current render cycle
    localStorage.setItem("seenDeals", JSON.stringify(Array.from(newSeen)));
  }

  // Initial fetch and render
  fetchAndRender();
  // Set up polling if not in a test environment or if explicitly allowed
  if (typeof jest === 'undefined') { // Simple check; could be more robust
    setInterval(fetchAndRender, 60 * 1000);
  }

  // Expose for testing
  window.fetchAndRenderForTest = fetchAndRender;
  window.applyFiltersAndRenderForTest = applyFiltersAndRender;
  window.updatePlatformFilterOptionsForTest = updatePlatformFilterOptions;

} // End of initialization check
