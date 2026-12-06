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

  const showTeacherLogin = () => setView(`
    <button class="back-link" data-action="home">← Back to home</button>
    <div class="teacher-login-wrap">
      <div class="teacher-login-card">
        <div class="teacher-login-mark">EC</div>
        <p class="eyebrow">ENGLISH CHECK · ADMINISTRATION</p>
        <h2 class="view-title">Teacher Login</h2>
        <p class="view-description">Sign in to manage exercises, answer keys and student progress.</p>
        <form class="teacher-login-form">
          <label for="teacherEmail">Email address</label>
          <input id="teacherEmail" type="email" placeholder="Enter your teacher email" autocomplete="username" required>
          <label for="teacherPassword">Password</label>
          <input id="teacherPassword" type="password" placeholder="Enter your password" autocomplete="current-password" required>
          <button class="teacher-submit" type="submit" disabled>Login</button>
        </form>
        <p class="login-setup-note">Teacher sign-in will be activated after the secure account is created and connected.</p>
      </div>
    </div>`);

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

  const sampleQuestions = [
    { text: "The man wants to book a tour for __________ days.", options: ["Two", "Three", "Four"] },
    { text: "They will arrive in Paris __________.", options: ["In the morning", "In the afternoon", "At night"] },
    { text: "He prefers a private tour because of __________.", options: ["Special packages", "Their baby", "Suitable timing"] },
    { text: "The man is interested in __________.", options: ["Historical places", "Culture", "Sport"] },
    { text: "The Louvre Museum ticket costs __________.", options: ["$100", "$80", "$250"] },
    { text: "On the second day, they will visit the __________.", options: ["Stade de France Stadium", "Eiffel Tower", "Versailles Palace"] },
    { text: "In the palace, they won’t be able to see the __________.", options: ["Fountain show", "Gardens", "Queen’s room"] }
  ];

  const showExercise = (type, number) => {
    if (type === "Listening 1" && Number(number) === 1) {
      setView(`
        <button class="back-link" data-action="exercises" data-type="${type}">← Back to ${type}</button>
        <p class="eyebrow">GRADE 11 · LISTENING 1</p>
        <h2 class="view-title">Exercise ${number}</h2>
        <p class="view-description">You are going to hear a conversation between a travel agent and a customer.<br>Listen and choose the correct answer.</p>
        <div class="audio-placeholder"><span>♫</span><div><strong>Audio recording</strong><small>The recording will be connected from Supabase later.</small></div></div>
        <div class="listening-questions" dir="ltr">
          ${sampleQuestions.map((question, index) => `
            <section class="question-card">
              <h3><span>${index + 1}.</span> ${question.text}</h3>
              <div class="answer-options">
                ${question.options.map((option, optionIndex) => `
                  <label class="answer-option">
                    <input type="radio" name="question-${index + 1}" value="${optionIndex}">
                    <span class="custom-radio" aria-hidden="true"></span>
                    <span>${option}</span>
                  </label>`).join("")}
              </div>
            </section>`).join("")}
        </div>`);
      return;
    }

    setView(`
      <button class="back-link" data-action="exercises" data-type="${type}">← Back to ${type}</button>
      <p class="eyebrow">${type.toUpperCase()}</p>
      <h2 class="view-title">Exercise ${number}</h2>
      <div class="empty-exercise"><span class="empty-icon">♫</span><h3>This exercise is not ready yet.</h3><p>The audio recording and questions will be added here.</p></div>`);
  };

  document.getElementById("teacherLoginButton")?.addEventListener("click", showTeacherLogin);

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