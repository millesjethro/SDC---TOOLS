(() => {
  const button = document.getElementById("rocketGrabBtn");
  const status = document.getElementById("rocketGrabStatus");

  button.addEventListener("click", async () => {
    button.disabled = true;
    status.classList.remove("error", "ok");
    status.textContent = "Reading profile…";

    try {
      const tab = await activeTab();
      const current = tab?.url && new URL(tab.url);
      if (!tab?.id || !current || !/^https?:$/.test(current.protocol)
        || !/(^|\.)rocketreach\.co$/i.test(current.hostname)) {
        throw new Error("Open a RocketReach result first.");
      }

      const [injection] = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => {
          const card = document.querySelector("[data-profile-card-id]");
          const name = document.getElementById("profile-name");
          return { id: card?.getAttribute("data-profile-card-id"), name: name?.innerText };
        },
      });
      const { id, name } = injection?.result ?? {};
      const slug = name?.toLowerCase().replace(/[^a-z0-9\s]/g, "").trim().replace(/\s+/g, "-");
      if (!slug || !id?.trim()) throw new Error("Could not find a RocketReach profile card.");

      await chrome.tabs.update(tab.id, { url: "https://rocketreach.co/" + slug + "-email_" + encodeURIComponent(id.trim()) });
      status.textContent = "RocketReach profile opened.";
      status.classList.add("ok");
    } catch (error) {
      status.textContent = error.message || "Could not open the RocketReach profile.";
      status.classList.add("error");
    } finally {
      button.disabled = false;
    }
  });
})();
