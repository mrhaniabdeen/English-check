document.addEventListener("DOMContentLoaded", () => {
  const main = document.querySelector(".main-content");
  const homeContent = Array.from(main.children);
  const listeningView = document.createElement("section");
  listeningView.className = "content-view";
  listeningView.hidden = true;
  main.insertBefore(listeningView, main.querySelector(".footer"));

  const setView = (html) => {
    homeContent.forEach((el) => { el.hidden = true; });
    listeningView.hidden = false;
    listeningView.innerHTML = html;
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const showHome = () => {
    listeningView.hidden = true;
    homeContent.forEach((el) => { el.hidden = false; });
  };

  const showListeningTypes = () => setView(`
    <button class="back-link" data-action="home">← Back to home</button>
    <p class="eyebrow">LISTENING PRACTICE</p>
    <h2 class="view-title">Choose a question type</h2>
    <p class="view-description">Select the type of listening questions you want to practise.</p>
    <div class="type-grid">
      <button class="type-card" data-type="Listening 1"><span class="type-number">01</span><span><strong>Listening 1</strong><small>Open the exercises for this question type.</small></span><span class="card-arrow">→</span></button>
      <button class="type-card" data-type="Listening 2"><span class="type-number">02</span><span><strong>Listening 2</strong><small>Open the exercises for this question type.</small></span><span class="card-arrow">→</span></button>
    </div>`);

  const showExercises = (type) => setView(`
    <button class="back-link" data-action="types">← Back to Listening</button>
    <p class="eyebrow">LISTENING PRACTICE</p>
    <h2 class="view-title">${type}</h2>
    <p class="view-description">Choose an exercise to begin.</p>
    <div class="exercise-list">
      ${[1,2,3].map(n => `<button class="exercise-row" data-exercise="${n}" data-type="${type}"><span class="exercise-number">${n}</span><strong>Exercise ${n}</strong><span class="exercise-arrow">→</span></button>`).join("")}
    </div>`);

  const showExercise = (type, number) => setView(`
    <button class="back-link" data-action="exercises" data-type="${type}">← Back to ${type}</button>
    <p class="eyebrow">${type.toUpperCase()}</p>
    <h2 class="view-title">Exercise ${number}</h2>
    <div class="empty-exercise"><span class="empty-icon">♫</span><h3>This exercise is not ready yet.</h3><p>The audio recording and questions will be added here.</p></div>`);

  main.addEventListener("click", (event) => {
    const card = event.target.closest("[data-section]");
    if (card) {
      event.preventDefault();
      if (card.dataset.section === "Listening") showListeningTypes();
      else window.alert(card.dataset.section + " will be available here soon.");
      return;
    }
    const action = event.target.closest("[data-action]");
    if (action) {
      if (action.dataset.action === "home") showHome();
      if (action.dataset.action === "types") showListeningTypes();
      if (action.dataset.action === "exercises") showExercises(action.dataset.type);
      return;
    }
    const exercise = event.target.closest("[data-exercise]");
    if (exercise) { showExercise(exercise.dataset.type, exercise.dataset.exercise); return; }
    const type = event.target.closest("[data-type]:not([data-action])");
    if (type) showExercises(type.dataset.type);
  });
});