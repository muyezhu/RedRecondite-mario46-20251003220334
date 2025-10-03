if (typeof window.dealsScriptInitialized === 'undefined') {
  window.dealsScriptInitialized = true;

  const API = "/deals";
  const tbody = document.getElementById("deals-table");
  const hamburgerMenu = document.getElementById("hamburger-menu");
  const sidebar = document.getElementById("filter-sidebar");
  const mainContent = document.getElementById("main-content");
  const overlay = document.getElementById("overlay");
  const platformFilterOptions = document.getElementById("platform-filter-options");

  let seen;
  let allDeals = [];
  let platformEmojis = [];

  function setCookie(name, value, days) {
    let expires = "";
    if (days) {
      const date = new Date();
      date.setTime(date.getTime() + (days * 24 * 60 * 60 * 1000));
      expires = "; expires=" + date.toUTCString();
    }
    document.cookie = name + "=" + encodeURIComponent(value || "") + expires + "; path=/";
  }

  function getCookie(name) {
    const nameEQ = name + "=";
    const ca = document.cookie.split(';');
    for (let i = 0; i < ca.length; i++) {
      let c = ca[i];
      while (c.charAt(0) === ' ') c = c.substring(1, c.length);
      if (c.indexOf(nameEQ) === 0) return decodeURIComponent(c.substring(nameEQ.length, c.length));
    }
    return null;
  }

  function toggleSidebar() {
    sidebar.classList.toggle("-translate-x-full");
    overlay.classList.toggle("hidden");
    if (!sidebar.classList.contains("-translate-x-full")) {
      mainContent.classList.add("translate-x-64");
    } else {
      mainContent.classList.remove("translate-x-64");
    }
  }

  async function fetchAndRender() {
    seen = new Set(JSON.parse(localStorage.getItem("seenDeals") || "[]"));
    try {
      const data = await fetch(API).then((r) => r.json());
      allDeals = data;
      populatePlatformFilters();
      render(allDeals);
    } catch (e) {
      console.error("[script.js] Error fetching deals:", e);
    }
  }

  function populatePlatformFilters() {
    platformEmojis = [...new Set(allDeals.map(d => d.platform))].sort();
    const savedFilters = JSON.parse(getCookie("platformFilters") || "[]");

    platformFilterOptions.innerHTML = "";
    platformEmojis.forEach(emoji => {
      const div = document.createElement("div");
      div.className = "flex items-center";
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.id = `platform-${emoji}`;
      checkbox.value = emoji;
      checkbox.className = "mr-2";
      if (savedFilters.includes(emoji)) {
        checkbox.checked = true;
      }
      checkbox.addEventListener('change', handleFilterChange);

      const label = document.createElement("label");
      label.htmlFor = `platform-${emoji}`;
      label.textContent = emoji;

      div.appendChild(checkbox);
      div.appendChild(label);
      platformFilterOptions.appendChild(div);
    });
  }

  function handleFilterChange() {
    const selectedFilters = Array.from(platformFilterOptions.querySelectorAll("input:checked")).map(cb => cb.value);
    setCookie("platformFilters", JSON.stringify(selectedFilters), 7);
    render(allDeals);
  }

  function render(deals) {
    if (!tbody) {
      console.error("[script.js] Table body ('tbody' variable) is null in render(). Ensure #deals-table exists when script loads.");
      return;
    }

    const savedFilters = JSON.parse(getCookie("platformFilters") || "[]");
    const filteredDeals = savedFilters.length > 0
      ? deals.filter(d => savedFilters.includes(d.platform))
      : deals;

    tbody.innerHTML = "";
    const newSeen = [...seen];

    filteredDeals.forEach((d) => {
      const tr = document.createElement("tr");
      tr.dataset.dealId = d.id;

      let rowClasses = "transition-opacity duration-1000 hover:bg-gray-50";

      if (seen.has(d.id)) {
        rowClasses += " opacity-50";
      } else {
        rowClasses += " opacity-100";
      }

      if (d.url && d.url.trim() !== "") {
        tr.onclick = () => window.open(d.url, "_blank");
        rowClasses += " cursor-pointer";
      } else {
        tr.style.cursor = "default";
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

      if (!seen.has(d.id)) {
        seen.add(d.id);
        newSeen.push(d.id);
      }
    });

    localStorage.setItem("seenDeals", JSON.stringify(Array.from(newSeen)));
  }

  hamburgerMenu.addEventListener("click", toggleSidebar);
  overlay.addEventListener("click", toggleSidebar);

  fetchAndRender();
  if (typeof jest === 'undefined') {
    setInterval(fetchAndRender, 60 * 1000);
  }

  window.fetchAndRenderForTest = fetchAndRender;
}