document.addEventListener("DOMContentLoaded", () => {
  const cards = document.querySelectorAll("[data-section]");
  cards.forEach((card) => {
    card.addEventListener("click", (event) => {
      event.preventDefault();
      const section = card.dataset.section;
      window.alert(section + " will be available here soon.");
    });
  });
});