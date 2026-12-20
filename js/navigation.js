// The native menus also work without this click-away and Escape behavior.
const menus = document.querySelectorAll("header details");

document.addEventListener("click", (event) => {
  for (const menu of menus) {
    if (!menu.contains(event.target) || event.target.closest("a")) {
      menu.open = false;
    }
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  for (const menu of menus) {
    if (menu.open) {
      menu.open = false;
      menu.querySelector("summary").focus();
    }
  }
});
