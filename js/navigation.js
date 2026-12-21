const menus = document.querySelectorAll("header details");

function closeOtherMenus(event) {
  for (const menu of menus) {
    if (!menu.contains(event.target) || (event.type === "click" && event.target.closest("a"))) {
      menu.open = false;
    }
  }
}

document.addEventListener("focusin", closeOtherMenus);
document.addEventListener("click", closeOtherMenus);

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  for (const menu of menus) {
    if (menu.open) {
      menu.open = false;
      menu.querySelector("summary").focus();
    }
  }
});

// Both homepages use the same section IDs. Keep the static link as the fallback.
const languageMenu = document.querySelector(".home-header .language");
if (languageMenu) {
  const link = languageMenu.querySelector("a");
  function syncSection() {
    link.hash = document.querySelector("main > section:target")?.id || "";
  }

  syncSection();
  window.addEventListener("hashchange", syncSection);
  window.addEventListener("pageshow", syncSection);

  // Scrolling by hand can leave an old fragment in the address bar.
  languageMenu.addEventListener("toggle", () => {
    if (!languageMenu.open) return;
    const headerBottom = languageMenu.closest("header").getBoundingClientRect().bottom;
    const target = document.querySelector("main > section:target");
    if (target) {
      const rect = target.getBoundingClientRect();
      if (rect.bottom > headerBottom && rect.top < window.innerHeight) return;
    }
    const sections = Array.from(document.querySelectorAll("main > section"));
    const current = sections.find(section => section.getBoundingClientRect().bottom > headerBottom + 1);
    link.hash = current?.id || "";
  });
}

document.documentElement.classList.add("nav-ready");
