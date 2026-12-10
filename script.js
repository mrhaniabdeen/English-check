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
    const heading = main.querySelector(".welcome-section h1");
    const grade = main.querySelector(".grade-pill strong");
    if (heading) heading.innerHTML = currentStudentProfile
      ? 'Welcome back, <span>' + escapeHtml(currentStudentProfile.full_name) + '</span>! <span class="wave">✦</span>'
      : 'Welcome back, <span>Student!</span> <span class="wave">✦</span>';
    if (grade) grade.textContent = currentStudentProfile ? 'Grade ' + currentStudentProfile.grade + ' · Semester ' + currentStudentProfile.semester : 'Not assigned';
  };

  const SUPABASE_URL = "https://reyxzgiqvucemyjtcjwc.supabase.co";
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_oi2xCUvojqpEKNEsDKG9fw_a6amOWvv";
  const TEACHER_EMAIL = "mr.haniabdeen@gmail.com";
  const supabaseClient = window.supabase?.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

  const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));


  const renderTeacherBreadcrumb = (containerId, items) => {
    const host = document.getElementById(containerId);
    if (!host) return;
    host.innerHTML = items.map((item, index) => index === items.length - 1
      ? '<span class="teacher-breadcrumb-current" aria-current="page">' + escapeHtml(item.label) + '</span>'
      : '<button type="button" class="teacher-breadcrumb-link" data-crumb-index="' + index + '">' + escapeHtml(item.label) + '</button><span class="teacher-breadcrumb-separator" aria-hidden="true">›</span>'
    ).join("");
    host.onclick = event => {
      const button = event.target.closest("[data-crumb-index]");
      if (button) items[Number(button.dataset.crumbIndex)]?.action?.();
    };
  };
  const teacherSections = ["Listening", "Grammar and Vocabulary", "Reading", "Writing", "Exams Models"];
  const getTeacherTypes = (grade, section) => {
    if (section === "Writing") return ({10:["Chart Description","Email"],11:["Informative Essay","Email"],12:["Evaluative Writing","Narrative Writing"]}[Number(grade)] || ["Informative Essay"]);
    return getQuestionTypes(grade, section);
  };
  const getWritingTypeLabel = (grade, type) => type;

  let currentStudentProfile = null;
  let teacherSessionActive = false;
  // Temporary passwords exist only in this page session and are never saved to the database.
  const temporaryStudentPasswords = new Map();

  let teacherExercises = [];

  const studentEmailFromCode = (code) => String(code || "").trim().toLowerCase() + "@students.englishcheck.app";

  const setStudentHeader = () => {
    const button = document.getElementById("studentLoginButton");
    if (button) button.textContent = currentStudentProfile ? "Student Logout" : "Student Login";
  };

  const showStudentLogin = (message = "") => {
    setView(
      '<button class="back-link" data-action="home">← Back to home</button>' +
      '<div class="teacher-login-wrap"><div class="teacher-login-card">' +
      '<div class="teacher-login-mark">EC</div><p class="eyebrow">ENGLISH CHECK · STUDENT AREA</p>' +
      '<h2 class="view-title">Student Login</h2><p class="view-description">Enter your student code and the temporary password provided by your teacher.</p>' +
      '<form class="teacher-login-form" id="studentLoginForm"><label for="studentCode">Student code</label>' +
      '<input id="studentCode" type="text" placeholder="e.g. Gr10A001" autocomplete="username" required>' +
      '<label for="studentPassword">Password</label><input id="studentPassword" type="password" placeholder="Enter your password" autocomplete="current-password" required>' +
      '<button class="teacher-submit" type="submit">Login</button><p class="teacher-login-error" id="studentLoginError" role="alert">' + escapeHtml(message) + '</p></form></div></div>');
    document.getElementById("studentLoginForm")?.addEventListener("submit", async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const button = form.querySelector('button[type="submit"]');
      const errorBox = document.getElementById("studentLoginError");
      const code = document.getElementById("studentCode").value.trim();
      const password = document.getElementById("studentPassword").value;
      button.disabled = true; button.textContent = "Signing in..."; errorBox.textContent = "";
      try {
        const { data, error } = await supabaseClient.auth.signInWithPassword({ email: studentEmailFromCode(code), password });
        if (error || !data.user) throw new Error("The student code or password is incorrect.");
        if ((data.user.email || "").toLowerCase() === TEACHER_EMAIL) { await supabaseClient.auth.signOut(); throw new Error("Please use Teacher Login for this account."); }
        const { data: profile, error: profileError } = await supabaseClient.from("student_profiles").select("id,full_name,student_code,grade,semester,must_change_password,is_active").eq("id", data.user.id).single();
        if (profileError || !profile || profile.is_active === false) { await supabaseClient.auth.signOut(); throw new Error("This student account is deactivated or unavailable. Please contact your teacher."); }
        currentStudentProfile = profile; teacherSessionActive = false; setStudentHeader();
        if (profile.must_change_password) showStudentPasswordChange(); else showHome();
      } catch (error) { errorBox.textContent = error.message || "Login failed. Please try again."; button.disabled = false; button.textContent = "Login"; }
    });
  };

  const showStudentPasswordChange = (message = "") => {
    setView(
      '<div class="teacher-login-wrap"><div class="teacher-login-card"><div class="teacher-login-mark">EC</div>' +
      '<p class="eyebrow">FIRST LOGIN · ACCOUNT SECURITY</p><h2 class="view-title">Create a new password</h2>' +
      '<p class="view-description">Before entering the learning area, choose a new password with at least 8 characters.</p>' +
      '<form class="teacher-login-form" id="studentPasswordForm"><label for="newStudentPassword">New password</label>' +
      '<input id="newStudentPassword" type="password" minlength="8" autocomplete="new-password" required>' +
      '<label for="confirmStudentPassword">Confirm new password</label><input id="confirmStudentPassword" type="password" minlength="8" autocomplete="new-password" required>' +
      '<button class="teacher-submit" type="submit">Save new password</button><p class="teacher-login-error" id="studentPasswordError" role="alert">' + escapeHtml(message) + '</p></form></div></div>');
    document.getElementById("studentPasswordForm")?.addEventListener("submit", async (event) => {
      event.preventDefault();
      const form = event.currentTarget; const button = form.querySelector('button[type="submit"]');
      const errorBox = document.getElementById("studentPasswordError");
      const password = document.getElementById("newStudentPassword").value;
      const confirmation = document.getElementById("confirmStudentPassword").value;
      if (password.length < 8) { errorBox.textContent = "The password must contain at least 8 characters."; return; }
      if (password !== confirmation) { errorBox.textContent = "The passwords do not match."; return; }
      button.disabled = true; button.textContent = "Saving..."; errorBox.textContent = "";
      try {
        const { data, error } = await supabaseClient.functions.invoke("student-change-password", { body: { password } });
        if (error) throw error;
        if (!data?.success) throw new Error(data?.error || "The password could not be changed.");
        currentStudentProfile.must_change_password = false; setStudentHeader(); showHome();
      } catch (error) { console.error("Student password change failed:", error); errorBox.textContent = error.message || "Could not save the new password. Please try again."; button.disabled = false; button.textContent = "Save new password"; }
    });
  };

  const handleStudentHeaderClick = async () => {
    if (currentStudentProfile) { await supabaseClient.auth.signOut(); currentStudentProfile = null; setStudentHeader(); showHome(); }
    else showStudentLogin();
  };

  const restoreSignedInUser = async () => {
    if (!supabaseClient) return;
    const { data } = await supabaseClient.auth.getSession(); const user = data.session?.user;
    if (!user) return;
    if ((user.email || "").toLowerCase() === TEACHER_EMAIL) { teacherSessionActive = true; return; }
    if (!(user.email || "").toLowerCase().endsWith("@students.englishcheck.app")) { await supabaseClient.auth.signOut(); return; }
    const { data: profile, error } = await supabaseClient.from("student_profiles").select("id,full_name,student_code,grade,semester,must_change_password,is_active").eq("id", user.id).single();
    if (error || !profile || profile.is_active === false) { await supabaseClient.auth.signOut(); return; }
    currentStudentProfile = profile; setStudentHeader();
    if (profile.must_change_password) showStudentPasswordChange(); else showHome();
  };
  const toDateTimeLocal = (value) => {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    const pad = (n) => String(n).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth()+1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
  };

  const getQuestionTypes = (grade, section) => {
    const g = Number(grade);
    if (section === "Reading") return g === 10 ? ["Reading 1", "Reading 2"] : ["Reading 1", "Reading 2", "Reading 3"];
    if (section === "Listening") return ["Listening 1", "Listening 2"];
    if (section === "Exams Models" && g === 10) return ["Listening 1", "Listening 2", "Grammar", "Vocabulary", "Reading 1", "Reading 2", "Writing 1", "Writing 2"];
    return ["Grammar", "Vocabulary"];
  };
  const getFixedQuestionLayout = (grade, section, questionType) => {
    const g = Number(grade);
    const mcq = (count, optionCount = 3) => Array.from({ length: count }, () => ({ type: "multiple_choice", optionCount }));
    const shortAnswers = (count) => Array.from({ length: count }, () => ({ type: "short_answer" }));
    if (g === 12 && section === "Listening" && questionType === "Listening 1") return mcq(7, 3);
    if ((g === 11 && section === "Listening" && (questionType === "Listening 1" || questionType === "Listening 2")) || (g === 12 && section === "Listening" && questionType === "Listening 2")) return [...shortAnswers(4), ...mcq(4, 3)];
    if ((g === 11 || g === 12) && section === "Grammar and Vocabulary" && questionType === "Grammar") return mcq(5, 2);
    if ((g === 11 || g === 12) && section === "Grammar and Vocabulary" && questionType === "Vocabulary") return mcq(5, 3);
    if (g === 10 && section === "Listening" && questionType === "Listening 1") return mcq(7, 3);
    if (g === 12 && section === "Reading" && questionType === "Reading 1") return Array.from({ length: 7 }, () => ({ type: "multiple_choice", optionCount: 2, fixedOptions: ["True", "False"], reading1: true }));
    if (g === 12 && section === "Reading" && questionType === "Reading 2") return mcq(8);
    if (g === 12 && section === "Reading" && questionType === "Reading 3") return [...shortAnswers(6).map(item => ({ ...item, reading3: true })), ...mcq(4).map(item => ({ ...item, reading3: true }))];
    return null;
  };
  const getEditorCorrectIndex = (answerKey, index, grade, section, questionType) => {
    if (Number(grade) === 12 && section === "Listening" && questionType === "Listening 1"
      && answerKey?.["0"] === undefined && answerKey?.[String(index + 1)] !== undefined) {
      return Number(answerKey[String(index + 1)]);
    }
    return Number(answerKey?.[String(index)] ?? 0);
  };
  const normalizeGrade12QuestionText = (value, grade, section, questionType) => {
    let text = String(value ?? "");
    if ([11, 12].includes(Number(grade)) && section === "Listening" && (questionType === "Listening 1" || questionType === "Listening 2")) {
      text = text.replace(/^\s*\d+\s*[.)]\s*/, "").replace(/\[blank\]/gi, "________________");
    }
    return text;
  };

  const isGrade12GrammarDialogue = (grade, section, type) => Number(grade) === 12 && section === "Grammar and Vocabulary" && type === "Grammar";
  const isGrade12Reading1 = (grade, section, type) => Number(grade) === 12 && section === "Reading" && type === "Reading 1";
  const isGrade12Reading2 = (grade, section, type) => Number(grade) === 12 && section === "Reading" && type === "Reading 2";
  const isGrade12Reading3 = (grade, section, type) => Number(grade) === 12 && section === "Reading" && type === "Reading 3";
  const renderGrade12GrammarEditor = (turns = [], items = []) => {
    const speakers = ["A","B","A","B","A","B","A"];
    const turnFields = speakers.map((speaker, i) => '<label>SPEAKER ' + speaker + ' · Turn ' + (i + 1) + '<textarea rows="2" data-grammar-turn="' + i + '" placeholder="Write this turn. Insert {1} to {5} where the choices belong.">' + escapeHtml(turns[i] || "") + '</textarea></label>').join("");
    const itemFields = Array.from({length:5}, (_, i) => {
      const q = items[i] || {};
      const option1 = escapeHtml(q.options?.[0] || "");
      const option2 = escapeHtml(q.options?.[1] || "");
      const correct = Number(q.correct || 0);
      return `
        <section class="editor-question grammar-choice-item">
          <strong>Item ${i + 1} · Marker {${i + 1}}</strong>
          <label>Option 1
            <input type="text" data-grammar-option="${i}-0" value="${option1}" placeholder="Enter the first word">
          </label>
          <label>Option 2
            <input type="text" data-grammar-option="${i}-1" value="${option2}" placeholder="Enter the second word">
          </label>
          <label>Correct answer
            <select data-grammar-correct="${i}">
              <option value="0" ${correct === 0 ? "selected" : ""}>Option 1</option>
              <option value="1" ${correct === 1 ? "selected" : ""}>Option 2</option>
            </select>
          </label>
        </section>`;
    }).join("");
    return '<section class="question-card grammar-dialogue-editor"><h3>Dialogue · 7 turns</h3><p>Enter the seven turns in order. Use each marker {1}, {2}, {3}, {4} and {5} exactly once.</p>' + turnFields + '<h3>Inline choices · 5 items</h3><p>For each marker, enter two words and select the correct answer.</p>' + itemFields + '</section>';
  };
  const renderQuestionEditor = (question = {}, index = 0, correctIndex = 0, questionConfig = null, answerValue = "") => {
    if (questionConfig?.reading1) return `
      <section class="editor-question reading1-editor-item" data-question-card data-fixed-kind="multiple_choice" data-option-count="2">
        <div class="editor-question-heading"><strong>Text ${index + 1}</strong></div>
        <label>Reading text<textarea data-reading-passage rows="4" placeholder="Enter the short reading text" required>${escapeHtml(question.passage_text || "")}</textarea></label>
        <label>Statement<textarea data-question-text rows="2" placeholder="Enter one statement about the text" required>${escapeHtml(question.text || "")}</textarea></label>
        <label>Correct answer<select data-correct-answer><option value="0" ${Number(correctIndex)===0?"selected":""}>True</option><option value="1" ${Number(correctIndex)===1?"selected":""}>False</option></select></label>
      </section>`;
    const kind = questionConfig?.type || (question.type === "short_answer" ? "short_answer" : "multiple_choice");
    const reading3Editor = Boolean(questionConfig?.reading3);
    const optionCount = questionConfig?.optionCount || 3;
    const options = questionConfig?.fixedOptions || (Array.isArray(question.options) ? question.options : Array(optionCount).fill(""));
    const shortAnswer = Array.isArray(answerValue) ? answerValue.join(" / ") : (typeof answerValue === "string" ? answerValue : (question.answer || ""));
    const prompt = questionConfig?.normalizePrompt ? normalizeGrade12QuestionText(question.prompt || question.text || "", questionConfig.grade || 12, "Listening", questionConfig.questionType || "Listening 2") : (question.prompt || question.text || "");
    return `
      <section class="editor-question" data-question-card data-fixed-kind="${kind}" data-option-count="${optionCount}">
        <div class="editor-question-heading"><strong>Question <span data-question-number>${index + 1}</span></strong><button type="button" class="remove-question" data-remove-question ${questionConfig?.fixed ? "hidden" : ""}>Remove</button></div>
        <label>Question text</label>
        <textarea data-question-text rows="2" placeholder="Type the question here" ${reading3Editor ? "" : "required"}>${escapeHtml(prompt)}</textarea>
        <div class="editor-options" data-mcq-fields ${kind === "short_answer" ? "hidden" : ""}>
          ${Array.from({ length: optionCount }, (_, optionIndex) => `
            <label>Option ${optionIndex + 1}
              <input data-option-index="${optionIndex}" type="text" value="${escapeHtml(options[optionIndex] || "")}" placeholder="Enter option ${optionIndex + 1}" ${questionConfig?.fixedOptions ? "readonly" : ""} ${kind === "multiple_choice" && !reading3Editor ? "required" : ""}>
            </label>`).join("")}
          <label>Correct answer</label>
          <select data-correct-answer>
            ${Array.from({ length: optionCount }, (_, optionIndex) => `<option value="${optionIndex}" ${Number(correctIndex) === optionIndex ? "selected" : ""}>Option ${optionIndex + 1}</option>`).join("")}
          </select>
        </div>
        <div data-short-answer-fields ${kind === "short_answer" ? "" : "hidden"}>
          <label>Correct short answer
            <input data-short-answer type="text" value="${escapeHtml(shortAnswer)}" placeholder="Enter the expected answer" ${kind === "short_answer" && !reading3Editor ? "required" : ""}>
          </label>
          <p class="editor-load-status">Matching ignores capital letters and extra spaces.</p>
        </div>
      </section>`;
  };


  let addExerciseGrade = null, addExerciseSection = null;
  const showAddExerciseGrades = () => {
    addExerciseGrade=null; addExerciseSection=null;
    setView('<button class="back-link" data-action="teacher-panel">← Back to Teacher Panel</button><div class="teacher-panel"><p class="eyebrow">ENGLISH CHECK · ADD EXERCISE</p><h2 class="view-title">Add a new exercise</h2><p class="view-description">Choose a grade, then a section and skill.</p><nav id="addExerciseBreadcrumb" class="teacher-breadcrumb" aria-label="Navigation path"></nav><div id="addExerciseHierarchy"></div></div>');
    const host=document.getElementById("addExerciseHierarchy");
    host.innerHTML='<div class="all-exercises-grid">'+Array.from({length:12},(_,i)=>i+1).map(g=>'<button class="type-card all-exercises-large-card" data-add-grade="'+g+'"><span class="type-number">'+g+'</span><span><strong>Grade '+g+'</strong></span></button>').join("")+'</div>';
    renderTeacherBreadcrumb("addExerciseBreadcrumb",[{label:"Add Exercise",action:showAddExerciseGrades},{label:"Choose a grade"}]);
    host.querySelectorAll("[data-add-grade]").forEach(b=>b.addEventListener("click",()=>renderAddExerciseSections(Number(b.dataset.addGrade))));
  };
  const showAddExerciseGradesFromGrade = grade => { showAddExerciseGrades(); renderAddExerciseSections(grade); };
  const showAddExerciseGradesFromSection = (grade,section) => { showAddExerciseGrades(); renderAddExerciseSections(grade); renderAddExerciseTypes(grade,section); };
  const renderAddExerciseSections = grade => {
    addExerciseGrade=grade; addExerciseSection=null;
    const host=document.getElementById("addExerciseHierarchy"); if(!host)return;
    renderTeacherBreadcrumb("addExerciseBreadcrumb",[{label:"Add Exercise",action:showAddExerciseGrades},{label:"Grade "+grade},{label:"Choose a section"}]);
    host.innerHTML='<div class="all-exercises-grid">'+teacherSections.map(section=>'<button class="type-card all-exercises-large-card" data-add-section="'+escapeHtml(section)+'"><span class="type-number">›</span><span><strong>'+escapeHtml(section)+'</strong></span></button>').join("")+'</div>';
    host.querySelectorAll("[data-add-section]").forEach(b=>b.addEventListener("click",()=>renderAddExerciseTypes(grade,b.dataset.addSection)));
  };
  const renderAddExerciseTypes = (grade,section) => {
    addExerciseGrade=grade; addExerciseSection=section;
    const host=document.getElementById("addExerciseHierarchy"); if(!host)return;
    const types=getTeacherTypes(grade,section);
    renderTeacherBreadcrumb("addExerciseBreadcrumb",[{label:"Add Exercise",action:showAddExerciseGrades},{label:"Grade "+grade,action:()=>renderAddExerciseSections(grade)},{label:section},{label:"Choose a type"}]);
    host.innerHTML='<div class="all-exercises-grid">'+types.map(type=>'<button class="type-card all-exercises-large-card" data-add-type="'+escapeHtml(type)+'"><span class="type-number">›</span><span><strong>'+escapeHtml(section === "Writing" ? getWritingTypeLabel(grade,type) : type)+'</strong></span></button>').join("")+'</div>';
    host.querySelectorAll("[data-add-type]").forEach(b=>b.addEventListener("click",()=>showExerciseEditor({grade,semester:1,section,question_type:b.dataset.addType},{})));
  };

  const showExerciseEditor = (exercise = null, answerKey = {}, restoreAfterSave = false) => {
    let savedContent = exercise?.content;
    if (typeof savedContent === "string") {
      try { savedContent = JSON.parse(savedContent); } catch (_) { savedContent = null; }
    }
    const isEditing = Boolean(exercise?.id);
    const isWriting = (exercise?.section || "Listening") === "Writing";
    const initialGrade = Number(exercise?.grade || 11);
    const writingTypesForGrade = (grade) => ({
      10: ["Chart Description", "Email"],
      11: ["Informative Essay", "Email"],
      12: ["Evaluative Writing", "Narrative Writing"]
    }[Number(grade)] || ["Informative Essay"]);
    const allowedWritingTypes = writingTypesForGrade(initialGrade);
    const initialWritingType = allowedWritingTypes.includes(exercise?.question_type) ? exercise.question_type : allowedWritingTypes[0];
    const rawContent = Array.isArray(savedContent) && savedContent.length
      ? savedContent
      : (isWriting ? [{ type: "writing", prompt: "", min_words: 100, max_score: 10, guiding_questions: [] }] : [{ text: "", options: ["", "", ""] }]);
    const initialSection = exercise?.section || "Listening";
    const initialQuestionType = exercise?.question_type || (initialSection === "Reading" ? "Reading 1" : initialSection === "Grammar and Vocabulary" ? "Grammar" : "Listening 1");
    const initialFixedLayout = getFixedQuestionLayout(initialGrade, initialSection, initialQuestionType);
    const content = initialFixedLayout ? initialFixedLayout.map((config, index) => {
      const existing = rawContent[index] || {};
      return config.type === "short_answer"
        ? { ...existing, type: "short_answer" }
        : { ...existing, type: "multiple_choice", options: config.fixedOptions || (Array.isArray(existing.options) ? existing.options.slice(0, config.optionCount) : Array(config.optionCount).fill("")) };
    }) : rawContent;
    const writingTask = content[0] || {};
    const initialGrammarTurns = Array.isArray(rawContent[0]?.dialogue_turns) ? rawContent[0].dialogue_turns : [];
    const initialGrammarItems = content.map((item, index) => ({ options: item.options || ["",""], correct: Number(answerKey[String(index)] || 0) }));
    setView(`
      <button class="back-link" data-action="${deletedItemsReturnToList && exercise?.id ? "deleted-items-current" : allExercisesReturnToList ? "all-exercises-current" : "teacher-panel"}">← ${deletedItemsReturnToList && exercise?.id ? "Back to Deleted Items" : allExercisesReturnToList && exercise?.id ? "Back to exercises" : "Back to Teacher Panel"}</button>
      <div class="teacher-panel">
        <p class="eyebrow">ENGLISH CHECK · EXERCISE EDITOR</p>
        <nav id="exerciseEditorBreadcrumb" class="teacher-breadcrumb" aria-label="Navigation path"></nav><h2 class="view-title">${isEditing ? "Edit exercise" : "Add a new exercise"}</h2>
        <p class="view-description">Enter the exercise details. Writing activities use separate instructions, chart/material and writing-task fields.</p>
        <form id="exerciseEditorForm" class="exercise-editor-form" data-exercise-id="${exercise?.id || ""}" data-restore-after-save="${restoreAfterSave ? "true" : "false"}">
          <div class="editor-meta-grid">
            <label>Grade
              <select name="grade" required>${[1,2,3,4,5,6,7,8,9,10,11,12].map((grade) => `<option value="${grade}" ${Number(exercise?.grade || 11) === grade ? "selected" : ""}>Grade ${grade}</option>`).join("")}</select>
            </label>
            <label>Semester
              <select name="semester" required><option value="1" ${Number(exercise?.semester || 1) === 1 ? "selected" : ""}>Semester 1</option><option value="2" ${Number(exercise?.semester || 1) === 2 ? "selected" : ""}>Semester 2</option></select>
            </label>
            <label>Section
              <select name="section" required>${["Listening","Grammar and Vocabulary","Reading","Writing","Exams Models"].map((section) => `<option value="${section}" ${(exercise?.section || "Listening") === section ? "selected" : ""}>${section}</option>`).join("")}</select>
            </label>
            <label>Skill / Component
              <select name="question_type" required>
${(isWriting ? allowedWritingTypes : getQuestionTypes(initialGrade, exercise?.section || "Listening")).map((type) => `<option value="${type}" ${(isWriting ? initialWritingType : (exercise?.question_type || ((exercise?.section || "Listening") === "Reading" ? "Reading 1" : "Listening 1"))) === type ? "selected" : ""}>${escapeHtml(isWriting ? getWritingTypeLabel(initialGrade,type) : type)}</option>`).join("")}
              </select>
            </label>
            <label>Exercise number
              <select name="exercise_number" required>
                ${Array.from({ length: 30 }, (_, index) => index + 1).map((number) => `<option value="${number}" ${Number(exercise?.exercise_number || 1) === number ? "selected" : ""}>Exercise ${number}</option>`).join("")}
              </select>
            </label>
          </div>
          <section id="grade12Reading1NumberSettings" class="grade12-listening1-settings" hidden><label>Exercise number (automatic)<input id="grade12Reading1NumberDisplay" type="text" readonly></label></section>
          <section id="grade12Reading2NumberSettings" class="grade12-listening1-settings" hidden><label>Exercise number (automatic)<input id="grade12Reading2NumberDisplay" type="text" readonly></label></section>
          <section id="grade12Reading3NumberSettings" class="grade12-listening1-settings" hidden><label>Exercise number (automatic)<input id="grade12Reading3NumberDisplay" type="text" readonly></label></section>
          <section id="grade12WritingNumberSettings" class="grade12-listening1-settings" hidden><label>Exercise number (automatic)<input id="grade12WritingNumberDisplay" type="text" readonly></label></section>
          <section id="grade12VocabularyNumberSettings" class="grade12-listening1-settings" hidden>
            <label>Exercise number (automatic)
              <input id="grade12VocabularyNumberDisplay" type="text" value="" readonly>
            </label>
          </section>
          <section id="grade12Listening1Settings" class="grade12-listening1-settings" hidden>
            <label>Exercise number (automatic)
              <input id="grade12Listening1NumberDisplay" type="text" value="" readonly>
            </label>
            <div id="grade12Listening1OpenAtSlot"></div>
            <label>Retry delay
              <div class="retry-delay-custom">
                <input id="grade12RetryDelayValue" type="number" min="0" step="1" value="0" aria-label="Retry delay amount">
                <select id="grade12RetryDelayUnit" aria-label="Retry delay unit">
                  <option value="minutes">Minute</option>
                  <option value="hours">Hour</option>
                  <option value="days">Day</option>
                  <option value="months">Month</option>
                </select>
              </div>
            </label>
            <label>Maximum audio listens
              <select id="grade12MaxListens">
                ${Array.from({ length: 10 }, (_, index) => { const number = index + 1; return '<option value="' + number + '" ' + (Number(exercise?.max_listens ?? 2) === number ? "selected" : "") + '>' + number + ' time' + (number === 1 ? "" : "s") + '</option>'; }).join("")}
              </select>
            </label>
          </section>
          <label>Exercise title
            <input name="title" type="text" value="Exercise ${Number(exercise?.exercise_number || 1)}" readonly required>
          </label>
          <label id="standardInstructionsLabel">Instructions
            <textarea name="instructions" rows="2" placeholder="Write the instructions shown to students">${escapeHtml(exercise?.instructions || "")}</textarea>
          </label>
          <div id="grade12VocabularyInstruction" class="grade12-listening2-part-instruction" hidden>Read the following text. For each item, choose the correct answer.</div>
          <div id="grade12Reading1Instruction" class="grade12-listening2-part-instruction" hidden>Read the following texts. For each statement, choose True or False.</div>
          <div id="grade12Reading2Instruction" class="grade12-listening2-part-instruction" hidden>Read the following text, then choose the correct answer.</div>
          <div id="grade12Reading3Instruction" class="grade12-listening2-part-instruction" hidden>Read the following text, then answer the questions.</div>
          <div id="grade12Listening2PartOneInstruction" class="grade12-listening2-part-instruction" hidden>Listen to Part 1 and write a short answer.</div>
          <div class="editor-meta-grid">
            <label>Time limit (minutes) · Leave blank for no limit
              <input name="time_limit_minutes" type="number" min="1" step="1" placeholder="No time limit" value="${exercise?.time_limit_minutes ?? (!exercise?.id && Number(initialGrade) === 12 && initialSection === "Reading" && initialQuestionType === "Reading 3" ? 15 : "")}">
            </label>
            <label>Exercise opens at · Leave blank to open immediately
              <input name="available_at" type="datetime-local" value="${toDateTimeLocal(exercise?.available_at)}">
            </label>
          </div>
          <label id="standardRetryDelayLabel">Retry delay
            <div class="retry-delay-custom">
              <input id="standardRetryDelayValue" type="number" min="0" step="1" value="${!exercise?.id && Number(initialGrade) === 12 && initialSection === "Reading" && initialQuestionType === "Reading 3" ? 1 : Number(exercise?.retry_delay_minutes || 0) % 43200 === 0 && Number(exercise?.retry_delay_minutes || 0) > 0 ? Number(exercise.retry_delay_minutes) / 43200 : Number(exercise?.retry_delay_minutes || 0) % 1440 === 0 && Number(exercise?.retry_delay_minutes || 0) > 0 ? Number(exercise.retry_delay_minutes) / 1440 : Number(exercise?.retry_delay_minutes || 0) % 60 === 0 && Number(exercise?.retry_delay_minutes || 0) > 0 ? Number(exercise.retry_delay_minutes) / 60 : Number(exercise?.retry_delay_minutes || 0)}" aria-label="Retry delay amount">
              <select id="standardRetryDelayUnit" aria-label="Retry delay unit">
                <option value="minutes" ${(!exercise?.id && Number(initialGrade) === 12 && initialSection === "Reading" && initialQuestionType === "Reading 3") ? "" : (!Number(exercise?.retry_delay_minutes || 0) || Number(exercise.retry_delay_minutes) % 60 !== 0 ? "selected" : "")}>Minutes</option>
                <option value="hours" ${(!exercise?.id && Number(initialGrade) === 12 && initialSection === "Reading" && initialQuestionType === "Reading 3") || (Number(exercise?.retry_delay_minutes || 0) > 0 && Number(exercise.retry_delay_minutes) % 60 === 0 && Number(exercise.retry_delay_minutes) % 1440 !== 0) ? "selected" : ""}>Hours</option>
                <option value="days" ${Number(exercise?.retry_delay_minutes || 0) > 0 && Number(exercise.retry_delay_minutes) % 1440 === 0 && Number(exercise.retry_delay_minutes) % 43200 !== 0 ? "selected" : ""}>Days</option>
                <option value="months" ${Number(exercise?.retry_delay_minutes || 0) > 0 && Number(exercise.retry_delay_minutes) % 43200 === 0 ? "selected" : ""}>Months</option>
              </select>
            </div>
          </label>
          <section id="writingSetup" ${isWriting ? "" : "hidden"} class="question-card">
            <h3>Writing task setup</h3>
            <label id="writingChartLabel">Chart / Visual information<textarea name="writing_chart" rows="5" placeholder="Enter chart data or information to display to students">${escapeHtml(writingTask.chart || "")}</textarea></label>
            <label id="writingPromptLabel">Writing task / Topic<textarea name="writing_prompt" rows="3" placeholder="Write the topic shown to students">${escapeHtml(writingTask.prompt || writingTask.text || "")}</textarea></label>
            <div class="editor-meta-grid">
              <label>Minimum words<input name="writing_min_words" type="number" min="1" max="2000" value="${Number(writingTask.min_words || 100)}"></label>
              <label>Total marks<input name="writing_max_score" type="number" min="1" max="100" value="${Number(writingTask.max_score || 10)}"></label>
            </div>
            <label>Ideas (optional · one per line)<textarea name="writing_guides" rows="4" placeholder="Enter optional ideas to help students">${escapeHtml(Array.isArray(writingTask.guiding_questions) ? writingTask.guiding_questions.join("\n") : "")}</textarea></label>
          </section>
          <div id="grammarDialogueSetup" hidden></div>
          <div id="mcqSetup" ${isWriting ? "hidden" : ""}>
            <section id="vocabularyPassageSetup" class="question-card" hidden>
              <h3>Vocabulary passage</h3>
              <label>Text with gaps {1} to {5}
                <textarea data-vocabulary-passage rows="7" placeholder="Write the complete passage and insert {1}, {2}, {3}, {4} and {5} where students choose the answers.">${escapeHtml(rawContent[0]?.passage_text || "")}</textarea>
              </label>
            </section>
            <section id="grade12Reading2PassageSetup" class="question-card" hidden>
              <h3>Reading passage</h3>
              <label>Complete reading text
                <textarea data-reading2-passage rows="10" placeholder="Enter the complete Reading 2 passage.">${escapeHtml(rawContent[0]?.passage_text || "")}</textarea>
              </label>
            </section>
            <section id="grade12Reading3PassageSetup" class="question-card" hidden>
              <h3>Reading 3 passage</h3>
              <label>Informative text · 400–450 words · 6 paragraphs
                <textarea data-reading3-passage rows="16" placeholder="Enter the complete informative text (400–450 words, in six paragraphs).">${escapeHtml(rawContent[0]?.passage_text || "")}</textarea>
              </label>
              
            </section>
            <div class="editor-questions-heading"><h3>Questions</h3><button type="button" class="add-question-button" id="addQuestionButton">+ Add question</button></div>
            <div id="editorQuestions">${content.map((question, index) => renderQuestionEditor(question, index, getEditorCorrectIndex(answerKey, index, initialGrade, initialSection, initialQuestionType), initialFixedLayout ? { ...initialFixedLayout[index], fixed: true, normalizePrompt: initialSection === "Listening", questionType: initialQuestionType, grade: initialGrade } : null, answerKey[String(index)] ?? "")).join("")}</div>
          </div>
          <section id="grade12AudioUpload" class="grade12-audio-upload" hidden>
            <label>Audio file
              <input id="grade12AudioFile" type="file" accept="audio/*">
            </label>
            <p id="grade12AudioFileName" class="editor-load-status">${escapeHtml(exercise?.audio_file_path ? exercise.audio_file_path.split("/").pop() : "No audio file selected.")}</p>
            <audio id="grade12AudioPreview" controls preload="metadata" ${exercise?.audio_file_path ? "" : "hidden"}></audio>
            <p class="editor-load-status">Upload an audio file for students to listen to during this activity.</p>
          </section>
          <label class="publish-toggle" id="standardPublishToggle"><input name="is_published" type="checkbox" ${exercise?.is_published ? "checked" : ""}> Publish this exercise for students</label>
          <div class="editor-actions">
            <button class="teacher-submit" id="standardSaveExerciseButton" type="submit">Save exercise</button>
            <button class="grade12-save-draft-button" id="grade12SaveDraftButton" type="submit" data-publish-now="false" hidden>Save the Activity</button>
            <button class="grade12-publish-now-button" id="grade12PublishNowButton" type="submit" data-publish-now="true" hidden>Publish Now</button>
            <p id="exerciseSaveMessage" role="status"></p>
          </div>
        </form>
      </div>`);

    const editorForm = document.getElementById("exerciseEditorForm");
    const exerciseNumberSelect = editorForm?.querySelector('[name="exercise_number"]');
    const exerciseTitleInput = editorForm?.querySelector('[name="title"]');
    const exerciseNumberLabel = exerciseNumberSelect?.closest("label");
    const sectionSelect = editorForm?.querySelector('[name="section"]');
    const gradeSelect = editorForm?.querySelector('[name="grade"]');
    const typeSelect = editorForm?.querySelector('[name="question_type"]');
    const questionContainer = document.getElementById("editorQuestions");
    const grammarDialogueSetup = document.getElementById("grammarDialogueSetup");
    const standardQuestionSetup = document.getElementById("mcqSetup");
    const questionLoadStatus = document.getElementById("questionLoadStatus");
    const availableAtInput = editorForm?.querySelector('[name="available_at"]');
    const availableAtLabel = availableAtInput?.closest("label");
    const originalAvailableAtParent = availableAtLabel?.parentElement;
    const originalAvailableAtNext = availableAtLabel?.nextSibling || null;
    const specialSettings = document.getElementById("grade12Listening1Settings");
    const specialOpenAtSlot = document.getElementById("grade12Listening1OpenAtSlot");
    const specialNumberDisplay = document.getElementById("grade12Listening1NumberDisplay");
    const specialRetryValue = document.getElementById("grade12RetryDelayValue");
    const specialRetryUnit = document.getElementById("grade12RetryDelayUnit");
    const maxListensSelect = document.getElementById("grade12MaxListens");
    const audioUploadSection = document.getElementById("grade12AudioUpload");
    const audioFileInput = document.getElementById("grade12AudioFile");
    const audioFileName = document.getElementById("grade12AudioFileName");
    const audioPreview = document.getElementById("grade12AudioPreview");
    let selectedAudioFile = null;
    let audioPreviewObjectUrl = null;
    const standardRetryLabel = document.getElementById("standardRetryDelayLabel");
    const standardRetryValue = document.getElementById("standardRetryDelayValue");
    const standardRetryUnit = document.getElementById("standardRetryDelayUnit");
    const retryDelayFactors = { minutes: 1, hours: 60, days: 1440, months: 43200 };
    const standardInstructionsLabel = document.getElementById("standardInstructionsLabel");
    const listening2PartOneInstruction = document.getElementById("grade12Listening2PartOneInstruction");
    let specialExerciseNumberInput = null;
    let specialNumberRequest = 0;
    let vocabularyExerciseNumberInput = null;
    let vocabularyNumberRequest = 0;
    let reading1ExerciseNumberInput = null;
    let reading1NumberRequest = 0;
    let reading2ExerciseNumberInput = null;
    let reading2NumberRequest = 0;
    let reading3ExerciseNumberInput = null;
    let reading3NumberRequest = 0;
    let writingExerciseNumberInput = null;
    let writingNumberRequest = 0;
    const isGrade12VocabularyPassage = () => Number(gradeSelect?.value) === 12 && sectionSelect?.value === "Grammar and Vocabulary" && typeSelect?.value === "Vocabulary";
    const isGrade12Reading1Selected = () => isGrade12Reading1(gradeSelect?.value, sectionSelect?.value, typeSelect?.value);
    const isGrade12Listening1 = () => Number(gradeSelect?.value) === 12 && sectionSelect?.value === "Listening" && typeSelect?.value === "Listening 1";
    const isGrade12Listening2 = () => Number(gradeSelect?.value) === 12 && sectionSelect?.value === "Listening" && typeSelect?.value === "Listening 2";
    const isGrade12ListeningSpecial = () => isGrade12Listening1() || isGrade12Listening2();
    const retryUnits = { minutes: 1, hours: 60, days: 1440, months: 43200 };
    const setSpecialRetryInitialValue = () => {
      const minutes = Number(exercise?.retry_delay_minutes || 0);
      let unit = "minutes"; let amount = minutes;
      if (minutes > 0 && minutes % 43200 === 0) { unit = "months"; amount = minutes / 43200; }
      else if (minutes > 0 && minutes % 1440 === 0) { unit = "days"; amount = minutes / 1440; }
      else if (minutes > 0 && minutes % 60 === 0) { unit = "hours"; amount = minutes / 60; }
      if (specialRetryValue) specialRetryValue.value = String(amount);
      if (specialRetryUnit) specialRetryUnit.value = unit;
    };
    const configureGrade12Listening1 = async () => {
      const active = isGrade12ListeningSpecial();
      const listening2 = isGrade12Listening2();
      if (specialSettings) specialSettings.hidden = !active;
      if (audioUploadSection) audioUploadSection.hidden = !active;
      if (maxListensSelect) maxListensSelect.value = String(exercise?.max_listens ?? 2);
      if (active && exercise?.audio_file_path && audioPreview && !audioPreview.dataset.loaded) {
        audioPreview.dataset.loaded = "loading";
        supabaseClient.storage.from("listening-audio").createSignedUrl(exercise.audio_file_path, 300).then(({ data, error }) => {
          if (error || !data?.signedUrl) { audioPreview.dataset.loaded = ""; return; }
          audioPreview.src = data.signedUrl; audioPreview.hidden = false; audioPreview.dataset.loaded = "true";
        }).catch(() => { audioPreview.dataset.loaded = ""; });
      }
      if (standardInstructionsLabel) standardInstructionsLabel.hidden = listening2;
      if (listening2PartOneInstruction) listening2PartOneInstruction.hidden = !listening2;
      if (specialRetryUnit) {
        const unitLabels = listening2 ? ["Minute", "Hours", "Days", "Month"] : ["Minute", "Hour", "Day", "Month"];
        Array.from(specialRetryUnit.options).forEach((option, index) => { option.textContent = unitLabels[index] || option.textContent; });
      }
      if (exerciseNumberLabel) exerciseNumberLabel.hidden = active;
      if (exerciseNumberSelect) exerciseNumberSelect.disabled = active;
      if (standardRetryLabel) standardRetryLabel.hidden = active;
      if (standardRetrySelect) standardRetrySelect.disabled = active;
      const publishToggle = document.getElementById("standardPublishToggle");
      const standardSave = document.getElementById("standardSaveExerciseButton");
      const saveDraft = document.getElementById("grade12SaveDraftButton");
      const publishNow = document.getElementById("grade12PublishNowButton");
      if (publishToggle) publishToggle.hidden = active;
      if (standardSave) standardSave.hidden = active;
      if (saveDraft) saveDraft.hidden = !active;
      if (publishNow) publishNow.hidden = !active;
      if (availableAtLabel && specialOpenAtSlot && originalAvailableAtParent) {
        if (active) {
          if (availableAtLabel.firstChild) availableAtLabel.firstChild.textContent = "Exercise opens at";
          specialOpenAtSlot.appendChild(availableAtLabel);
        } else if (availableAtLabel.parentElement !== originalAvailableAtParent) {
          originalAvailableAtParent.insertBefore(availableAtLabel, originalAvailableAtNext);
          if (availableAtLabel.firstChild) availableAtLabel.firstChild.textContent = "Exercise opens at · Leave blank to open immediately";
        }
      }
      if (!active) {
        if (specialExerciseNumberInput) { specialExerciseNumberInput.remove(); specialExerciseNumberInput = null; }
        return;
      }
      setSpecialRetryInitialValue();
      if (!specialExerciseNumberInput) {
        specialExerciseNumberInput = document.createElement("input");
        specialExerciseNumberInput.type = "hidden";
        specialExerciseNumberInput.name = "exercise_number";
        specialExerciseNumberInput.id = "grade12Listening1ExerciseNumber";
        editorForm.appendChild(specialExerciseNumberInput);
      }
      const requestId = ++specialNumberRequest;
      const editingThisExercise = exercise && Number(exercise.grade) === 12 && exercise.section === "Listening" && exercise.question_type === typeSelect?.value;
      if (editingThisExercise) {
        specialExerciseNumberInput.value = String(exercise.exercise_number);
      } else {
        const semester = Number(editorForm.querySelector('[name="semester"]')?.value || 1);
        const { data: usedRows, error: usedError } = await supabaseClient.from("exercises")
          .select("exercise_number")
          .eq("grade", 12).eq("semester", semester).eq("section", "Listening").eq("question_type", typeSelect.value).eq("is_deleted", false);
        if (requestId !== specialNumberRequest || !isGrade12ListeningSpecial()) return;
        if (usedError) {
          if (questionLoadStatus) questionLoadStatus.textContent = "Could not determine the next available activity number. Please try again.";
          return;
        }
        const used = new Set((usedRows || []).map(row => Number(row.exercise_number)));
        let nextNumber = 1;
        while (used.has(nextNumber)) nextNumber++;
        specialExerciseNumberInput.value = String(nextNumber);
      }
      if (specialNumberDisplay) specialNumberDisplay.value = specialExerciseNumberInput.value;
      if (exerciseTitleInput) exerciseTitleInput.value = "Exercise " + specialExerciseNumberInput.value;
    };
    const configureGrade12Vocabulary = async () => {
      const active = isGrade12VocabularyPassage();
      const numberSettings = document.getElementById("grade12VocabularyNumberSettings");
      const numberDisplay = document.getElementById("grade12VocabularyNumberDisplay");
      const fixedInstruction = document.getElementById("grade12VocabularyInstruction");
      if (numberSettings) numberSettings.hidden = !active;
      if (fixedInstruction) fixedInstruction.hidden = !active;
      if (standardInstructionsLabel) standardInstructionsLabel.hidden = active || isGrade12Listening2() || isGrade12Reading2Selected();
      if (exerciseNumberLabel) exerciseNumberLabel.hidden = active || isGrade12ListeningSpecial();
      if (exerciseNumberSelect) exerciseNumberSelect.disabled = active || isGrade12ListeningSpecial();
      if (!active) {
        if (vocabularyExerciseNumberInput) { vocabularyExerciseNumberInput.remove(); vocabularyExerciseNumberInput = null; }
        return;
      }
      if (!vocabularyExerciseNumberInput) {
        vocabularyExerciseNumberInput = document.createElement("input");
        vocabularyExerciseNumberInput.type = "hidden";
        vocabularyExerciseNumberInput.name = "exercise_number";
        vocabularyExerciseNumberInput.id = "grade12VocabularyExerciseNumber";
        editorForm.appendChild(vocabularyExerciseNumberInput);
      }
      const requestId = ++vocabularyNumberRequest;
      const editingThisExercise = exercise && Number(exercise.grade) === 12
        && Number(exercise.semester || 1) === Number(editorForm.querySelector('[name="semester"]')?.value || 1)
        && exercise.section === "Grammar and Vocabulary" && exercise.question_type === "Vocabulary";
      if (editingThisExercise) {
        vocabularyExerciseNumberInput.value = String(exercise.exercise_number);
      } else {
        const semester = Number(editorForm.querySelector('[name="semester"]')?.value || 1);
        const { data: usedRows, error: usedError } = await supabaseClient.from("exercises")
          .select("exercise_number")
          .eq("grade", 12).eq("semester", semester).eq("section", "Grammar and Vocabulary")
          .eq("question_type", "Vocabulary").eq("is_deleted", false);
        if (requestId !== vocabularyNumberRequest || !isGrade12VocabularyPassage()) return;
        if (usedError) {
          if (questionLoadStatus) questionLoadStatus.textContent = "Could not determine the next available Vocabulary activity number. Please try again.";
          vocabularyExerciseNumberInput.value = "";
          return;
        }
        const used = new Set((usedRows || []).map(row => Number(row.exercise_number)));
        let nextNumber = 1;
        while (used.has(nextNumber)) nextNumber++;
        vocabularyExerciseNumberInput.value = String(nextNumber);
      }
      if (requestId !== vocabularyNumberRequest || !isGrade12VocabularyPassage()) return;
      if (numberDisplay) numberDisplay.value = vocabularyExerciseNumberInput.value ? "Exercise " + vocabularyExerciseNumberInput.value : "Loading...";
      if (exerciseTitleInput) exerciseTitleInput.value = "Exercise " + vocabularyExerciseNumberInput.value;
    };
    const configureGrade12Reading2 = async () => {
      const active = isGrade12Reading2Selected();
      const settings = document.getElementById("grade12Reading2NumberSettings");
      const display = document.getElementById("grade12Reading2NumberDisplay");
      if (settings) settings.hidden = !active;
      if (exerciseNumberLabel) exerciseNumberLabel.hidden = active || isGrade12Reading1Selected() || isGrade12VocabularyPassage() || isGrade12ListeningSpecial();
      if (exerciseNumberSelect) exerciseNumberSelect.disabled = active || isGrade12Reading1Selected() || isGrade12VocabularyPassage() || isGrade12ListeningSpecial();
      if (!active) { if (reading2ExerciseNumberInput) { reading2ExerciseNumberInput.remove(); reading2ExerciseNumberInput = null; } return; }
      if (!reading2ExerciseNumberInput) {
        reading2ExerciseNumberInput = document.createElement("input");
        reading2ExerciseNumberInput.type = "hidden"; reading2ExerciseNumberInput.name = "exercise_number";
        reading2ExerciseNumberInput.id = "grade12Reading2ExerciseNumber"; editorForm.appendChild(reading2ExerciseNumberInput);
      }
      const requestId = ++reading2NumberRequest;
      const semester = Number(editorForm.querySelector('[name="semester"]')?.value || 1);
      const editing = exercise && Number(exercise.grade)===12 && Number(exercise.semester||1)===semester && exercise.section==="Reading" && exercise.question_type==="Reading 2";
      if (editing) reading2ExerciseNumberInput.value = String(exercise.exercise_number);
      else {
        const {data:usedRows,error:usedError}=await supabaseClient.from("exercises").select("exercise_number").eq("grade",12).eq("semester",semester).eq("section","Reading").eq("question_type","Reading 2").eq("is_deleted",false);
        if(requestId!==reading2NumberRequest||!isGrade12Reading2Selected())return;
        if(usedError){if(questionLoadStatus)questionLoadStatus.textContent="Could not determine the next available Reading 2 activity number. Please try again.";reading2ExerciseNumberInput.value="";return;}
        const used=new Set((usedRows||[]).map(row=>Number(row.exercise_number)));let next=1;while(used.has(next))next++;reading2ExerciseNumberInput.value=String(next);
      }
      if(requestId!==reading2NumberRequest||!isGrade12Reading2Selected())return;
      if(display)display.value=reading2ExerciseNumberInput.value?"Exercise "+reading2ExerciseNumberInput.value:"Loading...";
      if(exerciseTitleInput)exerciseTitleInput.value="Exercise "+reading2ExerciseNumberInput.value;
    };
    const configureGrade12Reading3 = async () => {
      const active = isGrade12Reading3Selected();
      const settings = document.getElementById("grade12Reading3NumberSettings");
      const display = document.getElementById("grade12Reading3NumberDisplay");
      if (settings) settings.hidden = !active;
      if (exerciseNumberLabel) exerciseNumberLabel.hidden = active || isGrade12Reading1Selected() || isGrade12Reading2Selected() || isGrade12VocabularyPassage() || isGrade12ListeningSpecial();
      if (exerciseNumberSelect) exerciseNumberSelect.disabled = active || isGrade12Reading1Selected() || isGrade12Reading2Selected() || isGrade12VocabularyPassage() || isGrade12ListeningSpecial();
      if (!active) { if (reading3ExerciseNumberInput) { reading3ExerciseNumberInput.remove(); reading3ExerciseNumberInput = null; } return; }
      if (!reading3ExerciseNumberInput) {
        reading3ExerciseNumberInput = document.createElement("input");
        reading3ExerciseNumberInput.type = "hidden"; reading3ExerciseNumberInput.name = "exercise_number";
        reading3ExerciseNumberInput.id = "grade12Reading3ExerciseNumber"; editorForm.appendChild(reading3ExerciseNumberInput);
      }
      const requestId = ++reading3NumberRequest;
      const semester = Number(editorForm.querySelector('[name="semester"]')?.value || 1);
      const editing = exercise && Number(exercise.grade) === 12 && Number(exercise.semester || 1) === semester && exercise.section === "Reading" && exercise.question_type === "Reading 3";
      if (editing) reading3ExerciseNumberInput.value = String(exercise.exercise_number);
      else {
        const { data: usedRows, error: usedError } = await supabaseClient.from("exercises").select("exercise_number")
          .eq("grade",12).eq("semester",semester).eq("section","Reading").eq("question_type","Reading 3").eq("is_deleted",false);
        if (requestId !== reading3NumberRequest || !isGrade12Reading3Selected()) return;
        if (usedError) { if (questionLoadStatus) questionLoadStatus.textContent = "Could not determine the next available Reading 3 activity number. Please try again."; reading3ExerciseNumberInput.value = ""; return; }
        const used = new Set((usedRows || []).map(row => Number(row.exercise_number)));
        let next = 1; while (used.has(next)) next++;
        reading3ExerciseNumberInput.value = String(next);
      }
      if (requestId !== reading3NumberRequest || !isGrade12Reading3Selected()) return;
      if (display) display.value = reading3ExerciseNumberInput.value ? "Exercise " + reading3ExerciseNumberInput.value : "Loading...";
      if (exerciseTitleInput) exerciseTitleInput.value = "Exercise " + reading3ExerciseNumberInput.value;
    };
    const configureGrade12Writing = async () => {
      const active = isGrade12WritingSelected();
      const settings = document.getElementById("grade12WritingNumberSettings");
      const display = document.getElementById("grade12WritingNumberDisplay");
      const chartLabel = document.getElementById("writingChartLabel");
      const promptLabel = document.getElementById("writingPromptLabel");
      const minWords = editorForm?.querySelector('[name="writing_min_words"]');
      const maxScore = editorForm?.querySelector('[name="writing_max_score"]');
      const instructions = editorForm?.querySelector('[name="instructions"]');
      if (settings) settings.hidden = !active;
      if (chartLabel) chartLabel.hidden = active;
      if (promptLabel) {
        promptLabel.firstChild.textContent = typeSelect?.value === "Narrative Writing" ? "Story topic / Complete the sentence" : "Evaluative topic";
        const prompt = promptLabel.querySelector("textarea");
        if (prompt) {
          prompt.placeholder = typeSelect?.value === "Narrative Writing"
            ? "Write a story on a time when ________________."
            : "Do you agree or not? Give reasons.";
          if (typeSelect?.value === "Narrative Writing" && !prompt.value.trim()) prompt.value = "Write a story on a time when ________________.";
        }
      }
      if (minWords) { minWords.value = active ? "100" : (minWords.value || "100"); minWords.readOnly = active; }
      if (maxScore) { maxScore.value = active ? "10" : (maxScore.value || "10"); maxScore.readOnly = active; }
      if (instructions) {
        if (active) { instructions.value = "Write at least 100 words on the following topic."; instructions.readOnly = true; }
        else instructions.readOnly = false;
      }
      if (exerciseNumberLabel) exerciseNumberLabel.hidden = active || isGrade12Reading1Selected() || isGrade12Reading2Selected() || isGrade12Reading3Selected() || isGrade12VocabularyPassage() || isGrade12ListeningSpecial();
      if (exerciseNumberSelect) exerciseNumberSelect.disabled = active || isGrade12Reading1Selected() || isGrade12Reading2Selected() || isGrade12Reading3Selected() || isGrade12VocabularyPassage() || isGrade12ListeningSpecial();
      if (!active) { if (writingExerciseNumberInput) { writingExerciseNumberInput.remove(); writingExerciseNumberInput = null; } return; }
      if (!writingExerciseNumberInput) {
        writingExerciseNumberInput = document.createElement("input");
        writingExerciseNumberInput.type = "hidden"; writingExerciseNumberInput.name = "exercise_number";
        writingExerciseNumberInput.id = "grade12WritingExerciseNumber"; editorForm.appendChild(writingExerciseNumberInput);
      }
      const requestId = ++writingNumberRequest;
      const semester = Number(editorForm.querySelector('[name="semester"]')?.value || 1);
      const selectedType = typeSelect.value;
      const editing = exercise && Number(exercise.grade) === 12 && Number(exercise.semester || 1) === semester
        && exercise.section === "Writing" && exercise.question_type === selectedType;
      if (editing) writingExerciseNumberInput.value = String(exercise.exercise_number);
      else {
        const { data: usedRows, error: usedError } = await supabaseClient.from("exercises").select("exercise_number")
          .eq("grade",12).eq("semester",semester).eq("section","Writing").eq("question_type",selectedType).eq("is_deleted",false);
        if (requestId !== writingNumberRequest || !isGrade12WritingSelected()) return;
        if (usedError) { if (questionLoadStatus) questionLoadStatus.textContent = "Could not determine the next available Writing activity number. Please try again."; writingExerciseNumberInput.value = ""; return; }
        const used = new Set((usedRows || []).map(row => Number(row.exercise_number)));
        let next = 1; while (used.has(next)) next++;
        writingExerciseNumberInput.value = String(next);
      }
      if (requestId !== writingNumberRequest || !isGrade12WritingSelected()) return;
      if (display) display.value = writingExerciseNumberInput.value ? "Exercise " + writingExerciseNumberInput.value : "Loading...";
      if (exerciseTitleInput) exerciseTitleInput.value = "Exercise " + writingExerciseNumberInput.value;
    };
    const configureGrade12Reading1 = async () => {
      const active = isGrade12Reading1Selected();
      const settings = document.getElementById("grade12Reading1NumberSettings");
      const display = document.getElementById("grade12Reading1NumberDisplay");
      const fixedInstruction = document.getElementById("grade12Reading1Instruction");
      if (settings) settings.hidden = !active;
      if (fixedInstruction) fixedInstruction.hidden = !active;
      if (standardInstructionsLabel) standardInstructionsLabel.hidden = active || isGrade12VocabularyPassage() || isGrade12Listening2();
      if (exerciseNumberLabel) exerciseNumberLabel.hidden = active || isGrade12VocabularyPassage() || isGrade12ListeningSpecial();
      if (exerciseNumberSelect) exerciseNumberSelect.disabled = active || isGrade12VocabularyPassage() || isGrade12ListeningSpecial();
      if (!active) { if (reading1ExerciseNumberInput) { reading1ExerciseNumberInput.remove(); reading1ExerciseNumberInput = null; } return; }
      if (!reading1ExerciseNumberInput) {
        reading1ExerciseNumberInput = document.createElement("input");
        reading1ExerciseNumberInput.type = "hidden"; reading1ExerciseNumberInput.name = "exercise_number";
        reading1ExerciseNumberInput.id = "grade12Reading1ExerciseNumber"; editorForm.appendChild(reading1ExerciseNumberInput);
      }
      const requestId = ++reading1NumberRequest;
      const semester = Number(editorForm.querySelector('[name="semester"]')?.value || 1);
      const editing = exercise && Number(exercise.grade)===12 && Number(exercise.semester||1)===semester && exercise.section==="Reading" && exercise.question_type==="Reading 1";
      if (editing) reading1ExerciseNumberInput.value = String(exercise.exercise_number);
      else {
        const {data:usedRows,error:usedError}=await supabaseClient.from("exercises").select("exercise_number").eq("grade",12).eq("semester",semester).eq("section","Reading").eq("question_type","Reading 1").eq("is_deleted",false);
        if(requestId!==reading1NumberRequest||!isGrade12Reading1Selected())return;
        if(usedError){if(questionLoadStatus)questionLoadStatus.textContent="Could not determine the next available Reading 1 activity number. Please try again.";reading1ExerciseNumberInput.value="";return;}
        const used=new Set((usedRows||[]).map(row=>Number(row.exercise_number)));let next=1;while(used.has(next))next++;reading1ExerciseNumberInput.value=String(next);
      }
      if(requestId!==reading1NumberRequest||!isGrade12Reading1Selected())return;
      if(display)display.value=reading1ExerciseNumberInput.value?"Exercise "+reading1ExerciseNumberInput.value:"Loading...";
      if(exerciseTitleInput)exerciseTitleInput.value="Exercise "+reading1ExerciseNumberInput.value;
    };
    audioFileInput?.addEventListener("change", () => {
      selectedAudioFile = audioFileInput.files?.[0] || null;
      if (audioFileName) audioFileName.textContent = selectedAudioFile?.name || (exercise?.audio_file_path ? exercise.audio_file_path.split("/").pop() : "No audio file selected.");
      if (audioPreviewObjectUrl) URL.revokeObjectURL(audioPreviewObjectUrl);
      audioPreviewObjectUrl = selectedAudioFile ? URL.createObjectURL(selectedAudioFile) : null;
      if (audioPreview) {
        audioPreview.hidden = !audioPreviewObjectUrl && !exercise?.audio_file_path;
        if (audioPreviewObjectUrl) audioPreview.src = audioPreviewObjectUrl;
        else if (!exercise?.audio_file_path) audioPreview.removeAttribute("src");
      }
    });
    exerciseNumberSelect?.addEventListener("change", () => {
      if (exerciseTitleInput) exerciseTitleInput.value = `Exercise ${exerciseNumberSelect.value}`;
    });
    const isGrammarDialogueSelected = () => isGrade12GrammarDialogue(gradeSelect?.value, sectionSelect?.value, typeSelect?.value);
    const isGrade12Reading2Selected = () => isGrade12Reading2(gradeSelect?.value, sectionSelect?.value, typeSelect?.value);
    const isGrade12Reading3Selected = () => isGrade12Reading3(gradeSelect?.value, sectionSelect?.value, typeSelect?.value);
    const isGrade12WritingSelected = () => Number(gradeSelect?.value) === 12 && sectionSelect?.value === "Writing" && ["Evaluative Writing", "Narrative Writing"].includes(typeSelect?.value);
    const collectQuestionDrafts = () => Array.from(questionContainer?.querySelectorAll("[data-question-card]") || []).map(card => ({
      text: card.querySelector("[data-question-text]")?.value || "",
      type: card.dataset.fixedKind || "multiple_choice",
      options: Array.from(card.querySelectorAll("[data-option-index]")).map(input => input.value),
      answer: card.querySelector("[data-short-answer]")?.value || "",
      passage_text: card.querySelector("[data-reading-passage]")?.value || "",
      correct: Number(card.querySelector("[data-correct-answer]")?.value || 0)
    }));
    const renderQuestionCardsForSelection = () => {
      if (!questionContainer) return;
      const writingMode = sectionSelect?.value === "Writing";
      if (writingMode) {
        if (standardQuestionSetup) standardQuestionSetup.hidden = true;
        questionContainer.innerHTML = "";
        const heading = questionContainer.previousElementSibling;
        if (heading?.classList.contains("editor-questions-heading")) heading.hidden = true;
        const addButton = document.getElementById("addQuestionButton");
        if (addButton) addButton.hidden = true;
        if (questionLoadStatus) questionLoadStatus.textContent = "Writing activity: instructions, topic and optional ideas only. Students write one complete response.";
        return;
      }
      const heading = questionContainer.previousElementSibling;
      if (heading?.classList.contains("editor-questions-heading")) heading.hidden = false;
      const grammarMode = isGrammarDialogueSelected();
      const vocabularyPassageMode = Number(gradeSelect?.value) === 12 && sectionSelect?.value === "Grammar and Vocabulary" && typeSelect?.value === "Vocabulary";
      const vocabularyPassageSetup = document.getElementById("vocabularyPassageSetup");
      if (vocabularyPassageSetup) vocabularyPassageSetup.hidden = !vocabularyPassageMode;
      const reading2PassageSetup = document.getElementById("grade12Reading2PassageSetup");
      const reading2Mode = isGrade12Reading2Selected();
      if (reading2PassageSetup) reading2PassageSetup.hidden = !reading2Mode;
      const reading3PassageSetup = document.getElementById("grade12Reading3PassageSetup");
      const reading3Mode = isGrade12Reading3Selected();
      if (reading3PassageSetup) reading3PassageSetup.hidden = !reading3Mode;
      const reading3Instruction = document.getElementById("grade12Reading3Instruction");
      if (reading3Instruction) reading3Instruction.hidden = !reading3Mode;
      const reading2Instruction = document.getElementById("grade12Reading2Instruction");
      if (reading2Instruction) reading2Instruction.hidden = !reading2Mode;
      if (standardInstructionsLabel) standardInstructionsLabel.hidden = vocabularyPassageMode || isGrade12Listening2() || reading2Mode || reading3Mode;
      if (grammarDialogueSetup) {
        grammarDialogueSetup.hidden = !grammarMode;
        if (grammarMode) {
          const oldTurns = Array.from(grammarDialogueSetup.querySelectorAll("[data-grammar-turn]")).map(x => x.value);
          const oldItems = Array.from({length:5}, (_, i) => ({
            options: [0,1].map(j => grammarDialogueSetup.querySelector('[data-grammar-option="' + i + '-' + j + '"]')?.value || ""),
            correct: Number(grammarDialogueSetup.querySelector('[data-grammar-correct="' + i + '"]')?.value || 0)
          }));
          grammarDialogueSetup.innerHTML = renderGrade12GrammarEditor(oldTurns.length ? oldTurns : initialGrammarTurns, oldItems.some(item => item.options.some(Boolean)) ? oldItems : initialGrammarItems);
        }
      }
      if (standardQuestionSetup) {
        standardQuestionSetup.hidden = grammarMode;
        // Hidden standard MCQ fields contain required inputs. Disable them in Grammar mode
        // so the browser does not block the form submit before the Grammar save handler runs.
        standardQuestionSetup.querySelectorAll("input, textarea, select, button").forEach(control => {
          control.disabled = grammarMode;
        });
      }
      if (grammarMode) {
        if (questionLoadStatus) questionLoadStatus.textContent = "Grade 12 Grammar: seven dialogue turns and five inline two-option items.";
        return;
      }
      const fixedLayout = getFixedQuestionLayout(gradeSelect?.value, sectionSelect?.value, typeSelect?.value);
      const drafts = collectQuestionDrafts();
      const layout = fixedLayout || Array.from({ length: Math.max(drafts.length, 1) }, () => ({ type: "multiple_choice", optionCount: 3 }));
      questionContainer.innerHTML = layout.map((config, index) => {
        const draft = drafts[index] || {};
        const sameKind = draft.type === config.type;
        const question = { text: draft.text || "", passage_text: draft.passage_text || "", options: config.fixedOptions || (sameKind && Array.isArray(draft.options) ? draft.options : Array(config.optionCount || 3).fill("")) };
        const answer = config.type === "short_answer" && sameKind ? draft.answer : "";
        const partTwoHeading = isGrade12Listening2() && index === 4 ? '<div class="grade12-listening2-part-instruction">Listen to Part 2 and choose the correct answer.</div>' : "";
        return partTwoHeading + renderQuestionEditor(question, index, sameKind ? draft.correct : 0, fixedLayout ? { ...config, fixed: true, normalizePrompt: sectionSelect.value === "Listening", questionType: typeSelect.value, grade: Number(gradeSelect.value) } : config, answer);
      }).join("");
      const addButton = document.getElementById("addQuestionButton");
      if (addButton) addButton.hidden = Boolean(fixedLayout);
      if (questionLoadStatus) questionLoadStatus.textContent = fixedLayout
        ? "Fixed Grade " + gradeSelect.value + " structure: " + layout.length + " questions. Question types and option counts are set automatically."
        : "Add or remove questions as needed.";
    };
    const refreshQuestionTypes = () => {
      const writing = sectionSelect?.value === "Writing";
      const types = writing ? writingTypesForGrade(gradeSelect?.value) : getQuestionTypes(gradeSelect?.value, sectionSelect?.value);
      const current = typeSelect?.value;
      if (typeSelect) {
        typeSelect.innerHTML = types.map(type => '<option value="' + escapeHtml(type) + '">' + escapeHtml(writing ? getWritingTypeLabel(gradeSelect?.value,type) : type) + '</option>').join("");
        typeSelect.value = types.includes(current) ? current : types[0];
      }
      renderQuestionCardsForSelection();
    };
    sectionSelect?.addEventListener("change", () => {
      const writing = sectionSelect.value === "Writing";
      document.getElementById("writingSetup").hidden = !writing;
      document.getElementById("mcqSetup").hidden = writing;
      refreshQuestionTypes();
      configureGrade12Listening1();
      configureGrade12Vocabulary(); configureGrade12Reading1(); configureGrade12Reading2(); configureGrade12Reading3(); configureGrade12Writing();
    });
    gradeSelect?.addEventListener("change", () => { refreshQuestionTypes(); configureGrade12Listening1(); configureGrade12Vocabulary(); configureGrade12Reading1(); configureGrade12Reading2(); configureGrade12Reading3(); configureGrade12Writing(); });
    typeSelect?.addEventListener("change", () => { renderQuestionCardsForSelection(); configureGrade12Listening1(); configureGrade12Vocabulary(); configureGrade12Reading1(); configureGrade12Reading2(); configureGrade12Reading3(); configureGrade12Writing(); });
    editorForm?.querySelector('[name="semester"]')?.addEventListener("change", () => { configureGrade12Listening1(); configureGrade12Vocabulary(); configureGrade12Reading1(); configureGrade12Reading2(); configureGrade12Reading3(); configureGrade12Writing(); });
    renderQuestionCardsForSelection(); configureGrade12Listening1(); configureGrade12Vocabulary(); configureGrade12Reading1(); configureGrade12Reading2(); configureGrade12Reading3(); configureGrade12Writing();
    document.getElementById("addQuestionButton")?.addEventListener("click", () => {
      if (getFixedQuestionLayout(gradeSelect?.value, sectionSelect?.value, typeSelect?.value)) return;
      questionContainer.insertAdjacentHTML("beforeend", renderQuestionEditor({}, questionContainer.children.length, 0, null, ""));
    });
    questionContainer?.addEventListener("click", (event) => {
      const remove = event.target.closest("[data-remove-question]");
      if (!remove || getFixedQuestionLayout(gradeSelect?.value, sectionSelect?.value, typeSelect?.value)) return;
      if (questionContainer.children.length === 1) { window.alert("An exercise must contain at least one question."); return; }
      remove.closest("[data-question-card]")?.remove();
      Array.from(questionContainer.children).forEach((card, index) => { card.querySelector("[data-question-number]").textContent = index + 1; });
    });

    // Keep editor interactions (especially the publish checkbox on mobile) away from the main navigation click handler.
    document.getElementById("exerciseEditorForm")?.addEventListener("click", (event) => event.stopPropagation());



    if (allExercisesReturnToList && !isEditing) {
      renderTeacherBreadcrumb("exerciseEditorBreadcrumb",[
        {label:"Practice Zone",action:()=>navigatePracticeZoneTo()},
        {label:"Grade "+initialGrade,action:()=>navigatePracticeZoneTo(initialGrade)},
        {label:initialSection,action:()=>navigatePracticeZoneTo(initialGrade,initialSection)},
        {label:isWriting ? getWritingTypeLabel(initialGrade,initialQuestionType) : initialQuestionType,action:()=>navigatePracticeZoneTo(initialGrade,initialSection,initialQuestionType)},
        {label:"Add Question"}
      ]);
    } else if (isEditing && deletedItemsReturnToList) {
      renderTeacherBreadcrumb("exerciseEditorBreadcrumb",[
        {label:"Deleted Items",action:()=>{deletedCurrentGrade=null;deletedCurrentSection=null;deletedCurrentType=null;showTeacherPanel(TEACHER_EMAIL);const p=document.getElementById("deletedItemsPanel");if(p)p.hidden=false;loadDeletedExercises();}},
        {label:"Grade "+initialGrade,action:()=>{deletedCurrentGrade=initialGrade;deletedCurrentSection=null;deletedCurrentType=null;restoreDeletedItemsView();}},
        {label:initialSection,action:()=>{deletedCurrentGrade=initialGrade;deletedCurrentSection=initialSection;deletedCurrentType=null;restoreDeletedItemsView();}},
        {label: isWriting ? getWritingTypeLabel(initialGrade, initialQuestionType) : initialQuestionType,action:()=>restoreDeletedItemsView()},
        {label:"Exercise "+Number(exercise?.exercise_number||1)}
      ]);
    } else if (exercise && !isEditing) {
      renderTeacherBreadcrumb("exerciseEditorBreadcrumb",[
        {label:"Add Exercise",action:showAddExerciseGrades},
        {label:"Grade "+initialGrade,action:()=>showAddExerciseGradesFromGrade(initialGrade)},
        {label:initialSection,action:()=>showAddExerciseGradesFromSection(initialGrade,initialSection)},
        {label: isWriting ? getWritingTypeLabel(initialGrade, initialQuestionType) : initialQuestionType,action:()=>showAddExerciseGradesFromSection(initialGrade,initialSection)},
        {label:"Exercise "+Number(exercise?.exercise_number||1)}
      ]);
    } else if (isEditing) {
      renderTeacherBreadcrumb("exerciseEditorBreadcrumb",[
        {label:"Edit Exercise",action:()=>openEditHierarchyAt()},
        {label:"Grade "+initialGrade,action:()=>openEditHierarchyAt(initialGrade)},
        {label:initialSection,action:()=>openEditHierarchyAt(initialGrade,initialSection)},
        {label: isWriting ? getWritingTypeLabel(initialGrade, initialQuestionType) : initialQuestionType,action:()=>openEditHierarchyAt(initialGrade,initialSection,initialQuestionType)},
        {label:"Exercise "+Number(exercise?.exercise_number||1)}
      ]);
    }
    document.getElementById("exerciseEditorForm")?.addEventListener("submit", async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const customListening1 = Number(form.querySelector('[name="grade"]')?.value) === 12
        && form.querySelector('[name="section"]')?.value === "Listening"
        && form.querySelector('[name="question_type"]')?.value === "Listening 1";
      const customListening2 = Number(form.querySelector('[name="grade"]')?.value) === 12
        && form.querySelector('[name="section"]')?.value === "Listening"
        && form.querySelector('[name="question_type"]')?.value === "Listening 2";
      const customListening = customListening1 || customListening2;
      const saveButton = event.submitter || form.querySelector('button[type="submit"]');
      const publishNow = customListening && saveButton?.dataset.publishNow === "true";
      const message = document.getElementById("exerciseSaveMessage");
      if (customListening && publishNow && !selectedAudioFile && !exercise?.audio_file_path) {
        message.textContent = "Please upload an audio file before publishing this listening activity.";
        return;
      }
      if (customListening && selectedAudioFile && selectedAudioFile.size > 25 * 1024 * 1024) {
        message.textContent = "The audio file must be 25 MB or smaller.";
        return;
      }
      if (customListening && selectedAudioFile && !selectedAudioFile.type.startsWith("audio/")) {
        message.textContent = "Please choose a valid audio file.";
        return;
      }
      const writing = form.querySelector('[name="section"]')?.value === "Writing";
      const selectedGrade = Number(form.querySelector('[name="grade"]')?.value);
      const selectedSection = form.querySelector('[name="section"]')?.value;
      const selectedType = form.querySelector('[name="question_type"]')?.value;
      const fixedQuestionLayout = getFixedQuestionLayout(selectedGrade, selectedSection, selectedType);
      if (writing && !writingTypesForGrade(selectedGrade).includes(selectedType)) {
        message.textContent = "This writing type is not available for the selected grade.";
        return;
      }
      const questions = Array.from(questionContainer.querySelectorAll("[data-question-card]"));
      const grammarMode = isGrade12GrammarDialogue(selectedGrade, selectedSection, selectedType);
      if (!grammarMode && fixedQuestionLayout && questions.length !== fixedQuestionLayout.length) {
        message.textContent = "This Grade " + selectedGrade + " skill requires exactly " + fixedQuestionLayout.length + " questions.";
        return;
      }
      const contentData = [];
      const answerData = {};
      if (grammarMode) {
        const turns = Array.from(form.querySelectorAll("[data-grammar-turn]")).map(input => input.value.trim());
        if (turns.length !== 7 || turns.some(turn => !turn)) { message.textContent = "Complete all seven dialogue turns."; return; }
        const markerText = turns.join(" ");
        const markers = markerText.match(/\{[1-5]\}/g) || [];
        if (markers.length !== 5 || [1,2,3,4,5].some(n => markers.filter(marker => marker === "{" + n + "}").length !== 1)) {
          message.textContent = "Use each marker {1}, {2}, {3}, {4} and {5} exactly once."; return;
        }
        for (let index = 0; index < 5; index++) {
          const options = [0,1].map(option => form.querySelector('[data-grammar-option="' + index + '-' + option + '"]')?.value.trim() || "");
          if (options.some(option => !option)) { message.textContent = "Complete both choices for item " + (index + 1) + "."; return; }
          const correct = Number(form.querySelector('[data-grammar-correct="' + index + '"]')?.value || 0);
          contentData.push({ type: "multiple_choice", text: "Dialogue item " + (index + 1), options, ...(index === 0 ? { dialogue_turns: turns } : {}) });
          answerData[String(index)] = correct;
        }
      }
      if (writing) {
        const prompt = form.querySelector('[name="writing_prompt"]').value.trim();
        const grade12Writing = selectedGrade === 12 && ["Evaluative Writing", "Narrative Writing"].includes(selectedType);
        const minWords = grade12Writing ? 100 : Number(form.querySelector('[name="writing_min_words"]').value);
        const maxScore = grade12Writing ? 10 : Number(form.querySelector('[name="writing_max_score"]').value);
        const guides = form.querySelector('[name="writing_guides"]').value.split(/\r?\n/).map(x => x.trim()).filter(Boolean);
        const chart = grade12Writing ? "" : form.querySelector('[name="writing_chart"]').value.trim();
        if (!prompt || !Number.isInteger(minWords) || minWords < 1 || !Number.isInteger(maxScore) || maxScore < 1) {
          message.textContent = "Enter the writing topic, minimum word count and total marks.";
          return;
        }
        contentData.push({ type: "writing", prompt, chart, min_words: minWords, max_score: maxScore, guiding_questions: guides });
      }
      const vocabularyPassageMode = selectedGrade === 12 && selectedSection === "Grammar and Vocabulary" && selectedType === "Vocabulary";
      const reading1Mode = isGrade12Reading1(selectedGrade, selectedSection, selectedType);
      const reading2Mode = isGrade12Reading2(selectedGrade, selectedSection, selectedType);
      const reading3Mode = isGrade12Reading3(selectedGrade, selectedSection, selectedType);
      for (let index = 0; !writing && !grammarMode && index < questions.length; index++) {
        const card = questions[index];
        const text = card.querySelector("[data-question-text]").value.trim();
        const questionConfig = fixedQuestionLayout?.[index];
        const kind = questionConfig?.type || "multiple_choice";
        if (reading3Mode) {
          if (kind === "short_answer") {
            contentData.push({ type: "short_answer", text });
            answerData[String(index)] = card.querySelector("[data-short-answer]")?.value.trim() || "";
          } else {
            const options = Array.from({ length: questionConfig?.optionCount || 3 }, (_, optionIndex) => card.querySelector(`[data-option-index="${optionIndex}"]`)?.value.trim() || "");
            contentData.push({ type: "multiple_choice", text, options });
            answerData[String(index)] = Number(card.querySelector("[data-correct-answer]")?.value || 0);
          }
          continue;
        }
        if (reading1Mode) {
          const passage = card.querySelector("[data-reading-passage]")?.value.trim() || "";
          if (!passage || !text) { message.textContent = "Enter both the reading text and its statement for item " + (index + 1) + "."; return; }
          contentData.push({ type: "multiple_choice", text, passage_text: passage, options: ["True", "False"] });
          answerData[String(index)] = Number(card.querySelector("[data-correct-answer]")?.value || 0);
          continue;
        }
        if (!text) { message.textContent = "Please enter the question text."; return; }
        if (kind === "short_answer") {
          const expected = card.querySelector("[data-short-answer]")?.value.trim() || "";
          if (!expected) { message.textContent = "Please enter the correct short answer."; return; }
          contentData.push({ type: "short_answer", text });
          answerData[String(index)] = expected;
        } else {
          const optionCount = questionConfig?.optionCount || 3;
          const options = Array.from({ length: optionCount }, (_, optionIndex) => card.querySelector(`[data-option-index="${optionIndex}"]`)?.value.trim() || "");
          if (options.some(option => !option)) { message.textContent = "Please complete all " + optionCount + " options for question " + (index + 1) + "."; return; }
          contentData.push(questionConfig?.fixedOptions ? { type: "multiple_choice", text, options: questionConfig.fixedOptions } : (fixedQuestionLayout ? { type: "multiple_choice", text, options } : { text, options }));
          answerData[String(index)] = Number(card.querySelector("[data-correct-answer]").value);
        }
      }
      if (reading2Mode) {
        const passage = form.querySelector("[data-reading2-passage]")?.value.trim() || "";
        if (!passage) { message.textContent = "Enter the complete Reading 2 passage."; return; }
        if (contentData.length !== 8) { message.textContent = "Grade 12 Reading 2 requires exactly eight questions."; return; }
        contentData[0].passage_text = passage;
      }
      if (reading3Mode) {
        const passage = form.querySelector("[data-reading3-passage]")?.value.trim() || "";
        if (contentData[0]) contentData[0].passage_text = passage;
      }
      if (vocabularyPassageMode) {
        const passage = form.querySelector("[data-vocabulary-passage]")?.value.trim() || "";
        const markers = passage.match(/\\{[1-5]\\}/g) || [];
        if (!passage || [1,2,3,4,5].some(number => markers.filter(marker => marker === "{" + number + "}").length !== 1) || markers.length !== 5) {
          message.textContent = "Enter the passage and use each gap marker {1}, {2}, {3}, {4} and {5} exactly once.";
          return;
        }
        if (!contentData.length || contentData.length !== 5) {
          message.textContent = "Grade 12 Vocabulary requires exactly five questions.";
          return;
        }
        contentData[0].passage_text = passage;
      }
      const data = new FormData(form);
      if (selectedGrade === 12 && selectedSection === "Writing" && ["Evaluative Writing", "Narrative Writing"].includes(selectedType)) {
        data.set("instructions", "Write at least 100 words on the following topic.");
        data.set("title", "Exercise " + (writingExerciseNumberInput?.value || data.get("exercise_number") || "1"));
      }
      const retryAmount = customListening ? Number(document.getElementById("grade12RetryDelayValue")?.value || 0) : Number(standardRetryValue?.value || 0);
      const retryUnit = customListening ? (document.getElementById("grade12RetryDelayUnit")?.value || "minutes") : (standardRetryUnit?.value || "minutes");
      if (!Number.isInteger(retryAmount) || retryAmount < 0) {
        message.textContent = "Enter a valid retry duration.";
        return;
      }
      const selectedExerciseNumber = customListening
        ? Number(form.querySelector("#grade12Listening1ExerciseNumber")?.value)
        : vocabularyPassageMode
          ? Number(form.querySelector("#grade12VocabularyExerciseNumber")?.value)
          : reading1Mode ? Number(form.querySelector("#grade12Reading1ExerciseNumber")?.value)
          : reading3Mode ? Number(form.querySelector("#grade12Reading3ExerciseNumber")?.value) : Number(data.get("exercise_number"));
      if ((customListening || vocabularyPassageMode || reading1Mode || reading3Mode) && (!Number.isInteger(selectedExerciseNumber) || selectedExerciseNumber < 1)) {
        message.textContent = "The next available activity number could not be determined. Please try again.";
        return;
      }
      const retryFactors = { minutes: 1, hours: 60, days: 1440, months: 43200 };
      const payload = {
        grade: Number(data.get("grade")),
        section: data.get("section"),
        question_type: data.get("question_type")?.trim() || null,
        exercise_number: selectedExerciseNumber,
        title: data.get("title").trim(),
        instructions: customListening2
          ? "Listen to Part 1 and write a short answer."
          : vocabularyPassageMode
            ? "Read the following text. For each item, choose the correct answer."
            : reading1Mode ? "Read the following texts. For each statement, choose True or False."
            : reading2Mode ? "Read the following text, then choose the correct answer."
            : reading3Mode ? "Read the following text, then answer the questions."
            : (data.get("instructions").trim() || null),
        retry_delay_minutes: retryAmount * (customListening ? retryFactors[retryUnit] : retryDelayFactors[retryUnit]),
        time_limit_minutes: data.get("time_limit_minutes") ? Number(data.get("time_limit_minutes")) : null,
        available_at: data.get("available_at") ? new Date(data.get("available_at")).toISOString() : null,
        semester: Number(data.get("semester")),
        content: contentData,
        ...(customListening ? { max_listens: Number(maxListensSelect?.value || 2) } : {}),
        is_published: customListening ? publishNow : data.get("is_published") === "on",
        updated_at: new Date().toISOString(),
        ...(form.dataset.restoreAfterSave === "true" ? { is_deleted: false } : {})
      };
      saveButton.disabled = true;
      saveButton.textContent = "Saving...";
      message.textContent = "";
      try {
        const exerciseId = form.dataset.exerciseId;
        let savedExercise;
        if (exerciseId) {
          const result = await supabaseClient.from("exercises").update(payload).eq("id", exerciseId).select("id").single();
          if (result.error) throw result.error;
          savedExercise = result.data;
        } else {
          const result = await supabaseClient.from("exercises").insert(payload).select("id").single();
          if (result.error) throw result.error;
          savedExercise = result.data;
        }
        // Keep the new record ID in the form so a retry updates it instead of creating a duplicate.
        form.dataset.exerciseId = savedExercise.id;
        if (customListening && selectedAudioFile) {
          const safeName = selectedAudioFile.name.replace(/[^a-zA-Z0-9._-]/g, "_");
          const audioPath = "grade12/" + savedExercise.id + "/" + Date.now() + "-" + safeName;
          const uploadResult = await supabaseClient.storage.from("listening-audio").upload(audioPath, selectedAudioFile, { contentType: selectedAudioFile.type || "audio/mpeg", upsert: false });
          if (uploadResult.error) throw uploadResult.error;
          const audioUpdate = await supabaseClient.from("exercises").update({ audio_file_path: audioPath }).eq("id", savedExercise.id);
          if (audioUpdate.error) throw audioUpdate.error;
          if (exercise) exercise.audio_file_path = audioPath;
          selectedAudioFile = null;
        }
        if (!writing) {
          const keyResult = await supabaseClient.from("exercise_answer_keys").upsert(
            { exercise_id: savedExercise.id, answer_key: answerData, updated_at: new Date().toISOString() },
            { onConflict: "exercise_id" }
          );
          if (keyResult.error) throw keyResult.error;
        }
        message.textContent = writing ? "Writing exercise saved successfully." : "Exercise and answer key saved successfully.";
        saveButton.textContent = customListening ? (publishNow ? "Published" : "Saved") : "Saved";
        if (form.dataset.restoreAfterSave === "true") {
          deletedItemsReturnToList = false; allExercisesReturnToList = false;
          window.alert("The exercise was updated and restored. All previous submissions and results remain saved.");
          showTeacherPanel(TEACHER_EMAIL);
          return;
        }
        if (allExercisesReturnToList && allExercisesCurrentGrade !== null && allExercisesCurrentSection) {
          await restoreAllExercisesView();
          allExercisesReturnToList = false;
        } else {
          await loadTeacherExercises();
        }
      } catch (error) {
        console.error("Exercise save failed:", error);
        message.textContent = "Could not save. Please check your connection and database permissions, then try again.";
        saveButton.disabled = false;
        saveButton.textContent = customListening ? (publishNow ? "Publish Now" : "Save the Activity") : "Save exercise";
      }
    });
  };

  const loadTeacherExercises = async () => {
    const list = document.getElementById("teacherExerciseList");
    if (!list || !supabaseClient) return;
    list.innerHTML = "<p>Loading exercises...</p>";
    const { data, error } = await supabaseClient.from("exercises")
      .select("id,grade,semester,section,question_type,exercise_number,title,instructions,content,is_published,is_active,is_deleted,retry_delay_minutes,time_limit_minutes,available_at,updated_at")
      .eq("is_deleted", false)
      .order("grade", { ascending: true }).order("section", { ascending: true }).order("exercise_number", { ascending: true });
    if (error) {
      list.innerHTML = "<p class='editor-error'>Unable to load exercises. Please refresh and try again.</p>";
      return;
    }
    teacherExercises = data || [];
    if (!teacherExercises.length) {
      list.innerHTML = "<p class='editor-empty'>No exercises have been added yet. Select “Add exercise” to create the first one.</p>";
      return;
    }
    list.innerHTML = teacherExercises.map((exercise) => `
      <article class="teacher-exercise-row">
        <div><strong>${escapeHtml(exercise.title)}</strong><small>Grade ${exercise.grade} · Semester ${exercise.semester || 1} · ${escapeHtml(exercise.section)} · ${escapeHtml(exercise.question_type || "General")}</small><small>${exercise.time_limit_minutes ? "Time limit: " + exercise.time_limit_minutes + " min" : "No time limit"} · ${exercise.available_at ? "Opens: " + new Date(exercise.available_at).toLocaleString() : "Available immediately"}</small><span class="exercise-status ${exercise.is_active ? "published" : ""}">${exercise.is_active ? "Active" : "Deactivated"}</span><span class="exercise-status ${exercise.is_published ? "published" : ""}">${exercise.is_published ? "Published" : "Draft"}</span></div>
        <button type="button" class="edit-exercise-button" data-preview-managed-exercise="${exercise.id}">Open / Preview</button>
        <button type="button" class="edit-exercise-button" data-edit-exercise="${exercise.id}">Edit</button>
        <button type="button" class="edit-exercise-button" data-toggle-exercise="${exercise.id}">${exercise.is_active ? "Deactivate" : "Activate"}</button>
        <button type="button" class="edit-exercise-button" data-delete-exercise="${exercise.id}">Delete</button>
      </article>`).join("");
    list.querySelectorAll("[data-edit-exercise]").forEach((button) => button.addEventListener("click", async () => {
      button.disabled = true;
      const exerciseId = button.dataset.editExercise;
      try {
        // Fetch the selected exercise again so the editor always receives the complete JSONB content.
        const { data: exercise, error: exerciseError } = await supabaseClient.from("exercises")
          .select("id,grade,semester,section,question_type,exercise_number,title,instructions,content,is_published,is_active,retry_delay_minutes,time_limit_minutes,available_at,updated_at,audio_file_path,max_listens")
          .eq("id", exerciseId).single();
        if (exerciseError) throw exerciseError;
        let exerciseContent = exercise?.content;
        if (typeof exerciseContent === "string") {
          try { exerciseContent = JSON.parse(exerciseContent); } catch (_) {}
        }
        if (!Array.isArray(exerciseContent) || exerciseContent.length === 0) {
          console.error("Exercise content did not load as a question array:", exercise);
          window.alert("The exercise details loaded, but its questions were not returned correctly. Please refresh and try again. Your saved questions have not been changed.");
          return;
        }
        const { data: keyRow, error: keyError } = await supabaseClient.from("exercise_answer_keys")
          .select("answer_key").eq("exercise_id", exercise.id).maybeSingle();
        if (keyError) throw keyError;
        showExerciseEditor({ ...exercise, content: exerciseContent }, keyRow?.answer_key || {});
      } catch (error) {
        console.error("Could not load exercise for editing:", error);
        window.alert("Could not load this exercise. Please try again. Your saved data has not been changed.");
      } finally {
        button.disabled = false;
      }
    }));
    list.querySelectorAll("[data-preview-managed-exercise]").forEach((button) => button.addEventListener("click", () => {
      showTeacherPreviewExercise(button.dataset.previewManagedExercise);
    }));
    list.querySelectorAll("[data-delete-exercise]").forEach(button => button.addEventListener("click", async () => {
      const exercise = teacherExercises.find(item => item.id === button.dataset.deleteExercise);
      if (!exercise) return;
      if (!window.confirm("Move this activity to Deleted Items? All student submissions and results will be kept.")) return;
      button.disabled = true;
      const { error } = await supabaseClient.from("exercises").update({ is_deleted: true }).eq("id", exercise.id);
      if (error) { window.alert("Could not move this activity to Deleted Items: " + (error.message || "Please try again.")); button.disabled = false; return; }
      await loadTeacherExercises();
    }));
    list.querySelectorAll("[data-toggle-exercise]").forEach((button) => button.addEventListener("click", async () => {
      const exercise = teacherExercises.find(item => item.id === button.dataset.toggleExercise);
      if (!exercise) return;
      const nextActive = !exercise.is_active;
      const action = nextActive ? "activate" : "deactivate";
      if (!window.confirm("Are you sure you want to " + action + " this activity? All student submissions and results will be kept.")) return;
      button.disabled = true;
      button.textContent = nextActive ? "Activating..." : "Deactivating...";
      try {
        const { error: updateError } = await supabaseClient.from("exercises")
          .update({ is_active: nextActive }).eq("id", exercise.id);
        if (updateError) throw updateError;
        await loadTeacherExercises();
      } catch (updateError) {
        console.error("Exercise activation update failed:", updateError);
        window.alert("Could not update this activity: " + (updateError.message || "Please try again."));
        button.disabled = false;
        button.textContent = nextActive ? "Activate" : "Deactivate";
      }
    }));
  };


  let deletedExercisesCache=[],deletedCurrentGrade=null,deletedCurrentSection=null,deletedCurrentType=null,deletedItemsReturnToList=false;
  const renderDeletedGrades=()=>{
    const list=document.getElementById("deletedItemsList"),path=document.getElementById("deletedItemsPath");if(!list||!path)return;
    renderTeacherBreadcrumb("deletedItemsPath",[{label:"Deleted Items",action:renderDeletedGrades},{label:"Choose a grade"}]);
    list.innerHTML='<div class="all-exercises-grid">'+Array.from({length:12},(_,i)=>i+1).map(g=>'<button class="type-card all-exercises-large-card" data-deleted-grade="'+g+'"><span class="type-number">'+g+'</span><span><strong>Grade '+g+'</strong><small>'+deletedExercisesCache.filter(x=>Number(x.grade)===g).length+' deleted exercises</small></span></button>').join("")+'</div>';
    list.querySelectorAll("[data-deleted-grade]").forEach(b=>b.addEventListener("click",()=>renderDeletedSections(Number(b.dataset.deletedGrade))));
  };
  const renderDeletedSections=grade=>{
    deletedCurrentGrade=grade;const list=document.getElementById("deletedItemsList"),path=document.getElementById("deletedItemsPath");if(!list||!path)return;
    const sections=teacherSections;
    renderTeacherBreadcrumb("deletedItemsPath",[{label:"Deleted Items",action:renderDeletedGrades},{label:"Grade "+grade},{label:"Choose a section"}]);
    list.innerHTML='<div class="all-exercises-grid">'+sections.map(section=>'<button class="type-card all-exercises-large-card" data-deleted-section="'+escapeHtml(section)+'"><span class="type-number">›</span><span><strong>'+escapeHtml(section)+'</strong><small>'+deletedExercisesCache.filter(x=>Number(x.grade)===grade&&x.section===section).length+' exercises</small></span></button>').join("")+'</div>';
    list.querySelectorAll("[data-deleted-section]").forEach(b=>b.addEventListener("click",()=>renderDeletedTypes(grade,b.dataset.deletedSection)));
  };
  const renderDeletedTypes=(grade,section)=>{
    deletedCurrentGrade=grade;deletedCurrentSection=section;const list=document.getElementById("deletedItemsList"),path=document.getElementById("deletedItemsPath");if(!list||!path)return;
    const rows=deletedExercisesCache.filter(x=>Number(x.grade)===grade&&x.section===section),types=getTeacherTypes(grade,section);
    renderTeacherBreadcrumb("deletedItemsPath",[{label:"Deleted Items",action:renderDeletedGrades},{label:"Grade "+grade,action:()=>renderDeletedSections(grade)},{label:section},{label:"Choose a type"}]);
    list.innerHTML='<div class="all-exercises-grid">'+types.map(type=>'<button class="type-card all-exercises-large-card" data-deleted-type="'+escapeHtml(type)+'"><span class="type-number">›</span><span><strong>'+escapeHtml(type)+'</strong><small>'+rows.filter(x=>(x.question_type||section)===type).length+' exercises</small></span></button>').join("")+'</div>';
    list.querySelectorAll("[data-deleted-type]").forEach(b=>b.addEventListener("click",()=>renderDeletedActivities(grade,section,b.dataset.deletedType)));
  };
  const renderDeletedActivities=(grade,section,type)=>{
    deletedCurrentGrade=grade;deletedCurrentSection=section;deletedCurrentType=type;const list=document.getElementById("deletedItemsList"),path=document.getElementById("deletedItemsPath");if(!list||!path)return;
    const rows=deletedExercisesCache.filter(x=>Number(x.grade)===grade&&x.section===section&&(x.question_type||section)===type);
    renderTeacherBreadcrumb("deletedItemsPath",[{label:"Deleted Items",action:renderDeletedGrades},{label:"Grade "+grade,action:()=>renderDeletedSections(grade)},{label:section,action:()=>renderDeletedTypes(grade,section)},{label:type}]);
    list.innerHTML=rows.length?'<div class="all-exercises-activity-list">'+rows.map(x=>'<article class="teacher-exercise-row all-exercises-activity"><strong>'+escapeHtml(x.title||"Exercise "+x.exercise_number)+'</strong><small>Exercise '+x.exercise_number+' · Semester '+(x.semester||1)+'</small><button class="edit-exercise-button" data-deleted-preview="'+x.id+'">View exercise</button></article>').join("")+'</div>':"<p class='editor-empty'>No exercises in this type.</p>";
    list.querySelectorAll("[data-deleted-preview]").forEach(b=>b.addEventListener("click",()=>showDeletedExercise(b.dataset.deletedPreview)));
  };
  const showDeletedExercise=async id=>{
    const ex=deletedExercisesCache.find(x=>x.id===id),list=document.getElementById("deletedItemsList"),path=document.getElementById("deletedItemsPath");if(!ex||!list||!path)return;
    let qs=ex.content;if(typeof qs==="string"){try{qs=JSON.parse(qs);}catch(_){qs=[];}}
    renderTeacherBreadcrumb("deletedItemsPath",[{label:"Deleted Items",action:renderDeletedGrades},{label:"Grade "+deletedCurrentGrade,action:()=>renderDeletedSections(deletedCurrentGrade)},{label:deletedCurrentSection,action:()=>renderDeletedTypes(deletedCurrentGrade,deletedCurrentSection)},{label:deletedCurrentType,action:()=>renderDeletedActivities(deletedCurrentGrade,deletedCurrentSection,deletedCurrentType)},{label:ex.title||"Exercise"}]);
    let body="";if(Array.isArray(qs))qs.forEach((q,i)=>{body+='<section class="question-card"><h3>'+(i+1)+'. '+escapeHtml(q.prompt||q.text||"Task")+'</h3>'+(Array.isArray(q.options)?'<div class="answer-options">'+q.options.map(o=>'<div class="answer-option"><span>'+escapeHtml(o)+'</span></div>').join("")+'</div>':'')+'</section>';});
    list.innerHTML='<div class="deleted-exercise-preview"><p><strong>Grade '+ex.grade+'</strong> · '+escapeHtml(ex.section)+' · '+escapeHtml(ex.question_type||"")+'</p><h3>'+escapeHtml(ex.title||"Exercise")+'</h3><p>'+escapeHtml(ex.instructions||"")+'</p>'+body+'<div class="all-exercises-preview-actions"><button class="edit-exercise-button" id="deletedRestore">Restore</button><button class="edit-exercise-button" id="deletedEditRestore">Edit &amp; Restore</button></div></div>';

    document.getElementById("deletedRestore")?.addEventListener("click",async()=>{if(!confirm("Restore this exercise? All submissions and results will remain saved."))return;const {error}=await supabaseClient.from("exercises").update({is_deleted:false}).eq("id",id);if(error){alert(error.message);return;}deletedExercisesCache=deletedExercisesCache.filter(x=>x.id!==id);renderDeletedActivities(deletedCurrentGrade,deletedCurrentSection,deletedCurrentType);});
    document.getElementById("deletedEditRestore")?.addEventListener("click",async()=>{const {data:key,error}=await supabaseClient.from("exercise_answer_keys").select("answer_key").eq("exercise_id",id).maybeSingle();if(error){alert(error.message);return;}deletedItemsReturnToList=true;showExerciseEditor({...ex,content:qs},key?.answer_key||{},true);});
  };
  const restoreDeletedItemsView=async()=>{
    const grade=deletedCurrentGrade,section=deletedCurrentSection,type=deletedCurrentType;
    showTeacherPanel(TEACHER_EMAIL);
    const panel=document.getElementById("deletedItemsPanel"),allPanel=document.getElementById("allExercisesPanel"),list=document.getElementById("teacherExerciseList");
    if(panel)panel.hidden=false;if(allPanel)allPanel.hidden=true;if(list)list.hidden=true;
    await loadDeletedExercises();
    if(grade!==null)renderDeletedSections(grade);
    if(grade!==null&&section)renderDeletedTypes(grade,section);
    if(grade!==null&&section&&type)renderDeletedActivities(grade,section,type);
    deletedItemsReturnToList=false;
  };
  const loadDeletedExercises=async()=>{
    const list=document.getElementById("deletedItemsList"),status=document.getElementById("deletedItemsStatus");if(!list||!supabaseClient)return;
    status.textContent="Loading deleted exercises...";
    const {data,error}=await supabaseClient.from("exercises").select("id,grade,semester,section,question_type,exercise_number,title,instructions,content,is_active,is_published").eq("is_deleted",true).order("grade",{ascending:true}).order("section",{ascending:true}).order("exercise_number",{ascending:true});
    if(error){status.textContent="Could not load deleted exercises. Please refresh and try again.";return;}
    deletedExercisesCache=data||[];status.textContent=deletedExercisesCache.length+" deleted exercises.";renderDeletedGrades();
  };

  let allExercisesCache=[],allExercisesCurrentGrade=null,allExercisesCurrentSection=null,allExercisesCurrentType=null,allExercisesReturnToList=false,allExercisesEditMode=false;
  const enterPracticeZonePage = (email = TEACHER_EMAIL) => {
    setView('<nav id="allExercisesPath" class="teacher-breadcrumb" aria-label="Navigation path"></nav><h2 class="view-title">Practice Zone</h2><p class="view-description">Choose a grade to browse its sections and exercises.</p><div id="allExercisesContent"></div>');
    renderTeacherBreadcrumb("allExercisesPath",[{label:"Teacher Panel",action:()=>showTeacherPanel(email)},{label:"Practice Zone"}]);
  };
  const renderAllExercisesGrades=async()=>{
    const content=document.getElementById("allExercisesContent"),path=document.getElementById("allExercisesPath");if(!content||!path)return;
    renderTeacherBreadcrumb("allExercisesPath",[{label:"Teacher Panel",action:()=>showTeacherPanel(TEACHER_EMAIL)},{label:"Practice Zone"}]);
    content.innerHTML="<p>Loading grades...</p>";
    const {data,error}=await supabaseClient.from("exercises").select("id,grade,semester,section,question_type,exercise_number,title,is_active,is_published").eq("is_deleted",false).order("grade",{ascending:true}).order("section",{ascending:true}).order("exercise_number",{ascending:true});
    if(error){content.innerHTML="<p class='editor-error'>Unable to load exercises.</p>";return;}allExercisesCache=data||[];
    content.innerHTML='<div class="all-exercises-grid practice-zone-grade-grid">'+Array.from({length:12},(_,i)=>i+1).map(g=>'<button type="button" class="type-card all-exercises-large-card practice-zone-grade-card" data-all-grade="'+g+'"><span class="type-number">'+g+'</span><span class="practice-zone-grade-label"><strong>Grade '+g+'</strong><small>'+allExercisesCache.filter(x=>Number(x.grade)===g).length+' activities</small></span></button>').join("")+'</div>';
    content.querySelectorAll("[data-all-grade]").forEach(b=>b.addEventListener("click",()=>renderAllExercisesSections(Number(b.dataset.allGrade))));
  };
  const renderAllExercisesSections=grade=>{
    const content=document.getElementById("allExercisesContent"),path=document.getElementById("allExercisesPath");if(!content||!path)return;
    const gradeRows=allExercisesCache.filter(x=>Number(x.grade)===grade);
    const presentSections=[...new Set(gradeRows.map(x=>x.section).filter(Boolean))];
    const sections=[...teacherSections.filter(section=>presentSections.includes(section)),...presentSections.filter(section=>!teacherSections.includes(section))];
    renderTeacherBreadcrumb("allExercisesPath",[{label:"Practice Zone",action:renderAllExercisesGrades},{label:"Grade "+grade},{label:"Choose a section"}]);
    if(!sections.length){content.innerHTML="<p class='editor-empty'>No sections or exercises are available for this grade yet.</p>";return;}
    content.innerHTML='<div class="all-exercises-grid practice-zone-section-grid">'+sections.map(section=>'<button type="button" class="type-card all-exercises-large-card practice-zone-section-card" data-all-section="'+escapeHtml(section)+'"><span class="type-number">›</span><span class="practice-zone-section-label"><strong>'+escapeHtml(section)+'</strong><small>'+gradeRows.filter(x=>x.section===section).length+' activities</small></span></button>').join("")+'</div>';
    content.querySelectorAll("[data-all-section]").forEach(b=>b.addEventListener("click",()=>renderAllExercisesTypes(grade,b.dataset.allSection)));
  };
  const renderAllExercisesTypes=(grade,section)=>{
    allExercisesCurrentGrade=grade;allExercisesCurrentSection=section;allExercisesCurrentType=null;
    const content=document.getElementById("allExercisesContent"),path=document.getElementById("allExercisesPath");if(!content||!path)return;
    const rows=allExercisesCache.filter(x=>Number(x.grade)===grade&&x.section===section);
    const presentTypes=[...new Set(rows.map(x=>x.question_type||section))];
    const standardTypes=getTeacherTypes(grade,section);
    const types=[...standardTypes.filter(type=>presentTypes.includes(type)),...presentTypes.filter(type=>!standardTypes.includes(type))];
    renderTeacherBreadcrumb("allExercisesPath",[{label:"Practice Zone",action:renderAllExercisesGrades},{label:"Grade "+grade,action:()=>renderAllExercisesSections(grade)},{label:section},{label:"Choose a type"}]);
    content.innerHTML='<div class="all-exercises-grid">'+types.map(type=>'<button class="type-card all-exercises-large-card" data-all-type="'+escapeHtml(type)+'"><span class="type-number">›</span><span><strong>'+escapeHtml(type)+'</strong><small>'+rows.filter(x=>(x.question_type||section)===type).length+' exercises</small></span></button>').join("")+'</div>';
    content.querySelectorAll("[data-all-type]").forEach(b=>b.addEventListener("click",()=>renderAllExercisesActivities(grade,section,b.dataset.allType)));
  };
  const renderAllExercisesActivities=(grade,section,type)=>{
    allExercisesCurrentGrade=grade;allExercisesCurrentSection=section;allExercisesCurrentType=type;
    const content=document.getElementById("allExercisesContent"),path=document.getElementById("allExercisesPath");if(!content||!path)return;
    const rows=allExercisesCache.filter(x=>Number(x.grade)===grade&&x.section===section&&(x.question_type||section)===type);
    renderTeacherBreadcrumb("allExercisesPath",[{label:"Practice Zone",action:renderAllExercisesGrades},{label:"Grade "+grade,action:()=>renderAllExercisesSections(grade)},{label:section,action:()=>renderAllExercisesTypes(grade,section)},{label:type}]);
    content.innerHTML=rows.map(x=>'<article class="teacher-exercise-row all-exercises-activity"><strong>'+escapeHtml(x.title||"Exercise "+x.exercise_number)+'</strong><small>Exercise '+x.exercise_number+' · Semester '+(x.semester||1)+'</small>'+(allExercisesEditMode?'<button class="edit-exercise-button" data-all-edit="'+x.id+'">Edit activity</button>':'<button class="edit-exercise-button" data-all-preview="'+x.id+'">View full exercise</button>')+'</article>').join("")||"<p class='editor-empty'>No exercises in this type.</p>";
    const allowAddQuestion = grade === 12 && section === "Listening" && type === "Listening 1" && !allExercisesEditMode;
    if (allowAddQuestion) {
      content.insertAdjacentHTML("beforeend", '<div class="all-exercises-add-question"><button type="button" class="teacher-submit" id="addGrade12Listening1Question">Add Question</button></div>');
      document.getElementById("addGrade12Listening1Question")?.addEventListener("click", () => {
        allExercisesReturnToList = true;
        showExerciseEditor({ grade: 12, semester: 1, section: "Listening", question_type: "Listening 1" }, {});
      });
    }
    content.querySelectorAll("[data-all-preview]").forEach(b=>b.addEventListener("click",()=>{allExercisesReturnToList=true;showAllExerciseDetail(b.dataset.allPreview);}));
    content.querySelectorAll("[data-all-edit]").forEach(b=>b.addEventListener("click",async()=>{
      b.disabled=true;
      try{
        const {data:ex,error:exError}=await supabaseClient.from("exercises")
          .select("id,grade,semester,section,question_type,exercise_number,title,instructions,content,is_published,is_active,retry_delay_minutes,time_limit_minutes,available_at,updated_at,audio_file_path,max_listens")
          .eq("id",b.dataset.allEdit).eq("is_deleted",false).single();
        if(exError)throw exError;
        let qs=ex.content;if(typeof qs==="string"){try{qs=JSON.parse(qs);}catch(_){qs=[];}}
        const {data:key,error:keyError}=await supabaseClient.from("exercise_answer_keys").select("answer_key").eq("exercise_id",ex.id).maybeSingle();
        if(keyError)throw keyError;
        allExercisesReturnToList=true;
        showExerciseEditor({...ex,content:qs},key?.answer_key||{});
      }catch(error){console.error("Could not open exercise for editing:",error);alert("Could not open this activity. Please try again.");b.disabled=false;}
    }));
  };

  const openEditHierarchyAt = async (grade=null,section=null,type=null) => {
    allExercisesEditMode=true;
    showTeacherPanel(TEACHER_EMAIL);
    const panel=document.getElementById("allExercisesPanel"),list=document.getElementById("teacherExerciseList");
    if(panel)panel.hidden=false;
    if(list)list.hidden=true;
    await renderAllExercisesGrades();
    if(grade!==null)renderAllExercisesSections(grade);
    if(grade!==null&&section)renderAllExercisesTypes(grade,section);
    if(grade!==null&&section&&type)renderAllExercisesActivities(grade,section,type);
  };

  const showAllExerciseDetail=async id=>{
    const {data:ex,error}=await supabaseClient.from("exercises").select("id,grade,semester,section,question_type,exercise_number,title,instructions,content,is_active,is_published").eq("id",id).eq("is_deleted",false).single();
    if(error||!ex){alert("Could not load this exercise.");return;}
    let qs=ex.content;if(typeof qs==="string"){try{qs=JSON.parse(qs);}catch(_){qs=[];}}
    const questions=Array.isArray(qs)?qs.map((q,i)=>'<section class="question-card"><h3>'+(i+1)+'. '+escapeHtml(q.prompt||q.text||"Writing task")+'</h3>'+(Array.isArray(q.options)?'<div class="answer-options">'+q.options.map(o=>'<div class="answer-option"><span>'+escapeHtml(o)+'</span></div>').join("")+'</div>':'')+'</section>').join(""):"";
    setView('<nav id="allExerciseDetailBreadcrumb" class="teacher-breadcrumb" aria-label="Navigation path"></nav><h2 class="view-title">'+escapeHtml(ex.title||"Exercise")+'</h2><p class="view-description">'+escapeHtml(ex.instructions||"")+'</p>'+questions+'<div class="all-exercises-preview-actions"><button class="edit-exercise-button" id="allItemEdit">Edit</button><button class="edit-exercise-button" id="allItemDelete">Delete</button><button class="edit-exercise-button" id="allItemDeactivate">'+(ex.is_active?"Deactivate":"Activate")+'</button></div>');
    renderTeacherBreadcrumb("allExerciseDetailBreadcrumb",[{label:"Teacher Panel",action:()=>showTeacherPanel(TEACHER_EMAIL)},{label:"Practice Zone",action:()=>{enterPracticeZonePage(TEACHER_EMAIL);renderAllExercisesGrades();}},{label:"Grade "+allExercisesCurrentGrade,action:()=>renderAllExercisesSections(allExercisesCurrentGrade)},{label:allExercisesCurrentSection,action:()=>renderAllExercisesTypes(allExercisesCurrentGrade,allExercisesCurrentSection)},{label:allExercisesCurrentType,action:()=>renderAllExercisesActivities(allExercisesCurrentGrade,allExercisesCurrentSection,allExercisesCurrentType)},{label:ex.title||"Exercise"}]);
    document.getElementById("allItemEdit")?.addEventListener("click",async()=>{const {data:key,error}=await supabaseClient.from("exercise_answer_keys").select("answer_key").eq("exercise_id",id).maybeSingle();if(error){alert(error.message);return;}showExerciseEditor({...ex,content:qs},key?.answer_key||{});});
    document.getElementById("allItemDelete")?.addEventListener("click",async()=>{if(!confirm("Move this exercise to Deleted Items? All submissions and results will be kept."))return;const {error}=await supabaseClient.from("exercises").update({is_deleted:true}).eq("id",id);if(error){alert(error.message);return;}allExercisesCache=allExercisesCache.filter(x=>x.id!==id);renderAllExercisesActivities(allExercisesCurrentGrade,allExercisesCurrentSection,allExercisesCurrentType);});
    document.getElementById("allItemDeactivate")?.addEventListener("click",async()=>{const active=!ex.is_active;if(!confirm("Are you sure you want to "+(active?"activate":"deactivate")+" this exercise?"))return;const {error}=await supabaseClient.from("exercises").update({is_active:active}).eq("id",id);if(error){alert(error.message);return;}const row=allExercisesCache.find(x=>x.id===id);if(row)row.is_active=active;renderAllExercisesActivities(allExercisesCurrentGrade,allExercisesCurrentSection,allExercisesCurrentType);});
  };

  const navigatePracticeZoneTo = async (grade=null,section=null,type=null) => {
    enterPracticeZonePage(TEACHER_EMAIL);
    await renderAllExercisesGrades();
    if(grade!==null)renderAllExercisesSections(grade);
    if(grade!==null&&section)renderAllExercisesTypes(grade,section);
    if(grade!==null&&section&&type)renderAllExercisesActivities(grade,section,type);
  };

  const restoreAllExercisesView = async () => {
    const grade=allExercisesCurrentGrade,section=allExercisesCurrentSection,type=allExercisesCurrentType;
    enterPracticeZonePage(TEACHER_EMAIL);
    await renderAllExercisesGrades();
    if(grade!==null)renderAllExercisesSections(grade);
    if(grade!==null&&section)renderAllExercisesTypes(grade,section);
    if(grade!==null&&section&&type)renderAllExercisesActivities(grade,section,type);
  };

  const loadTeacherExercisesOriginal = loadTeacherExercises;

  let previewGrade = null;


  let previewSection = null, previewType = null;
  const showTeacherPreviewGrades = async () => {
    const { data } = await supabaseClient.auth.getSession();
    if (data.session?.user?.email?.toLowerCase() !== TEACHER_EMAIL) { window.alert("Teacher access is required."); showTeacherLogin(); return; }
    setView('<button class="back-link" data-action="teacher-panel">← Back to Teacher Panel</button><div class="teacher-panel"><p class="eyebrow">ENGLISH CHECK · TEACHER PREVIEW</p><h2 class="view-title">Preview as Student</h2><p class="view-description">Choose a grade. Drafts are visible only in this teacher preview.</p><nav id="previewBreadcrumb" class="teacher-breadcrumb" aria-label="Navigation path"></nav><div class="all-exercises-grid">'+[1,2,3,4,5,6,7,8,9,10,11,12].map(g=>'<button type="button" class="type-card all-exercises-large-card" data-preview-grade="'+g+'"><span class="type-number">'+g+'</span><span><strong>Grade '+g+'</strong></span></button>').join("")+'</div></div>');
    renderTeacherBreadcrumb("previewBreadcrumb",[{label:"Preview as a Student"},{label:"Choose a grade"}]);
  };
  const showTeacherPreviewHome = grade => {
    previewGrade=Number(grade); previewSection=null; previewType=null;
    setView('<div class="preview-notice"><strong>Teacher preview</strong> · Grade '+previewGrade+' · No student results saved</div><nav id="previewBreadcrumb" class="teacher-breadcrumb" aria-label="Navigation path"></nav><h2 class="view-title">Grade '+previewGrade+' · Choose a subject</h2><div class="all-exercises-grid">'+teacherSections.map(section=>'<button type="button" class="type-card all-exercises-large-card" data-preview-section="'+escapeHtml(section)+'"><span class="type-number">›</span><span><strong>'+escapeHtml(section)+'</strong></span></button>').join("")+'</div>');
    renderTeacherBreadcrumb("previewBreadcrumb",[{label:"Preview as a Student",action:showTeacherPreviewGrades},{label:"Grade "+previewGrade}]);
  };
  const showTeacherPreviewTypes = async section => {
    previewSection=section; previewType=null;
    setView('<div class="preview-notice"><strong>Teacher preview</strong> · Grade '+previewGrade+'</div><nav id="previewBreadcrumb" class="teacher-breadcrumb" aria-label="Navigation path"></nav><h2 class="view-title">'+escapeHtml(section)+' · Choose a type</h2><div id="previewExerciseList">Loading types...</div>');
    const list=document.getElementById("previewExerciseList");
    const {data,error}=await supabaseClient.from("exercises").select("question_type").eq("grade",previewGrade).eq("section",section).eq("is_deleted",false);
    if(!list)return;
    renderTeacherBreadcrumb("previewBreadcrumb",[{label:"Preview as a Student",action:showTeacherPreviewGrades},{label:"Grade "+previewGrade,action:()=>showTeacherPreviewHome(previewGrade)},{label:section}]);
    if(error){list.textContent="Unable to load activity types.";return;}
    const types=[...new Set((data||[]).map(x=>x.question_type||section))].sort();
    list.innerHTML=types.length?'<div class="all-exercises-grid">'+types.map(type=>'<button class="type-card all-exercises-large-card" data-preview-type="'+escapeHtml(type)+'"><span class="type-number">›</span><span><strong>'+escapeHtml(type)+'</strong></span></button>').join("")+'</div>':'<p class="editor-empty">No activity types are available.</p>';
    list.querySelectorAll("[data-preview-type]").forEach(b=>b.addEventListener("click",()=>showTeacherPreviewExercises(section,b.dataset.previewType)));
  };
  const showTeacherPreviewExercises = async (section,type) => {
    previewSection=section; previewType=type;
    setView('<div class="preview-notice"><strong>Teacher preview</strong> · Grade '+previewGrade+'</div><nav id="previewBreadcrumb" class="teacher-breadcrumb" aria-label="Navigation path"></nav><h2 class="view-title">'+escapeHtml(type)+'</h2><div id="previewExerciseList">Loading activities...</div>');
    const list=document.getElementById("previewExerciseList");
    const {data,error}=await supabaseClient.from("exercises").select("id,grade,section,question_type,exercise_number,title,is_published").eq("grade",previewGrade).eq("section",section).eq("question_type",type).eq("is_deleted",false).order("exercise_number",{ascending:true});
    if(!list)return;
    renderTeacherBreadcrumb("previewBreadcrumb",[{label:"Preview as a Student",action:showTeacherPreviewGrades},{label:"Grade "+previewGrade,action:()=>showTeacherPreviewHome(previewGrade)},{label:section,action:()=>showTeacherPreviewTypes(section)},{label:type}]);
    if(error){list.textContent="Unable to load exercises. Please try again.";return;}
    if(!data?.length){list.innerHTML='<p class="editor-empty">No exercises have been added in this type yet.</p>';return;}
    list.innerHTML='<div class="all-exercises-activity-list">'+data.map(ex=>'<article class="teacher-exercise-row all-exercises-activity"><strong>'+escapeHtml(ex.title||("Exercise "+ex.exercise_number))+'</strong><small>'+(ex.is_published?"Published":"Draft · Preview only")+'</small><button type="button" class="edit-exercise-button" data-preview-exercise="'+ex.id+'">Preview activity</button></article>').join("")+'</div>';
  };

  const showTeacherPreviewExercise = async (id) => {
    const { data: ex, error } = await supabaseClient.from("exercises").select("id,grade,section,question_type,title,instructions,content,audio_file_path,max_listens").eq("id", id).single();
    if (error || !ex) { window.alert("Could not load this exercise."); return; }
    let questions = ex.content;
    if (typeof questions === "string") { try { questions = JSON.parse(questions); } catch (_) { questions = []; } }
    if (!Array.isArray(questions) || !questions.length) { window.alert("This exercise has no readable questions."); return; }
    const { data: keyRow, error: keyError } = await supabaseClient.from("exercise_answer_keys").select("answer_key").eq("exercise_id", id).maybeSingle();
    if (keyError) { window.alert("Could not load the answer key."); return; }
    const key = keyRow?.answer_key || {};
    let previewAudioMarkup="";
    if(Number(ex.grade)===12 && ex.section==="Listening" && ["Listening 1","Listening 2"].includes(ex.question_type)){
      if(ex.audio_file_path){
        const {data:signedAudio,error:audioError}=await supabaseClient.storage.from("listening-audio").createSignedUrl(ex.audio_file_path,90);
        previewAudioMarkup=audioError||!signedAudio?.signedUrl
          ? '<section class="question-card student-audio-player"><h3>Listening audio</h3><p class="editor-error">The audio file is attached, but a playable link could not be created. Check the storage file and permissions.</p></section>'
          : '<section class="question-card student-audio-player"><h3>Listening audio · Teacher preview</h3><audio controls preload="metadata" src="'+escapeHtml(signedAudio.signedUrl)+'"></audio><p>Preview playback does not use a student listening attempt.</p></section>';
      } else {
        previewAudioMarkup='<section class="question-card student-audio-player"><h3>Listening audio</h3><p class="editor-error">No audio file is attached to this activity.</p></section>';
      }
    }
    const isGrade12VocabularyPassage = Number(ex.grade) === 12 && String(ex.section || "").trim().toLowerCase() === "grammar and vocabulary" && String(ex.question_type || "").trim().toLowerCase() === "vocabulary" && typeof questions[0]?.passage_text === "string";
    const isGrade12Reading1Preview = isGrade12Reading1(ex.grade, ex.section, ex.question_type) && questions.length === 7;
    const isGrade12Reading2Preview = isGrade12Reading2(ex.grade, ex.section, ex.question_type) && questions.length === 8 && typeof questions[0]?.passage_text === "string";
    const isGrade12Reading3Preview = isGrade12Reading3(ex.grade, ex.section, ex.question_type) && questions.length === 10 && typeof questions[0]?.passage_text === "string";
    const isGrammarDialogue = Number(ex.grade) === 12 && String(ex.section || "").trim().toLowerCase() === "grammar and vocabulary" && String(ex.question_type || "").trim().toLowerCase() === "grammar" && Array.isArray(questions[0]?.dialogue_turns) && questions[0].dialogue_turns.length === 7;
    const grammarDialogueMarkup = isGrammarDialogue
      ? '<div class="listening-questions grammar-dialogue-student" dir="ltr"><section class="question-card"><h3>Complete the dialogue</h3>' +
        (Array.isArray(questions[0]?.dialogue_turns) ? questions[0].dialogue_turns : []).map((turn, turnIndex) => {
          const speaker = ["A","B","A","B","A","B","A"][turnIndex];
          const dialogueText = String(turn).replace(/^\s*SPEAKER\s+[AB]\s*:\s*/i, "");
          const inline = escapeHtml(dialogueText).replace(/\{([1-5])\}/g, (_, number) => {
            const itemIndex = Number(number) - 1, item = questions[itemIndex] || {};
            return '<span class="grammar-item-number">(' + number + ')</span> <span class="grammar-inline-choices" role="group" aria-label="Item ' + number + '">' +
              (item.options || []).slice(0,2).map((option, optionIndex) => '<label class="grammar-inline-choice" style="display:inline-flex;vertical-align:middle;margin:0 3px;cursor:pointer"><input required type="radio" name="q' + itemIndex + '" value="' + optionIndex + '" style="position:absolute;opacity:0;width:1px;height:1px"><span style="display:inline-block;border:1px solid #8b95a5;border-radius:6px;padding:3px 9px;background:#fff;color:#243044">' + escapeHtml(option) + '</span></label>').join("") +
              '</span>';
          });
          return '<p class="grammar-dialogue-line"><strong>SPEAKER ' + speaker + ':</strong> ' + inline + '</p>';
        }).join("") +
        '</section>' + questions.map((q,i) => '<div class="preview-question-feedback" data-preview-feedback="' + i + '" aria-live="polite"></div>').join("") + '</div>'
      : "";
    const vocabularyPassageMarkup = isGrade12VocabularyPassage
      ? '<div class="vocabulary-activity" dir="ltr"><section class="vocabulary-passage-box"><p>' + escapeHtml(questions[0].passage_text).replace(/\{([1-5])\}/g, '($1) ____') + '</p></section><div class="vocabulary-choice-list">' +
        questions.map((q,i) => '<div class="vocabulary-choice-row"><strong class="vocabulary-item-number">(' + (i+1) + ')</strong><div class="vocabulary-choice-options">' +
          (q.options || []).slice(0,3).map((option,j) => '<label class="vocabulary-choice"><input required type="radio" name="q' + i + '" value="' + j + '"><span>' + escapeHtml(option) + '</span></label>').join("") +
          '</div><div class="preview-question-feedback" data-preview-feedback="' + i + '" aria-live="polite"></div></div>').join("") + '</div></div>'
      : "";
    const reading1PreviewMarkup = isGrade12Reading1Preview ? '<div class="reading1-activity" dir="ltr">' + questions.map((q,i) => '<section class="reading1-item"><div class="reading1-passage-box">' + escapeHtml(q.passage_text || "") + '</div><div class="reading1-statement-row"><strong>Statement:</strong><span class="reading1-statement">' + escapeHtml(q.text || "") + '</span><div class="reading1-answer-options">' + ["True","False"].map((option,j) => '<label class="reading1-answer-choice"><input required type="radio" name="q' + i + '" value="' + j + '"><span>' + option + '</span></label>').join("") + '</div></div><div class="preview-question-feedback" data-preview-feedback="' + i + '" aria-live="polite"></div></section>').join("") + '</div>' : "";
    const reading3PreviewMarkup = isGrade12Reading3Preview ? '<div class="reading3-activity" dir="ltr"><section class="reading3-passage-box"><h3>Read the following text</h3><div>' + escapeHtml(questions[0].passage_text || "") + '</div></section><section class="reading3-question-group"><h3>Answer the following questions</h3>' + questions.slice(0,6).map((q,i) => '<section class="question-card reading3-question"><label for="q' + i + '">(' + (i+1) + ') ' + escapeHtml(q.text || "") + '</label><textarea id="q' + i + '" name="q' + i + '" rows="2" required placeholder="Write a short answer"></textarea><div class="preview-question-feedback" data-preview-feedback="' + i + '" aria-live="polite"></div></section>').join("") + '</section><section class="reading3-question-group"><h3>Choose the correct answer</h3>' + questions.slice(6).map((q,j) => { const i=j+6; return '<section class="question-card reading3-question"><h3>(' + (i+1) + ') ' + escapeHtml(q.text || "") + '</h3><div class="answer-options">' + (q.options || []).slice(0,3).map((option,k) => '<label class="answer-option"><input required type="radio" name="q' + i + '" value="' + k + '"><span>' + escapeHtml(option) + '</span></label>').join("") + '</div><div class="preview-question-feedback" data-preview-feedback="' + i + '" aria-live="polite"></div></section>'; }).join("") + '</section></div>' : "";
    const reading2PreviewMarkup = isGrade12Reading2Preview ? '<div class="reading2-activity" dir="ltr"><section class="reading2-passage-box"><h3>Read the following text</h3><div>' + escapeHtml(questions[0].passage_text || "") + '</div></section><div class="reading2-question-list">' + questions.map((q,i) => '<section class="question-card"><h3>(' + (i+1) + ') ' + escapeHtml(q.text || "") + '</h3><div class="answer-options">' + (q.options || []).slice(0,3).map((option,j) => '<label class="answer-option"><input required type="radio" name="q' + i + '" value="' + j + '"><span>' + escapeHtml(option) + '</span></label>').join("") + '</div><div class="preview-question-feedback" data-preview-feedback="' + i + '" aria-live="polite"></div></section>').join("") + '</div></div>' : "";
    const isGrade12WritingPreview = Number(ex.grade) === 12 && ex.section === "Writing" && ["Evaluative Writing", "Narrative Writing"].includes(ex.question_type) && questions[0]?.type === "writing";
    const writingPreviewMarkup = isGrade12WritingPreview
      ? '<div class="writing-preview-stack"><section class="question-card writing-instructions-box writing-prompt-box"><h3>' + escapeHtml(ex.question_type) + '</h3><p>' + escapeHtml(questions[0].prompt || "") + '</p><p><strong>Minimum:</strong> ' + Number(questions[0].min_words || 100) + ' words</p></section>' +
        ((Array.isArray(questions[0].guiding_questions) && questions[0].guiding_questions.length) ? '<section class="question-card writing-ideas-box"><h3>Here\'s some ideas to help you</h3><ul>' + questions[0].guiding_questions.map(item => '<li>' + escapeHtml(item) + '</li>').join("") + '</ul></section>' : '') +
        '<section class="question-card writing-answer-box"><h3>Write Your Answer Here</h3><textarea class="writing-answer-area" name="writingPreviewResponse" rows="24" aria-label="Write your answer here" placeholder="Write your answer here"></textarea></section>' +
        '</div>'
      : "";
    const standardPreviewQuestions = isGrade12WritingPreview ? writingPreviewMarkup : isGrade12Reading1Preview ? reading1PreviewMarkup : isGrade12Reading2Preview ? reading2PreviewMarkup : isGrade12Reading3Preview ? reading3PreviewMarkup : isGrade12VocabularyPassage ? vocabularyPassageMarkup : '<div class="listening-questions">' +
      questions.map((q,i) => ([11, 12].includes(Number(ex.grade)) && ex.section === "Listening" && ["Listening 1", "Listening 2"].includes(ex.question_type) && !(Number(ex.grade) === 12 && ex.question_type === "Listening 1") && i === 4 ? '<div class="listening-part-two-title">' + (Number(ex.grade) === 12 && ex.question_type === "Listening 2" ? "Listen to Part 2 and choose the correct answer." : "Now listen to Part Two and for each item, choose the correct option.") + '</div>' : '') + '<section class="question-card"><h3>' + ([11, 12].includes(Number(ex.grade)) && ex.section === "Listening" && ["Listening 1", "Listening 2"].includes(ex.question_type) && !(Number(ex.grade) === 12 && ex.question_type === "Listening 1") ? '' : (i+1) + '. ') + escapeHtml(normalizeGrade12QuestionText(q.text, ex.grade, ex.section, ex.question_type)) + '</h3>' + (q.type === "short_answer" ? '<label class="short-answer-response">Your answer<textarea required rows="3" name="q' + i + '" autocomplete="off" placeholder="Write your answer here"></textarea></label>' : '<div class="answer-options">' + (q.options || []).map((opt,j) => '<label class="answer-option"><input required type="radio" name="q' + i + '" value="' + j + '"><span>' + escapeHtml(opt) + '</span></label>').join("") + '</div>') + '<div class="preview-question-feedback" data-preview-feedback="' + i + '" aria-live="polite"></div></section>').join("") +
      '</div>';
    setView('<div class="preview-notice"><strong>Teacher preview</strong> · Answers are checked here only; nothing is saved.</div><nav id="previewBreadcrumb" class="teacher-breadcrumb" aria-label="Navigation path"></nav><button class="back-link" data-action="' + (allExercisesReturnToList ? "all-exercises-current" : "preview-section") + '" data-preview-section="' + escapeHtml(ex.section) + '">← Back to exercises</button><h2 class="view-title">' + escapeHtml(ex.title || "Exercise") + '</h2><p class="view-description">' + escapeHtml(ex.instructions || "Choose the correct answer.") + '</p>' + previewAudioMarkup + '<form id="teacherPreviewForm">' +
      (isGrammarDialogue ? grammarDialogueMarkup : standardPreviewQuestions) +
      (isGrade12WritingPreview ? '' : '<button class="teacher-submit" type="submit">Check my answers</button>') + '<div id="previewResult"></div></form>');
    if (isGrammarDialogue) {
      const previewForm = document.getElementById("teacherPreviewForm");
      previewForm?.addEventListener("change", event => {
        const radio = event.target.closest('input[type="radio"][name^="q"]');
        if (!radio) return;
        previewForm.querySelectorAll('input[name="' + radio.name + '"]').forEach(input => {
          const chip = input.nextElementSibling;
          if (!chip) return;
          chip.style.background = input.checked ? "#dbeafe" : "#fff";
          chip.style.borderColor = input.checked ? "#2563eb" : "#8b95a5";
        });
      });
    }
    renderTeacherBreadcrumb("previewBreadcrumb",[{label:"Preview as a Student",action:showTeacherPreviewGrades},{label:"Grade "+ex.grade,action:()=>showTeacherPreviewHome(ex.grade)},{label:ex.section,action:()=>showTeacherPreviewTypes(ex.section)},{label:ex.question_type,action:()=>showTeacherPreviewExercises(ex.section,ex.question_type)},{label:ex.title||"Exercise"}]);
    document.getElementById("teacherPreviewForm")?.addEventListener("submit", (event) => {
      event.preventDefault(); const form = event.currentTarget; let score = 0;
      questions.forEach((q,i) => { const feedback = form.querySelector('[data-preview-feedback="' + i + '"]'); let ok = false; let correctText = ""; if (q.type === "short_answer") { const typed = form.querySelector('[name="q' + i + '"]')?.value.trim() || ""; const accepted = Array.isArray(key[String(i)]) ? key[String(i)].map(String) : [String(key[String(i)] || "")]; correctText = accepted.join(" / "); const normalize = value => value.toLowerCase().replace(/\s+/g, " ").replace(/^(the |it was )/i, ""); ok = accepted.some(value => normalize(typed) === normalize(value)); } else { const chosen = form.querySelector('input[name="q' + i + '"]:checked'); const correct = Number(key[String(i)]); ok = Boolean(chosen && Number(chosen.value) === correct); correctText = q.options?.[correct] || "Not set"; } if (ok) score++; if (feedback) { if (isGrammarDialogue) {
          const chosen = form.querySelector('input[name="q' + i + '"]:checked');
          const yourAnswer = chosen ? (q.options?.[Number(chosen.value)] || "Not available") : "No answer";
          feedback.innerHTML = '<div class="grammar-feedback-card"><div class="grammar-feedback-heading"><strong>(' + (i + 1) + ')</strong><span class="' + (ok ? 'grammar-feedback-status is-correct' : 'grammar-feedback-status is-incorrect') + '">' + (ok ? '✓ Correct' : '✗ Incorrect') + '</span></div><p>Your answer: <strong>' + escapeHtml(yourAnswer) + '</strong></p>' + (ok ? '' : '<p>Correct answer: <strong class="grammar-correct-answer">' + escapeHtml(correctText) + '</strong></p>') + '</div>';
        } else {
          feedback.innerHTML = ok ? '<p class="preview-correct">✓ Correct answer</p>' : '<p class="preview-incorrect">✗ Incorrect. Correct answer: <strong>' + escapeHtml(correctText) + '</strong></p>';
        } } });
      const previewResult = document.getElementById("previewResult");
      const previewMessage = isGrade12Reading3Preview ? (score === 10 ? "Excellent!" : score >= 8 ? "Very well done!" : score >= 6 ? "Good job!" : score >= 4 ? "Keep practising!" : "Try harder!") : isGrade12Reading2Preview ? (score === 8 ? "Excellent!" : score === 7 ? "Very well done!" : score === 6 ? "Good job!" : score === 5 ? "Well tried!" : score >= 3 ? "Keep practising!" : "Try harder!") : score === 5 ? "Excellent!" : score === 4 ? "Well done!" : score === 3 ? "Good job!" : score === 2 ? "Do your best!" : "Try harder!";
      previewResult.innerHTML = '<h3>Your score: ' + score + ' / ' + questions.length + '</h3><p class="result-motivation">' + previewMessage + '</p>';
    });
  };

  const showStudentImport = () => {
    const panel = document.getElementById("studentImportPanel");
    if (panel) panel.hidden = !panel.hidden;
  };

  const setupStudentImport = () => {
    const fileInput = document.getElementById("studentExcelFile");
    const preview = document.getElementById("studentImportPreview");
    const importButton = document.getElementById("importStudentsButton");
    const message = document.getElementById("studentImportMessage");
    let rows = [];
    fileInput?.addEventListener("change", async () => {
      rows = [];
      importButton.disabled = true;
      message.textContent = "";
      preview.innerHTML = "";
      const file = fileInput.files?.[0];
      if (!file) return;
      try {
        const workbook = XLSX.read(await file.arrayBuffer(), { type: "array" });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const rawRows = XLSX.utils.sheet_to_json(sheet, { defval: "" });
        if (!rawRows.length) throw new Error("The selected Excel sheet is empty.");
        const headerMap = Object.keys(rawRows[0]).reduce((map, key) => {
          map[key.trim().toLowerCase()] = key;
          return map;
        }, {});
        const required = ["student name", "grade", "semester"];
        const missing = required.filter(key => !headerMap[key]);
        if (missing.length) throw new Error("Missing required columns: " + missing.join(", "));
        rows = rawRows.map((row, index) => ({
          name: String(row[headerMap["student name"]] || "").trim(),
          grade: Number(row[headerMap["grade"]]),
          semester: Number(row[headerMap["semester"]]),
          phone: headerMap["student phone"] ? String(row[headerMap["student phone"]] || "").trim() : ""
        })).filter(row => row.name || row.grade || row.semester);
        const invalid = rows.filter(row => !row.name || !Number.isInteger(row.grade) || row.grade < 1 || row.grade > 12 || ![1,2].includes(row.semester));
        if (invalid.length) throw new Error(invalid.length + " row(s) have missing or invalid name, grade or semester. Correct the Excel file and upload it again.");
        if (!rows.length || rows.length > 200) throw new Error("The file must contain between 1 and 200 student rows.");
        preview.innerHTML = "<p><strong>" + rows.length + " student row(s) ready.</strong> Grade and semester will be detected from each row. Phone is optional.</p><p>Possible duplicates will be reported before any duplicate account is kept.</p>";
        importButton.disabled = false;
      } catch (error) {
        preview.textContent = error.message || "Could not read this Excel file.";
        rows = [];
      }
    });
    importButton?.addEventListener("click", async () => {
      if (!rows.length) return;
      importButton.disabled = true;
      importButton.textContent = "Importing...";
      message.textContent = "Creating student accounts. Please keep this page open.";
      try {
        const { data, error } = await supabaseClient.functions.invoke("import-students", { body: { students: rows } });
        if (error) throw error;
        if (data?.error) throw new Error(data.error);
        const created = data.created || [];
        const duplicates = data.duplicates || [];
        const failed = data.failed || [];
        created.forEach((student) => temporaryStudentPasswords.set(student.code, student.password));
        if (created.length && !document.getElementById("teacherStudentPanel")?.hidden) await loadTeacherStudents();
        const report = [
          ...created.map(x => ({ Status: "Created", "Student Name": x.name, Grade: x.grade, Semester: x.semester, "Student Code": x.code, "Temporary Password": x.password, "Student Phone": x.phone || "" })),
          ...duplicates.map(x => ({ Status: "Duplicate", "Student Name": x.name, Grade: x.grade, Semester: x.semester, Reason: x.reason })),
          ...failed.map(x => ({ Status: "Invalid / Failed", "Student Name": x.name, Reason: x.reason }))
        ];
        if (report.length) {
          const wb = XLSX.utils.book_new();
          XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(report), "Import report");
          XLSX.writeFile(wb, "English-Check-Student-Import.xlsx");
        }
        message.textContent = "Finished: " + created.length + " account(s) created, " + duplicates.length + " duplicate(s), " + failed.length + " failed row(s). The Excel report has been downloaded.";
        preview.innerHTML = "<p>Default passwords are now visible in the Student List for this page session and are also included in the downloaded report. Keep them secure; after a refresh, use Reset if a password is no longer available.</p>";
        rows = [];
        fileInput.value = "";
      } catch (error) {
        console.error("Student import failed:", error);
        message.textContent = "Import could not be completed. " + (error.message || "Please check your connection and try again.");
      } finally {
        importButton.disabled = false;
        importButton.textContent = "Import students";
      }
    });
  };


  const setupManualStudentEntry = () => {
    const form = document.getElementById("manualStudentForm");
    const namesInput = document.getElementById("manualStudentNames");
    const phonesInput = document.getElementById("manualStudentPhones");
    const message = document.getElementById("manualStudentMessage");
    const preview = document.getElementById("manualStudentPreview");
    const submitButton = document.getElementById("addManualStudentsButton");
    if (!form || !namesInput || !phonesInput || !message || !preview || !submitButton) return;

    namesInput.addEventListener("input", () => {
      const names = namesInput.value.split(/\r?\n/).map(name => name.trim()).filter(Boolean);
      preview.textContent = names.length + " student name(s) entered.";
    });

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const names = namesInput.value.split(/\r?\n/).map(name => name.trim()).filter(Boolean);
      const phoneLines = phonesInput.value.split(/\r?\n/).map(phone => phone.trim());
      const hasAnyPhone = phoneLines.some(Boolean);
      const grade = Number(form.elements.grade.value);
      const semester = Number(form.elements.semester.value);
      if (!names.length) { message.textContent = "Enter at least one student name."; return; }
      if (names.length > 200) { message.textContent = "You can add up to 200 students at a time."; return; }
      if (hasAnyPhone && phoneLines.length !== names.length) {
        message.textContent = "Enter one phone-number line for each student, in the same order as the names. Leave a line blank when needed.";
        return;
      }
      const students = names.map((name, index) => ({ name, grade, semester, phone: hasAnyPhone ? (phoneLines[index] || "") : "" }));
      submitButton.disabled = true;
      submitButton.textContent = "Adding students...";
      message.textContent = "Creating student accounts. Please keep this page open.";
      try {
        const { data, error } = await supabaseClient.functions.invoke("import-students", { body: { students } });
        if (error) throw error;
        if (data?.error) throw new Error(data.error);
        const created = data.created || [];
        const duplicates = data.duplicates || [];
        const failed = data.failed || [];
        created.forEach((student) => temporaryStudentPasswords.set(student.code, student.password));
        if (created.length && !document.getElementById("teacherStudentPanel")?.hidden) await loadTeacherStudents();
        const report = [
          ...created.map(x => ({ Status: "Created", "Student Name": x.name, Grade: x.grade, Semester: x.semester, "Student Code": x.code, "Temporary Password": x.password, "Student Phone": x.phone || "" })),
          ...duplicates.map(x => ({ Status: "Duplicate", "Student Name": x.name, Grade: x.grade, Semester: x.semester, Reason: x.reason })),
          ...failed.map(x => ({ Status: "Invalid / Failed", "Student Name": x.name, Reason: x.reason }))
        ];
        if (report.length) {
          const workbook = XLSX.utils.book_new();
          XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(report), "Student report");
          XLSX.writeFile(workbook, "English-Check-Manual-Students.xlsx");
        }
        message.textContent = "Finished: " + created.length + " account(s) created, " + duplicates.length + " duplicate(s), " + failed.length + " failed. A report has been downloaded.";
        preview.textContent = "Default passwords are now visible in the Student List for this page session and are also included in the downloaded report. Keep them secure; after a refresh, use Reset if a password is no longer available.";
        if (created.length || duplicates.length || failed.length) { namesInput.value = ""; phonesInput.value = ""; }
      } catch (error) {
        console.error("Manual student creation failed:", error);
        message.textContent = "Could not add students. " + (error.message || "Please check your connection and try again.");
      } finally {
        submitButton.disabled = false;
        submitButton.textContent = "Add students";
      }
    });
  };

  const loadTeacherStudents = async () => {
    const list = document.getElementById("teacherStudentList");
    const status = document.getElementById("teacherStudentStatus");
    if (!list || !supabaseClient) return;
    list.innerHTML = "<p>Loading students...</p>";
    if (status) status.textContent = "";
    const { data, error } = await supabaseClient.from("student_profiles")
      .select("id,full_name,student_code,grade,semester,phone,must_change_password,is_active")
      .order("grade", { ascending: true })
      .order("semester", { ascending: true })
      .order("full_name", { ascending: true });
    if (error) {
      console.error("Student list load failed:", error);
      list.innerHTML = "<p class='editor-error'>Unable to load students. Please refresh and try again.</p>";
      if (status) status.textContent = "Check that you are signed in with the authorised teacher account.";
      return;
    }
    const students = data || [];
    const search = document.getElementById("studentListSearch");
    const gradeFilter = document.getElementById("studentListGrade");
    const semesterFilter = document.getElementById("studentListSemester");
    list.onclick = async (event) => {
      const toggleStudentButton = event.target.closest("[data-toggle-student]");
      if (toggleStudentButton && !toggleStudentButton.disabled) {
        const student = students.find(item => item.id === toggleStudentButton.dataset.toggleStudent);
        if (!student) return;
        const nextActive = !student.is_active;
        const action = nextActive ? "activate" : "deactivate";
        if (!window.confirm("Are you sure you want to " + action + " " + student.full_name + "? Their results and submissions will be kept.")) return;
        toggleStudentButton.disabled = true;
        toggleStudentButton.textContent = nextActive ? "Activating..." : "Deactivating...";
        try {
          const { error: updateError } = await supabaseClient.from("student_profiles")
            .update({ is_active: nextActive }).eq("id", student.id);
          if (updateError) throw updateError;
          student.is_active = nextActive;
          if (status) status.textContent = student.full_name + " was " + (nextActive ? "activated." : "deactivated. Existing results were preserved.");
          render();
        } catch (updateError) {
          console.error("Student activation update failed:", updateError);
          if (status) status.textContent = "Could not update this student: " + (updateError.message || "Please try again.");
          toggleStudentButton.disabled = false;
          toggleStudentButton.textContent = nextActive ? "Activate" : "Deactivate";
        }
        return;
      }
      const resetButton = event.target.closest("[data-reset-student-code]");
      if (resetButton && !resetButton.disabled) {
        const code = resetButton.dataset.resetStudentCode;
        const student = students.find(item => item.student_code === code);
        if (!student) return;
        if (!window.confirm("Reset the password for " + student.full_name + " (" + code + ") only?")) return;
        resetButton.disabled = true;
        resetButton.textContent = "Resetting...";
        if (status) status.textContent = "Resetting password for " + code + "...";
        try {
          const { data: result, error: invokeError } = await supabaseClient.functions.invoke(
            "reset-student-passwords", { body: { student_code: code } }
          );
          if (invokeError) throw invokeError;
          if (!result?.temporary_password) {
            throw new Error(result?.error || result?.message || "The password reset was not confirmed.");
          }
          temporaryStudentPasswords.set(code, result.temporary_password);
          student.must_change_password = true;
          if (status) status.textContent = result.status === "success"
            ? "Password reset successfully for " + code + ". Copy the login details now."
            : "Password changed for " + code + ", but the first-login flag could not be updated. Copy the new password and check the profile.";
          render();
        } catch (resetError) {
          console.error("Individual student password reset failed:", resetError);
          if (status) status.textContent = "Reset failed for " + code + ": " + (resetError.message || "Please try again.");
          resetButton.disabled = false;
          resetButton.textContent = "Reset";
        }
        return;
      }
      const copyButton = event.target.closest("[data-copy-student-code]");
      if (!copyButton || copyButton.disabled) return;
      const code = copyButton.dataset.copyStudentCode;
      const student = students.find(item => item.student_code === code);
      const password = temporaryStudentPasswords.get(code);
      if (!student || !password) return;
      const message = "Login details for English Check\n" +
        "Student name: " + student.full_name + "\n" +
        "Student code: " + student.student_code + "\n" +
        "Grade: " + student.grade + "\n" +
        "Semester: " + student.semester + "\n" +
        "Temporary password: " + password + "\n" +
        "Website: https://english-check.pages.dev/\n" +
        "Please log in and change the temporary password on your first visit.";
      try {
        await navigator.clipboard.writeText(message);
        copyButton.textContent = "Copied";
        setTimeout(() => { copyButton.textContent = "Copy"; }, 1800);
      } catch (_) {
        if (status) status.textContent = "Could not copy automatically. Check browser clipboard permissions.";
      }
    };
    const render = () => {
      const term = (search?.value || "").trim().toLocaleLowerCase();
      const grade = gradeFilter?.value || "";
      const semester = semesterFilter?.value || "";
      const filtered = students.filter(student =>
        (!grade || String(student.grade) === grade) &&
        (!semester || String(student.semester) === semester) &&
        (!term || String(student.full_name || "").toLocaleLowerCase().includes(term) ||
          String(student.student_code || "").toLocaleLowerCase().includes(term))
      );
      if (status) status.textContent = filtered.length + " student(s) shown · " + students.length + " registered in total.";
      if (!filtered.length) {
        list.innerHTML = "<p class='editor-empty'>No students match your search.</p>";
        return;
      }
      list.innerHTML = `
        <div class="student-table-wrap"><table class="student-table">
          <thead><tr><th>Student name</th><th>Student code</th><th>Grade</th><th>Semester</th><th>Phone</th><th>Status</th><th>Default Password</th><th>Actions</th></tr></thead>
          <tbody>${filtered.map(student => {
            const password = temporaryStudentPasswords.get(student.student_code) || "";
            const available = Boolean(password);
            return `
              <tr>
                <td>${escapeHtml(student.full_name)}</td>
                <td><code>${escapeHtml(student.student_code)}</code></td>
                <td>Grade ${escapeHtml(student.grade)}</td>
                <td>Semester ${escapeHtml(student.semester)}</td>
                <td>${escapeHtml(student.phone || "—")}</td>
                <td><span class="exercise-status ${student.is_active ? "published" : ""}">${student.is_active ? "Active" : "Deactivated"}</span></td>
                <td><code>${password ? escapeHtml(password) : "—"}</code></td>
                <td class="student-password-actions">
                  <button type="button" class="edit-exercise-button" data-copy-student-code="${escapeHtml(student.student_code)}" ${available ? "" : "disabled"}>${available ? "Copy" : "Copy"}</button>
                  <button type="button" class="edit-exercise-button" data-reset-student-code="${escapeHtml(student.student_code)}">Reset</button>
                  <button type="button" class="edit-exercise-button" data-toggle-student="${escapeHtml(student.id)}">${student.is_active ? "Deactivate" : "Activate"}</button>
                </td>
              </tr>`;
          }).join("")}</tbody>
        </table></div>`;
    };
    search?.addEventListener("input", render);
    gradeFilter?.addEventListener("change", render);
    semesterFilter?.addEventListener("change", render);
    render();
  };

  const setupTemporaryPasswordReset = () => {
    const button = document.getElementById("resetStudentPasswordsButton");
    const message = document.getElementById("passwordResetMessage");
    const report = document.getElementById("passwordResetReport");
    if (!button || !supabaseClient) return;
    button.addEventListener("click", async () => {
      const { data: sessionData } = await supabaseClient.auth.getSession();
      const user = sessionData.session?.user;
      if (!user || user.email?.toLowerCase() !== TEACHER_EMAIL) {
        if (message) message.textContent = "Please sign in with the authorised teacher account.";
        return;
      }
      if (!window.confirm("This will reset the passwords of the nine specified students and require them to change their passwords at first login. Continue?")) return;
      button.disabled = true;
      button.textContent = "Resetting passwords...";
      if (message) message.textContent = "Checking the nine student records and processing the reset...";
      if (report) report.innerHTML = "";
      try {
        const { data, error } = await supabaseClient.functions.invoke("reset-student-passwords", { body: {} });
        if (error) throw error;
        if (!Array.isArray(data?.results)) throw new Error(data?.error || "The function did not return a student report.");
        const successes = data.results.filter(item => item.status === "success" && item.temporary_password);
        successes.forEach(item => temporaryStudentPasswords.set(item.student_code, item.temporary_password));
        const failures = data.results.filter(item => item.status !== "success");
        if (message) {
          message.textContent = successes.length + " of 9 passwords reset successfully." +
            (failures.length ? " " + failures.length + " record(s) need attention; do not assume those passwords were reset." : " Keep this page open until you have copied the login details.");
        }
        if (report) {
          report.innerHTML = `
            <div class="student-table-wrap"><table class="student-table">
              <thead><tr><th>Student</th><th>Code</th><th>Status</th><th>Temporary password</th><th>Copy</th></tr></thead>
              <tbody>${data.results.map(item => {
                const ok = item.status === "success" && item.temporary_password;
                return `<tr><td>${escapeHtml(item.full_name)}</td><td><code>${escapeHtml(item.student_code)}</code></td><td>${escapeHtml(item.status)}</td><td>${ok ? "<code>" + escapeHtml(item.temporary_password) + "</code>" : "—"}</td><td>${ok ? '<button type="button" class="edit-exercise-button" data-copy-reset-code="' + escapeHtml(item.student_code) + '">Copy</button>' : "—"}</td></tr>`;
              }).join("")}</tbody>
            </table></div>`;
          report.onclick = async (event) => {
            const copyButton = event.target.closest("[data-copy-reset-code]");
            if (!copyButton) return;
            const item = data.results.find(row => row.student_code === copyButton.dataset.copyResetCode);
            if (!item?.temporary_password) return;
            const text = "Login details for English Check\\n\\nStudent name: " + item.full_name +
              "\\nStudent code: " + item.student_code +
              "\\nTemporary password: " + item.temporary_password +
              "\\n\\nWebsite: https://english-check.pages.dev/\\n\\nPlease log in and change the temporary password on your first visit.";
            try {
              await navigator.clipboard.writeText(text);
              copyButton.textContent = "Copied";
            } catch (_) {
              if (message) message.textContent = "Clipboard access was blocked. You can copy the password shown in the report manually.";
            }
          };
        }
        if (successes.length === 9 && failures.length === 0) {
          button.textContent = "Reset completed";
          const refreshButton = document.getElementById("refreshStudentListButton");
          if (refreshButton) refreshButton.click();
        } else {
          button.disabled = false;
          button.textContent = "Retry / Check reset";
        }
      } catch (error) {
        console.error("Student password reset failed:", error);
        if (message) message.textContent = "Reset failed: " + (error.message || "Please check the function logs.");
        button.disabled = false;
        button.textContent = "Reset temporary passwords for 9 students";
      }
    });
  };


  const loadTeacherSubmissions = async () => {
    const target = document.getElementById("teacherSubmissionsList");
    const status = document.getElementById("teacherSubmissionsStatus");
    if (!target || !status) return;
    target.innerHTML = '<p>Loading student results...</p>';
    status.textContent = "";
    try {
      const { data: submissions, error } = await supabaseClient.from("exercise_submissions")
        .select("id,student_id,exercise_id,answers,feedback,score,total_questions,auto_score,manual_score,max_score,grading_status,teacher_feedback,correction_items,motivational_message,submitted_at,graded_at")
        .order("submitted_at", { ascending: false }).limit(500);
      if (error) throw error;
      if (!submissions?.length) {
        target.innerHTML = '<p class="editor-empty">No student submissions have been received yet.</p>';
        status.textContent = "0 submissions";
        return;
      }
      const studentIds = [...new Set(submissions.map(row => row.student_id))];
      const exerciseIds = [...new Set(submissions.map(row => row.exercise_id))];
      const [{ data: students, error: studentsError }, { data: exercises, error: exercisesError }] = await Promise.all([
        supabaseClient.from("student_profiles").select("id,full_name,student_code,grade,semester,class_section").in("id", studentIds),
        supabaseClient.from("exercises").select("id,title,grade,section,question_type,content").in("id", exerciseIds)
      ]);
      if (studentsError) throw studentsError;
      if (exercisesError) throw exercisesError;
      const studentMap = new Map((students || []).map(row => [row.id, row]));
      const exerciseMap = new Map((exercises || []).map(row => [row.id, row]));
      const byGrade = new Map();
      submissions.forEach(submission => {
        const student = studentMap.get(submission.student_id) || {};
        const exercise = exerciseMap.get(submission.exercise_id) || {};
        const grade = Number(student.grade) || 0;
        if (!byGrade.has(grade)) byGrade.set(grade, new Map());
        const activityMap = byGrade.get(grade);
        const activityKey = String(student.class_section || "Unassigned") + "::" + submission.exercise_id;
        if (!activityMap.has(activityKey)) activityMap.set(activityKey, { exercise, rows: [] });
        activityMap.get(activityKey).rows.push({ submission, student });
      });
      const gradeOrder = [...byGrade.keys()].sort((a,b) => a-b);
      const gradeMarkup = gradeOrder.map((grade, gradeIndex) => {
        const activities = [...byGrade.get(grade).entries()].sort((a,b) =>
          String(a[1].exercise.title || "").localeCompare(String(b[1].exercise.title || ""))
        );
        const activityMarkup = activities.map(([exerciseId, group]) => {
          const exercise = group.exercise;
          const studentMarkup = group.rows
            .sort((a,b) => String(a.student.full_name || "").localeCompare(String(b.student.full_name || "")))
            .map(({submission, student}) => {
              const state = submission.grading_status || "not_required";
              const stateLabel = state === "pending" ? "Awaiting teacher review" : state === "graded" ? "Marked" : "Auto-marked";
              const score = submission.score !== null && submission.score !== undefined
                ? escapeHtml(submission.score) + (submission.max_score !== null && submission.max_score !== undefined ? " / " + escapeHtml(submission.max_score) : "")
                : "—";
              let questions = exercise.content || [];
              if (typeof questions === "string") { try { questions = JSON.parse(questions); } catch (_) { questions = []; } }
              const answerRows = Array.isArray(questions) ? questions.map((question, qIndex) => {
                const selected = submission.answers?.[String(qIndex)];
                const writingResponse = submission.answers?.response;
                const feedback = Array.isArray(submission.feedback) ? submission.feedback.find(item => Number(item.index) === qIndex) : null;
                const selectedText = writingResponse || (question.type === "short_answer" ? (selected ?? "No answer") : (Number.isInteger(Number(selected)) ? question.options?.[Number(selected)] : (selected ?? "No answer")));
                const correctText = feedback ? (question.type === "short_answer" ? feedback.correct : (Number.isInteger(Number(feedback.correct)) ? question.options?.[Number(feedback.correct)] : null)) : null;
                return '<div class="question-card"><strong>Q' + (qIndex + 1) + '. ' + escapeHtml(question.prompt || question.text || "") + '</strong><p>Student answer: ' + escapeHtml(selectedText ?? "No answer") + '</p>' +
                  (correctText !== null ? '<p>Correct answer: ' + escapeHtml(correctText) + '</p><p>' + (feedback.is_correct ? '✓ Correct' : '✗ Incorrect') + '</p>' : '') + '</div>';
              }).join("") : '<p>Answer details are not available in this format.</p>';
              return '<details class="teacher-submission-card teacher-student-row"><summary><strong>' +
                escapeHtml(student.full_name || "Unknown student") + '</strong><span class="teacher-student-code">' + escapeHtml(student.student_code || "") +
                '</span><span class="teacher-student-score">' + score + '</span><span class="teacher-student-state">' + escapeHtml(stateLabel) +
                '</span></summary><div class="teacher-submission-details"><p><strong>Submitted:</strong> ' +
                escapeHtml(submission.submitted_at ? new Date(submission.submitted_at).toLocaleString() : "—") + '</p>' +
                answerRows + ((submission.teacher_feedback || (Array.isArray(submission.correction_items) && submission.correction_items.length)) ? '<div class="question-card"><strong>Teacher comments</strong>' + (Array.isArray(submission.correction_items) && submission.correction_items.length ? '<ul class="result-comment-list">' + submission.correction_items.map(item => '<li>' + escapeHtml(item) + '</li>').join('') + '</ul>' : '') + (submission.teacher_feedback ? '<p>' + escapeHtml(submission.teacher_feedback) + '</p>' : '') + '</div>' : '') +
                (state === "pending" ? '<button type="button" class="edit-exercise-button teacher-open-grading" data-open-grading="' + escapeHtml(submission.id) + '">Open marking form</button><div data-grading-host="' + escapeHtml(submission.id) + '"></div>' : '') +
                (submission.motivational_message ? '<div class="teacher-motivation-note"><strong>Motivational message</strong><p>' + escapeHtml(submission.motivational_message) + '</p></div>' : '') +
                '</div></details>';
            }).join("");
          return '<details class="teacher-activity-group"><summary><strong>Class ' + escapeHtml(group.rows[0]?.student.class_section || "Unassigned") + '</strong></summary>' +
            '<details class="teacher-submission-card teacher-activity-group" data-results-exercise="' + escapeHtml(exerciseId) + '" data-results-grade="' + grade + '" data-results-section="' + escapeHtml(exercise.section || "") + '" data-results-type="' + escapeHtml(exercise.question_type || "") + '"><summary><strong>' + escapeHtml(exercise.title || "Untitled activity") + '</strong><span>' + group.rows.length + ' submission(s)</span></summary>' +
            '<div class="teacher-submission-details">' + studentMarkup + '</div></details></details>';
        }).join("");
        const count = activities.reduce((sum, [,group]) => sum + group.rows.length, 0);
        return '<details class="teacher-grade-group" ' + (gradeIndex === 0 ? 'open' : '') + '><summary><strong>Grade ' + escapeHtml(grade) +
          '</strong><span>' + activities.length + ' activit(y/ies) · ' + count + ' submission(s)</span></summary>' +
          '<div class="teacher-grade-activities">' + activityMarkup + '</div></details>';
      }).join("");
      target.innerHTML = '<nav id="teacherResultsBreadcrumb" class="teacher-breadcrumb" aria-label="Navigation path"></nav><div id="teacherResultsHierarchy"></div><div id="teacherResultsData" hidden><div class="teacher-submission-list">' + gradeMarkup + '</div></div>';
      const resultsNav=document.getElementById("teacherResultsHierarchy"), resultsData=document.getElementById("teacherResultsData");
      let resultNavGrade=null,resultNavSection=null,resultNavType=null;
      const resultRowsForGrade=g=>submissions.filter(row=>Number(studentMap.get(row.student_id)?.grade)===Number(g));
      const renderResultGrades=()=>{
        resultsData.hidden=true;
        renderTeacherBreadcrumb("teacherResultsBreadcrumb",[{label:"Students Results",action:renderResultGrades},{label:"Choose a grade"}]);
        const grades=[...new Set(submissions.map(row=>Number(studentMap.get(row.student_id)?.grade)||0))].sort((a,b)=>a-b);
        resultsNav.innerHTML='<div class="all-exercises-grid">'+grades.map(g=>'<button class="type-card all-exercises-large-card" data-result-grade="'+g+'"><span class="type-number">'+g+'</span><span><strong>Grade '+g+'</strong><small>'+resultRowsForGrade(g).length+' submission(s)</small></span></button>').join("")+'</div>';
      };
      const renderResultSections=g=>{
        resultNavGrade=g;resultsData.hidden=true;
        renderTeacherBreadcrumb("teacherResultsBreadcrumb",[{label:"Students Results",action:renderResultGrades},{label:"Grade "+g},{label:"Choose a section"}]);
        const rows=resultRowsForGrade(g),sections=[...new Set(rows.map(row=>exerciseMap.get(row.exercise_id)?.section).filter(Boolean))].sort();
        resultsNav.innerHTML='<div class="all-exercises-grid">'+sections.map(section=>'<button class="type-card all-exercises-large-card" data-result-section="'+escapeHtml(section)+'"><span class="type-number">›</span><span><strong>'+escapeHtml(section)+'</strong></span></button>').join("")+'</div>';
      };
      const renderResultTypes=(section)=>{
        resultNavSection=section;resultsData.hidden=true;
        renderTeacherBreadcrumb("teacherResultsBreadcrumb",[{label:"Students Results",action:renderResultGrades},{label:"Grade "+resultNavGrade,action:()=>renderResultSections(resultNavGrade)},{label:section},{label:"Choose a type"}]);
        const rows=resultRowsForGrade(resultNavGrade).filter(row=>exerciseMap.get(row.exercise_id)?.section===section),types=[...new Set(rows.map(row=>exerciseMap.get(row.exercise_id)?.question_type).filter(Boolean))].sort();
        resultsNav.innerHTML='<div class="all-exercises-grid">'+types.map(type=>'<button class="type-card all-exercises-large-card" data-result-type="'+escapeHtml(type)+'"><span class="type-number">›</span><span><strong>'+escapeHtml(type)+'</strong></span></button>').join("")+'</div>';
      };
      const renderResultActivities=(type)=>{
        resultNavType=type;resultsData.hidden=true;
        renderTeacherBreadcrumb("teacherResultsBreadcrumb",[{label:"Students Results",action:renderResultGrades},{label:"Grade "+resultNavGrade,action:()=>renderResultSections(resultNavGrade)},{label:resultNavSection,action:()=>renderResultTypes(resultNavSection)},{label:type}]);
        const rows=resultRowsForGrade(resultNavGrade).filter(row=>{const ex=exerciseMap.get(row.exercise_id)||{};return ex.section===resultNavSection&&ex.question_type===type;});
        const ids=[...new Set(rows.map(row=>row.exercise_id))];
        resultsNav.innerHTML='<div class="all-exercises-activity-list">'+ids.map(id=>{const ex=exerciseMap.get(id)||{};return '<button class="exercise-row" data-result-activity="'+escapeHtml(id)+'"><strong>'+escapeHtml(ex.title||"Untitled activity")+'</strong><small>'+rows.filter(row=>row.exercise_id===id).length+' submission(s)</small></button>';}).join("")+'</div>';
      };
      const showResultActivity=id=>{
        resultsNav.innerHTML="";resultsData.hidden=false;
        resultsData.querySelectorAll("[data-results-exercise]").forEach(node=>{node.hidden=node.dataset.resultsExercise!==id;if(!node.hidden)node.open=true;});
        resultsData.querySelectorAll(".teacher-activity-group:not([data-results-exercise])").forEach(node=>{node.hidden=!node.querySelector('[data-results-exercise="'+id+'"]');if(!node.hidden)node.open=true;});
        resultsData.querySelectorAll(".teacher-grade-group").forEach(node=>{node.hidden=node.querySelector('[data-results-exercise="'+id+'"]')===null;if(!node.hidden)node.open=true;});
        const ex=exerciseMap.get(id)||{};
        renderTeacherBreadcrumb("teacherResultsBreadcrumb",[{label:"Students Results",action:renderResultGrades},{label:"Grade "+resultNavGrade,action:()=>renderResultSections(resultNavGrade)},{label:resultNavSection,action:()=>renderResultTypes(resultNavSection)},{label:resultNavType,action:()=>renderResultActivities(resultNavType)},{label:ex.title||"Activity"}]);
      };
      resultsNav.onclick=event=>{
        const g=event.target.closest("[data-result-grade]");if(g){renderResultSections(Number(g.dataset.resultGrade));return;}
        const sec=event.target.closest("[data-result-section]");if(sec){renderResultTypes(sec.dataset.resultSection);return;}
        const type=event.target.closest("[data-result-type]");if(type){renderResultActivities(type.dataset.resultType);return;}
        const activity=event.target.closest("[data-result-activity]");if(activity)showResultActivity(activity.dataset.resultActivity);
      };
      renderResultGrades();
      status.textContent = submissions.length + " submission(s), grouped by grade.";

      const generalCommentOptions = [
        { en: "Develop your ideas more fully.", ar: "طوّر أفكارك بشكل أكثر تفصيلًا." },
        { en: "Add relevant details and examples to support your points.", ar: "أضف تفاصيل وأمثلة مناسبة لدعم أفكارك." },
        { en: "Answer the task more clearly and stay on topic.", ar: "أجب عن المطلوب بوضوح أكبر والتزم بالموضوع." },
        { en: "Use a wider range of vocabulary.", ar: "استخدم مجموعة أوسع من المفردات." },
        { en: "Choose words and expressions more accurately.", ar: "اختر الكلمات والتعبيرات بدقة أكبر." },
        { en: "Check your spelling carefully.", ar: "راجع تهجئة الكلمات بعناية." },
        { en: "Pay attention to grammar and verb tenses.", ar: "انتبه إلى القواعد وأزمنة الأفعال." },
        { en: "Write complete and well-structured sentences.", ar: "اكتب جملًا مكتملة ومنظمة بشكل جيد." },
        { en: "Organise your ideas in a clear and logical order.", ar: "رتّب أفكارك ترتيبًا واضحًا ومنطقيًا." },
        { en: "Use linking words and punctuation appropriately.", ar: "استخدم أدوات الربط وعلامات الترقيم بشكل مناسب." }
      ];
      const evaluativeCommentOptions = [
        { en: "Your writing is clear and well-organised.", ar: "كتابتك واضحة ومنظمة جيدًا." },
        { en: "You have expressed your opinion clearly.", ar: "لقد عبّرت عن رأيك بوضوح." },
        { en: "You have given good reasons to support your opinion.", ar: "قدمت أسبابًا جيدة لدعم رأيك." },
        { en: "Your ideas need more explanation and examples.", ar: "أفكارك تحتاج إلى مزيد من الشرح والأمثلة." },
        { en: "Try to use a wider range of vocabulary.", ar: "حاول استخدام مفردات أكثر تنوعًا." },
        { en: "Pay more attention to grammar and sentence structure.", ar: "اهتم أكثر بالقواعد وبناء الجمل." },
        { en: "Check your spelling and punctuation carefully.", ar: "راجع الإملاء وعلامات الترقيم بعناية." },
        { en: "Use linking words to connect your ideas.", ar: "استخدم أدوات الربط لربط أفكارك." },
        { en: "You need to organise your paragraphs more effectively.", ar: "تحتاج إلى تنظيم فقراتك بصورة أفضل." },
        { en: "Keep practising to improve your writing skills.", ar: "واصل التدريب لتحسين مهارات الكتابة." }
      ];
      const narrativeCommentOptions = [
        { en: "Your story is interesting and enjoyable to read.", ar: "قصتك ممتعة ومثيرة للاهتمام." },
        { en: "You have organised the events in a clear order.", ar: "لقد رتبت الأحداث بوضوح وتسلسل جيد." },
        { en: "You have used past tenses correctly.", ar: "استخدمت أزمنة الماضي بصورة صحيحة." },
        { en: "Your story needs more details and descriptions.", ar: "قصتك تحتاج إلى مزيد من التفاصيل والأوصاف." },
        { en: "Try to make the beginning of your story more interesting.", ar: "حاول أن تجعل بداية قصتك أكثر تشويقًا." },
        { en: "You need to develop the main events more clearly.", ar: "تحتاج إلى تطوير الأحداث الرئيسية بصورة أوضح." },
        { en: "Use time expressions to connect the events.", ar: "استخدم تعبيرات الزمن للربط بين الأحداث." },
        { en: "Your story needs a clearer climax or main problem.", ar: "قصتك تحتاج إلى ذروة أو مشكلة رئيسية أكثر وضوحًا." },
        { en: "Check your grammar, spelling and punctuation.", ar: "راجع القواعد والإملاء وعلامات الترقيم." },
        { en: "Try to write a stronger ending to your story.", ar: "حاول كتابة نهاية أقوى لقصتك." }
      ];
      const motivationOptions = [
        { range: "1–2", en: "Don't give up! Keep practising, and you will improve.", ar: "لا تستسلم! واصل التدريب وستتحسن." },
        { range: "3–4", en: "You can do better. Keep trying!", ar: "يمكنك تقديم الأفضل. استمر في المحاولة!" },
        { range: "5–6", en: "Good effort! You are making progress.", ar: "مجهود جيد! أنت تحقق تقدمًا." },
        { range: "7–8", en: "Very good work! Keep up the good effort.", ar: "عمل جيد جدًا! واصل هذا المجهود." },
        { range: "9–10", en: "Excellent work! You should be proud of yourself.", ar: "عمل ممتاز! من حقك أن تفخر بنفسك." }
      ];

      target.onclick = event => {
        const openButton = event.target.closest("[data-open-grading]");
        if (!openButton) return;
        const submission = submissions.find(row => row.id === openButton.dataset.openGrading);
        const host = target.querySelector('[data-grading-host="' + openButton.dataset.openGrading + '"]');
        if (!submission || !host) return;
        const selectedItems = Array.isArray(submission.correction_items) ? submission.correction_items : [];
        const autoScore = Number(submission.auto_score || 0);
        const linkedExercise = exerciseMap.get(submission.exercise_id) || {};
        const isGrade12Writing = Number(linkedExercise.grade) === 12 && linkedExercise.section === "Writing";
        const commentOptions = isGrade12Writing
          ? (linkedExercise.question_type === "Narrative Writing" ? narrativeCommentOptions : evaluativeCommentOptions)
          : generalCommentOptions;
        const motivationForScore = score => {
          const value = Number(score);
          const band = value <= 2 ? 0 : value <= 4 ? 1 : value <= 6 ? 2 : value <= 8 ? 3 : 4;
          const item = motivationOptions[band];
          return item.en + " — " + item.ar;
        };
        const currentManualScore = submission.manual_score ?? "";
        const currentMotivation = submission.motivational_message || (isGrade12Writing && currentManualScore !== "" ? motivationForScore(currentManualScore) : "");
        host.innerHTML = `
          <form class="teacher-grading-form" data-grading-form="${escapeHtml(submission.id)}">
            <h4>Teacher marking</h4>
            <p class="grading-auto-score">Automatic score already earned: <strong>${autoScore}</strong></p>
            <div class="grading-score-grid">
              <label>Total maximum score
                <input type="number" min="1" max="1000" step="0.5" data-grade-max value="${escapeHtml(submission.max_score ?? submission.total_questions ?? 10)}" required>
              </label>
              <label>Manual score
                <input type="number" min="0" max="1000" step="0.5" data-grade-manual value="${submission.manual_score === null || submission.manual_score === undefined ? "" : escapeHtml(submission.manual_score)}" required>
              </label>
            </div>
            <label class="grading-field-label">Motivational message / رسالة تشجيعية
              <select data-grade-motivation>
                <option value="">Choose a message / اختر رسالة</option>
${(isGrade12Writing ? motivationOptions.map(item => item.range + ": " + item.en + " — " + item.ar) : [
                  "Excellent effort! Keep it up. — مجهود ممتاز، استمر.",
                  "Good work. Keep practising. — عمل جيد، واصل التدريب.",
                  "You are making progress. — أنت تتقدم، استمر.",
                  "Well done! Focus on the corrections. — أحسنت، ركّز على التصحيحات.",
                  "Keep trying. You can do better. — استمر في المحاولة، يمكنك تقديم الأفضل."
                ]).map(message => {
                  const value = isGrade12Writing ? message.slice(message.indexOf(": ") + 2) : message;
                  return '<option value="' + escapeHtml(value) + '" ' + (currentMotivation === value ? "selected" : "") + '>' + escapeHtml(message) + '</option>';
                }).join("")}
              </select>
            </label>
            <fieldset class="grading-checklist">
              <legend>Teacher comments / تعليقات المعلم (choose one or more)</legend>
              ${commentOptions.map(phrase => '<label><input type="checkbox" data-grade-comment value="' + escapeHtml(phrase.en) + '" ' + (selectedItems.includes(phrase.en) ? "checked" : "") + '><span>' + escapeHtml(phrase.en) + '<br><span lang="ar" dir="rtl">' + escapeHtml(phrase.ar) + '</span></span></label>').join("")}
            </fieldset>
            <label class="grading-field-label">Additional comment (optional) / تعليق إضافي
              <textarea data-grade-feedback rows="2" placeholder="Add a personal comment if needed">${escapeHtml(submission.teacher_feedback || "")}</textarea>
            </label>
            <div class="grading-actions">
              <button type="submit" class="edit-exercise-button" data-grade-action="draft">Save draft</button>
              <button type="submit" class="teacher-submit" data-grade-action="approve">Approve and release result</button>
            </div>
            <p class="grading-save-status" role="status"></p>
          </form>`;
        if (isGrade12Writing) {
          const scoreInput = host.querySelector("[data-grade-manual]");
          const motivationSelect = host.querySelector("[data-grade-motivation]");
          scoreInput?.addEventListener("input", () => {
            const nextMessage = motivationForScore(scoreInput.value);
            if (Array.from(motivationSelect?.options || []).some(option => option.value === nextMessage)) motivationSelect.value = nextMessage;
          });
        }
        openButton.hidden = true;
      };

      target.onsubmit = async event => {
        const form = event.target.closest("[data-grading-form]");
        if (!form) return;
        event.preventDefault();
        const action = event.submitter?.dataset.gradeAction || "draft";
        const submissionId = form.dataset.gradingForm;
        const statusBox = form.querySelector(".grading-save-status");
        const buttons = [...form.querySelectorAll("button[type='submit']")];
        const manualScore = Number(form.querySelector("[data-grade-manual]")?.value);
        const maxScore = Number(form.querySelector("[data-grade-max]")?.value);
        const feedbackText = form.querySelector("[data-grade-feedback]")?.value.trim() || "";
        const motivation = form.querySelector("[data-grade-motivation]")?.value || "";
        const correctionItems = [...form.querySelectorAll("[data-grade-comment]:checked")].map(input => input.value);
        const submission = submissions.find(row => row.id === submissionId);
        if (!submission) { statusBox.textContent = "Submission not found. Refresh the results list."; return; }
        const autoScore = Number(submission.auto_score || 0);
        if (!Number.isFinite(manualScore) || manualScore < 0 || !Number.isFinite(maxScore) || maxScore <= 0) {
          statusBox.textContent = "Enter a valid manual score and total maximum score.";
          return;
        }
        if (autoScore + manualScore > maxScore) {
          statusBox.textContent = "The combined score cannot exceed the total maximum score.";
          return;
        }
        if (action === "approve" && !motivation) {
          statusBox.textContent = "Choose a motivational message before approving the result.";
          return;
        }
        buttons.forEach(button => { button.disabled = true; });
        statusBox.textContent = action === "approve" ? "Approving result..." : "Saving draft...";
        try {
          const { data: sessionData } = await supabaseClient.auth.getSession();
          const teacher = sessionData.session?.user;
          if (!teacher || teacher.email?.toLowerCase() !== TEACHER_EMAIL) {
            throw new Error("Only the authorised teacher can mark submissions.");
          }
          const updateValues = {
            manual_score: manualScore,
            max_score: maxScore,
            teacher_feedback: feedbackText || null,
            correction_items: correctionItems,
            motivational_message: motivation || null
          };
          if (action === "approve") {
            updateValues.score = autoScore + manualScore;
            updateValues.grading_status = "graded";
            updateValues.graded_at = new Date().toISOString();
            updateValues.graded_by = teacher.id;
          } else {
            updateValues.score = null;
            updateValues.grading_status = "pending";
            updateValues.graded_at = null;
            updateValues.graded_by = null;
          }
          const { data, error } = await supabaseClient.from("exercise_submissions")
            .update(updateValues).eq("id", submissionId).select("id").single();
          if (error) throw error;
          if (!data?.id) throw new Error("The database did not confirm the saved marking.");
          statusBox.textContent = action === "approve"
            ? "Result approved and saved. The student can see it on the website."
            : "Draft saved. The result is still hidden from the student.";
          if (action === "approve") {
            await loadTeacherSubmissions();
            const portfolioPanel = document.getElementById("teacherStudentPortfoliosPanel");
            if (portfolioPanel && !portfolioPanel.hidden) await loadStudentPortfolios();
          } else {
            submission.manual_score = manualScore;
            submission.max_score = maxScore;
            submission.teacher_feedback = feedbackText;
            submission.correction_items = correctionItems;
            submission.motivational_message = motivation;
          }
        } catch (saveError) {
          console.error("Teacher marking save failed:", saveError);
          statusBox.textContent = saveError.message || "Could not save the marking. Please try again.";
          buttons.forEach(button => { button.disabled = false; });
        }
      };
    } catch (error) {
      console.error("Unable to load student submissions:", error);
      target.innerHTML = '<p class="editor-error">Unable to load student results. Please refresh and try again.</p>';
      status.textContent = error.message || "Loading failed.";
    }
  };

  const loadStudentPortfolios = async () => {
    const target = document.getElementById("teacherStudentPortfoliosList");
    const status = document.getElementById("teacherStudentPortfoliosStatus");
    if (!target || !status) return;
    target.innerHTML = '<p>Loading student portfolios...</p>';
    status.textContent = "";
    try {
      const [{ data: students, error: studentsError }] = await Promise.all([
        supabaseClient.from("student_profiles")
          .select("id,full_name,student_code,grade,semester")
          .order("full_name", { ascending: true }).limit(1000)
      ]);
      if (studentsError) throw studentsError;
      let submissions = [];
      for (let offset = 0; ; offset += 500) {
        const { data: batch, error } = await supabaseClient.from("exercise_submissions")
          .select("id,student_id,exercise_id,answers,feedback,score,total_questions,max_score,grading_status,teacher_feedback,submitted_at,graded_at")
          .order("submitted_at", { ascending: false }).range(offset, offset + 499);
        if (error) throw error;
        submissions = submissions.concat(batch || []);
        if (!batch || batch.length < 500) break;
      }
      const exerciseIds = [...new Set(submissions.map(row => row.exercise_id))];
      let exercises = [];
      if (exerciseIds.length) {
        const { data, error } = await supabaseClient.from("exercises")
          .select("id,title,section,question_type,content").in("id", exerciseIds);
        if (error) throw error;
        exercises = data || [];
      }
      const exerciseMap = new Map(exercises.map(row => [row.id, row]));
      const submissionsByStudent = new Map();
      submissions.forEach(row => {
        if (!submissionsByStudent.has(row.student_id)) submissionsByStudent.set(row.student_id, []);
        submissionsByStudent.get(row.student_id).push(row);
      });
      const portfolioData = new Map();
      const gradeGroups = new Map();
      (students || []).forEach(student => {
        const grade = Number(student.grade) || 0;
        if (!gradeGroups.has(grade)) gradeGroups.set(grade, []);
        const rows = submissionsByStudent.get(student.id) || [];
        const scored = rows.filter(row => row.score !== null && row.score !== undefined);
        const earned = scored.reduce((sum,row) => sum + Number(row.score || 0), 0);
        const possible = scored.reduce((sum,row) => sum + Number(row.max_score ?? row.total_questions ?? 0), 0);
        const pending = rows.filter(row => row.grading_status === "pending").length;
        const summary = {
          total: rows.length,
          pending,
          marked: rows.filter(row => row.grading_status === "graded").length,
          scored: scored.length,
          percentage: possible > 0 ? Math.round((earned / possible) * 100) : null
        };
        portfolioData.set(student.id, { student, rows, summary });
        gradeGroups.get(grade).push({ student, rows, summary });
      });
      const gradeOrder = [...gradeGroups.keys()].sort((a,b) => {
        const preferred = [9,10,11,12];
        const ai = preferred.indexOf(a), bi = preferred.indexOf(b);
        if (ai !== -1 && bi !== -1) return ai - bi;
        if (ai !== -1) return -1;
        if (bi !== -1) return 1;
        return a-b;
      });
      const renderAnswers = (submission, exercise) => {
        let questions = exercise?.content || [];
        if (typeof questions === "string") { try { questions = JSON.parse(questions); } catch (_) { questions = []; } }
        if (!Array.isArray(questions) || !questions.length) return '<p>Answer details are not available for this activity.</p>';
        return questions.map((question, qIndex) => {
          const selected = submission.answers?.[String(qIndex)];
          const writingResponse = submission.answers?.response;
          const feedback = Array.isArray(submission.feedback) ? submission.feedback.find(item => Number(item.index) === qIndex) : null;
          const selectedText = writingResponse || (question.type === "short_answer" ? (selected ?? "No answer") : (Number.isInteger(Number(selected)) ? question.options?.[Number(selected)] : (selected ?? "No answer")));
          const correctText = feedback ? (question.type === "short_answer" ? feedback.correct : (Number.isInteger(Number(feedback.correct)) ? question.options?.[Number(feedback.correct)] : null)) : null;
          return '<div class="question-card"><strong>Q' + (qIndex + 1) + '. ' + escapeHtml(question.prompt || question.text || "") +
            '</strong><p>Student answer: ' + escapeHtml(selectedText ?? "No answer") + '</p>' +
            (correctText !== null ? '<p>Correct answer: ' + escapeHtml(correctText) + '</p><p>' + (feedback.is_correct ? '✓ Correct' : '✗ Incorrect') + '</p>' : '') +
            '</div>';
        }).join("");
      };
      const gradeMarkup = gradeOrder.map((grade, gradeIndex) => {
        const learners = gradeGroups.get(grade).sort((a,b) => String(a.student.full_name || "").localeCompare(String(b.student.full_name || "")));
        const learnerMarkup = learners.map(({student, rows, summary}) => {
          const activities = rows.map(submission => {
            const exercise = exerciseMap.get(submission.exercise_id) || {};
            const state = submission.grading_status || "not_required";
            const stateLabel = state === "pending" ? "Awaiting teacher review" : state === "graded" ? "Marked" : "Auto-marked";
            const score = submission.score !== null && submission.score !== undefined
              ? escapeHtml(submission.score) + " / " + escapeHtml(submission.max_score ?? submission.total_questions ?? "—") : "—";
            return { submission, exercise, stateLabel, score };
          });
          const activityMarkup = activities.map(({submission,exercise,stateLabel,score}) =>
            '<details class="teacher-portfolio-activity" data-portfolio-exercise="' + escapeHtml(exercise.id) + '" data-portfolio-grade="' + Number(student.grade) + '" data-portfolio-section="' + escapeHtml(exercise.section || "") + '" data-portfolio-type="' + escapeHtml(exercise.question_type || "") + '"><summary><strong>' + escapeHtml(exercise.title || "Untitled activity") +
            '</strong><span>' + score + '</span><span class="teacher-student-state">' + escapeHtml(stateLabel) +
            '</span></summary><div class="teacher-submission-details"><p>' + escapeHtml(exercise.section || "") +
            ' · ' + escapeHtml(exercise.question_type || "") + ' · ' +
            escapeHtml(submission.submitted_at ? new Date(submission.submitted_at).toLocaleString() : "—") +
            '</p>' + renderAnswers(submission, exercise) +
            (submission.teacher_feedback ? '<div class="question-card"><strong>Teacher feedback</strong><p>' + escapeHtml(submission.teacher_feedback) + '</p></div>' : '') +
            '</div></details>'
          ).join("");
          return '<details class="teacher-student-row teacher-portfolio-student"><summary><strong>' +
            escapeHtml(student.full_name || "Unnamed student") + '</strong><span class="teacher-student-code">' +
            escapeHtml(student.student_code || "") + '</span><span class="teacher-student-score">' +
            summary.total + ' activity(s)</span></summary><div class="teacher-submission-details">' +
            '<div class="teacher-portfolio-summary"><span>Submitted: <strong>' + summary.total +
            '</strong></span><span>Awaiting marking: <strong>' + summary.pending +
            '</strong></span><span>Marked: <strong>' + summary.marked +
            '</strong></span><span>Recorded score rate: <strong>' +
            (summary.percentage === null ? "—" : summary.percentage + "%") +
            '</strong></span></div><button type="button" class="edit-exercise-button teacher-print-report" data-print-student-report="' +
            escapeHtml(student.id) + '">Print student report / Save as PDF</button>' +
            (activityMarkup || '<p class="editor-empty">This student has no submitted activities yet.</p>') +
            '</div></details>';
        }).join("");
        return '<details class="teacher-grade-group" ' + (gradeIndex === 0 ? 'open' : '') +
          '><summary><strong>Grade ' + escapeHtml(grade) + '</strong><span>' + learners.length +
          ' student(s)</span></summary><div class="teacher-grade-activities">' + learnerMarkup + '</div></details>';
      }).join("");
      target.innerHTML = '<nav id="teacherPortfoliosBreadcrumb" class="teacher-breadcrumb" aria-label="Navigation path"></nav><div id="teacherPortfoliosHierarchy"></div><div id="teacherPortfoliosData" hidden>' + (gradeMarkup || '<p class="editor-empty">No student accounts found.</p>') + '</div>';
      const portfoliosNav=document.getElementById("teacherPortfoliosHierarchy"),portfoliosData=document.getElementById("teacherPortfoliosData");
      let portfolioGrade=null,portfolioSection=null,portfolioType=null;
      const portfolioRowsForGrade=g=>submissions.filter(row=>Number((students||[]).find(st=>st.id===row.student_id)?.grade)===Number(g));
      const renderPortfolioGrades=()=>{
        portfoliosData.hidden=true;
        renderTeacherBreadcrumb("teacherPortfoliosBreadcrumb",[{label:"Students Portfolios",action:renderPortfolioGrades},{label:"Choose a grade"}]);
        const grades=[...new Set((students||[]).map(st=>Number(st.grade)||0))].sort((a,b)=>a-b);
        portfoliosNav.innerHTML='<div class="all-exercises-grid">'+grades.map(g=>'<button class="type-card all-exercises-large-card" data-portfolio-grade="'+g+'"><span class="type-number">'+g+'</span><span><strong>Grade '+g+'</strong><small>'+portfolioRowsForGrade(g).length+' submitted activity record(s)</small></span></button>').join("")+'</div>';
      };
      const renderPortfolioSections=g=>{
        portfolioGrade=g;portfoliosData.hidden=true;
        renderTeacherBreadcrumb("teacherPortfoliosBreadcrumb",[{label:"Students Portfolios",action:renderPortfolioGrades},{label:"Grade "+g},{label:"Choose a section"}]);
        const rows=portfolioRowsForGrade(g),sections=[...new Set(rows.map(row=>exerciseMap.get(row.exercise_id)?.section).filter(Boolean))].sort();
        portfoliosNav.innerHTML='<div class="all-exercises-grid">'+sections.map(section=>'<button class="type-card all-exercises-large-card" data-portfolio-section="'+escapeHtml(section)+'"><span class="type-number">›</span><span><strong>'+escapeHtml(section)+'</strong></span></button>').join("")+'</div>';
      };
      const renderPortfolioTypes=section=>{
        portfolioSection=section;portfoliosData.hidden=true;
        renderTeacherBreadcrumb("teacherPortfoliosBreadcrumb",[{label:"Students Portfolios",action:renderPortfolioGrades},{label:"Grade "+portfolioGrade,action:()=>renderPortfolioSections(portfolioGrade)},{label:section},{label:"Choose a type"}]);
        const rows=portfolioRowsForGrade(portfolioGrade).filter(row=>exerciseMap.get(row.exercise_id)?.section===section),types=[...new Set(rows.map(row=>exerciseMap.get(row.exercise_id)?.question_type).filter(Boolean))].sort();
        portfoliosNav.innerHTML='<div class="all-exercises-grid">'+types.map(type=>'<button class="type-card all-exercises-large-card" data-portfolio-type="'+escapeHtml(type)+'"><span class="type-number">›</span><span><strong>'+escapeHtml(type)+'</strong></span></button>').join("")+'</div>';
      };
      const renderPortfolioActivities=type=>{
        portfolioType=type;portfoliosData.hidden=true;
        renderTeacherBreadcrumb("teacherPortfoliosBreadcrumb",[{label:"Students Portfolios",action:renderPortfolioGrades},{label:"Grade "+portfolioGrade,action:()=>renderPortfolioSections(portfolioGrade)},{label:portfolioSection,action:()=>renderPortfolioTypes(portfolioSection)},{label:type}]);
        const rows=portfolioRowsForGrade(portfolioGrade).filter(row=>{const ex=exerciseMap.get(row.exercise_id)||{};return ex.section===portfolioSection&&ex.question_type===type;});
        const ids=[...new Set(rows.map(row=>row.exercise_id))];
        portfoliosNav.innerHTML='<div class="all-exercises-activity-list">'+ids.map(id=>{const ex=exerciseMap.get(id)||{};return '<button class="exercise-row" data-portfolio-activity="'+escapeHtml(id)+'"><strong>'+escapeHtml(ex.title||"Untitled activity")+'</strong><small>'+rows.filter(row=>row.exercise_id===id).length+' student submission(s)</small></button>';}).join("")+'</div>';
      };
      const showPortfolioActivity=id=>{
        portfoliosNav.innerHTML="";portfoliosData.hidden=false;
        portfoliosData.querySelectorAll("[data-portfolio-exercise]").forEach(node=>{node.hidden=node.dataset.portfolioExercise!==id;});
        portfoliosData.querySelectorAll(".teacher-portfolio-student").forEach(node=>{node.hidden=!node.querySelector('[data-portfolio-exercise="'+id+'"]');});
        portfoliosData.querySelectorAll(".teacher-grade-group").forEach(node=>{node.hidden=node.querySelector('[data-portfolio-exercise="'+id+'"]')===null;if(!node.hidden)node.open=true;});
        const ex=exerciseMap.get(id)||{};
        renderTeacherBreadcrumb("teacherPortfoliosBreadcrumb",[{label:"Students Portfolios",action:renderPortfolioGrades},{label:"Grade "+portfolioGrade,action:()=>renderPortfolioSections(portfolioGrade)},{label:portfolioSection,action:()=>renderPortfolioTypes(portfolioSection)},{label:portfolioType,action:()=>renderPortfolioActivities(portfolioType)},{label:ex.title||"Activity"}]);
      };
      portfoliosNav.onclick=event=>{
        const g=event.target.closest("[data-portfolio-grade]");if(g){renderPortfolioSections(Number(g.dataset.portfolioGrade));return;}
        const sec=event.target.closest("[data-portfolio-section]");if(sec){renderPortfolioTypes(sec.dataset.portfolioSection);return;}
        const type=event.target.closest("[data-portfolio-type]");if(type){renderPortfolioActivities(type.dataset.portfolioType);return;}
        const activity=event.target.closest("[data-portfolio-activity]");if(activity)showPortfolioActivity(activity.dataset.portfolioActivity);
      };
      renderPortfolioGrades();
      status.textContent = (students || []).length + " student portfolio(s) · " + submissions.length + " submitted activity record(s).";
      target.onclick = event => {
        const button = event.target.closest("[data-print-student-report]");
        if (!button) return;
        const record = portfolioData.get(button.dataset.printStudentReport);
        if (!record) return;
        const { student, rows, summary } = record;
        const reportRows = rows.map(submission => {
          const exercise = exerciseMap.get(submission.exercise_id) || {};
          const state = submission.grading_status === "pending" ? "Awaiting teacher review" :
            submission.grading_status === "graded" ? "Marked" : "Auto-marked";
          const score = submission.score !== null && submission.score !== undefined
            ? String(submission.score) + " / " + String(submission.max_score ?? submission.total_questions ?? "—") : "Not available";
          return '<tr><td>' + escapeHtml(exercise.title || "Untitled activity") + '</td><td>' +
            escapeHtml(exercise.section || "") + '</td><td>' +
            escapeHtml(submission.submitted_at ? new Date(submission.submitted_at).toLocaleDateString() : "—") +
            '</td><td>' + escapeHtml(score) + '</td><td>' + escapeHtml(state) + '</td></tr>';
        }).join("");
        const printWindow = window.open("", "_blank");
        if (!printWindow) { alert("Please allow pop-ups to print the student report."); return; }
        printWindow.document.write('<!doctype html><html><head><meta charset="utf-8"><title>Student Portfolio</title><style>body{font-family:Arial,sans-serif;padding:28px;color:#202b40}h1{margin-bottom:4px}p{color:#596579}.summary{display:flex;gap:20px;flex-wrap:wrap;margin:24px 0}.summary div{border:1px solid #dce2eb;padding:12px;border-radius:8px}table{width:100%;border-collapse:collapse;margin-top:18px}th,td{border:1px solid #dce2eb;padding:10px;text-align:left;font-size:13px}th{background:#f2f5fa}@media print{body{padding:0}}</style></head><body><h1>Student Activity Report</h1><p>English Check · Generated ' +
          escapeHtml(new Date().toLocaleDateString()) + '</p><h2>' + escapeHtml(student.full_name || "") +
          '</h2><p>Student code: ' + escapeHtml(student.student_code || "") + ' · Grade ' +
          escapeHtml(student.grade) + ' · Semester ' + escapeHtml(student.semester) +
          '</p><div class="summary"><div>Activities submitted: <strong>' + summary.total +
          '</strong></div><div>Awaiting marking: <strong>' + summary.pending +
          '</strong></div><div>Marked: <strong>' + summary.marked +
          '</strong></div><div>Recorded score rate: <strong>' +
          (summary.percentage === null ? "—" : summary.percentage + "%") +
          '</strong></div></div><h3>Activity record</h3><table><thead><tr><th>Activity</th><th>Section</th><th>Date</th><th>Score</th><th>Status</th></tr></thead><tbody>' +
          (reportRows || '<tr><td colspan="5">No submitted activities yet.</td></tr>') +
          '</tbody></table></body></html>');
        printWindow.document.close();
        printWindow.focus();
        printWindow.print();
      };
    } catch (error) {
      console.error("Unable to load student portfolios:", error);
      target.innerHTML = '<p class="editor-error">Unable to load student portfolios. Please refresh and try again.</p>';
      status.textContent = error.message || "Loading failed.";
    }
  };

  const showTeacherPanel = (email) => {
    allExercisesReturnToList = false; deletedItemsReturnToList = false;
    teacherSessionActive = true; currentStudentProfile = null; setStudentHeader();
    setView(`
      <button class="back-link" data-action="home">← Back to home</button>
      <div class="teacher-panel">
        <p class="eyebrow">ENGLISH CHECK · ADMINISTRATION</p>
        <h2 class="view-title">Teacher Panel</h2>
        <p class="view-description">Signed in as <strong>${escapeHtml(email)}</strong></p>
        <div class="teacher-tools-heading"><div><h3>Exercise management</h3><p>Create, edit and publish exercises. Answer keys remain in a separate protected table.</p></div>
        <div class="teacher-dashboard-grid">
          <button type="button" class="teacher-dashboard-card teacher-dashboard-add" id="addExerciseButton"><span class="teacher-dashboard-icon">＋</span><strong>Add Exercise</strong><small>Create a new exercise</small></button>
          <button type="button" class="teacher-dashboard-card" id="editExerciseButton"><span class="teacher-dashboard-icon">✎</span><strong>Edit Exercise</strong><small>Find an activity by grade, section and type</small></button>
          <button type="button" class="teacher-dashboard-card" id="deletedItemsButton"><span class="teacher-dashboard-icon">▤</span><strong>Deleted Items</strong><small>Review and restore exercises</small></button>
           <button type="button" class="teacher-dashboard-card" id="practiceZoneButton"><span class="teacher-dashboard-icon">▦</span><strong>Practice Zone</strong><small>Browse grades, sections and exercises</small></button>
          <button type="button" class="teacher-dashboard-card" id="showTeacherSubmissionsButton"><span class="teacher-dashboard-icon">▤</span><strong>Student Results &amp; Submissions</strong><small>Review student work and scores</small></button>
          <button type="button" class="teacher-dashboard-card" id="showStudentPortfoliosButton"><span class="teacher-dashboard-icon">▣</span><strong>Student Portfolios &amp; Reports</strong><small>View student portfolios and reports</small></button>
          <button type="button" class="teacher-dashboard-card" id="previewAsStudentButton"><span class="teacher-dashboard-icon">◉</span><strong>Preview as Student</strong><small>See the student learning view</small></button>
          <button type="button" class="teacher-dashboard-card" id="toggleManualStudentPanelButton"><span class="teacher-dashboard-icon">＋</span><strong>Add Students</strong><small>Add student accounts manually</small></button>
          <button type="button" class="teacher-dashboard-card" id="toggleStudentImportButton"><span class="teacher-dashboard-icon">⇧</span><strong>Import Students from Excel</strong><small>Import a student list</small></button>
          <button type="button" class="teacher-dashboard-card" id="toggleStudentListButton"><span class="teacher-dashboard-icon">☷</span><strong>Student List</strong><small>View and manage student accounts</small></button>
          <div class="teacher-dashboard-card teacher-dashboard-future" aria-label="Reserved for a future feature"><span class="teacher-dashboard-icon">＋</span><strong>Future Addition</strong><small>Reserved for a future feature</small></div>
          <div class="teacher-dashboard-card teacher-dashboard-future" aria-label="Reserved for a future feature"><span class="teacher-dashboard-icon">＋</span><strong>Future Addition</strong><small>Reserved for a future feature</small></div>
        </div></div></div><div id="manualStudentPanel" class="student-import-panel" hidden><h3>Add students manually</h3><p>Enter one student name per line, then select the grade and semester. Student codes and temporary passwords will be generated automatically.</p><form id="manualStudentForm"><div class="editor-meta-grid"><label>Grade<select name="grade" required>${[1,2,3,4,5,6,7,8,9,10,11,12].map(g => `<option value="${g}">Grade ${g}</option>`).join("")}</select></label><label>Semester<select name="semester" required><option value="1">Semester 1</option><option value="2">Semester 2</option></select></label></div><label class="manual-student-names-label">Student names<textarea id="manualStudentNames" rows="7" placeholder="Enter one student name per line" required></textarea></label><label class="manual-student-names-label">Student phone numbers (optional)<textarea id="manualStudentPhones" rows="7" placeholder="Enter one phone number per line, in the same order as the names"></textarea></label><p class="view-description">If you add phone numbers, enter one line for each student. Leave a line blank if a student has no phone number.</p><p id="manualStudentPreview" role="status">0 student name(s) entered.</p><button type="submit" class="teacher-submit" id="addManualStudentsButton">Add students</button><p id="manualStudentMessage" role="status"></p></form></div><div id="teacherStudentPanel" class="student-import-panel" hidden><h3>Registered students</h3><p>Search by student name or code, or filter the list by grade and semester.</p><div class="student-list-filters"><label>Search<input id="studentListSearch" type="search" placeholder="Student name or code"></label><label>Grade<select id="studentListGrade"><option value="">All grades</option>${[1,2,3,4,5,6,7,8,9,10,11,12].map(g => `<option value="${g}">Grade ${g}</option>`).join("")}</select></label><label>Semester<select id="studentListSemester"><option value="">All semesters</option><option value="1">Semester 1</option><option value="2">Semester 2</option></select></label><button type="button" class="edit-exercise-button" id="refreshStudentListButton">Refresh</button></div><p id="teacherStudentStatus" role="status"></p><div id="teacherStudentList" class="teacher-student-list"><p>Open the student list to load records.</p></div></div><div id="studentImportPanel" class="student-import-panel" hidden><h3>Import students from Excel</h3><p>Required columns: Student Name, Grade, Semester. Student Phone is optional. Maximum 200 rows per upload.</p><input id="studentExcelFile" type="file" accept=".xlsx,.xls,.csv"><div id="studentImportPreview" role="status"></div><button type="button" class="teacher-submit" id="importStudentsButton" disabled>Import students</button><p id="studentImportMessage" role="status"></p></div>
        <div id="teacherStudentPortfoliosPanel" class="student-import-panel" hidden><h3>Student Portfolios &amp; Reports</h3><p>Each student has one portfolio containing all submitted activities. Open a student to review work or print a summary report.</p><p id="teacherStudentPortfoliosStatus" role="status"></p><div id="teacherStudentPortfoliosList"></div><button type="button" class="edit-exercise-button" id="refreshTeacherStudentPortfoliosButton">Refresh portfolios</button></div><div id="teacherSubmissionsPanel" class="student-import-panel" hidden><h3>Student Results &amp; Submissions</h3><p>Review submitted answers, automatic scores and marking status. This screen does not change saved results.</p><p id="teacherSubmissionsStatus" role="status"></p><div id="teacherSubmissionsList"></div><button type="button" class="edit-exercise-button" id="refreshTeacherSubmissionsButton">Refresh results</button></div><div id="teacherExerciseList" class="teacher-exercise-list" hidden><p>Loading exercises...</p></div><div id="allExercisesPanel" class="student-import-panel" hidden><h3>Practice Zone</h3><nav id="allExercisesPath" class="teacher-breadcrumb" aria-label="Navigation path"></nav><div id="allExercisesContent"></div></div><div id="deletedItemsPanel" class="student-import-panel" hidden><h3>Deleted Items</h3><p>Deleted activities are kept here. Their submissions and results are not deleted.</p><p id="deletedItemsStatus" role="status"></p><nav id="deletedItemsPath" class="teacher-breadcrumb" aria-label="Navigation path"></nav><div id="deletedItemsList"></div></div>
        <button class="teacher-submit teacher-logout" id="teacherLogoutButton" type="button">Log out</button>
      </div>`);
    document.getElementById("showTeacherSubmissionsButton")?.addEventListener("click", () => {
      const panel = document.getElementById("teacherSubmissionsPanel");
      if (!panel) return;
      panel.hidden = !panel.hidden;
      if (!panel.hidden) loadTeacherSubmissions();
    });
    document.getElementById("refreshTeacherSubmissionsButton")?.addEventListener("click", loadTeacherSubmissions);
    document.getElementById("showStudentPortfoliosButton")?.addEventListener("click", () => {
      const panel = document.getElementById("teacherStudentPortfoliosPanel");
      if (!panel) return;
      panel.hidden = !panel.hidden;
      if (!panel.hidden) loadStudentPortfolios();
    });
    document.getElementById("refreshTeacherStudentPortfoliosButton")?.addEventListener("click", loadStudentPortfolios);
    document.getElementById("addExerciseButton")?.addEventListener("click", () => { allExercisesReturnToList=false; deletedItemsReturnToList=false; showAddExerciseGrades(); });
    document.getElementById("previewAsStudentButton")?.addEventListener("click", showTeacherPreviewGrades);
    document.getElementById("toggleManualStudentPanelButton")?.addEventListener("click", () => { const panel = document.getElementById("manualStudentPanel"); if (panel) panel.hidden = !panel.hidden; });
    document.getElementById("toggleStudentImportButton")?.addEventListener("click", showStudentImport);
    document.getElementById("toggleStudentListButton")?.addEventListener("click", () => {
      const panel = document.getElementById("teacherStudentPanel");
      if (!panel) return;
      panel.hidden = !panel.hidden;
      if (!panel.hidden && !panel.dataset.loaded) {
        panel.dataset.loaded = "true";
        loadTeacherStudents();
      }
    });
    document.getElementById("refreshStudentListButton")?.addEventListener("click", loadTeacherStudents);
    document.getElementById("practiceZoneButton")?.addEventListener("click", async () => {
      allExercisesReturnToList=false; deletedItemsReturnToList=false; allExercisesEditMode=false;
      enterPracticeZonePage(email);
      await renderAllExercisesGrades();
    });
    document.getElementById("deletedItemsButton")?.addEventListener("click", () => {
      allExercisesReturnToList=false; deletedItemsReturnToList=false;
      const panel = document.getElementById("deletedItemsPanel");
      const allPanel = document.getElementById("allExercisesPanel");
      const list = document.getElementById("teacherExerciseList");
      if (allPanel) allPanel.hidden = true;
      if (list) list.hidden = true;
      if (panel) panel.hidden = !panel.hidden;
      if (panel && !panel.hidden) loadDeletedExercises();
    });
    setupManualStudentEntry();
    setupStudentImport();
    const exerciseList = document.getElementById("teacherExerciseList");
    document.getElementById("editExerciseButton")?.addEventListener("click", () => {
      allExercisesReturnToList=false; deletedItemsReturnToList=false; allExercisesEditMode=true;
      const deleted = document.getElementById("deletedItemsPanel");
      const allPanel = document.getElementById("allExercisesPanel");
      if (deleted) deleted.hidden = true;
      if (exerciseList) exerciseList.hidden = true;
      if (!allPanel) return;
      allPanel.hidden = !allPanel.hidden;
      allExercisesEditMode=true;
      if (!allPanel.hidden) renderAllExercisesGrades();
    });
    document.getElementById("teacherLogoutButton")?.addEventListener("click", async () => {
      await supabaseClient.auth.signOut();
      teacherSessionActive = false;
      showHome();
    });
    loadTeacherExercises();
  };

  const showTeacherLogin = (message = "") => {
    setView(`
      <button class="back-link" data-action="home">← Back to home</button>
      <div class="teacher-login-wrap">
        <div class="teacher-login-card">
          <div class="teacher-login-mark">EC</div>
          <p class="eyebrow">ENGLISH CHECK · ADMINISTRATION</p>
          <h2 class="view-title">Teacher Login</h2>
          <p class="view-description">Sign in to manage exercises, answer keys and student progress.</p>
          <form class="teacher-login-form" id="teacherLoginForm">
            <label for="teacherEmail">Email address</label>
            <input id="teacherEmail" type="email" placeholder="Enter your teacher email" autocomplete="username" value="${TEACHER_EMAIL}" required>
            <label for="teacherPassword">Password</label>
            <input id="teacherPassword" type="password" placeholder="Enter your password" autocomplete="current-password" required>
            <button class="teacher-submit" type="submit">Login</button>
            <p class="teacher-login-error" id="teacherLoginError" role="alert">${message}</p>
          </form>
          <p class="login-setup-note">Use the teacher account created in Supabase.</p>
        </div>
      </div>`);

    document.getElementById("teacherLoginForm")?.addEventListener("submit", async (event) => {
      event.preventDefault();
      const button = event.currentTarget.querySelector('button[type="submit"]');
      const errorBox = document.getElementById("teacherLoginError");
      const email = document.getElementById("teacherEmail").value.trim().toLowerCase();
      const password = document.getElementById("teacherPassword").value;
      if (!supabaseClient) {
        errorBox.textContent = "The sign-in service could not be loaded. Please refresh and try again.";
        return;
      }
      button.disabled = true;
      button.textContent = "Signing in...";
      errorBox.textContent = "";
      const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
      if (error) {
        errorBox.textContent = "Sign-in failed. Please check your email and password.";
        button.disabled = false;
        button.textContent = "Login";
        return;
      }
      if ((data.user?.email || "").toLowerCase() !== TEACHER_EMAIL) {
        await supabaseClient.auth.signOut();
        errorBox.textContent = "This account is not authorised for the teacher area.";
        button.disabled = false;
        button.textContent = "Login";
        return;
      }
      showTeacherPanel(data.user.email);
    });
  };

  const openTeacherArea = async () => {
    if (!supabaseClient) { showTeacherLogin("The sign-in service could not be loaded. Please refresh and try again."); return; }
    const { data } = await supabaseClient.auth.getSession();
    if (data.session?.user?.email?.toLowerCase() === TEACHER_EMAIL) showTeacherPanel(data.session.user.email);
    else showTeacherLogin();
  };

  const showListeningTypes = async () => {
    if (!currentStudentProfile) { showStudentLogin("Please log in to continue."); return; }
    setView('<button class="back-link" data-action="home">← Back to home</button><p class="eyebrow">ENGLISH CHECK · STUDENT AREA</p><h2 class="view-title">Listening practice</h2><p class="view-description">Loading the published listening activities for your grade...</p><div id="studentListeningTypes"></div>');
    const target = document.getElementById("studentListeningTypes");
    const { data, error } = await supabaseClient.from("exercises")
      .select("question_type")
      .eq("grade", currentStudentProfile.grade)
      .eq("semester", currentStudentProfile.semester)
      .eq("section", "Listening")
      .eq("is_published", true)
      .eq("is_active", true);
    if (!target) return;
    if (error) { target.textContent = "Unable to load activities. Please refresh and try again."; return; }
    const types = [...new Set((data || []).map(x => x.question_type).filter(Boolean))];
    if (!types.length) { target.innerHTML = '<p class="editor-empty">There are no published listening activities for your grade and semester yet.</p>'; return; }
    target.innerHTML = '<div class="type-grid">' + types.map(type =>
      '<button class="type-card" data-type="' + escapeHtml(type) + '"><strong>' + escapeHtml(type) + '</strong><span>Open exercises →</span></button>'
    ).join("") + '</div>';
  };

  const showReadingTypes = () => {
    if (!currentStudentProfile) { showStudentLogin("Please log in to continue."); return; }
    setView('<button class="back-link" data-action="home">← Back to home</button><p class="eyebrow">ENGLISH CHECK · STUDENT AREA</p><h2 class="view-title">Reading practice</h2><p class="view-description">Choose a reading activity.</p><div class="type-grid">' +
      (Number(currentStudentProfile.grade) === 10 ? ["Reading 1", "Reading 2"] : ["Reading 1", "Reading 2", "Reading 3"]).map(type =>
        '<button type="button" class="type-card" data-section-type="' + type + '" data-parent-section="Reading"><strong>' + type + '</strong><span>Open exercises →</span></button>'
      ).join("") + '</div>');
  };

  const showModelExamTypes=async()=>{
    if(!currentStudentProfile){showStudentLogin("Please log in to continue.");return;}
    const grade=Number(currentStudentProfile.grade);
    let types=grade===10?["Listening 1","Listening 2","Grammar","Vocabulary","Reading 1","Reading 2","Writing 1","Writing 2"]:[];
    if(!types.length){
      const {data,error}=await supabaseClient.from("exercises").select("question_type").eq("grade",grade).eq("semester",currentStudentProfile.semester).eq("section","Exams Models").eq("is_published",true).eq("is_active",true);
      if(error){setView('<button class="back-link" data-action="home">← Back to home</button><p class="editor-error">Unable to load model exam sections.</p>');return;}
      types=[...new Set((data||[]).map(x=>x.question_type).filter(Boolean))].sort();
    }
    setView('<button class="back-link" data-action="home">← Back to home</button><p class="eyebrow">ENGLISH CHECK · MODEL EXAMS</p><h2 class="view-title">Grade '+grade+' · Model Exams</h2><p class="view-description">Choose a section.</p><div class="type-grid">'+types.map(type=>'<button class="type-card" data-type="'+escapeHtml(type)+'" data-parent-section="Exams Models"><strong>'+escapeHtml(type)+'</strong><span>Open exercises →</span></button>').join("")+'</div>');
  };

  const showSectionExercises = async (section) => {
    if (!currentStudentProfile) { showStudentLogin("Please log in to continue."); return; }
    setView('<button class="back-link" data-action="home">← Back to home</button><p class="eyebrow">ENGLISH CHECK · ' + escapeHtml(section) + '</p><h2 class="view-title">' + escapeHtml(section) + '</h2><div id="sectionExerciseList">Loading activities...</div>');
    const target = document.getElementById("sectionExerciseList");
    const { data, error } = await supabaseClient.from("exercises").select("id,title,exercise_number,question_type,available_at,time_limit_minutes")
      .eq("grade", currentStudentProfile.grade).eq("semester", currentStudentProfile.semester).eq("section", section)
      .eq("is_published", true).eq("is_active", true).order("exercise_number", { ascending: true });
    if (!target) return;
    if (error) { target.textContent = "Unable to load activities. Please refresh and try again."; return; }
    if (!data?.length) { target.innerHTML = '<p class="editor-empty">No published activities are available here yet.</p>'; return; }
    const { data: submissions, error: submissionError } = await supabaseClient.from("exercise_submissions")
      .select("exercise_id,score,max_score,grading_status,submitted_at,retry_available_at")
      .eq("student_id", currentStudentProfile.id).in("exercise_id", data.map(item => item.id)).order("submitted_at", { ascending: false });
    if (submissionError) { target.textContent = "Unable to load your activity status."; return; }
    const latest = new Map();
    (submissions || []).forEach(row => { if (!latest.has(row.exercise_id)) latest.set(row.exercise_id, row); });
    target.innerHTML = '<div class="exercise-list">' + data.map(item => {
      const row = latest.get(item.id), opensAt = item.available_at ? new Date(item.available_at).getTime() : 0;
      const opensLater = opensAt > Date.now(), retryAt = row?.retry_available_at ? new Date(row.retry_available_at).getTime() : 0;
      const retryLater = Boolean(row) && retryAt > Date.now();
      const pending = row && !["graded","marked","completed","not_required"].includes(String(row.grading_status || "").toLowerCase());
      const grade = pending ? "Awaiting teacher review" : row && row.score !== null && row.score !== undefined
        ? "Your grade: " + row.score + (row.max_score !== null ? " / " + row.max_score : "") : row ? "Submitted" : "Not attempted";
      const timing = opensLater ? '<small>Opens in <span data-open-countdown="' + opensAt + '">' + formatRemainingTime(opensAt-Date.now()) + '</span></small>'
        : retryLater ? '<small>Reopens in <span data-retry-countdown="' + retryAt + '">' + formatRemainingTime(retryAt-Date.now()) + '</span></small><small>Next attempt: ' + new Date(retryAt).toLocaleString() + '</small>'
        : row ? '<small class="exercise-reopen-ready">Available to try again now</small>' : '';
      return '<button type="button" class="exercise-card' + (row ? ' has-submission' : '') + '" data-exercise-id="' + item.id + '"><strong>' +
        escapeHtml(item.title) + '</strong><span>' + escapeHtml(item.question_type || section) + '</span><span class="exercise-grade">' +
        escapeHtml(grade) + '</span>' + timing + (opensLater ? '<small>Not open yet</small>' : '') + '</button>';
    }).join("") + '</div>';
    const timers = target.querySelectorAll("[data-open-countdown],[data-retry-countdown]");
    if (timers.length) {
      const timer = window.setInterval(() => {
        if (!document.body.contains(target)) { window.clearInterval(timer); return; }
        let refresh=false;
        timers.forEach(node => { const remaining=Number(node.dataset.openCountdown || node.dataset.retryCountdown)-Date.now(); node.textContent=formatRemainingTime(remaining); if(remaining<=0)refresh=true; });
        if(refresh){window.clearInterval(timer);showSectionExercises(section);}
      },1000);
    }
  };

  const showExercises = async (type, section = "Listening") => {
    if (!currentStudentProfile) { showStudentLogin("Please log in to continue."); return; }
    setView('<button class="back-link" data-action="' + (section === "Reading" ? "reading-types" : section === "Exams Models" ? "model-types" : "types") + '">← Back to ' + escapeHtml(section) + '</button><p class="eyebrow">' + escapeHtml(section.toUpperCase()) + ' PRACTICE</p><h2 class="view-title">' + escapeHtml(type) + '</h2><p class="view-description">Loading published exercises...</p><div id="studentExerciseList"></div>');
    const target=document.getElementById("studentExerciseList");
    const {data,error}=await supabaseClient.from("exercises").select("id,title,exercise_number,available_at,time_limit_minutes")
      .eq("grade",currentStudentProfile.grade).eq("semester",currentStudentProfile.semester).eq("section",section).eq("question_type",type)
      .eq("is_published",true).eq("is_active",true).order("exercise_number",{ascending:true});
    if(!target)return;if(error){target.textContent="Unable to load exercises. Please refresh and try again.";return;}
    if(!data?.length){target.innerHTML='<p class="editor-empty">No published exercises are available in this section yet.</p>';return;}
    const {data:submissions,error:submissionError}=await supabaseClient.from("exercise_submissions")
      .select("exercise_id,score,max_score,grading_status,submitted_at,retry_available_at").eq("student_id",currentStudentProfile.id)
      .in("exercise_id",data.map(ex=>ex.id)).order("submitted_at",{ascending:false});
    if(submissionError){target.textContent="Unable to load your results. Please refresh and try again.";return;}
    const latestByExercise=new Map();(submissions||[]).forEach(row=>{if(!latestByExercise.has(row.exercise_id))latestByExercise.set(row.exercise_id,row);});
    target.innerHTML='<div class="exercise-list">'+data.map(ex=>{
      const submission=latestByExercise.get(ex.id),opensAt=ex.available_at?new Date(ex.available_at).getTime():0,opensLater=opensAt>Date.now();
      const retryAt=submission?.retry_available_at?new Date(submission.retry_available_at).getTime():0,retryLater=Boolean(submission)&&retryAt>Date.now();
      const pending=submission&&!["graded","marked","completed","not_required"].includes(String(submission.grading_status||"").toLowerCase());
      const resultLabel=!submission?"Not attempted":pending?"Awaiting teacher review":submission.score!==null&&submission.score!==undefined
        ?"Your grade: "+submission.score+(submission.max_score!==null?" / "+submission.max_score:""):"Submitted";
      const timing=opensLater?'<small>Opens in <span data-open-countdown="'+opensAt+'">'+formatRemainingTime(opensAt-Date.now())+'</span></small>'
        :retryLater?'<small>Reopens in <span data-retry-countdown="'+retryAt+'">'+formatRemainingTime(retryAt-Date.now())+'</span></small>'
        :submission?'<small class="exercise-reopen-ready">Available to try again now</small>':'';
      return '<button type="button" class="exercise-row'+(submission?' has-submission':'')+'" data-exercise-id="'+ex.id+'"><strong>'+
        escapeHtml(ex.title||("Exercise "+ex.exercise_number))+'</strong><small class="exercise-grade">'+escapeHtml(resultLabel+(ex.time_limit_minutes?" · "+ex.time_limit_minutes+" minutes":""))+
        '</small>'+timing+(opensLater?'<small>Not open yet</small>':'<span class="exercise-arrow">→</span>')+'</button>';
    }).join("")+'</div>';
    const timers=target.querySelectorAll("[data-open-countdown],[data-retry-countdown]");
    if(timers.length){const timer=window.setInterval(()=>{if(!document.body.contains(target)){window.clearInterval(timer);return;}let refresh=false;
      timers.forEach(node=>{const remaining=Number(node.dataset.openCountdown||node.dataset.retryCountdown)-Date.now();node.textContent=formatRemainingTime(remaining);if(remaining<=0)refresh=true;});
      if(refresh){window.clearInterval(timer);showExercises(type,section);}},1000);}
  };

  const showStudentResults = async () => {
    if(!currentStudentProfile){showStudentLogin("Please log in to continue.");return;}
    setView('<button class="back-link" data-action="home">← Back to home</button><p class="eyebrow">ENGLISH CHECK · STUDENT AREA</p><h2 class="view-title">My Results</h2><p class="view-description">Review your submitted work, grades and teacher feedback.</p><div id="myResultsList">Loading your results...</div>');
    const target=document.getElementById("myResultsList");
    const {data:submissions,error}=await supabaseClient.from("exercise_submissions")
      .select("id,exercise_id,answers,feedback,score,total_questions,max_score,grading_status,submitted_at,retry_available_at,manual_score,auto_score,teacher_feedback,correction_items,motivational_message,graded_at")
      .eq("student_id",currentStudentProfile.id).order("submitted_at",{ascending:false});
    if(!target)return;if(error){target.innerHTML='<p class="editor-error">Unable to load your results. Please refresh and try again.</p>';return;}
    if(!submissions?.length){target.innerHTML='<p class="editor-empty">You have not submitted any activities yet.</p>';return;}
    const ids=[...new Set(submissions.map(row=>row.exercise_id))];
    const {data:exercises,error:exerciseError}=await supabaseClient.from("exercises").select("id,title,section,question_type,content").in("id",ids);
    if(exerciseError){target.innerHTML='<p class="editor-error">Your results were loaded, but activity details could not be retrieved.</p>';return;}
    const map=new Map((exercises||[]).map(row=>[row.id,row]));
    const cards=submissions.map((submission,index)=>{
      const exercise=map.get(submission.exercise_id)||{},status=String(submission.grading_status||"").toLowerCase();
      const pending=!["graded","marked","completed","not_required"].includes(status);
      const score=pending?"Awaiting teacher review":submission.score!==null&&submission.score!==undefined
        ?String(submission.score)+" / "+String(submission.max_score??submission.total_questions??"—"):"Submitted";
      let questions=exercise.content||[];if(typeof questions==="string"){try{questions=JSON.parse(questions);}catch(_){questions=[];}}
      const answer=submission.answers?.response
        ?'<div class="result-answer"><strong>Your answer</strong><p>'+escapeHtml(submission.answers.response)+'</p></div>'
        :(Array.isArray(questions)?questions.map((q,i)=>{
          const selected=submission.answers?.[String(i)],fb=Array.isArray(submission.feedback)?submission.feedback.find(x=>Number(x.index)===i):null;
          const answerText=q.type === "short_answer" ? (selected ?? "No answer") : (Number.isInteger(Number(selected)) ? q.options?.[Number(selected)] : (selected ?? "No answer"));
          const correct=fb ? (q.type === "short_answer" ? fb.correct : (Number.isInteger(Number(fb.correct)) ? q.options?.[Number(fb.correct)] : null)) : null;
          return '<div class="result-answer"><strong>Q'+(i+1)+'. '+escapeHtml(q.prompt||q.text||"")+'</strong><p>Your answer: '+escapeHtml(answerText??"No answer")+'</p>'+
            (correct!==null?'<p>Correct answer: '+escapeHtml(correct)+'</p><p>'+(fb.is_correct?'✓ Correct':'✗ Incorrect')+'</p>':'')+'</div>';
        }).join(""):'<p>Answer details are not available.</p>');
      const corrections=Array.isArray(submission.correction_items)&&submission.correction_items.length?'<ul class="result-comment-list">'+submission.correction_items.map(item=>'<li>'+escapeHtml(item)+'</li>').join("")+'</ul>':'';
      const teacher=submission.teacher_feedback||corrections?'<div class="result-feedback"><strong>Teacher comments</strong>'+corrections+(submission.teacher_feedback?'<p>'+escapeHtml(submission.teacher_feedback)+'</p>':'')+'</div>':'';
      const motivation=submission.motivational_message?'<div class="result-motivation"><strong>A message for you</strong><p>'+escapeHtml(submission.motivational_message)+'</p></div>':'';
      const retry=submission.retry_available_at?new Date(submission.retry_available_at).getTime():0;
      const retryInfo=retry>Date.now()?'<p class="result-retry">Next attempt: '+new Date(retry).toLocaleString()+'</p>':'<p class="result-retry">Available to try again now</p>';
      return '<details class="student-result-card" '+(index===0?'open':'')+'><summary><span><strong>'+escapeHtml(exercise.title||"Activity")+'</strong><small>'+
        escapeHtml(exercise.section||"")+' · '+escapeHtml(exercise.question_type||"")+'</small></span><span class="student-result-score">'+escapeHtml(score)+'</span></summary>'+
        '<div class="student-result-details"><p>Submitted: '+escapeHtml(submission.submitted_at?new Date(submission.submitted_at).toLocaleString():"—")+
        '</p>'+answer+motivation+teacher+retryInfo+'</div></details>';
    }).join("");
    target.innerHTML='<div class="student-results-list">'+cards+'</div>';
  };

  const formatRemainingTime = (milliseconds) => {
    const totalSeconds = Math.max(0, Math.ceil(milliseconds / 1000));
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    return [days ? days + "d" : "", hours ? hours + "h" : "", minutes ? minutes + "m" : "", seconds + "s"].filter(Boolean).join(" ");
  };

  const showExercise = async (exerciseId) => {
    if (!currentStudentProfile) { showStudentLogin("Please log in to continue."); return; }
    setView('<button class="back-link" data-action="types">← Back to Listening</button><p class="eyebrow">ENGLISH CHECK · EXERCISE</p><h2 class="view-title">Loading exercise...</h2>');
    const { data: exercise, error } = await supabaseClient.from("exercises")
      .select("id,grade,semester,title,question_type,section,instructions,content,retry_delay_minutes,available_at,time_limit_minutes,audio_file_path,max_listens")
      .eq("id", exerciseId)
      .eq("grade", currentStudentProfile.grade)
      .eq("semester", currentStudentProfile.semester)
      .eq("is_published", true)
      .eq("is_active", true)
      .single();
    if (error || !exercise) {
      setView('<button class="back-link" data-action="types">← Back to Listening</button><p class="editor-error">This exercise is unavailable. It may have been unpublished.</p>');
      return;
    }
    const opensAt = exercise.available_at ? new Date(exercise.available_at).getTime() : 0;
    if (opensAt > Date.now()) {
      setView('<button class="back-link" data-action="types">← Back to Listening</button><h2 class="view-title">' + escapeHtml(exercise.title) + '</h2><div class="question-card"><p>This exercise is not available yet.</p><h3>It opens in <span id="exerciseOpenCountdown">' + formatRemainingTime(opensAt - Date.now()) + '</span></h3></div>');
      const openCountdown = document.getElementById("exerciseOpenCountdown");
      const timer = window.setInterval(() => {
        if (!openCountdown || !document.body.contains(openCountdown)) { window.clearInterval(timer); return; }
        const remaining = opensAt - Date.now();
        openCountdown.textContent = formatRemainingTime(remaining);
        if (remaining <= 0) { window.clearInterval(timer); showExercise(exerciseId); }
      }, 1000);
      return;
    }

    const { data: submissions, error: submissionError } = await supabaseClient.from("exercise_submissions")
      .select("student_id,answers,feedback,score,total_questions,max_score,manual_score,auto_score,grading_status,submitted_at,retry_available_at,teacher_feedback,correction_items,motivational_message")
      .eq("student_id", currentStudentProfile.id)
      .eq("exercise_id", exerciseId)
      .order("submitted_at", { ascending: false })
      .limit(1);
    if (submissionError) {
      setView('<button class="back-link" data-action="types">← Back to Listening</button><p class="editor-error">Unable to check your attempt status. Please refresh and try again.</p>');
      return;
    }
    const previous = submissions?.[0];
    const retryAt = previous?.retry_available_at ? new Date(previous.retry_available_at) : null;
    const retryLocked = Boolean(retryAt && retryAt.getTime() > Date.now());
    let questions = exercise.content;
    if (typeof questions === "string") { try { questions = JSON.parse(questions); } catch (_) { questions = []; } }
    if (!Array.isArray(questions) || !questions.length) {
      setView('<p class="editor-error">This exercise has no readable questions.</p>'); return;
    }
    const isGrade12VocabularyPassage = Number(exercise.grade) === 12 && exercise.section === "Grammar and Vocabulary" && exercise.question_type === "Vocabulary" && typeof questions[0]?.passage_text === "string";
    const isGrade12Reading1Student = isGrade12Reading1(exercise.grade, exercise.section, exercise.question_type) && questions.length === 7;
    const isGrade12Reading2Student = isGrade12Reading2(exercise.grade, exercise.section, exercise.question_type) && questions.length === 8 && typeof questions[0]?.passage_text === "string";
    const isGrade12Reading3Student = isGrade12Reading3(exercise.grade, exercise.section, exercise.question_type) && questions.length === 10 && typeof questions[0]?.passage_text === "string";
    const startExercise = async () => {
      const isGrade12ListeningActivity = Number(exercise.grade) === 12 && exercise.section === "Listening" && ["Listening 1", "Listening 2"].includes(exercise.question_type);
      const isGrade12ListeningAudio = isGrade12ListeningActivity && Boolean(exercise.audio_file_path);
      let audioMarkup = "";
      if (isGrade12ListeningAudio) {
        audioMarkup = '<section class="question-card student-audio-player"><h3>Listening audio</h3><audio id="studentListeningAudio" controls preload="none"></audio><p id="studentListeningCount" role="status">You can listen up to ' + Number(exercise.max_listens || 2) + ' times.</p></section>';
      } else if (isGrade12ListeningActivity) {
        audioMarkup = '<section class="question-card student-audio-player"><h3>Listening audio</h3><p class="editor-error">No audio file is attached to this activity. Please contact your teacher.</p></section>';
      }
      const isWriting = exercise.section === "Writing" || questions[0]?.type === "writing";
      const reading1StudentMarkup = isGrade12Reading1Student ? '<div class="reading1-activity" dir="ltr">' + questions.map((q,i) => '<section class="reading1-item"><div class="reading1-passage-box"><strong class="reading1-text-number">Text ' + (i + 1) + '</strong><div class="reading1-passage-text">' + escapeHtml(q.passage_text || "") + '</div></div><div class="reading1-statement-row"><strong>Statement:</strong><span class="reading1-statement">' + escapeHtml(q.text || "") + '</span><div class="reading1-answer-options">' + ["True","False"].map((option,j) => '<label class="reading1-answer-choice"><input required type="radio" name="q' + i + '" value="' + j + '"><span>' + option + '</span></label>').join("") + '</div></div></section>').join("") + '</div>' : "";
      const reading3StudentMarkup = isGrade12Reading3Student ? '<div class="reading3-activity" dir="ltr"><section class="reading3-passage-box"><h3>Read the following text</h3><div>' + escapeHtml(questions[0].passage_text || "") + '</div></section><section class="reading3-question-group"><h3>Answer the following questions</h3>' + questions.slice(0,6).map((q,i) => '<section class="question-card reading3-question"><label for="q' + i + '">(' + (i+1) + ') ' + escapeHtml(q.text || "") + '</label><textarea id="q' + i + '" name="q' + i + '" rows="2" required placeholder="Write a short answer"></textarea><div class="preview-question-feedback" data-student-feedback="' + i + '" aria-live="polite"></div></section>').join("") + '</section><section class="reading3-question-group"><h3>Choose the correct answer</h3>' + questions.slice(6).map((q,j) => { const i=j+6; return '<section class="question-card reading3-question"><h3>(' + (i+1) + ') ' + escapeHtml(q.text || "") + '</h3><div class="answer-options">' + (q.options || []).slice(0,3).map((option,k) => '<label class="answer-option"><input required type="radio" name="q' + i + '" value="' + k + '"><span>' + escapeHtml(option) + '</span></label>').join("") + '</div><div class="preview-question-feedback" data-student-feedback="' + i + '" aria-live="polite"></div></section>'; }).join("") + '</section></div>' : "";
      const reading2StudentMarkup = isGrade12Reading2Student ? '<div class="reading2-activity" dir="ltr"><section class="reading2-passage-box"><h3>Read the following text</h3><div>' + escapeHtml(questions[0].passage_text || "") + '</div></section><div class="reading2-question-list">' + questions.map((q,i) => '<section class="question-card"><h3>(' + (i+1) + ') ' + escapeHtml(q.text || "") + '</h3><div class="answer-options">' + (q.options || []).slice(0,3).map((option,j) => '<label class="answer-option"><input required type="radio" name="q' + i + '" value="' + j + '"><span>' + escapeHtml(option) + '</span></label>').join("") + '</div><div class="preview-question-feedback" data-student-feedback="' + i + '"></div></section>').join("") + '</div></div>' : "";
      const vocabularyStudentMarkup = isGrade12VocabularyPassage
        ? '<div class="vocabulary-activity" dir="ltr"><section class="vocabulary-passage-box"><p>' + escapeHtml(questions[0].passage_text).replace(/\{([1-5])\}/g, '($1) ____') + '</p></section><div class="vocabulary-choice-list">' +
          questions.map((q,i) => '<div class="vocabulary-choice-row"><strong class="vocabulary-item-number">(' + (i+1) + ')</strong><div class="vocabulary-choice-options">' +
            (q.options || []).slice(0,3).map((option,j) => '<label class="vocabulary-choice"><input required type="radio" name="q' + i + '" value="' + j + '"><span>' + escapeHtml(option) + '</span></label>').join("") +
            '</div><div class="preview-question-feedback" data-student-feedback="' + i + '"></div></div>').join("") + '</div></div>'
        : "";
      const task = questions[0] || {};
      const guides = Array.isArray(task.guiding_questions) ? task.guiding_questions : [];
      setView('<button class="back-link" data-action="types">← Back to activities</button><p class="eyebrow">' + escapeHtml(exercise.question_type || exercise.section) + '</p><h2 class="view-title">' + escapeHtml(exercise.title) + '</h2>' + (!isWriting ? '<p class="view-description">' + escapeHtml(exercise.instructions || "Choose the correct answer.") + '</p>' : '') + '<form id="studentExerciseForm">' +
        audioMarkup + (isWriting ? '<section class="question-card writing-instructions-box"><h3>Instructions</h3><p>' + escapeHtml(exercise.instructions || "Write your response on the topic below.") + '</p><p class="writing-topic-text">' + escapeHtml(task.prompt || task.text || "") + '</p>' + (guides.length ? '<div class="writing-ideas"><strong>Ideas</strong><ul>' + guides.map(x => '<li>' + escapeHtml(x) + '</li>').join("") + '</ul></div>' : '') + '</section>' +
        '<section class="question-card writing-answer-box"><h3>Write Your Answer Here</h3><textarea class="writing-answer-area" name="writingResponse" rows="24" required aria-label="Write your answer here" placeholder="Write your answer here"></textarea></section>' :
        (isGrade12Reading1Student ? reading1StudentMarkup : isGrade12Reading2Student ? reading2StudentMarkup : isGrade12Reading3Student ? reading3StudentMarkup : isGrade12VocabularyPassage ? vocabularyStudentMarkup : isGrade12GrammarDialogue(exercise.grade, exercise.section, exercise.question_type)
          ? '<div class="listening-questions grammar-dialogue-student" dir="ltr"><section class="question-card"><h3>Complete the dialogue</h3>' +
            (Array.isArray(questions[0]?.dialogue_turns) ? questions[0].dialogue_turns : []).map((turn, turnIndex) => {
              const speaker = ["A","B","A","B","A","B","A"][turnIndex];
              const inline = escapeHtml(turn).replace(/\{([1-5])\}/g, (_, number) => {
                const itemIndex = Number(number) - 1, item = questions[itemIndex] || {};
                return '<span class="grammar-item-number">(' + number + ')</span> <span class="grammar-inline-choices" role="group" aria-label="Item ' + number + '">' +
                  (item.options || []).slice(0,2).map((option, optionIndex) => '<label class="grammar-inline-choice" style="display:inline-flex;vertical-align:middle;margin:0 3px;cursor:pointer"><input required type="radio" name="q' + itemIndex + '" value="' + optionIndex + '" style="position:absolute;opacity:0;width:1px;height:1px"><span style="display:inline-block;border:1px solid #8b95a5;border-radius:6px;padding:3px 9px;background:#fff;color:#243044">' + escapeHtml(option) + '</span></label>').join("") + '</span>';
              });
              return '<p class="grammar-dialogue-line"><strong>SPEAKER ' + speaker + ':</strong> ' + inline + '</p>';
            }).join("") + '</section></div>'
          : '<div class="listening-questions" dir="ltr">' + questions.map((q,i) => ([11, 12].includes(Number(exercise.grade)) && exercise.section === "Listening" && ["Listening 1", "Listening 2"].includes(exercise.question_type) && !(Number(exercise.grade) === 12 && exercise.question_type === "Listening 1") && i === 4 ? '<div class="listening-part-two-title">' + (Number(exercise.grade) === 12 && exercise.question_type === "Listening 2" ? "Listen to Part 2 and choose the correct answer." : "Now listen to Part Two and for each item, choose the correct option.") + '</div>' : '') + '<section class="question-card"><h3>' + ([11, 12].includes(Number(exercise.grade)) && exercise.section === "Listening" && ["Listening 1", "Listening 2"].includes(exercise.question_type) && !(Number(exercise.grade) === 12 && exercise.question_type === "Listening 1") ? '' : (i+1) + '. ') + escapeHtml(normalizeGrade12QuestionText(q.text, exercise.grade, exercise.section, exercise.question_type)) + '</h3>' +
          (q.type === "short_answer"
            ? '<label class="short-answer-response">Your answer<textarea required rows="3" name="q' + i + '" autocomplete="off" placeholder="Write your answer here"></textarea></label>'
            : '<div class="answer-options">' + (q.options || []).map((option,j) => '<label class="answer-option"><input required type="radio" name="q' + i + '" value="' + j + '"><span>' + escapeHtml(option) + '</span></label>').join("") + '</div>') +
          '<div class="preview-question-feedback" data-student-feedback="' + i + '"></div></section>').join("") + '</div>')) +
        '<button class="teacher-submit" type="submit">Submit answers</button><div id="studentExerciseResult" role="status"></div></form>');
      const studentForm = document.getElementById("studentExerciseForm");
      if (isGrade12GrammarDialogue(exercise.grade, exercise.section, exercise.question_type) || isGrade12Reading1Student) {
        studentForm?.addEventListener("change", event => {
          const radio = event.target.closest('input[type="radio"][name^="q"]');
          if (!radio) return;
          studentForm.querySelectorAll('input[name="' + radio.name + '"]').forEach(input => {
            const chip = input.nextElementSibling;
            if (!chip) return;
            chip.style.background = input.checked ? "#dbeafe" : "#fff";
            chip.style.borderColor = input.checked ? "#2563eb" : "#8b95a5";
            chip.style.color = "#243044";
          });
        });
      }
      if (isGrade12ListeningAudio) {
        const audio = document.getElementById("studentListeningAudio");
        const counter = document.getElementById("studentListeningCount");
        let sessionStarted = false;
        let playbackBusy = false;
        let used = 0;
        const max = Math.max(1, Math.min(10, Number(exercise.max_listens || 2)));
        audio?.addEventListener("play", async () => {
          if (sessionStarted || playbackBusy) return;
          playbackBusy = true; audio.pause();
          try {
            const { data: listenResult, error: listenError } = await supabaseClient.functions.invoke("play-listening-audio", { body: { exercise_id: exerciseId } });
            if (listenError) throw listenError;
            if (listenResult?.error) throw new Error(listenResult.error);
            used = Number(listenResult?.listens_used || used);
            if (!listenResult?.allowed || !listenResult?.signed_url) { audio.pause(); audio.currentTime = 0; audio.controls = false; if (counter) counter.textContent = "You have used all " + max + " listening attempts."; return; }
            sessionStarted = true;
            audio.src = listenResult.signed_url;
            if (counter) counter.textContent = "Listening " + used + " of " + max + ". Remaining: " + Number(listenResult.remaining || 0) + ".";
            await audio.play();
          } catch (error) { audio.pause(); if (counter) counter.textContent = error.message || "Audio playback is unavailable. Please try again."; }
          finally { playbackBusy = false; }
        });
        audio?.addEventListener("ended", () => {
          sessionStarted = false;
          if (used >= max) { audio.controls = false; if (counter) counter.textContent = "You have used all " + max + " listening attempts."; }
          else if (counter) counter.textContent = "Listening completed. " + (max - used) + " attempt(s) remaining.";
        });
      }
      if (studentForm && Number(exercise.time_limit_minutes) > 0) {
        const timerBox = document.createElement("p");
        timerBox.className = "student-countdown-timer";
        timerBox.setAttribute("role", "timer");
        studentForm.prepend(timerBox);
        const endAt = Date.now() + Number(exercise.time_limit_minutes) * 60000;
        let timer;
        const updateTimer = () => {
          const remaining = endAt - Date.now();
          timerBox.textContent = remaining > 0
            ? "Time remaining: " + formatRemainingTime(remaining)
            : "Time is up. Please submit your answers.";
          if (remaining <= 0) window.clearInterval(timer);
        };
        updateTimer();
        timer = window.setInterval(updateTimer, 1000);
      }
      studentForm?.addEventListener("submit", async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const button = form.querySelector('button[type="submit"]');
      const resultBox = document.getElementById("studentExerciseResult");
      const answers = {};
      if (isWriting) {
        const response = form.querySelector('[name="writingResponse"]')?.value.trim() || "";
        const wordCount = response.split(/\s+/).filter(Boolean).length;
        const minimum = Number(questions[0]?.min_words || 100);
        if (!response || wordCount < minimum) {
          resultBox.textContent = "Please write at least " + minimum + " words. Your current response has " + wordCount + " words.";
          return;
        }
        answers.response = response;
      } else {
        for (let i=0; i<questions.length; i++) {
          if (questions[i]?.type === "short_answer") {
            const typed = form.querySelector('[name="q' + i + '"]')?.value.trim() || "";
            if (!typed) { resultBox.textContent = "Please answer every question before submitting."; return; }
            answers[String(i)] = typed;
          } else {
            const selected = form.querySelector('input[name="q' + i + '"]:checked');
            if (!selected) { resultBox.textContent = "Please answer every question before submitting."; return; }
            answers[String(i)] = Number(selected.value);
          }
        }
      }
      button.disabled = true; button.textContent = "Submitting...";
      try {
        const { data: result, error: submitError } = isWriting
          ? await supabaseClient.rpc("submit_writing_exercise", { p_exercise_id: exerciseId, p_answers: answers })
          : await supabaseClient.rpc("submit_exercise_answers", { p_exercise_id: exerciseId, p_answers: answers });
        if (submitError) throw submitError;
        if (isWriting) {
          form.querySelectorAll("input,textarea,button").forEach(input => { input.disabled = true; });
          resultBox.innerHTML = '<div class="question-card"><h3>Your answers have been submitted.</h3><p>Your result is awaiting teacher review.</p></div>';
        button.textContent = "Submitted";
          const retryTimestamp = result?.retry_available_at ? new Date(result.retry_available_at).getTime() : NaN;
          if (Number.isFinite(retryTimestamp)) {
            const retryCountdown = document.createElement("p");
            retryCountdown.className = "result-retry";
            resultBox.appendChild(retryCountdown);
            let retryTimer;
            const updateRetryCountdown = () => {
              const remaining = retryTimestamp - Date.now();
              retryCountdown.textContent = remaining > 0
                ? "You can try again in: " + formatRemainingTime(remaining)
                : "You can try this activity again now.";
              if (remaining <= 0) window.clearInterval(retryTimer);
            };
            updateRetryCountdown();
            if (retryTimestamp > Date.now()) retryTimer = window.setInterval(updateRetryCountdown, 1000);
          }
          return;
        }
        form.querySelectorAll("input, textarea, select").forEach(input => { input.disabled = true; });
        const feedback = result.feedback || [];
        feedback.forEach(item => {
          const q = questions[item.index];
          const box = form.querySelector('[data-student-feedback="' + item.index + '"]');
          if (!box || !q) return;
          const correctAnswerText = q.type === "short_answer" ? item.correct : (q.options?.[item.correct] || "Not available");
          if (isGrade12GrammarDialogue(exercise.grade, exercise.section, exercise.question_type)) {
            const selected = form.querySelector('input[name="q' + item.index + '"]:checked');
            const yourAnswer = selected ? (q.options?.[Number(selected.value)] || "Not available") : "No answer";
            box.innerHTML = '<div class="grammar-feedback-card"><div class="grammar-feedback-heading"><strong>(' + (Number(item.index) + 1) + ')</strong><span class="' + (item.is_correct ? 'grammar-feedback-status is-correct' : 'grammar-feedback-status is-incorrect') + '">' + (item.is_correct ? '✓ Correct' : '✗ Incorrect') + '</span></div><p>Your answer: <strong>' + escapeHtml(yourAnswer) + '</strong></p>' + (item.is_correct ? '' : '<p>Correct answer: <strong class="grammar-correct-answer">' + escapeHtml(correctAnswerText || "Not available") + '</strong></p>') + '</div>';
          } else {
            box.innerHTML = item.is_correct ? '<p class="preview-correct">✓ Correct answer</p>' : '<p class="preview-incorrect">✗ Incorrect. Correct answer: <strong>' + escapeHtml(correctAnswerText || "Not available") + '</strong></p>';
          }
        });
        const retryDate = new Date(result.retry_available_at);
        resultBox.innerHTML = '<div class="question-card"><h3>Your result: ' + result.score + ' / ' + result.total_questions + '</h3><p>Score: ' + result.percentage + '%</p><p>' +
          (Number(result.retry_delay_minutes) > 0 ? 'You can try again after ' + escapeHtml(formatRemainingTime(Number(result.retry_delay_minutes) * 60000)) + '.' : 'You can start another attempt now.') +
          '</p><p>Next attempt: ' + retryDate.toLocaleString() + '</p></div>';
        if (Number(exercise.grade) === 12 && ((exercise.section === "Grammar and Vocabulary" && ["Grammar", "Vocabulary"].includes(exercise.question_type)) || isGrade12Reading1(exercise.grade, exercise.section, exercise.question_type) || isGrade12Reading2(exercise.grade, exercise.section, exercise.question_type) || isGrade12Reading3(exercise.grade, exercise.section, exercise.question_type))) {
          const score = Number(result.score);
          const message = isGrade12Reading3(exercise.grade, exercise.section, exercise.question_type)
            ? (score === 10 ? "Excellent!" : score >= 8 ? "Very well done!" : score >= 6 ? "Good job!" : score >= 4 ? "Keep practising!" : "Try harder!")
            : isGrade12Reading2(exercise.grade, exercise.section, exercise.question_type)
            ? (score === 8 ? "Excellent!" : score === 7 ? "Very well done!" : score === 6 ? "Good job!" : score === 5 ? "Well tried!" : score >= 3 ? "Keep practising!" : "Try harder!")
            : isGrade12Reading1(exercise.grade, exercise.section, exercise.question_type)
              ? (score === 7 ? "Excellent!" : score === 6 ? "Well done!" : score === 5 ? "Good job!" : score === 4 ? "Do your best!" : "Try harder!")
              : (score === 5 ? "Excellent!" : score === 4 ? "Well done!" : score === 3 ? "Good job!" : score === 2 ? "Do your best!" : "Try harder!");
          const motivation = document.createElement("p");
          motivation.className = "result-motivation";
          motivation.textContent = message;
          resultBox.appendChild(motivation);
        }
        button.textContent = "Submitted";
        if (Number(result.retry_delay_minutes) > 0) {
          const countdown = document.createElement("p");
          countdown.id = "studentResultCountdown";
          countdown.textContent = "Time until next attempt: " + formatRemainingTime(retryDate.getTime() - Date.now());
          resultBox.appendChild(countdown);
          const timer = window.setInterval(() => {
            if (!document.body.contains(countdown)) { window.clearInterval(timer); return; }
            const remaining = retryDate.getTime() - Date.now();
            countdown.textContent = remaining > 0 ? "Time until next attempt: " + formatRemainingTime(remaining) : "You can try this exercise again now.";
            if (remaining <= 0) window.clearInterval(timer);
          }, 1000);
        }
      } catch (submitError) {
        console.error("Exercise submission failed:", submitError);
        resultBox.textContent = submitError.message || "Your answers could not be submitted. Please try again.";
        button.disabled = false; button.textContent = "Submit answers";
      }
      });
    };

    if(previous){
      const status=String(previous.grading_status||"").toLowerCase(),pending=!["graded","marked","completed","not_required"].includes(status);
      const scoreText=pending?"Your result is awaiting teacher review.":previous.score!==null&&previous.score!==undefined
        ?"Your grade: "+previous.score+" / "+(previous.max_score??previous.total_questions??"—"):"Your answers have been submitted.";
      let reviewQuestions=exercise.content||[];
      if(typeof reviewQuestions==="string"){try{reviewQuestions=JSON.parse(reviewQuestions);}catch(_){reviewQuestions=[];}}
      const answerText=previous.answers?.response||"";
      const answersMarkup=answerText?'<div class="result-answer"><strong>Your answer</strong><p>'+escapeHtml(answerText)+'</p></div>':
        (Array.isArray(reviewQuestions)?reviewQuestions.map((q,i)=>{
          const selected=previous.answers?.[String(i)],fb=Array.isArray(previous.feedback)?previous.feedback.find(x=>Number(x.index)===i):null;
          const selectedText=q.type === "short_answer" ? (selected ?? "No answer") : (Number.isInteger(Number(selected)) ? q.options?.[Number(selected)] : (selected ?? "No answer"));
          const correctText=fb ? (q.type === "short_answer" ? fb.correct : (Number.isInteger(Number(fb.correct)) ? q.options?.[Number(fb.correct)] : null)) : null;
          return '<div class="result-answer"><strong>Q'+(i+1)+'. '+escapeHtml(q.prompt||q.text||"")+'</strong><p>Your answer: '+escapeHtml(selectedText??"No answer")+'</p>'+
            (correctText!==null?'<p>Correct answer: '+escapeHtml(correctText)+'</p><p>'+(fb.is_correct?'✓ Correct':'✗ Incorrect')+'</p>':'')+'</div>';
        }).join(""):'<p>Answer details are not available.</p>');
      const corrections=Array.isArray(previous.correction_items)&&previous.correction_items.length?'<ul class="result-comment-list">'+previous.correction_items.map(item=>'<li>'+escapeHtml(item)+'</li>').join("")+'</ul>':'';
      const feedback=previous.teacher_feedback||corrections?'<div class="result-feedback"><strong>Teacher comments</strong>'+corrections+(previous.teacher_feedback?'<p>'+escapeHtml(previous.teacher_feedback)+'</p>':'')+'</div>':'';
      const motivation=previous.motivational_message?'<div class="result-motivation"><strong>A message for you</strong><p>'+escapeHtml(previous.motivational_message)+'</p></div>':'';
      const review='<div class="question-card"><h3>'+escapeHtml(scoreText)+'</h3><p>Submitted: '+escapeHtml(previous.submitted_at?new Date(previous.submitted_at).toLocaleString():"—")+'</p>'+answersMarkup+motivation+feedback+'</div>';
      const timing=retryLocked?'<p>You can try this activity again in:</p><h2 id="retryCountdown">'+formatRemainingTime(retryAt.getTime()-Date.now())+'</h2><p>Next attempt available: '+retryAt.toLocaleString()+'</p>'
        :'<p class="exercise-reopen-ready">You can start another attempt now.</p><button type="button" class="teacher-submit" id="startExerciseButton">Start another attempt</button>';
      setView('<button class="back-link" data-action="types">← Back to activities</button><p class="eyebrow">ENGLISH CHECK · ACTIVITY REVIEW</p><h2 class="view-title">'+escapeHtml(exercise.title)+'</h2>'+review+'<div class="question-card">'+timing+'</div>');
      if(retryLocked){const countdown=document.getElementById("retryCountdown");const timer=window.setInterval(()=>{if(!countdown||!document.body.contains(countdown)){window.clearInterval(timer);return;}
        const remaining=retryAt.getTime()-Date.now();countdown.textContent=formatRemainingTime(remaining);if(remaining<=0){window.clearInterval(timer);showExercise(exerciseId);}},1000);}
      else document.getElementById("startExerciseButton")?.addEventListener("click",startExercise);
      return;
    }
    setView('<button class="back-link" data-action="types">← Back to Listening</button><p class="eyebrow">ENGLISH CHECK · EXERCISE</p><h2 class="view-title">' + escapeHtml(exercise.title) + '</h2><p class="view-description">' + escapeHtml(exercise.instructions || "Read the instructions before you begin.") + '</p><div class="question-card"><p>Number of questions: <strong>' + questions.length + '</strong></p><p>Time limit: <strong>' + (exercise.time_limit_minutes ? exercise.time_limit_minutes + " minutes" : "No time limit") + '</strong></p><button type="button" class="teacher-submit" id="startExerciseButton">Start Exercise</button></div>');
    document.getElementById("startExerciseButton")?.addEventListener("click", startExercise);
  };

  document.getElementById("teacherLoginButton")?.addEventListener("click", openTeacherArea);
  document.getElementById("studentLoginButton")?.addEventListener("click", handleStudentHeaderClick);
  setStudentHeader();
  restoreSignedInUser();

  main.addEventListener("click", (event) => {
    const gradeChoice = event.target.closest("[data-preview-grade]");
    if (gradeChoice) { showTeacherPreviewHome(gradeChoice.dataset.previewGrade); return; }
    const previewSection = event.target.closest("[data-preview-section]");
    if (previewSection) { showTeacherPreviewTypes(previewSection.dataset.previewSection); return; }
    const previewExercise = event.target.closest("[data-preview-exercise]");
    if (previewExercise) { showTeacherPreviewExercise(previewExercise.dataset.previewExercise); return; }
    const card = event.target.closest("[data-section]");
    if (card) {
      event.preventDefault();
      if (!currentStudentProfile && !teacherSessionActive) { showStudentLogin("Please log in with your student code to continue."); return; }
      if (currentStudentProfile?.must_change_password) { showStudentPasswordChange(); return; }
      if (card.dataset.section === "My Results") showStudentResults();
      else if (card.dataset.section === "Listening") showListeningTypes();
      else if (card.dataset.section === "Reading") showReadingTypes();
      else if (card.dataset.section === "Exams Models") showModelExamTypes();
      else showSectionExercises(card.dataset.section);
      return;
    }
    const action = event.target.closest("[data-action]");
    if (action) {
      if (action.dataset.action === "home") showHome();
      if (action.dataset.action === "teacher-panel") showTeacherPanel(TEACHER_EMAIL);
      if (action.dataset.action === "all-exercises-current" && allExercisesCurrentGrade !== null && allExercisesCurrentSection) restoreAllExercisesView();
      if (action.dataset.action === "deleted-items-current" && deletedCurrentGrade !== null && deletedCurrentSection) restoreDeletedItemsView();
      if (action.dataset.action === "preview-grades") showTeacherPreviewGrades();
      if (action.dataset.action === "preview-home") showTeacherPreviewHome(previewGrade);
      if (action.dataset.action === "preview-section") showTeacherPreviewExercises(action.dataset.previewSection);
      if (action.dataset.action === "types") showListeningTypes();
      if (action.dataset.action === "reading-types") showReadingTypes();
      if (action.dataset.action === "model-types") showModelExamTypes();
      if (action.dataset.action === "exercises") showExercises(action.dataset.type);
      return;
    }
    const exercise = event.target.closest("[data-exercise-id]");
    if (exercise) { showExercise(exercise.dataset.exerciseId); return; }
    const readingType = event.target.closest("[data-section-type]");
    if (readingType) { showExercises(readingType.dataset.sectionType, readingType.dataset.parentSection); return; }
    const type = event.target.closest("[data-type]:not([data-action])");
    if (type) showExercises(type.dataset.type, type.dataset.parentSection || "Listening");
  });
});
    const grade=allExercisesCurrentGrade,section=allExercisesCurrentSection,type=allExercisesCurrentType;
    enterPracticeZonePage(TEACHER_EMAIL);
    await renderAllExercisesGrades();
    if(grade!==null)renderAllExercisesSections(grade);
    if(grade!==null&&section)renderAllExercisesTypes(grade,section);
    if(grade!==null&&section&&type)renderAllExercisesActivities(grade,section,type);
  };

  const loadTeacherExercisesOriginal = loadTeacherExercises;

  let previewGrade = null;


  let previewSection = null, previewType = null;
  const showTeacherPreviewGrades = async () => {
    const { data } = await supabaseClient.auth.getSession();
    if (data.session?.user?.email?.toLowerCase() !== TEACHER_EMAIL) { window.alert("Teacher access is required."); showTeacherLogin(); return; }
    setView('<button class="back-link" data-action="teacher-panel">← Back to Teacher Panel</button><div class="teacher-panel"><p class="eyebrow">ENGLISH CHECK · TEACHER PREVIEW</p><h2 class="view-title">Preview as Student</h2><p class="view-description">Choose a grade. Drafts are visible only in this teacher preview.</p><nav id="previewBreadcrumb" class="teacher-breadcrumb" aria-label="Navigation path"></nav><div class="all-exercises-grid">'+[1,2,3,4,5,6,7,8,9,10,11,12].map(g=>'<button type="button" class="type-card all-exercises-large-card" data-preview-grade="'+g+'"><span class="type-number">'+g+'</span><span><strong>Grade '+g+'</strong></span></button>').join("")+'</div></div>');
    renderTeacherBreadcrumb("previewBreadcrumb",[{label:"Preview as a Student"},{label:"Choose a grade"}]);
  };
  const showTeacherPreviewHome = grade => {
    previewGrade=Number(grade); previewSection=null; previewType=null;
    setView('<div class="preview-notice"><strong>Teacher preview</strong> · Grade '+previewGrade+' · No student results saved</div><nav id="previewBreadcrumb" class="teacher-breadcrumb" aria-label="Navigation path"></nav><h2 class="view-title">Grade '+previewGrade+' · Choose a subject</h2><div class="all-exercises-grid">'+teacherSections.map(section=>'<button type="button" class="type-card all-exercises-large-card" data-preview-section="'+escapeHtml(section)+'"><span class="type-number">›</span><span><strong>'+escapeHtml(section)+'</strong></span></button>').join("")+'</div>');
    renderTeacherBreadcrumb("previewBreadcrumb",[{label:"Preview as a Student",action:showTeacherPreviewGrades},{label:"Grade "+previewGrade}]);
  };
  const showTeacherPreviewTypes = async section => {
    previewSection=section; previewType=null;
    setView('<div class="preview-notice"><strong>Teacher preview</strong> · Grade '+previewGrade+'</div><nav id="previewBreadcrumb" class="teacher-breadcrumb" aria-label="Navigation path"></nav><h2 class="view-title">'+escapeHtml(section)+' · Choose a type</h2><div id="previewExerciseList">Loading types...</div>');
    const list=document.getElementById("previewExerciseList");
    const {data,error}=await supabaseClient.from("exercises").select("question_type").eq("grade",previewGrade).eq("section",section).eq("is_deleted",false);
    if(!list)return;
    renderTeacherBreadcrumb("previewBreadcrumb",[{label:"Preview as a Student",action:showTeacherPreviewGrades},{label:"Grade "+previewGrade,action:()=>showTeacherPreviewHome(previewGrade)},{label:section}]);
    if(error){list.textContent="Unable to load activity types.";return;}
    const types=[...new Set((data||[]).map(x=>x.question_type||section))].sort();
    list.innerHTML=types.length?'<div class="all-exercises-grid">'+types.map(type=>'<button class="type-card all-exercises-large-card" data-preview-type="'+escapeHtml(type)+'"><span class="type-number">›</span><span><strong>'+escapeHtml(type)+'</strong></span></button>').join("")+'</div>':'<p class="editor-empty">No activity types are available.</p>';
    list.querySelectorAll("[data-preview-type]").forEach(b=>b.addEventListener("click",()=>showTeacherPreviewExercises(section,b.dataset.previewType)));
  };
  const showTeacherPreviewExercises = async (section,type) => {
    previewSection=section; previewType=type;
    setView('<div class="preview-notice"><strong>Teacher preview</strong> · Grade '+previewGrade+'</div><nav id="previewBreadcrumb" class="teacher-breadcrumb" aria-label="Navigation path"></nav><h2 class="view-title">'+escapeHtml(type)+'</h2><div id="previewExerciseList">Loading activities...</div>');
    const list=document.getElementById("previewExerciseList");
    const {data,error}=await supabaseClient.from("exercises").select("id,grade,section,question_type,exercise_number,title,is_published").eq("grade",previewGrade).eq("section",section).eq("question_type",type).eq("is_deleted",false).order("exercise_number",{ascending:true});
    if(!list)return;
    renderTeacherBreadcrumb("previewBreadcrumb",[{label:"Preview as a Student",action:showTeacherPreviewGrades},{label:"Grade "+previewGrade,action:()=>showTeacherPreviewHome(previewGrade)},{label:section,action:()=>showTeacherPreviewTypes(section)},{label:type}]);
    if(error){list.textContent="Unable to load exercises. Please try again.";return;}
    if(!data?.length){list.innerHTML='<p class="editor-empty">No exercises have been added in this type yet.</p>';return;}
    list.innerHTML='<div class="all-exercises-activity-list">'+data.map(ex=>'<article class="teacher-exercise-row all-exercises-activity"><strong>'+escapeHtml(ex.title||("Exercise "+ex.exercise_number))+'</strong><small>'+(ex.is_published?"Published":"Draft · Preview only")+'</small><button type="button" class="edit-exercise-button" data-preview-exercise="'+ex.id+'">Preview activity</button></article>').join("")+'</div>';
  };

  const showTeacherPreviewExercise = async (id) => {
    const { data: ex, error } = await supabaseClient.from("exercises").select("id,grade,section,question_type,title,instructions,content,audio_file_path,max_listens").eq("id", id).single();
    if (error || !ex) { window.alert("Could not load this exercise."); return; }
    let questions = ex.content;
    if (typeof questions === "string") { try { questions = JSON.parse(questions); } catch (_) { questions = []; } }
    if (!Array.isArray(questions) || !questions.length) { window.alert("This exercise has no readable questions."); return; }
    const { data: keyRow, error: keyError } = await supabaseClient.from("exercise_answer_keys").select("answer_key").eq("exercise_id", id).maybeSingle();
    if (keyError) { window.alert("Could not load the answer key."); return; }
    const key = keyRow?.answer_key || {};
    let previewAudioMarkup="";
    if(Number(ex.grade)===12 && ex.section==="Listening" && ["Listening 1","Listening 2"].includes(ex.question_type)){
      if(ex.audio_file_path){
        const {data:signedAudio,error:audioError}=await supabaseClient.storage.from("listening-audio").createSignedUrl(ex.audio_file_path,90);
        previewAudioMarkup=audioError||!signedAudio?.signedUrl
          ? '<section class="question-card student-audio-player"><h3>Listening audio</h3><p class="editor-error">The audio file is attached, but a playable link could not be created. Check the storage file and permissions.</p></section>'
          : '<section class="question-card student-audio-player"><h3>Listening audio · Teacher preview</h3><audio controls preload="metadata" src="'+escapeHtml(signedAudio.signedUrl)+'"></audio><p>Preview playback does not use a student listening attempt.</p></section>';
      } else {
        previewAudioMarkup='<section class="question-card student-audio-player"><h3>Listening audio</h3><p class="editor-error">No audio file is attached to this activity.</p></section>';
      }
    }
    const isGrade12VocabularyPassage = Number(ex.grade) === 12 && String(ex.section || "").trim().toLowerCase() === "grammar and vocabulary" && String(ex.question_type || "").trim().toLowerCase() === "vocabulary" && typeof questions[0]?.passage_text === "string";
    const isGrade12Reading1Preview = isGrade12Reading1(ex.grade, ex.section, ex.question_type) && questions.length === 7;
    const isGrade12Reading2Preview = isGrade12Reading2(ex.grade, ex.section, ex.question_type) && questions.length === 8 && typeof questions[0]?.passage_text === "string";
    const isGrade12Reading3Preview = isGrade12Reading3(ex.grade, ex.section, ex.question_type) && questions.length === 10 && typeof questions[0]?.passage_text === "string";
    const isGrammarDialogue = Number(ex.grade) === 12 && String(ex.section || "").trim().toLowerCase() === "grammar and vocabulary" && String(ex.question_type || "").trim().toLowerCase() === "grammar" && Array.isArray(questions[0]?.dialogue_turns) && questions[0].dialogue_turns.length === 7;
    const grammarDialogueMarkup = isGrammarDialogue
      ? '<div class="listening-questions grammar-dialogue-student" dir="ltr"><section class="question-card"><h3>Complete the dialogue</h3>' +
        (Array.isArray(questions[0]?.dialogue_turns) ? questions[0].dialogue_turns : []).map((turn, turnIndex) => {
          const speaker = ["A","B","A","B","A","B","A"][turnIndex];
          const dialogueText = String(turn).replace(/^\s*SPEAKER\s+[AB]\s*:\s*/i, "");
          const inline = escapeHtml(dialogueText).replace(/\{([1-5])\}/g, (_, number) => {
            const itemIndex = Number(number) - 1, item = questions[itemIndex] || {};
            return '<span class="grammar-item-number">(' + number + ')</span> <span class="grammar-inline-choices" role="group" aria-label="Item ' + number + '">' +
              (item.options || []).slice(0,2).map((option, optionIndex) => '<label class="grammar-inline-choice" style="display:inline-flex;vertical-align:middle;margin:0 3px;cursor:pointer"><input required type="radio" name="q' + itemIndex + '" value="' + optionIndex + '" style="position:absolute;opacity:0;width:1px;height:1px"><span style="display:inline-block;border:1px solid #8b95a5;border-radius:6px;padding:3px 9px;background:#fff;color:#243044">' + escapeHtml(option) + '</span></label>').join("") +
              '</span>';
          });
          return '<p class="grammar-dialogue-line"><strong>SPEAKER ' + speaker + ':</strong> ' + inline + '</p>';
        }).join("") +
        '</section>' + questions.map((q,i) => '<div class="preview-question-feedback" data-preview-feedback="' + i + '" aria-live="polite"></div>').join("") + '</div>'
      : "";
    const vocabularyPassageMarkup = isGrade12VocabularyPassage
      ? '<div class="vocabulary-activity" dir="ltr"><section class="vocabulary-passage-box"><p>' + escapeHtml(questions[0].passage_text).replace(/\{([1-5])\}/g, '($1) ____') + '</p></section><div class="vocabulary-choice-list">' +
        questions.map((q,i) => '<div class="vocabulary-choice-row"><strong class="vocabulary-item-number">(' + (i+1) + ')</strong><div class="vocabulary-choice-options">' +
          (q.options || []).slice(0,3).map((option,j) => '<label class="vocabulary-choice"><input required type="radio" name="q' + i + '" value="' + j + '"><span>' + escapeHtml(option) + '</span></label>').join("") +
          '</div><div class="preview-question-feedback" data-preview-feedback="' + i + '" aria-live="polite"></div></div>').join("") + '</div></div>'
      : "";
    const reading1PreviewMarkup = isGrade12Reading1Preview ? '<div class="reading1-activity" dir="ltr">' + questions.map((q,i) => '<section class="reading1-item"><div class="reading1-passage-box">' + escapeHtml(q.passage_text || "") + '</div><div class="reading1-statement-row"><strong>Statement:</strong><span class="reading1-statement">' + escapeHtml(q.text || "") + '</span><div class="reading1-answer-options">' + ["True","False"].map((option,j) => '<label class="reading1-answer-choice"><input required type="radio" name="q' + i + '" value="' + j + '"><span>' + option + '</span></label>').join("") + '</div></div><div class="preview-question-feedback" data-preview-feedback="' + i + '" aria-live="polite"></div></section>').join("") + '</div>' : "";
    const reading3PreviewMarkup = isGrade12Reading3Preview ? '<div class="reading3-activity" dir="ltr"><section class="reading3-passage-box"><h3>Read the following text</h3><div>' + escapeHtml(questions[0].passage_text || "") + '</div></section><section class="reading3-question-group"><h3>Answer the following questions</h3>' + questions.slice(0,6).map((q,i) => '<section class="question-card reading3-question"><label for="q' + i + '">(' + (i+1) + ') ' + escapeHtml(q.text || "") + '</label><textarea id="q' + i + '" name="q' + i + '" rows="2" required placeholder="Write a short answer"></textarea><div class="preview-question-feedback" data-preview-feedback="' + i + '" aria-live="polite"></div></section>').join("") + '</section><section class="reading3-question-group"><h3>Choose the correct answer</h3>' + questions.slice(6).map((q,j) => { const i=j+6; return '<section class="question-card reading3-question"><h3>(' + (i+1) + ') ' + escapeHtml(q.text || "") + '</h3><div class="answer-options">' + (q.options || []).slice(0,3).map((option,k) => '<label class="answer-option"><input required type="radio" name="q' + i + '" value="' + k + '"><span>' + escapeHtml(option) + '</span></label>').join("") + '</div><div class="preview-question-feedback" data-preview-feedback="' + i + '" aria-live="polite"></div></section>'; }).join("") + '</section></div>' : "";
    const reading2PreviewMarkup = isGrade12Reading2Preview ? '<div class="reading2-activity" dir="ltr"><section class="reading2-passage-box"><h3>Read the following text</h3><div>' + escapeHtml(questions[0].passage_text || "") + '</div></section><div class="reading2-question-list">' + questions.map((q,i) => '<section class="question-card"><h3>(' + (i+1) + ') ' + escapeHtml(q.text || "") + '</h3><div class="answer-options">' + (q.options || []).slice(0,3).map((option,j) => '<label class="answer-option"><input required type="radio" name="q' + i + '" value="' + j + '"><span>' + escapeHtml(option) + '</span></label>').join("") + '</div><div class="preview-question-feedback" data-preview-feedback="' + i + '" aria-live="polite"></div></section>').join("") + '</div></div>' : "";
    const isGrade12WritingPreview = Number(ex.grade) === 12 && ex.section === "Writing" && ["Evaluative Writing", "Narrative Writing"].includes(ex.question_type) && questions[0]?.type === "writing";
    const writingPreviewMarkup = isGrade12WritingPreview
      ? '<div class="writing-preview-stack"><section class="question-card writing-instructions-box writing-prompt-box"><h3>' + escapeHtml(ex.question_type) + '</h3><p>' + escapeHtml(questions[0].prompt || "") + '</p><p><strong>Minimum:</strong> ' + Number(questions[0].min_words || 100) + ' words</p></section>' +
        ((Array.isArray(questions[0].guiding_questions) && questions[0].guiding_questions.length) ? '<section class="question-card writing-ideas-box"><h3>Here\'s some ideas to help you</h3><ul>' + questions[0].guiding_questions.map(item => '<li>' + escapeHtml(item) + '</li>').join("") + '</ul></section>' : '') +
        '<section class="question-card writing-answer-box"><h3>Write Your Answer Here</h3><textarea class="writing-answer-area" name="writingPreviewResponse" rows="24" aria-label="Write your answer here" placeholder="Write your answer here"></textarea></section>' +
        '</div>'
      : "";
    const standardPreviewQuestions = isGrade12WritingPreview ? writingPreviewMarkup : isGrade12Reading1Preview ? reading1PreviewMarkup : isGrade12Reading2Preview ? reading2PreviewMarkup : isGrade12Reading3Preview ? reading3PreviewMarkup : isGrade12VocabularyPassage ? vocabularyPassageMarkup : '<div class="listening-questions">' +
      questions.map((q,i) => ([11, 12].includes(Number(ex.grade)) && ex.section === "Listening" && ["Listening 1", "Listening 2"].includes(ex.question_type) && !(Number(ex.grade) === 12 && ex.question_type === "Listening 1") && i === 4 ? '<div class="listening-part-two-title">' + (Number(ex.grade) === 12 && ex.question_type === "Listening 2" ? "Listen to Part 2 and choose the correct answer." : "Now listen to Part Two and for each item, choose the correct option.") + '</div>' : '') + '<section class="question-card"><h3>' + ([11, 12].includes(Number(ex.grade)) && ex.section === "Listening" && ["Listening 1", "Listening 2"].includes(ex.question_type) && !(Number(ex.grade) === 12 && ex.question_type === "Listening 1") ? '' : (i+1) + '. ') + escapeHtml(normalizeGrade12QuestionText(q.text, ex.grade, ex.section, ex.question_type)) + '</h3>' + (q.type === "short_answer" ? '<label class="short-answer-response">Your answer<textarea required rows="3" name="q' + i + '" autocomplete="off" placeholder="Write your answer here"></textarea></label>' : '<div class="answer-options">' + (q.options || []).map((opt,j) => '<label class="answer-option"><input required type="radio" name="q' + i + '" value="' + j + '"><span>' + escapeHtml(opt) + '</span></label>').join("") + '</div>') + '<div class="preview-question-feedback" data-preview-feedback="' + i + '" aria-live="polite"></div></section>').join("") +
      '</div>';
    setView('<div class="preview-notice"><strong>Teacher preview</strong> · Answers are checked here only; nothing is saved.</div><nav id="previewBreadcrumb" class="teacher-breadcrumb" aria-label="Navigation path"></nav><button class="back-link" data-action="' + (allExercisesReturnToList ? "all-exercises-current" : "preview-section") + '" data-preview-section="' + escapeHtml(ex.section) + '">← Back to exercises</button><h2 class="view-title">' + escapeHtml(ex.title || "Exercise") + '</h2><p class="view-description">' + escapeHtml(ex.instructions || "Choose the correct answer.") + '</p>' + previewAudioMarkup + '<form id="teacherPreviewForm">' +
      (isGrammarDialogue ? grammarDialogueMarkup : standardPreviewQuestions) +
      (isGrade12WritingPreview ? '' : '<button class="teacher-submit" type="submit">Check my answers</button>') + '<div id="previewResult"></div></form>');
    if (isGrammarDialogue) {
      const previewForm = document.getElementById("teacherPreviewForm");
      previewForm?.addEventListener("change", event => {
        const radio = event.target.closest('input[type="radio"][name^="q"]');
        if (!radio) return;
        previewForm.querySelectorAll('input[name="' + radio.name + '"]').forEach(input => {
          const chip = input.nextElementSibling;
          if (!chip) return;
          chip.style.background = input.checked ? "#dbeafe" : "#fff";
          chip.style.borderColor = input.checked ? "#2563eb" : "#8b95a5";
        });
      });
    }
    renderTeacherBreadcrumb("previewBreadcrumb",[{label:"Preview as a Student",action:showTeacherPreviewGrades},{label:"Grade "+ex.grade,action:()=>showTeacherPreviewHome(ex.grade)},{label:ex.section,action:()=>showTeacherPreviewTypes(ex.section)},{label:ex.question_type,action:()=>showTeacherPreviewExercises(ex.section,ex.question_type)},{label:ex.title||"Exercise"}]);
    document.getElementById("teacherPreviewForm")?.addEventListener("submit", (event) => {
      event.preventDefault(); const form = event.currentTarget; let score = 0;
      questions.forEach((q,i) => { const feedback = form.querySelector('[data-preview-feedback="' + i + '"]'); let ok = false; let correctText = ""; if (q.type === "short_answer") { const typed = form.querySelector('[name="q' + i + '"]')?.value.trim() || ""; const accepted = Array.isArray(key[String(i)]) ? key[String(i)].map(String) : [String(key[String(i)] || "")]; correctText = accepted.join(" / "); const normalize = value => value.toLowerCase().replace(/\s+/g, " ").replace(/^(the |it was )/i, ""); ok = accepted.some(value => normalize(typed) === normalize(value)); } else { const chosen = form.querySelector('input[name="q' + i + '"]:checked'); const correct = Number(key[String(i)]); ok = Boolean(chosen && Number(chosen.value) === correct); correctText = q.options?.[correct] || "Not set"; } if (ok) score++; if (feedback) { if (isGrammarDialogue) {
          const chosen = form.querySelector('input[name="q' + i + '"]:checked');
          const yourAnswer = chosen ? (q.options?.[Number(chosen.value)] || "Not available") : "No answer";
          feedback.innerHTML = '<div class="grammar-feedback-card"><div class="grammar-feedback-heading"><strong>(' + (i + 1) + ')</strong><span class="' + (ok ? 'grammar-feedback-status is-correct' : 'grammar-feedback-status is-incorrect') + '">' + (ok ? '✓ Correct' : '✗ Incorrect') + '</span></div><p>Your answer: <strong>' + escapeHtml(yourAnswer) + '</strong></p>' + (ok ? '' : '<p>Correct answer: <strong class="grammar-correct-answer">' + escapeHtml(correctText) + '</strong></p>') + '</div>';
        } else {
          feedback.innerHTML = ok ? '<p class="preview-correct">✓ Correct answer</p>' : '<p class="preview-incorrect">✗ Incorrect. Correct answer: <strong>' + escapeHtml(correctText) + '</strong></p>';
        } } });
      const previewResult = document.getElementById("previewResult");
      const previewMessage = isGrade12Reading3Preview ? (score === 10 ? "Excellent!" : score >= 8 ? "Very well done!" : score >= 6 ? "Good job!" : score >= 4 ? "Keep practising!" : "Try harder!") : isGrade12Reading2Preview ? (score === 8 ? "Excellent!" : score === 7 ? "Very well done!" : score === 6 ? "Good job!" : score === 5 ? "Well tried!" : score >= 3 ? "Keep practising!" : "Try harder!") : score === 5 ? "Excellent!" : score === 4 ? "Well done!" : score === 3 ? "Good job!" : score === 2 ? "Do your best!" : "Try harder!";
      previewResult.innerHTML = '<h3>Your score: ' + score + ' / ' + questions.length + '</h3><p class="result-motivation">' + previewMessage + '</p>';
    });
  };

  const showStudentImport = () => {
    const panel = document.getElementById("studentImportPanel");
    if (panel) panel.hidden = !panel.hidden;
  };

  const setupStudentImport = () => {
    const fileInput = document.getElementById("studentExcelFile");
    const preview = document.getElementById("studentImportPreview");
    const importButton = document.getElementById("importStudentsButton");
    const message = document.getElementById("studentImportMessage");
    let rows = [];
    fileInput?.addEventListener("change", async () => {
      rows = [];
      importButton.disabled = true;
      message.textContent = "";
      preview.innerHTML = "";
      const file = fileInput.files?.[0];
      if (!file) return;
      try {
        const workbook = XLSX.read(await file.arrayBuffer(), { type: "array" });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const rawRows = XLSX.utils.sheet_to_json(sheet, { defval: "" });
        if (!rawRows.length) throw new Error("The selected Excel sheet is empty.");
        const headerMap = Object.keys(rawRows[0]).reduce((map, key) => {
          map[key.trim().toLowerCase()] = key;
          return map;
        }, {});
        const required = ["student name", "grade", "semester"];
        const missing = required.filter(key => !headerMap[key]);
        if (missing.length) throw new Error("Missing required columns: " + missing.join(", "));
        rows = rawRows.map((row, index) => ({
          name: String(row[headerMap["student name"]] || "").trim(),
          grade: Number(row[headerMap["grade"]]),
          semester: Number(row[headerMap["semester"]]),
          phone: headerMap["student phone"] ? String(row[headerMap["student phone"]] || "").trim() : ""
        })).filter(row => row.name || row.grade || row.semester);
        const invalid = rows.filter(row => !row.name || !Number.isInteger(row.grade) || row.grade < 1 || row.grade > 12 || ![1,2].includes(row.semester));
        if (invalid.length) throw new Error(invalid.length + " row(s) have missing or invalid name, grade or semester. Correct the Excel file and upload it again.");
        if (!rows.length || rows.length > 200) throw new Error("The file must contain between 1 and 200 student rows.");
        preview.innerHTML = "<p><strong>" + rows.length + " student row(s) ready.</strong> Grade and semester will be detected from each row. Phone is optional.</p><p>Possible duplicates will be reported before any duplicate account is kept.</p>";
        importButton.disabled = false;
      } catch (error) {
        preview.textContent = error.message || "Could not read this Excel file.";
        rows = [];
      }
    });
    importButton?.addEventListener("click", async () => {
      if (!rows.length) return;
      importButton.disabled = true;
      importButton.textContent = "Importing...";
      message.textContent = "Creating student accounts. Please keep this page open.";
      try {
        const { data, error } = await supabaseClient.functions.invoke("import-students", { body: { students: rows } });
        if (error) throw error;
        if (data?.error) throw new Error(data.error);
        const created = data.created || [];
        const duplicates = data.duplicates || [];
        const failed = data.failed || [];
        created.forEach((student) => temporaryStudentPasswords.set(student.code, student.password));
        if (created.length && !document.getElementById("teacherStudentPanel")?.hidden) await loadTeacherStudents();
        const report = [
          ...created.map(x => ({ Status: "Created", "Student Name": x.name, Grade: x.grade, Semester: x.semester, "Student Code": x.code, "Temporary Password": x.password, "Student Phone": x.phone || "" })),
          ...duplicates.map(x => ({ Status: "Duplicate", "Student Name": x.name, Grade: x.grade, Semester: x.semester, Reason: x.reason })),
          ...failed.map(x => ({ Status: "Invalid / Failed", "Student Name": x.name, Reason: x.reason }))
        ];
        if (report.length) {
          const wb = XLSX.utils.book_new();
          XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(report), "Import report");
          XLSX.writeFile(wb, "English-Check-Student-Import.xlsx");
        }
        message.textContent = "Finished: " + created.length + " account(s) created, " + duplicates.length + " duplicate(s), " + failed.length + " failed row(s). The Excel report has been downloaded.";
        preview.innerHTML = "<p>Default passwords are now visible in the Student List for this page session and are also included in the downloaded report. Keep them secure; after a refresh, use Reset if a password is no longer available.</p>";
        rows = [];
        fileInput.value = "";
      } catch (error) {
        console.error("Student import failed:", error);
        message.textContent = "Import could not be completed. " + (error.message || "Please check your connection and try again.");
      } finally {
        importButton.disabled = false;
        importButton.textContent = "Import students";
      }
    });
  };


  const setupManualStudentEntry = () => {
    const form = document.getElementById("manualStudentForm");
    const namesInput = document.getElementById("manualStudentNames");
    const phonesInput = document.getElementById("manualStudentPhones");
    const message = document.getElementById("manualStudentMessage");
    const preview = document.getElementById("manualStudentPreview");
    const submitButton = document.getElementById("addManualStudentsButton");
    if (!form || !namesInput || !phonesInput || !message || !preview || !submitButton) return;

    namesInput.addEventListener("input", () => {
      const names = namesInput.value.split(/\r?\n/).map(name => name.trim()).filter(Boolean);
      preview.textContent = names.length + " student name(s) entered.";
    });

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const names = namesInput.value.split(/\r?\n/).map(name => name.trim()).filter(Boolean);
      const phoneLines = phonesInput.value.split(/\r?\n/).map(phone => phone.trim());
      const hasAnyPhone = phoneLines.some(Boolean);
      const grade = Number(form.elements.grade.value);
      const semester = Number(form.elements.semester.value);
      if (!names.length) { message.textContent = "Enter at least one student name."; return; }
      if (names.length > 200) { message.textContent = "You can add up to 200 students at a time."; return; }
      if (hasAnyPhone && phoneLines.length !== names.length) {
        message.textContent = "Enter one phone-number line for each student, in the same order as the names. Leave a line blank when needed.";
        return;
      }
      const students = names.map((name, index) => ({ name, grade, semester, phone: hasAnyPhone ? (phoneLines[index] || "") : "" }));
      submitButton.disabled = true;
      submitButton.textContent = "Adding students...";
      message.textContent = "Creating student accounts. Please keep this page open.";
      try {
        const { data, error } = await supabaseClient.functions.invoke("import-students", { body: { students } });
        if (error) throw error;
        if (data?.error) throw new Error(data.error);
        const created = data.created || [];
        const duplicates = data.duplicates || [];
        const failed = data.failed || [];
        created.forEach((student) => temporaryStudentPasswords.set(student.code, student.password));
        if (created.length && !document.getElementById("teacherStudentPanel")?.hidden) await loadTeacherStudents();
        const report = [
          ...created.map(x => ({ Status: "Created", "Student Name": x.name, Grade: x.grade, Semester: x.semester, "Student Code": x.code, "Temporary Password": x.password, "Student Phone": x.phone || "" })),
          ...duplicates.map(x => ({ Status: "Duplicate", "Student Name": x.name, Grade: x.grade, Semester: x.semester, Reason: x.reason })),
          ...failed.map(x => ({ Status: "Invalid / Failed", "Student Name": x.name, Reason: x.reason }))
        ];
        if (report.length) {
          const workbook = XLSX.utils.book_new();
          XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(report), "Student report");
          XLSX.writeFile(workbook, "English-Check-Manual-Students.xlsx");
        }
        message.textContent = "Finished: " + created.length + " account(s) created, " + duplicates.length + " duplicate(s), " + failed.length + " failed. A report has been downloaded.";
        preview.textContent = "Default passwords are now visible in the Student List for this page session and are also included in the downloaded report. Keep them secure; after a refresh, use Reset if a password is no longer available.";
        if (created.length || duplicates.length || failed.length) { namesInput.value = ""; phonesInput.value = ""; }
      } catch (error) {
        console.error("Manual student creation failed:", error);
        message.textContent = "Could not add students. " + (error.message || "Please check your connection and try again.");
      } finally {
        submitButton.disabled = false;
        submitButton.textContent = "Add students";
      }
    });
  };

  const loadTeacherStudents = async () => {
    const list = document.getElementById("teacherStudentList");
    const status = document.getElementById("teacherStudentStatus");
    if (!list || !supabaseClient) return;
    list.innerHTML = "<p>Loading students...</p>";
    if (status) status.textContent = "";
    const { data, error } = await supabaseClient.from("student_profiles")
      .select("id,full_name,student_code,grade,semester,phone,must_change_password,is_active")
      .order("grade", { ascending: true })
      .order("semester", { ascending: true })
      .order("full_name", { ascending: true });
    if (error) {
      console.error("Student list load failed:", error);
      list.innerHTML = "<p class='editor-error'>Unable to load students. Please refresh and try again.</p>";
      if (status) status.textContent = "Check that you are signed in with the authorised teacher account.";
      return;
    }
    const students = data || [];
    const search = document.getElementById("studentListSearch");
    const gradeFilter = document.getElementById("studentListGrade");
    const semesterFilter = document.getElementById("studentListSemester");
    list.onclick = async (event) => {
      const toggleStudentButton = event.target.closest("[data-toggle-student]");
      if (toggleStudentButton && !toggleStudentButton.disabled) {
        const student = students.find(item => item.id === toggleStudentButton.dataset.toggleStudent);
        if (!student) return;
        const nextActive = !student.is_active;
        const action = nextActive ? "activate" : "deactivate";
        if (!window.confirm("Are you sure you want to " + action + " " + student.full_name + "? Their results and submissions will be kept.")) return;
        toggleStudentButton.disabled = true;
        toggleStudentButton.textContent = nextActive ? "Activating..." : "Deactivating...";
        try {
          const { error: updateError } = await supabaseClient.from("student_profiles")
            .update({ is_active: nextActive }).eq("id", student.id);
          if (updateError) throw updateError;
          student.is_active = nextActive;
          if (status) status.textContent = student.full_name + " was " + (nextActive ? "activated." : "deactivated. Existing results were preserved.");
          render();
        } catch (updateError) {
          console.error("Student activation update failed:", updateError);
          if (status) status.textContent = "Could not update this student: " + (updateError.message || "Please try again.");
          toggleStudentButton.disabled = false;
          toggleStudentButton.textContent = nextActive ? "Activate" : "Deactivate";
        }
        return;
      }
      const resetButton = event.target.closest("[data-reset-student-code]");
      if (resetButton && !resetButton.disabled) {
        const code = resetButton.dataset.resetStudentCode;
        const student = students.find(item => item.student_code === code);
        if (!student) return;
        if (!window.confirm("Reset the password for " + student.full_name + " (" + code + ") only?")) return;
        resetButton.disabled = true;
        resetButton.textContent = "Resetting...";
        if (status) status.textContent = "Resetting password for " + code + "...";
        try {
          const { data: result, error: invokeError } = await supabaseClient.functions.invoke(
            "reset-student-passwords", { body: { student_code: code } }
          );
          if (invokeError) throw invokeError;
          if (!result?.temporary_password) {
            throw new Error(result?.error || result?.message || "The password reset was not confirmed.");
          }
          temporaryStudentPasswords.set(code, result.temporary_password);
          student.must_change_password = true;
          if (status) status.textContent = result.status === "success"
            ? "Password reset successfully for " + code + ". Copy the login details now."
            : "Password changed for " + code + ", but the first-login flag could not be updated. Copy the new password and check the profile.";
          render();
        } catch (resetError) {
          console.error("Individual student password reset failed:", resetError);
          if (status) status.textContent = "Reset failed for " + code + ": " + (resetError.message || "Please try again.");
          resetButton.disabled = false;
          resetButton.textContent = "Reset";
        }
        return;
      }
      const copyButton = event.target.closest("[data-copy-student-code]");
      if (!copyButton || copyButton.disabled) return;
      const code = copyButton.dataset.copyStudentCode;
      const student = students.find(item => item.student_code === code);
      const password = temporaryStudentPasswords.get(code);
      if (!student || !password) return;
      const message = "Login details for English Check\n" +
        "Student name: " + student.full_name + "\n" +
        "Student code: " + student.student_code + "\n" +
        "Grade: " + student.grade + "\n" +
        "Semester: " + student.semester + "\n" +
        "Temporary password: " + password + "\n" +
        "Website: https://english-check.pages.dev/\n" +
        "Please log in and change the temporary password on your first visit.";
      try {
        await navigator.clipboard.writeText(message);
        copyButton.textContent = "Copied";
        setTimeout(() => { copyButton.textContent = "Copy"; }, 1800);
      } catch (_) {
        if (status) status.textContent = "Could not copy automatically. Check browser clipboard permissions.";
      }
    };
    const render = () => {
      const term = (search?.value || "").trim().toLocaleLowerCase();
      const grade = gradeFilter?.value || "";
      const semester = semesterFilter?.value || "";
      const filtered = students.filter(student =>
        (!grade || String(student.grade) === grade) &&
        (!semester || String(student.semester) === semester) &&
        (!term || String(student.full_name || "").toLocaleLowerCase().includes(term) ||
          String(student.student_code || "").toLocaleLowerCase().includes(term))
      );
      if (status) status.textContent = filtered.length + " student(s) shown · " + students.length + " registered in total.";
      if (!filtered.length) {
        list.innerHTML = "<p class='editor-empty'>No students match your search.</p>";
        return;
      }
      list.innerHTML = `
        <div class="student-table-wrap"><table class="student-table">
          <thead><tr><th>Student name</th><th>Student code</th><th>Grade</th><th>Semester</th><th>Phone</th><th>Status</th><th>Default Password</th><th>Actions</th></tr></thead>
          <tbody>${filtered.map(student => {
            const password = temporaryStudentPasswords.get(student.student_code) || "";
            const available = Boolean(password);
            return `
              <tr>
                <td>${escapeHtml(student.full_name)}</td>
                <td><code>${escapeHtml(student.student_code)}</code></td>
                <td>Grade ${escapeHtml(student.grade)}</td>
                <td>Semester ${escapeHtml(student.semester)}</td>
                <td>${escapeHtml(student.phone || "—")}</td>
                <td><span class="exercise-status ${student.is_active ? "published" : ""}">${student.is_active ? "Active" : "Deactivated"}</span></td>
                <td><code>${password ? escapeHtml(password) : "—"}</code></td>
                <td class="student-password-actions">
                  <button type="button" class="edit-exercise-button" data-copy-student-code="${escapeHtml(student.student_code)}" ${available ? "" : "disabled"}>${available ? "Copy" : "Copy"}</button>
                  <button type="button" class="edit-exercise-button" data-reset-student-code="${escapeHtml(student.student_code)}">Reset</button>
                  <button type="button" class="edit-exercise-button" data-toggle-student="${escapeHtml(student.id)}">${student.is_active ? "Deactivate" : "Activate"}</button>
                </td>
              </tr>`;
          }).join("")}</tbody>
        </table></div>`;
    };
    search?.addEventListener("input", render);
    gradeFilter?.addEventListener("change", render);
    semesterFilter?.addEventListener("change", render);
    render();
  };

  const setupTemporaryPasswordReset = () => {
    const button = document.getElementById("resetStudentPasswordsButton");
    const message = document.getElementById("passwordResetMessage");
    const report = document.getElementById("passwordResetReport");
    if (!button || !supabaseClient) return;
    button.addEventListener("click", async () => {
      const { data: sessionData } = await supabaseClient.auth.getSession();
      const user = sessionData.session?.user;
      if (!user || user.email?.toLowerCase() !== TEACHER_EMAIL) {
        if (message) message.textContent = "Please sign in with the authorised teacher account.";
        return;
      }
      if (!window.confirm("This will reset the passwords of the nine specified students and require them to change their passwords at first login. Continue?")) return;
      button.disabled = true;
      button.textContent = "Resetting passwords...";
      if (message) message.textContent = "Checking the nine student records and processing the reset...";
      if (report) report.innerHTML = "";
      try {
        const { data, error } = await supabaseClient.functions.invoke("reset-student-passwords", { body: {} });
        if (error) throw error;
        if (!Array.isArray(data?.results)) throw new Error(data?.error || "The function did not return a student report.");
        const successes = data.results.filter(item => item.status === "success" && item.temporary_password);
        successes.forEach(item => temporaryStudentPasswords.set(item.student_code, item.temporary_password));
        const failures = data.results.filter(item => item.status !== "success");
        if (message) {
          message.textContent = successes.length + " of 9 passwords reset successfully." +
            (failures.length ? " " + failures.length + " record(s) need attention; do not assume those passwords were reset." : " Keep this page open until you have copied the login details.");
        }
        if (report) {
          report.innerHTML = `
            <div class="student-table-wrap"><table class="student-table">
              <thead><tr><th>Student</th><th>Code</th><th>Status</th><th>Temporary password</th><th>Copy</th></tr></thead>
              <tbody>${data.results.map(item => {
                const ok = item.status === "success" && item.temporary_password;
                return `<tr><td>${escapeHtml(item.full_name)}</td><td><code>${escapeHtml(item.student_code)}</code></td><td>${escapeHtml(item.status)}</td><td>${ok ? "<code>" + escapeHtml(item.temporary_password) + "</code>" : "—"}</td><td>${ok ? '<button type="button" class="edit-exercise-button" data-copy-reset-code="' + escapeHtml(item.student_code) + '">Copy</button>' : "—"}</td></tr>`;
              }).join("")}</tbody>
            </table></div>`;
          report.onclick = async (event) => {
            const copyButton = event.target.closest("[data-copy-reset-code]");
            if (!copyButton) return;
            const item = data.results.find(row => row.student_code === copyButton.dataset.copyResetCode);
            if (!item?.temporary_password) return;
            const text = "Login details for English Check\\n\\nStudent name: " + item.full_name +
              "\\nStudent code: " + item.student_code +
              "\\nTemporary password: " + item.temporary_password +
              "\\n\\nWebsite: https://english-check.pages.dev/\\n\\nPlease log in and change the temporary password on your first visit.";
            try {
              await navigator.clipboard.writeText(text);
              copyButton.textContent = "Copied";
            } catch (_) {
              if (message) message.textContent = "Clipboard access was blocked. You can copy the password shown in the report manually.";
            }
          };
        }
        if (successes.length === 9 && failures.length === 0) {
          button.textContent = "Reset completed";
          const refreshButton = document.getElementById("refreshStudentListButton");
          if (refreshButton) refreshButton.click();
        } else {
          button.disabled = false;
          button.textContent = "Retry / Check reset";
        }
      } catch (error) {
        console.error("Student password reset failed:", error);
        if (message) message.textContent = "Reset failed: " + (error.message || "Please check the function logs.");
        button.disabled = false;
        button.textContent = "Reset temporary passwords for 9 students";
      }
    });
  };


  const loadTeacherSubmissions = async () => {
    const target = document.getElementById("teacherSubmissionsList");
    const status = document.getElementById("teacherSubmissionsStatus");
    if (!target || !status) return;
    target.innerHTML = '<p>Loading student results...</p>';
    status.textContent = "";
    try {
      const { data: submissions, error } = await supabaseClient.from("exercise_submissions")
        .select("id,student_id,exercise_id,answers,feedback,score,total_questions,auto_score,manual_score,max_score,grading_status,teacher_feedback,correction_items,motivational_message,submitted_at,graded_at")
        .order("submitted_at", { ascending: false }).limit(500);
      if (error) throw error;
      if (!submissions?.length) {
        target.innerHTML = '<p class="editor-empty">No student submissions have been received yet.</p>';
        status.textContent = "0 submissions";
        return;
      }
      const studentIds = [...new Set(submissions.map(row => row.student_id))];
      const exerciseIds = [...new Set(submissions.map(row => row.exercise_id))];
      const [{ data: students, error: studentsError }, { data: exercises, error: exercisesError }] = await Promise.all([
        supabaseClient.from("student_profiles").select("id,full_name,student_code,grade,semester,class_section").in("id", studentIds),
        supabaseClient.from("exercises").select("id,title,grade,section,question_type,content").in("id", exerciseIds)
      ]);
      if (studentsError) throw studentsError;
      if (exercisesError) throw exercisesError;
      const studentMap = new Map((students || []).map(row => [row.id, row]));
      const exerciseMap = new Map((exercises || []).map(row => [row.id, row]));
      const byGrade = new Map();
      submissions.forEach(submission => {
        const student = studentMap.get(submission.student_id) || {};
        const exercise = exerciseMap.get(submission.exercise_id) || {};
        const grade = Number(student.grade) || 0;
        if (!byGrade.has(grade)) byGrade.set(grade, new Map());
        const activityMap = byGrade.get(grade);
        const activityKey = String(student.class_section || "Unassigned") + "::" + submission.exercise_id;
        if (!activityMap.has(activityKey)) activityMap.set(activityKey, { exercise, rows: [] });
        activityMap.get(activityKey).rows.push({ submission, student });
      });
      const gradeOrder = [...byGrade.keys()].sort((a,b) => a-b);
      const gradeMarkup = gradeOrder.map((grade, gradeIndex) => {
        const activities = [...byGrade.get(grade).entries()].sort((a,b) =>
          String(a[1].exercise.title || "").localeCompare(String(b[1].exercise.title || ""))
        );
        const activityMarkup = activities.map(([exerciseId, group]) => {
          const exercise = group.exercise;
          const studentMarkup = group.rows
            .sort((a,b) => String(a.student.full_name || "").localeCompare(String(b.student.full_name || "")))
            .map(({submission, student}) => {
              const state = submission.grading_status || "not_required";
              const stateLabel = state === "pending" ? "Awaiting teacher review" : state === "graded" ? "Marked" : "Auto-marked";
              const score = submission.score !== null && submission.score !== undefined
                ? escapeHtml(submission.score) + (submission.max_score !== null && submission.max_score !== undefined ? " / " + escapeHtml(submission.max_score) : "")
                : "—";
              let questions = exercise.content || [];
              if (typeof questions === "string") { try { questions = JSON.parse(questions); } catch (_) { questions = []; } }
              const answerRows = Array.isArray(questions) ? questions.map((question, qIndex) => {
                const selected = submission.answers?.[String(qIndex)];
                const writingResponse = submission.answers?.response;
                const feedback = Array.isArray(submission.feedback) ? submission.feedback.find(item => Number(item.index) === qIndex) : null;
                const selectedText = writingResponse || (question.type === "short_answer" ? (selected ?? "No answer") : (Number.isInteger(Number(selected)) ? question.options?.[Number(selected)] : (selected ?? "No answer")));
                const correctText = feedback ? (question.type === "short_answer" ? feedback.correct : (Number.isInteger(Number(feedback.correct)) ? question.options?.[Number(feedback.correct)] : null)) : null;
                return '<div class="question-card"><strong>Q' + (qIndex + 1) + '. ' + escapeHtml(question.prompt || question.text || "") + '</strong><p>Student answer: ' + escapeHtml(selectedText ?? "No answer") + '</p>' +
                  (correctText !== null ? '<p>Correct answer: ' + escapeHtml(correctText) + '</p><p>' + (feedback.is_correct ? '✓ Correct' : '✗ Incorrect') + '</p>' : '') + '</div>';
              }).join("") : '<p>Answer details are not available in this format.</p>';
              return '<details class="teacher-submission-card teacher-student-row"><summary><strong>' +
                escapeHtml(student.full_name || "Unknown student") + '</strong><span class="teacher-student-code">' + escapeHtml(student.student_code || "") +
                '</span><span class="teacher-student-score">' + score + '</span><span class="teacher-student-state">' + escapeHtml(stateLabel) +
                '</span></summary><div class="teacher-submission-details"><p><strong>Submitted:</strong> ' +
                escapeHtml(submission.submitted_at ? new Date(submission.submitted_at).toLocaleString() : "—") + '</p>' +
                answerRows + ((submission.teacher_feedback || (Array.isArray(submission.correction_items) && submission.correction_items.length)) ? '<div class="question-card"><strong>Teacher comments</strong>' + (Array.isArray(submission.correction_items) && submission.correction_items.length ? '<ul class="result-comment-list">' + submission.correction_items.map(item => '<li>' + escapeHtml(item) + '</li>').join('') + '</ul>' : '') + (submission.teacher_feedback ? '<p>' + escapeHtml(submission.teacher_feedback) + '</p>' : '') + '</div>' : '') +
                (state === "pending" ? '<button type="button" class="edit-exercise-button teacher-open-grading" data-open-grading="' + escapeHtml(submission.id) + '">Open marking form</button><div data-grading-host="' + escapeHtml(submission.id) + '"></div>' : '') +
                (submission.motivational_message ? '<div class="teacher-motivation-note"><strong>Motivational message</strong><p>' + escapeHtml(submission.motivational_message) + '</p></div>' : '') +
                '</div></details>';
            }).join("");
          return '<details class="teacher-activity-group"><summary><strong>Class ' + escapeHtml(group.rows[0]?.student.class_section || "Unassigned") + '</strong></summary>' +
            '<details class="teacher-submission-card teacher-activity-group" data-results-exercise="' + escapeHtml(exerciseId) + '" data-results-grade="' + grade + '" data-results-section="' + escapeHtml(exercise.section || "") + '" data-results-type="' + escapeHtml(exercise.question_type || "") + '"><summary><strong>' + escapeHtml(exercise.title || "Untitled activity") + '</strong><span>' + group.rows.length + ' submission(s)</span></summary>' +
            '<div class="teacher-submission-details">' + studentMarkup + '</div></details></details>';
        }).join("");
        const count = activities.reduce((sum, [,group]) => sum + group.rows.length, 0);
        return '<details class="teacher-grade-group" ' + (gradeIndex === 0 ? 'open' : '') + '><summary><strong>Grade ' + escapeHtml(grade) +
          '</strong><span>' + activities.length + ' activit(y/ies) · ' + count + ' submission(s)</span></summary>' +
          '<div class="teacher-grade-activities">' + activityMarkup + '</div></details>';
      }).join("");
      target.innerHTML = '<nav id="teacherResultsBreadcrumb" class="teacher-breadcrumb" aria-label="Navigation path"></nav><div id="teacherResultsHierarchy"></div><div id="teacherResultsData" hidden><div class="teacher-submission-list">' + gradeMarkup + '</div></div>';
      const resultsNav=document.getElementById("teacherResultsHierarchy"), resultsData=document.getElementById("teacherResultsData");
      let resultNavGrade=null,resultNavSection=null,resultNavType=null;
      const resultRowsForGrade=g=>submissions.filter(row=>Number(studentMap.get(row.student_id)?.grade)===Number(g));
      const renderResultGrades=()=>{
        resultsData.hidden=true;
        renderTeacherBreadcrumb("teacherResultsBreadcrumb",[{label:"Students Results",action:renderResultGrades},{label:"Choose a grade"}]);
        const grades=[...new Set(submissions.map(row=>Number(studentMap.get(row.student_id)?.grade)||0))].sort((a,b)=>a-b);
        resultsNav.innerHTML='<div class="all-exercises-grid">'+grades.map(g=>'<button class="type-card all-exercises-large-card" data-result-grade="'+g+'"><span class="type-number">'+g+'</span><span><strong>Grade '+g+'</strong><small>'+resultRowsForGrade(g).length+' submission(s)</small></span></button>').join("")+'</div>';
      };
      const renderResultSections=g=>{
        resultNavGrade=g;resultsData.hidden=true;
        renderTeacherBreadcrumb("teacherResultsBreadcrumb",[{label:"Students Results",action:renderResultGrades},{label:"Grade "+g},{label:"Choose a section"}]);
        const rows=resultRowsForGrade(g),sections=[...new Set(rows.map(row=>exerciseMap.get(row.exercise_id)?.section).filter(Boolean))].sort();
        resultsNav.innerHTML='<div class="all-exercises-grid">'+sections.map(section=>'<button class="type-card all-exercises-large-card" data-result-section="'+escapeHtml(section)+'"><span class="type-number">›</span><span><strong>'+escapeHtml(section)+'</strong></span></button>').join("")+'</div>';
      };
      const renderResultTypes=(section)=>{
        resultNavSection=section;resultsData.hidden=true;
        renderTeacherBreadcrumb("teacherResultsBreadcrumb",[{label:"Students Results",action:renderResultGrades},{label:"Grade "+resultNavGrade,action:()=>renderResultSections(resultNavGrade)},{label:section},{label:"Choose a type"}]);
        const rows=resultRowsForGrade(resultNavGrade).filter(row=>exerciseMap.get(row.exercise_id)?.section===section),types=[...new Set(rows.map(row=>exerciseMap.get(row.exercise_id)?.question_type).filter(Boolean))].sort();
        resultsNav.innerHTML='<div class="all-exercises-grid">'+types.map(type=>'<button class="type-card all-exercises-large-card" data-result-type="'+escapeHtml(type)+'"><span class="type-number">›</span><span><strong>'+escapeHtml(type)+'</strong></span></button>').join("")+'</div>';
      };
      const renderResultActivities=(type)=>{
        resultNavType=type;resultsData.hidden=true;
        renderTeacherBreadcrumb("teacherResultsBreadcrumb",[{label:"Students Results",action:renderResultGrades},{label:"Grade "+resultNavGrade,action:()=>renderResultSections(resultNavGrade)},{label:resultNavSection,action:()=>renderResultTypes(resultNavSection)},{label:type}]);
        const rows=resultRowsForGrade(resultNavGrade).filter(row=>{const ex=exerciseMap.get(row.exercise_id)||{};return ex.section===resultNavSection&&ex.question_type===type;});
        const ids=[...new Set(rows.map(row=>row.exercise_id))];
        resultsNav.innerHTML='<div class="all-exercises-activity-list">'+ids.map(id=>{const ex=exerciseMap.get(id)||{};return '<button class="exercise-row" data-result-activity="'+escapeHtml(id)+'"><strong>'+escapeHtml(ex.title||"Untitled activity")+'</strong><small>'+rows.filter(row=>row.exercise_id===id).length+' submission(s)</small></button>';}).join("")+'</div>';
      };
      const showResultActivity=id=>{
        resultsNav.innerHTML="";resultsData.hidden=false;
        resultsData.querySelectorAll("[data-results-exercise]").forEach(node=>{node.hidden=node.dataset.resultsExercise!==id;if(!node.hidden)node.open=true;});
        resultsData.querySelectorAll(".teacher-activity-group:not([data-results-exercise])").forEach(node=>{node.hidden=!node.querySelector('[data-results-exercise="'+id+'"]');if(!node.hidden)node.open=true;});
        resultsData.querySelectorAll(".teacher-grade-group").forEach(node=>{node.hidden=node.querySelector('[data-results-exercise="'+id+'"]')===null;if(!node.hidden)node.open=true;});
        const ex=exerciseMap.get(id)||{};
        renderTeacherBreadcrumb("teacherResultsBreadcrumb",[{label:"Students Results",action:renderResultGrades},{label:"Grade "+resultNavGrade,action:()=>renderResultSections(resultNavGrade)},{label:resultNavSection,action:()=>renderResultTypes(resultNavSection)},{label:resultNavType,action:()=>renderResultActivities(resultNavType)},{label:ex.title||"Activity"}]);
      };
      resultsNav.onclick=event=>{
        const g=event.target.closest("[data-result-grade]");if(g){renderResultSections(Number(g.dataset.resultGrade));return;}
        const sec=event.target.closest("[data-result-section]");if(sec){renderResultTypes(sec.dataset.resultSection);return;}
        const type=event.target.closest("[data-result-type]");if(type){renderResultActivities(type.dataset.resultType);return;}
        const activity=event.target.closest("[data-result-activity]");if(activity)showResultActivity(activity.dataset.resultActivity);
      };
      renderResultGrades();
      status.textContent = submissions.length + " submission(s), grouped by grade.";

      const generalCommentOptions = [
        { en: "Develop your ideas more fully.", ar: "طوّر أفكارك بشكل أكثر تفصيلًا." },
        { en: "Add relevant details and examples to support your points.", ar: "أضف تفاصيل وأمثلة مناسبة لدعم أفكارك." },
        { en: "Answer the task more clearly and stay on topic.", ar: "أجب عن المطلوب بوضوح أكبر والتزم بالموضوع." },
        { en: "Use a wider range of vocabulary.", ar: "استخدم مجموعة أوسع من المفردات." },
        { en: "Choose words and expressions more accurately.", ar: "اختر الكلمات والتعبيرات بدقة أكبر." },
        { en: "Check your spelling carefully.", ar: "راجع تهجئة الكلمات بعناية." },
        { en: "Pay attention to grammar and verb tenses.", ar: "انتبه إلى القواعد وأزمنة الأفعال." },
        { en: "Write complete and well-structured sentences.", ar: "اكتب جملًا مكتملة ومنظمة بشكل جيد." },
        { en: "Organise your ideas in a clear and logical order.", ar: "رتّب أفكارك ترتيبًا واضحًا ومنطقيًا." },
        { en: "Use linking words and punctuation appropriately.", ar: "استخدم أدوات الربط وعلامات الترقيم بشكل مناسب." }
      ];
      const evaluativeCommentOptions = [
        { en: "Your writing is clear and well-organised.", ar: "كتابتك واضحة ومنظمة جيدًا." },
        { en: "You have expressed your opinion clearly.", ar: "لقد عبّرت عن رأيك بوضوح." },
        { en: "You have given good reasons to support your opinion.", ar: "قدمت أسبابًا جيدة لدعم رأيك." },
        { en: "Your ideas need more explanation and examples.", ar: "أفكارك تحتاج إلى مزيد من الشرح والأمثلة." },
        { en: "Try to use a wider range of vocabulary.", ar: "حاول استخدام مفردات أكثر تنوعًا." },
        { en: "Pay more attention to grammar and sentence structure.", ar: "اهتم أكثر بالقواعد وبناء الجمل." },
        { en: "Check your spelling and punctuation carefully.", ar: "راجع الإملاء وعلامات الترقيم بعناية." },
        { en: "Use linking words to connect your ideas.", ar: "استخدم أدوات الربط لربط أفكارك." },
        { en: "You need to organise your paragraphs more effectively.", ar: "تحتاج إلى تنظيم فقراتك بصورة أفضل." },
        { en: "Keep practising to improve your writing skills.", ar: "واصل التدريب لتحسين مهارات الكتابة." }
      ];
      const narrativeCommentOptions = [
        { en: "Your story is interesting and enjoyable to read.", ar: "قصتك ممتعة ومثيرة للاهتمام." },
        { en: "You have organised the events in a clear order.", ar: "لقد رتبت الأحداث بوضوح وتسلسل جيد." },
        { en: "You have used past tenses correctly.", ar: "استخدمت أزمنة الماضي بصورة صحيحة." },
        { en: "Your story needs more details and descriptions.", ar: "قصتك تحتاج إلى مزيد من التفاصيل والأوصاف." },
        { en: "Try to make the beginning of your story more interesting.", ar: "حاول أن تجعل بداية قصتك أكثر تشويقًا." },
        { en: "You need to develop the main events more clearly.", ar: "تحتاج إلى تطوير الأحداث الرئيسية بصورة أوضح." },
        { en: "Use time expressions to connect the events.", ar: "استخدم تعبيرات الزمن للربط بين الأحداث." },
        { en: "Your story needs a clearer climax or main problem.", ar: "قصتك تحتاج إلى ذروة أو مشكلة رئيسية أكثر وضوحًا." },
        { en: "Check your grammar, spelling and punctuation.", ar: "راجع القواعد والإملاء وعلامات الترقيم." },
        { en: "Try to write a stronger ending to your story.", ar: "حاول كتابة نهاية أقوى لقصتك." }
      ];
      const motivationOptions = [
        { range: "1–2", en: "Don't give up! Keep practising, and you will improve.", ar: "لا تستسلم! واصل التدريب وستتحسن." },
        { range: "3–4", en: "You can do better. Keep trying!", ar: "يمكنك تقديم الأفضل. استمر في المحاولة!" },
        { range: "5–6", en: "Good effort! You are making progress.", ar: "مجهود جيد! أنت تحقق تقدمًا." },
        { range: "7–8", en: "Very good work! Keep up the good effort.", ar: "عمل جيد جدًا! واصل هذا المجهود." },
        { range: "9–10", en: "Excellent work! You should be proud of yourself.", ar: "عمل ممتاز! من حقك أن تفخر بنفسك." }
      ];

      target.onclick = event => {
        const openButton = event.target.closest("[data-open-grading]");
        if (!openButton) return;
        const submission = submissions.find(row => row.id === openButton.dataset.openGrading);
        const host = target.querySelector('[data-grading-host="' + openButton.dataset.openGrading + '"]');
        if (!submission || !host) return;
        const selectedItems = Array.isArray(submission.correction_items) ? submission.correction_items : [];
        const autoScore = Number(submission.auto_score || 0);
        const linkedExercise = exerciseMap.get(submission.exercise_id) || {};
        const isGrade12Writing = Number(linkedExercise.grade) === 12 && linkedExercise.section === "Writing";
        const commentOptions = isGrade12Writing
          ? (linkedExercise.question_type === "Narrative Writing" ? narrativeCommentOptions : evaluativeCommentOptions)
          : generalCommentOptions;
        const motivationForScore = score => {
          const value = Number(score);
          const band = value <= 2 ? 0 : value <= 4 ? 1 : value <= 6 ? 2 : value <= 8 ? 3 : 4;
          const item = motivationOptions[band];
          return item.en + " — " + item.ar;
        };
        const currentManualScore = submission.manual_score ?? "";
        const currentMotivation = submission.motivational_message || (isGrade12Writing && currentManualScore !== "" ? motivationForScore(currentManualScore) : "");
        host.innerHTML = `
          <form class="teacher-grading-form" data-grading-form="${escapeHtml(submission.id)}">
            <h4>Teacher marking</h4>
            <p class="grading-auto-score">Automatic score already earned: <strong>${autoScore}</strong></p>
            <div class="grading-score-grid">
              <label>Total maximum score
                <input type="number" min="1" max="1000" step="0.5" data-grade-max value="${escapeHtml(submission.max_score ?? submission.total_questions ?? 10)}" required>
              </label>
              <label>Manual score
                <input type="number" min="0" max="1000" step="0.5" data-grade-manual value="${submission.manual_score === null || submission.manual_score === undefined ? "" : escapeHtml(submission.manual_score)}" required>
              </label>
            </div>
            <label class="grading-field-label">Motivational message / رسالة تشجيعية
              <select data-grade-motivation>
                <option value="">Choose a message / اختر رسالة</option>
${(isGrade12Writing ? motivationOptions.map(item => item.range + ": " + item.en + " — " + item.ar) : [
                  "Excellent effort! Keep it up. — مجهود ممتاز، استمر.",
                  "Good work. Keep practising. — عمل جيد، واصل التدريب.",
                  "You are making progress. — أنت تتقدم، استمر.",
                  "Well done! Focus on the corrections. — أحسنت، ركّز على التصحيحات.",
                  "Keep trying. You can do better. — استمر في المحاولة، يمكنك تقديم الأفضل."
                ]).map(message => {
                  const value = isGrade12Writing ? message.slice(message.indexOf(": ") + 2) : message;
                  return '<option value="' + escapeHtml(value) + '" ' + (currentMotivation === value ? "selected" : "") + '>' + escapeHtml(message) + '</option>';
                }).join("")}
              </select>
            </label>
            <fieldset class="grading-checklist">
              <legend>Teacher comments / تعليقات المعلم (choose one or more)</legend>
              ${commentOptions.map(phrase => '<label><input type="checkbox" data-grade-comment value="' + escapeHtml(phrase.en) + '" ' + (selectedItems.includes(phrase.en) ? "checked" : "") + '><span>' + escapeHtml(phrase.en) + '<br><span lang="ar" dir="rtl">' + escapeHtml(phrase.ar) + '</span></span></label>').join("")}
            </fieldset>
            <label class="grading-field-label">Additional comment (optional) / تعليق إضافي
              <textarea data-grade-feedback rows="2" placeholder="Add a personal comment if needed">${escapeHtml(submission.teacher_feedback || "")}</textarea>
            </label>
            <div class="grading-actions">
              <button type="submit" class="edit-exercise-button" data-grade-action="draft">Save draft</button>
              <button type="submit" class="teacher-submit" data-grade-action="approve">Approve and release result</button>
            </div>
            <p class="grading-save-status" role="status"></p>
          </form>`;
        if (isGrade12Writing) {
          const scoreInput = host.querySelector("[data-grade-manual]");
          const motivationSelect = host.querySelector("[data-grade-motivation]");
          scoreInput?.addEventListener("input", () => {
            const nextMessage = motivationForScore(scoreInput.value);
            if (Array.from(motivationSelect?.options || []).some(option => option.value === nextMessage)) motivationSelect.value = nextMessage;
          });
        }
        openButton.hidden = true;
      };

      target.onsubmit = async event => {
        const form = event.target.closest("[data-grading-form]");
        if (!form) return;
        event.preventDefault();
        const action = event.submitter?.dataset.gradeAction || "draft";
        const submissionId = form.dataset.gradingForm;
        const statusBox = form.querySelector(".grading-save-status");
        const buttons = [...form.querySelectorAll("button[type='submit']")];
        const manualScore = Number(form.querySelector("[data-grade-manual]")?.value);
        const maxScore = Number(form.querySelector("[data-grade-max]")?.value);
        const feedbackText = form.querySelector("[data-grade-feedback]")?.value.trim() || "";
        const motivation = form.querySelector("[data-grade-motivation]")?.value || "";
        const correctionItems = [...form.querySelectorAll("[data-grade-comment]:checked")].map(input => input.value);
        const submission = submissions.find(row => row.id === submissionId);
        if (!submission) { statusBox.textContent = "Submission not found. Refresh the results list."; return; }
        const autoScore = Number(submission.auto_score || 0);
        if (!Number.isFinite(manualScore) || manualScore < 0 || !Number.isFinite(maxScore) || maxScore <= 0) {
          statusBox.textContent = "Enter a valid manual score and total maximum score.";
          return;
        }
        if (autoScore + manualScore > maxScore) {
          statusBox.textContent = "The combined score cannot exceed the total maximum score.";
          return;
        }
        if (action === "approve" && !motivation) {
          statusBox.textContent = "Choose a motivational message before approving the result.";
          return;
        }
        buttons.forEach(button => { button.disabled = true; });
        statusBox.textContent = action === "approve" ? "Approving result..." : "Saving draft...";
        try {
          const { data: sessionData } = await supabaseClient.auth.getSession();
          const teacher = sessionData.session?.user;
          if (!teacher || teacher.email?.toLowerCase() !== TEACHER_EMAIL) {
            throw new Error("Only the authorised teacher can mark submissions.");
          }
          const updateValues = {
            manual_score: manualScore,
            max_score: maxScore,
            teacher_feedback: feedbackText || null,
            correction_items: correctionItems,
            motivational_message: motivation || null
          };
          if (action === "approve") {
            updateValues.score = autoScore + manualScore;
            updateValues.grading_status = "graded";
            updateValues.graded_at = new Date().toISOString();
            updateValues.graded_by = teacher.id;
          } else {
            updateValues.score = null;
            updateValues.grading_status = "pending";
            updateValues.graded_at = null;
            updateValues.graded_by = null;
          }
          const { data, error } = await supabaseClient.from("exercise_submissions")
            .update(updateValues).eq("id", submissionId).select("id").single();
          if (error) throw error;
          if (!data?.id) throw new Error("The database did not confirm the saved marking.");
          statusBox.textContent = action === "approve"
            ? "Result approved and saved. The student can see it on the website."
            : "Draft saved. The result is still hidden from the student.";
          if (action === "approve") {
            await loadTeacherSubmissions();
            const portfolioPanel = document.getElementById("teacherStudentPortfoliosPanel");
            if (portfolioPanel && !portfolioPanel.hidden) await loadStudentPortfolios();
          } else {
            submission.manual_score = manualScore;
            submission.max_score = maxScore;
            submission.teacher_feedback = feedbackText;
            submission.correction_items = correctionItems;
            submission.motivational_message = motivation;
          }
        } catch (saveError) {
          console.error("Teacher marking save failed:", saveError);
          statusBox.textContent = saveError.message || "Could not save the marking. Please try again.";
          buttons.forEach(button => { button.disabled = false; });
        }
      };
    } catch (error) {
      console.error("Unable to load student submissions:", error);
      target.innerHTML = '<p class="editor-error">Unable to load student results. Please refresh and try again.</p>';
      status.textContent = error.message || "Loading failed.";
    }
  };

  const loadStudentPortfolios = async () => {
    const target = document.getElementById("teacherStudentPortfoliosList");
    const status = document.getElementById("teacherStudentPortfoliosStatus");
    if (!target || !status) return;
    target.innerHTML = '<p>Loading student portfolios...</p>';
    status.textContent = "";
    try {
      const [{ data: students, error: studentsError }] = await Promise.all([
        supabaseClient.from("student_profiles")
          .select("id,full_name,student_code,grade,semester")
          .order("full_name", { ascending: true }).limit(1000)
      ]);
      if (studentsError) throw studentsError;
      let submissions = [];
      for (let offset = 0; ; offset += 500) {
        const { data: batch, error } = await supabaseClient.from("exercise_submissions")
          .select("id,student_id,exercise_id,answers,feedback,score,total_questions,max_score,grading_status,teacher_feedback,submitted_at,graded_at")
          .order("submitted_at", { ascending: false }).range(offset, offset + 499);
        if (error) throw error;
        submissions = submissions.concat(batch || []);
        if (!batch || batch.length < 500) break;
      }
      const exerciseIds = [...new Set(submissions.map(row => row.exercise_id))];
      let exercises = [];
      if (exerciseIds.length) {
        const { data, error } = await supabaseClient.from("exercises")
          .select("id,title,section,question_type,content").in("id", exerciseIds);
        if (error) throw error;
        exercises = data || [];
      }
      const exerciseMap = new Map(exercises.map(row => [row.id, row]));
      const submissionsByStudent = new Map();
      submissions.forEach(row => {
        if (!submissionsByStudent.has(row.student_id)) submissionsByStudent.set(row.student_id, []);
        submissionsByStudent.get(row.student_id).push(row);
      });
      const portfolioData = new Map();
      const gradeGroups = new Map();
      (students || []).forEach(student => {
        const grade = Number(student.grade) || 0;
        if (!gradeGroups.has(grade)) gradeGroups.set(grade, []);
        const rows = submissionsByStudent.get(student.id) || [];
        const scored = rows.filter(row => row.score !== null && row.score !== undefined);
        const earned = scored.reduce((sum,row) => sum + Number(row.score || 0), 0);
        const possible = scored.reduce((sum,row) => sum + Number(row.max_score ?? row.total_questions ?? 0), 0);
        const pending = rows.filter(row => row.grading_status === "pending").length;
        const summary = {
          total: rows.length,
          pending,
          marked: rows.filter(row => row.grading_status === "graded").length,
          scored: scored.length,
          percentage: possible > 0 ? Math.round((earned / possible) * 100) : null
        };
        portfolioData.set(student.id, { student, rows, summary });
        gradeGroups.get(grade).push({ student, rows, summary });
      });
      const gradeOrder = [...gradeGroups.keys()].sort((a,b) => {
        const preferred = [9,10,11,12];
        const ai = preferred.indexOf(a), bi = preferred.indexOf(b);
        if (ai !== -1 && bi !== -1) return ai - bi;
        if (ai !== -1) return -1;
        if (bi !== -1) return 1;
        return a-b;
      });
      const renderAnswers = (submission, exercise) => {
        let questions = exercise?.content || [];
        if (typeof questions === "string") { try { questions = JSON.parse(questions); } catch (_) { questions = []; } }
        if (!Array.isArray(questions) || !questions.length) return '<p>Answer details are not available for this activity.</p>';
        return questions.map((question, qIndex) => {
          const selected = submission.answers?.[String(qIndex)];
          const writingResponse = submission.answers?.response;
          const feedback = Array.isArray(submission.feedback) ? submission.feedback.find(item => Number(item.index) === qIndex) : null;
          const selectedText = writingResponse || (question.type === "short_answer" ? (selected ?? "No answer") : (Number.isInteger(Number(selected)) ? question.options?.[Number(selected)] : (selected ?? "No answer")));
          const correctText = feedback ? (question.type === "short_answer" ? feedback.correct : (Number.isInteger(Number(feedback.correct)) ? question.options?.[Number(feedback.correct)] : null)) : null;
          return '<div class="question-card"><strong>Q' + (qIndex + 1) + '. ' + escapeHtml(question.prompt || question.text || "") +
            '</strong><p>Student answer: ' + escapeHtml(selectedText ?? "No answer") + '</p>' +
            (correctText !== null ? '<p>Correct answer: ' + escapeHtml(correctText) + '</p><p>' + (feedback.is_correct ? '✓ Correct' : '✗ Incorrect') + '</p>' : '') +
            '</div>';
        }).join("");
      };
      const gradeMarkup = gradeOrder.map((grade, gradeIndex) => {
        const learners = gradeGroups.get(grade).sort((a,b) => String(a.student.full_name || "").localeCompare(String(b.student.full_name || "")));
        const learnerMarkup = learners.map(({student, rows, summary}) => {
          const activities = rows.map(submission => {
            const exercise = exerciseMap.get(submission.exercise_id) || {};
            const state = submission.grading_status || "not_required";
            const stateLabel = state === "pending" ? "Awaiting teacher review" : state === "graded" ? "Marked" : "Auto-marked";
            const score = submission.score !== null && submission.score !== undefined
              ? escapeHtml(submission.score) + " / " + escapeHtml(submission.max_score ?? submission.total_questions ?? "—") : "—";
            return { submission, exercise, stateLabel, score };
          });
          const activityMarkup = activities.map(({submission,exercise,stateLabel,score}) =>
            '<details class="teacher-portfolio-activity" data-portfolio-exercise="' + escapeHtml(exercise.id) + '" data-portfolio-grade="' + Number(student.grade) + '" data-portfolio-section="' + escapeHtml(exercise.section || "") + '" data-portfolio-type="' + escapeHtml(exercise.question_type || "") + '"><summary><strong>' + escapeHtml(exercise.title || "Untitled activity") +
            '</strong><span>' + score + '</span><span class="teacher-student-state">' + escapeHtml(stateLabel) +
            '</span></summary><div class="teacher-submission-details"><p>' + escapeHtml(exercise.section || "") +
            ' · ' + escapeHtml(exercise.question_type || "") + ' · ' +
            escapeHtml(submission.submitted_at ? new Date(submission.submitted_at).toLocaleString() : "—") +
            '</p>' + renderAnswers(submission, exercise) +
            (submission.teacher_feedback ? '<div class="question-card"><strong>Teacher feedback</strong><p>' + escapeHtml(submission.teacher_feedback) + '</p></div>' : '') +
            '</div></details>'
          ).join("");
          return '<details class="teacher-student-row teacher-portfolio-student"><summary><strong>' +
            escapeHtml(student.full_name || "Unnamed student") + '</strong><span class="teacher-student-code">' +
            escapeHtml(student.student_code || "") + '</span><span class="teacher-student-score">' +
            summary.total + ' activity(s)</span></summary><div class="teacher-submission-details">' +
            '<div class="teacher-portfolio-summary"><span>Submitted: <strong>' + summary.total +
            '</strong></span><span>Awaiting marking: <strong>' + summary.pending +
            '</strong></span><span>Marked: <strong>' + summary.marked +
            '</strong></span><span>Recorded score rate: <strong>' +
            (summary.percentage === null ? "—" : summary.percentage + "%") +
            '</strong></span></div><button type="button" class="edit-exercise-button teacher-print-report" data-print-student-report="' +
            escapeHtml(student.id) + '">Print student report / Save as PDF</button>' +
            (activityMarkup || '<p class="editor-empty">This student has no submitted activities yet.</p>') +
            '</div></details>';
        }).join("");
        return '<details class="teacher-grade-group" ' + (gradeIndex === 0 ? 'open' : '') +
          '><summary><strong>Grade ' + escapeHtml(grade) + '</strong><span>' + learners.length +
          ' student(s)</span></summary><div class="teacher-grade-activities">' + learnerMarkup + '</div></details>';
      }).join("");
      target.innerHTML = '<nav id="teacherPortfoliosBreadcrumb" class="teacher-breadcrumb" aria-label="Navigation path"></nav><div id="teacherPortfoliosHierarchy"></div><div id="teacherPortfoliosData" hidden>' + (gradeMarkup || '<p class="editor-empty">No student accounts found.</p>') + '</div>';
      const portfoliosNav=document.getElementById("teacherPortfoliosHierarchy"),portfoliosData=document.getElementById("teacherPortfoliosData");
      let portfolioGrade=null,portfolioSection=null,portfolioType=null;
      const portfolioRowsForGrade=g=>submissions.filter(row=>Number((students||[]).find(st=>st.id===row.student_id)?.grade)===Number(g));
      const renderPortfolioGrades=()=>{
        portfoliosData.hidden=true;
        renderTeacherBreadcrumb("teacherPortfoliosBreadcrumb",[{label:"Students Portfolios",action:renderPortfolioGrades},{label:"Choose a grade"}]);
        const grades=[...new Set((students||[]).map(st=>Number(st.grade)||0))].sort((a,b)=>a-b);
        portfoliosNav.innerHTML='<div class="all-exercises-grid">'+grades.map(g=>'<button class="type-card all-exercises-large-card" data-portfolio-grade="'+g+'"><span class="type-number">'+g+'</span><span><strong>Grade '+g+'</strong><small>'+portfolioRowsForGrade(g).length+' submitted activity record(s)</small></span></button>').join("")+'</div>';
      };
      const renderPortfolioSections=g=>{
        portfolioGrade=g;portfoliosData.hidden=true;
        renderTeacherBreadcrumb("teacherPortfoliosBreadcrumb",[{label:"Students Portfolios",action:renderPortfolioGrades},{label:"Grade "+g},{label:"Choose a section"}]);
        const rows=portfolioRowsForGrade(g),sections=[...new Set(rows.map(row=>exerciseMap.get(row.exercise_id)?.section).filter(Boolean))].sort();
        portfoliosNav.innerHTML='<div class="all-exercises-grid">'+sections.map(section=>'<button class="type-card all-exercises-large-card" data-portfolio-section="'+escapeHtml(section)+'"><span class="type-number">›</span><span><strong>'+escapeHtml(section)+'</strong></span></button>').join("")+'</div>';
      };
      const renderPortfolioTypes=section=>{
        portfolioSection=section;portfoliosData.hidden=true;
        renderTeacherBreadcrumb("teacherPortfoliosBreadcrumb",[{label:"Students Portfolios",action:renderPortfolioGrades},{label:"Grade "+portfolioGrade,action:()=>renderPortfolioSections(portfolioGrade)},{label:section},{label:"Choose a type"}]);
        const rows=portfolioRowsForGrade(portfolioGrade).filter(row=>exerciseMap.get(row.exercise_id)?.section===section),types=[...new Set(rows.map(row=>exerciseMap.get(row.exercise_id)?.question_type).filter(Boolean))].sort();
        portfoliosNav.innerHTML='<div class="all-exercises-grid">'+types.map(type=>'<button class="type-card all-exercises-large-card" data-portfolio-type="'+escapeHtml(type)+'"><span class="type-number">›</span><span><strong>'+escapeHtml(type)+'</strong></span></button>').join("")+'</div>';
      };
      const renderPortfolioActivities=type=>{
        portfolioType=type;portfoliosData.hidden=true;
        renderTeacherBreadcrumb("teacherPortfoliosBreadcrumb",[{label:"Students Portfolios",action:renderPortfolioGrades},{label:"Grade "+portfolioGrade,action:()=>renderPortfolioSections(portfolioGrade)},{label:portfolioSection,action:()=>renderPortfolioTypes(portfolioSection)},{label:type}]);
        const rows=portfolioRowsForGrade(portfolioGrade).filter(row=>{const ex=exerciseMap.get(row.exercise_id)||{};return ex.section===portfolioSection&&ex.question_type===type;});
        const ids=[...new Set(rows.map(row=>row.exercise_id))];
        portfoliosNav.innerHTML='<div class="all-exercises-activity-list">'+ids.map(id=>{const ex=exerciseMap.get(id)||{};return '<button class="exercise-row" data-portfolio-activity="'+escapeHtml(id)+'"><strong>'+escapeHtml(ex.title||"Untitled activity")+'</strong><small>'+rows.filter(row=>row.exercise_id===id).length+' student submission(s)</small></button>';}).join("")+'</div>';
      };
      const showPortfolioActivity=id=>{
        portfoliosNav.innerHTML="";portfoliosData.hidden=false;
        portfoliosData.querySelectorAll("[data-portfolio-exercise]").forEach(node=>{node.hidden=node.dataset.portfolioExercise!==id;});
        portfoliosData.querySelectorAll(".teacher-portfolio-student").forEach(node=>{node.hidden=!node.querySelector('[data-portfolio-exercise="'+id+'"]');});
        portfoliosData.querySelectorAll(".teacher-grade-group").forEach(node=>{node.hidden=node.querySelector('[data-portfolio-exercise="'+id+'"]')===null;if(!node.hidden)node.open=true;});
        const ex=exerciseMap.get(id)||{};
        renderTeacherBreadcrumb("teacherPortfoliosBreadcrumb",[{label:"Students Portfolios",action:renderPortfolioGrades},{label:"Grade "+portfolioGrade,action:()=>renderPortfolioSections(portfolioGrade)},{label:portfolioSection,action:()=>renderPortfolioTypes(portfolioSection)},{label:portfolioType,action:()=>renderPortfolioActivities(portfolioType)},{label:ex.title||"Activity"}]);
      };
      portfoliosNav.onclick=event=>{
        const g=event.target.closest("[data-portfolio-grade]");if(g){renderPortfolioSections(Number(g.dataset.portfolioGrade));return;}
        const sec=event.target.closest("[data-portfolio-section]");if(sec){renderPortfolioTypes(sec.dataset.portfolioSection);return;}
        const type=event.target.closest("[data-portfolio-type]");if(type){renderPortfolioActivities(type.dataset.portfolioType);return;}
        const activity=event.target.closest("[data-portfolio-activity]");if(activity)showPortfolioActivity(activity.dataset.portfolioActivity);
      };
      renderPortfolioGrades();
      status.textContent = (students || []).length + " student portfolio(s) · " + submissions.length + " submitted activity record(s).";
      target.onclick = event => {
        const button = event.target.closest("[data-print-student-report]");
        if (!button) return;
        const record = portfolioData.get(button.dataset.printStudentReport);
        if (!record) return;
        const { student, rows, summary } = record;
        const reportRows = rows.map(submission => {
          const exercise = exerciseMap.get(submission.exercise_id) || {};
          const state = submission.grading_status === "pending" ? "Awaiting teacher review" :
            submission.grading_status === "graded" ? "Marked" : "Auto-marked";
          const score = submission.score !== null && submission.score !== undefined
            ? String(submission.score) + " / " + String(submission.max_score ?? submission.total_questions ?? "—") : "Not available";
          return '<tr><td>' + escapeHtml(exercise.title || "Untitled activity") + '</td><td>' +
            escapeHtml(exercise.section || "") + '</td><td>' +
            escapeHtml(submission.submitted_at ? new Date(submission.submitted_at).toLocaleDateString() : "—") +
            '</td><td>' + escapeHtml(score) + '</td><td>' + escapeHtml(state) + '</td></tr>';
        }).join("");
        const printWindow = window.open("", "_blank");
        if (!printWindow) { alert("Please allow pop-ups to print the student report."); return; }
        printWindow.document.write('<!doctype html><html><head><meta charset="utf-8"><title>Student Portfolio</title><style>body{font-family:Arial,sans-serif;padding:28px;color:#202b40}h1{margin-bottom:4px}p{color:#596579}.summary{display:flex;gap:20px;flex-wrap:wrap;margin:24px 0}.summary div{border:1px solid #dce2eb;padding:12px;border-radius:8px}table{width:100%;border-collapse:collapse;margin-top:18px}th,td{border:1px solid #dce2eb;padding:10px;text-align:left;font-size:13px}th{background:#f2f5fa}@media print{body{padding:0}}</style></head><body><h1>Student Activity Report</h1><p>English Check · Generated ' +
          escapeHtml(new Date().toLocaleDateString()) + '</p><h2>' + escapeHtml(student.full_name || "") +
          '</h2><p>Student code: ' + escapeHtml(student.student_code || "") + ' · Grade ' +
          escapeHtml(student.grade) + ' · Semester ' + escapeHtml(student.semester) +
          '</p><div class="summary"><div>Activities submitted: <strong>' + summary.total +
          '</strong></div><div>Awaiting marking: <strong>' + summary.pending +
          '</strong></div><div>Marked: <strong>' + summary.marked +
          '</strong></div><div>Recorded score rate: <strong>' +
          (summary.percentage === null ? "—" : summary.percentage + "%") +
          '</strong></div></div><h3>Activity record</h3><table><thead><tr><th>Activity</th><th>Section</th><th>Date</th><th>Score</th><th>Status</th></tr></thead><tbody>' +
          (reportRows || '<tr><td colspan="5">No submitted activities yet.</td></tr>') +
          '</tbody></table></body></html>');
        printWindow.document.close();
        printWindow.focus();
        printWindow.print();
      };
    } catch (error) {
      console.error("Unable to load student portfolios:", error);
      target.innerHTML = '<p class="editor-error">Unable to load student portfolios. Please refresh and try again.</p>';
      status.textContent = error.message || "Loading failed.";
    }
  };

  const showTeacherPanel = (email) => {
    allExercisesReturnToList = false; deletedItemsReturnToList = false;
    teacherSessionActive = true; currentStudentProfile = null; setStudentHeader();
    setView(`
      <button class="back-link" data-action="home">← Back to home</button>
      <div class="teacher-panel">
        <p class="eyebrow">ENGLISH CHECK · ADMINISTRATION</p>
        <h2 class="view-title">Teacher Panel</h2>
        <p class="view-description">Signed in as <strong>${escapeHtml(email)}</strong></p>
        <div class="teacher-tools-heading"><div><h3>Exercise management</h3><p>Create, edit and publish exercises. Answer keys remain in a separate protected table.</p></div>
        <div class="teacher-dashboard-grid">
          <button type="button" class="teacher-dashboard-card teacher-dashboard-add" id="addExerciseButton"><span class="teacher-dashboard-icon">＋</span><strong>Add Exercise</strong><small>Create a new exercise</small></button>
          <button type="button" class="teacher-dashboard-card" id="editExerciseButton"><span class="teacher-dashboard-icon">✎</span><strong>Edit Exercise</strong><small>Find an activity by grade, section and type</small></button>
          <button type="button" class="teacher-dashboard-card" id="deletedItemsButton"><span class="teacher-dashboard-icon">▤</span><strong>Deleted Items</strong><small>Review and restore exercises</small></button>
           <button type="button" class="teacher-dashboard-card" id="practiceZoneButton"><span class="teacher-dashboard-icon">▦</span><strong>Practice Zone</strong><small>Browse grades, sections and exercises</small></button>
          <button type="button" class="teacher-dashboard-card" id="showTeacherSubmissionsButton"><span class="teacher-dashboard-icon">▤</span><strong>Student Results &amp; Submissions</strong><small>Review student work and scores</small></button>
          <button type="button" class="teacher-dashboard-card" id="showStudentPortfoliosButton"><span class="teacher-dashboard-icon">▣</span><strong>Student Portfolios &amp; Reports</strong><small>View student portfolios and reports</small></button>
          <button type="button" class="teacher-dashboard-card" id="previewAsStudentButton"><span class="teacher-dashboard-icon">◉</span><strong>Preview as Student</strong><small>See the student learning view</small></button>
          <button type="button" class="teacher-dashboard-card" id="toggleManualStudentPanelButton"><span class="teacher-dashboard-icon">＋</span><strong>Add Students</strong><small>Add student accounts manually</small></button>
          <button type="button" class="teacher-dashboard-card" id="toggleStudentImportButton"><span class="teacher-dashboard-icon">⇧</span><strong>Import Students from Excel</strong><small>Import a student list</small></button>
          <button type="button" class="teacher-dashboard-card" id="toggleStudentListButton"><span class="teacher-dashboard-icon">☷</span><strong>Student List</strong><small>View and manage student accounts</small></button>
          <div class="teacher-dashboard-card teacher-dashboard-future" aria-label="Reserved for a future feature"><span class="teacher-dashboard-icon">＋</span><strong>Future Addition</strong><small>Reserved for a future feature</small></div>
          <div class="teacher-dashboard-card teacher-dashboard-future" aria-label="Reserved for a future feature"><span class="teacher-dashboard-icon">＋</span><strong>Future Addition</strong><small>Reserved for a future feature</small></div>
        </div></div></div><div id="manualStudentPanel" class="student-import-panel" hidden><h3>Add students manually</h3><p>Enter one student name per line, then select the grade and semester. Student codes and temporary passwords will be generated automatically.</p><form id="manualStudentForm"><div class="editor-meta-grid"><label>Grade<select name="grade" required>${[1,2,3,4,5,6,7,8,9,10,11,12].map(g => `<option value="${g}">Grade ${g}</option>`).join("")}</select></label><label>Semester<select name="semester" required><option value="1">Semester 1</option><option value="2">Semester 2</option></select></label></div><label class="manual-student-names-label">Student names<textarea id="manualStudentNames" rows="7" placeholder="Enter one student name per line" required></textarea></label><label class="manual-student-names-label">Student phone numbers (optional)<textarea id="manualStudentPhones" rows="7" placeholder="Enter one phone number per line, in the same order as the names"></textarea></label><p class="view-description">If you add phone numbers, enter one line for each student. Leave a line blank if a student has no phone number.</p><p id="manualStudentPreview" role="status">0 student name(s) entered.</p><button type="submit" class="teacher-submit" id="addManualStudentsButton">Add students</button><p id="manualStudentMessage" role="status"></p></form></div><div id="teacherStudentPanel" class="student-import-panel" hidden><h3>Registered students</h3><p>Search by student name or code, or filter the list by grade and semester.</p><div class="student-list-filters"><label>Search<input id="studentListSearch" type="search" placeholder="Student name or code"></label><label>Grade<select id="studentListGrade"><option value="">All grades</option>${[1,2,3,4,5,6,7,8,9,10,11,12].map(g => `<option value="${g}">Grade ${g}</option>`).join("")}</select></label><label>Semester<select id="studentListSemester"><option value="">All semesters</option><option value="1">Semester 1</option><option value="2">Semester 2</option></select></label><button type="button" class="edit-exercise-button" id="refreshStudentListButton">Refresh</button></div><p id="teacherStudentStatus" role="status"></p><div id="teacherStudentList" class="teacher-student-list"><p>Open the student list to load records.</p></div></div><div id="studentImportPanel" class="student-import-panel" hidden><h3>Import students from Excel</h3><p>Required columns: Student Name, Grade, Semester. Student Phone is optional. Maximum 200 rows per upload.</p><input id="studentExcelFile" type="file" accept=".xlsx,.xls,.csv"><div id="studentImportPreview" role="status"></div><button type="button" class="teacher-submit" id="importStudentsButton" disabled>Import students</button><p id="studentImportMessage" role="status"></p></div>
        <div id="teacherStudentPortfoliosPanel" class="student-import-panel" hidden><h3>Student Portfolios &amp; Reports</h3><p>Each student has one portfolio containing all submitted activities. Open a student to review work or print a summary report.</p><p id="teacherStudentPortfoliosStatus" role="status"></p><div id="teacherStudentPortfoliosList"></div><button type="button" class="edit-exercise-button" id="refreshTeacherStudentPortfoliosButton">Refresh portfolios</button></div><div id="teacherSubmissionsPanel" class="student-import-panel" hidden><h3>Student Results &amp; Submissions</h3><p>Review submitted answers, automatic scores and marking status. This screen does not change saved results.</p><p id="teacherSubmissionsStatus" role="status"></p><div id="teacherSubmissionsList"></div><button type="button" class="edit-exercise-button" id="refreshTeacherSubmissionsButton">Refresh results</button></div><div id="teacherExerciseList" class="teacher-exercise-list" hidden><p>Loading exercises...</p></div><div id="allExercisesPanel" class="student-import-panel" hidden><h3>Practice Zone</h3><nav id="allExercisesPath" class="teacher-breadcrumb" aria-label="Navigation path"></nav><div id="allExercisesContent"></div></div><div id="deletedItemsPanel" class="student-import-panel" hidden><h3>Deleted Items</h3><p>Deleted activities are kept here. Their submissions and results are not deleted.</p><p id="deletedItemsStatus" role="status"></p><nav id="deletedItemsPath" class="teacher-breadcrumb" aria-label="Navigation path"></nav><div id="deletedItemsList"></div></div>
        <button class="teacher-submit teacher-logout" id="teacherLogoutButton" type="button">Log out</button>
      </div>`);
    document.getElementById("showTeacherSubmissionsButton")?.addEventListener("click", () => {
      const panel = document.getElementById("teacherSubmissionsPanel");
      if (!panel) return;
      panel.hidden = !panel.hidden;
      if (!panel.hidden) loadTeacherSubmissions();
    });
    document.getElementById("refreshTeacherSubmissionsButton")?.addEventListener("click", loadTeacherSubmissions);
    document.getElementById("showStudentPortfoliosButton")?.addEventListener("click", () => {
      const panel = document.getElementById("teacherStudentPortfoliosPanel");
      if (!panel) return;
      panel.hidden = !panel.hidden;
      if (!panel.hidden) loadStudentPortfolios();
    });
    document.getElementById("refreshTeacherStudentPortfoliosButton")?.addEventListener("click", loadStudentPortfolios);
    document.getElementById("addExerciseButton")?.addEventListener("click", () => { allExercisesReturnToList=false; deletedItemsReturnToList=false; showAddExerciseGrades(); });
    document.getElementById("previewAsStudentButton")?.addEventListener("click", showTeacherPreviewGrades);
    document.getElementById("toggleManualStudentPanelButton")?.addEventListener("click", () => { const panel = document.getElementById("manualStudentPanel"); if (panel) panel.hidden = !panel.hidden; });
    document.getElementById("toggleStudentImportButton")?.addEventListener("click", showStudentImport);
    document.getElementById("toggleStudentListButton")?.addEventListener("click", () => {
      const panel = document.getElementById("teacherStudentPanel");
      if (!panel) return;
      panel.hidden = !panel.hidden;
      if (!panel.hidden && !panel.dataset.loaded) {
        panel.dataset.loaded = "true";
        loadTeacherStudents();
      }
    });
    document.getElementById("refreshStudentListButton")?.addEventListener("click", loadTeacherStudents);
    document.getElementById("practiceZoneButton")?.addEventListener("click", async () => {
      allExercisesReturnToList=false; deletedItemsReturnToList=false; allExercisesEditMode=false;
      enterPracticeZonePage(email);
      await renderAllExercisesGrades();
    });
    document.getElementById("deletedItemsButton")?.addEventListener("click", () => {
      allExercisesReturnToList=false; deletedItemsReturnToList=false;
      const panel = document.getElementById("deletedItemsPanel");
      const allPanel = document.getElementById("allExercisesPanel");
      const list = document.getElementById("teacherExerciseList");
      if (allPanel) allPanel.hidden = true;
      if (list) list.hidden = true;
      if (panel) panel.hidden = !panel.hidden;
      if (panel && !panel.hidden) loadDeletedExercises();
    });
    setupManualStudentEntry();
    setupStudentImport();
    const exerciseList = document.getElementById("teacherExerciseList");
    document.getElementById("editExerciseButton")?.addEventListener("click", () => {
      allExercisesReturnToList=false; deletedItemsReturnToList=false; allExercisesEditMode=true;
      const deleted = document.getElementById("deletedItemsPanel");
      const allPanel = document.getElementById("allExercisesPanel");
      if (deleted) deleted.hidden = true;
      if (exerciseList) exerciseList.hidden = true;
      if (!allPanel) return;
      allPanel.hidden = !allPanel.hidden;
      allExercisesEditMode=true;
      if (!allPanel.hidden) renderAllExercisesGrades();
    });
    document.getElementById("teacherLogoutButton")?.addEventListener("click", async () => {
      await supabaseClient.auth.signOut();
      teacherSessionActive = false;
      showHome();
    });
    loadTeacherExercises();
  };

  const showTeacherLogin = (message = "") => {
    setView(`
      <button class="back-link" data-action="home">← Back to home</button>
      <div class="teacher-login-wrap">
        <div class="teacher-login-card">
          <div class="teacher-login-mark">EC</div>
          <p class="eyebrow">ENGLISH CHECK · ADMINISTRATION</p>
          <h2 class="view-title">Teacher Login</h2>
          <p class="view-description">Sign in to manage exercises, answer keys and student progress.</p>
          <form class="teacher-login-form" id="teacherLoginForm">
            <label for="teacherEmail">Email address</label>
            <input id="teacherEmail" type="email" placeholder="Enter your teacher email" autocomplete="username" value="${TEACHER_EMAIL}" required>
            <label for="teacherPassword">Password</label>
            <input id="teacherPassword" type="password" placeholder="Enter your password" autocomplete="current-password" required>
            <button class="teacher-submit" type="submit">Login</button>
            <p class="teacher-login-error" id="teacherLoginError" role="alert">${message}</p>
          </form>
          <p class="login-setup-note">Use the teacher account created in Supabase.</p>
        </div>
      </div>`);

    document.getElementById("teacherLoginForm")?.addEventListener("submit", async (event) => {
      event.preventDefault();
      const button = event.currentTarget.querySelector('button[type="submit"]');
      const errorBox = document.getElementById("teacherLoginError");
      const email = document.getElementById("teacherEmail").value.trim().toLowerCase();
      const password = document.getElementById("teacherPassword").value;
      if (!supabaseClient) {
        errorBox.textContent = "The sign-in service could not be loaded. Please refresh and try again.";
        return;
      }
      button.disabled = true;
      button.textContent = "Signing in...";
      errorBox.textContent = "";
      const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
      if (error) {
        errorBox.textContent = "Sign-in failed. Please check your email and password.";
        button.disabled = false;
        button.textContent = "Login";
        return;
      }
      if ((data.user?.email || "").toLowerCase() !== TEACHER_EMAIL) {
        await supabaseClient.auth.signOut();
        errorBox.textContent = "This account is not authorised for the teacher area.";
        button.disabled = false;
        button.textContent = "Login";
        return;
      }
      showTeacherPanel(data.user.email);
    });
  };

  const openTeacherArea = async () => {
    if (!supabaseClient) { showTeacherLogin("The sign-in service could not be loaded. Please refresh and try again."); return; }
    const { data } = await supabaseClient.auth.getSession();
    if (data.session?.user?.email?.toLowerCase() === TEACHER_EMAIL) showTeacherPanel(data.session.user.email);
    else showTeacherLogin();
  };

  const showListeningTypes = async () => {
    if (!currentStudentProfile) { showStudentLogin("Please log in to continue."); return; }
    setView('<button class="back-link" data-action="home">← Back to home</button><p class="eyebrow">ENGLISH CHECK · STUDENT AREA</p><h2 class="view-title">Listening practice</h2><p class="view-description">Loading the published listening activities for your grade...</p><div id="studentListeningTypes"></div>');
    const target = document.getElementById("studentListeningTypes");
    const { data, error } = await supabaseClient.from("exercises")
      .select("question_type")
      .eq("grade", currentStudentProfile.grade)
      .eq("semester", currentStudentProfile.semester)
      .eq("section", "Listening")
      .eq("is_published", true)
      .eq("is_active", true);
    if (!target) return;
    if (error) { target.textContent = "Unable to load activities. Please refresh and try again."; return; }
    const types = [...new Set((data || []).map(x => x.question_type).filter(Boolean))];
    if (!types.length) { target.innerHTML = '<p class="editor-empty">There are no published listening activities for your grade and semester yet.</p>'; return; }
    target.innerHTML = '<div class="type-grid">' + types.map(type =>
      '<button class="type-card" data-type="' + escapeHtml(type) + '"><strong>' + escapeHtml(type) + '</strong><span>Open exercises →</span></button>'
    ).join("") + '</div>';
  };

  const showReadingTypes = () => {
    if (!currentStudentProfile) { showStudentLogin("Please log in to continue."); return; }
    setView('<button class="back-link" data-action="home">← Back to home</button><p class="eyebrow">ENGLISH CHECK · STUDENT AREA</p><h2 class="view-title">Reading practice</h2><p class="view-description">Choose a reading activity.</p><div class="type-grid">' +
      (Number(currentStudentProfile.grade) === 10 ? ["Reading 1", "Reading 2"] : ["Reading 1", "Reading 2", "Reading 3"]).map(type =>
        '<button type="button" class="type-card" data-section-type="' + type + '" data-parent-section="Reading"><strong>' + type + '</strong><span>Open exercises →</span></button>'
      ).join("") + '</div>');
  };

  const showModelExamTypes=async()=>{
    if(!currentStudentProfile){showStudentLogin("Please log in to continue.");return;}
    const grade=Number(currentStudentProfile.grade);
    let types=grade===10?["Listening 1","Listening 2","Grammar","Vocabulary","Reading 1","Reading 2","Writing 1","Writing 2"]:[];
    if(!types.length){
      const {data,error}=await supabaseClient.from("exercises").select("question_type").eq("grade",grade).eq("semester",currentStudentProfile.semester).eq("section","Exams Models").eq("is_published",true).eq("is_active",true);
      if(error){setView('<button class="back-link" data-action="home">← Back to home</button><p class="editor-error">Unable to load model exam sections.</p>');return;}
      types=[...new Set((data||[]).map(x=>x.question_type).filter(Boolean))].sort();
    }
    setView('<button class="back-link" data-action="home">← Back to home</button><p class="eyebrow">ENGLISH CHECK · MODEL EXAMS</p><h2 class="view-title">Grade '+grade+' · Model Exams</h2><p class="view-description">Choose a section.</p><div class="type-grid">'+types.map(type=>'<button class="type-card" data-type="'+escapeHtml(type)+'" data-parent-section="Exams Models"><strong>'+escapeHtml(type)+'</strong><span>Open exercises →</span></button>').join("")+'</div>');
  };

  const showSectionExercises = async (section) => {
    if (!currentStudentProfile) { showStudentLogin("Please log in to continue."); return; }
    setView('<button class="back-link" data-action="home">← Back to home</button><p class="eyebrow">ENGLISH CHECK · ' + escapeHtml(section) + '</p><h2 class="view-title">' + escapeHtml(section) + '</h2><div id="sectionExerciseList">Loading activities...</div>');
    const target = document.getElementById("sectionExerciseList");
    const { data, error } = await supabaseClient.from("exercises").select("id,title,exercise_number,question_type,available_at,time_limit_minutes")
      .eq("grade", currentStudentProfile.grade).eq("semester", currentStudentProfile.semester).eq("section", section)
      .eq("is_published", true).eq("is_active", true).order("exercise_number", { ascending: true });
    if (!target) return;
    if (error) { target.textContent = "Unable to load activities. Please refresh and try again."; return; }
    if (!data?.length) { target.innerHTML = '<p class="editor-empty">No published activities are available here yet.</p>'; return; }
    const { data: submissions, error: submissionError } = await supabaseClient.from("exercise_submissions")
      .select("exercise_id,score,max_score,grading_status,submitted_at,retry_available_at")
      .eq("student_id", currentStudentProfile.id).in("exercise_id", data.map(item => item.id)).order("submitted_at", { ascending: false });
    if (submissionError) { target.textContent = "Unable to load your activity status."; return; }
    const latest = new Map();
    (submissions || []).forEach(row => { if (!latest.has(row.exercise_id)) latest.set(row.exercise_id, row); });
    target.innerHTML = '<div class="exercise-list">' + data.map(item => {
      const row = latest.get(item.id), opensAt = item.available_at ? new Date(item.available_at).getTime() : 0;
      const opensLater = opensAt > Date.now(), retryAt = row?.retry_available_at ? new Date(row.retry_available_at).getTime() : 0;
      const retryLater = Boolean(row) && retryAt > Date.now();
      const pending = row && !["graded","marked","completed","not_required"].includes(String(row.grading_status || "").toLowerCase());
      const grade = pending ? "Awaiting teacher review" : row && row.score !== null && row.score !== undefined
        ? "Your grade: " + row.score + (row.max_score !== null ? " / " + row.max_score : "") : row ? "Submitted" : "Not attempted";
      const timing = opensLater ? '<small>Opens in <span data-open-countdown="' + opensAt + '">' + formatRemainingTime(opensAt-Date.now()) + '</span></small>'
        : retryLater ? '<small>Reopens in <span data-retry-countdown="' + retryAt + '">' + formatRemainingTime(retryAt-Date.now()) + '</span></small><small>Next attempt: ' + new Date(retryAt).toLocaleString() + '</small>'
        : row ? '<small class="exercise-reopen-ready">Available to try again now</small>' : '';
      return '<button type="button" class="exercise-card' + (row ? ' has-submission' : '') + '" data-exercise-id="' + item.id + '"><strong>' +
        escapeHtml(item.title) + '</strong><span>' + escapeHtml(item.question_type || section) + '</span><span class="exercise-grade">' +
        escapeHtml(grade) + '</span>' + timing + (opensLater ? '<small>Not open yet</small>' : '') + '</button>';
    }).join("") + '</div>';
    const timers = target.querySelectorAll("[data-open-countdown],[data-retry-countdown]");
    if (timers.length) {
      const timer = window.setInterval(() => {
        if (!document.body.contains(target)) { window.clearInterval(timer); return; }
        let refresh=false;
        timers.forEach(node => { const remaining=Number(node.dataset.openCountdown || node.dataset.retryCountdown)-Date.now(); node.textContent=formatRemainingTime(remaining); if(remaining<=0)refresh=true; });
        if(refresh){window.clearInterval(timer);showSectionExercises(section);}
      },1000);
    }
  };

  const showExercises = async (type, section = "Listening") => {
    if (!currentStudentProfile) { showStudentLogin("Please log in to continue."); return; }
    setView('<button class="back-link" data-action="' + (section === "Reading" ? "reading-types" : section === "Exams Models" ? "model-types" : "types") + '">← Back to ' + escapeHtml(section) + '</button><p class="eyebrow">' + escapeHtml(section.toUpperCase()) + ' PRACTICE</p><h2 class="view-title">' + escapeHtml(type) + '</h2><p class="view-description">Loading published exercises...</p><div id="studentExerciseList"></div>');
    const target=document.getElementById("studentExerciseList");
    const {data,error}=await supabaseClient.from("exercises").select("id,title,exercise_number,available_at,time_limit_minutes")
      .eq("grade",currentStudentProfile.grade).eq("semester",currentStudentProfile.semester).eq("section",section).eq("question_type",type)
      .eq("is_published",true).eq("is_active",true).order("exercise_number",{ascending:true});
    if(!target)return;if(error){target.textContent="Unable to load exercises. Please refresh and try again.";return;}
    if(!data?.length){target.innerHTML='<p class="editor-empty">No published exercises are available in this section yet.</p>';return;}
    const {data:submissions,error:submissionError}=await supabaseClient.from("exercise_submissions")
      .select("exercise_id,score,max_score,grading_status,submitted_at,retry_available_at").eq("student_id",currentStudentProfile.id)
      .in("exercise_id",data.map(ex=>ex.id)).order("submitted_at",{ascending:false});
    if(submissionError){target.textContent="Unable to load your results. Please refresh and try again.";return;}
    const latestByExercise=new Map();(submissions||[]).forEach(row=>{if(!latestByExercise.has(row.exercise_id))latestByExercise.set(row.exercise_id,row);});
    target.innerHTML='<div class="exercise-list">'+data.map(ex=>{
      const submission=latestByExercise.get(ex.id),opensAt=ex.available_at?new Date(ex.available_at).getTime():0,opensLater=opensAt>Date.now();
      const retryAt=submission?.retry_available_at?new Date(submission.retry_available_at).getTime():0,retryLater=Boolean(submission)&&retryAt>Date.now();
      const pending=submission&&!["graded","marked","completed","not_required"].includes(String(submission.grading_status||"").toLowerCase());
      const resultLabel=!submission?"Not attempted":pending?"Awaiting teacher review":submission.score!==null&&submission.score!==undefined
        ?"Your grade: "+submission.score+(submission.max_score!==null?" / "+submission.max_score:""):"Submitted";
      const timing=opensLater?'<small>Opens in <span data-open-countdown="'+opensAt+'">'+formatRemainingTime(opensAt-Date.now())+'</span></small>'
        :retryLater?'<small>Reopens in <span data-retry-countdown="'+retryAt+'">'+formatRemainingTime(retryAt-Date.now())+'</span></small>'
        :submission?'<small class="exercise-reopen-ready">Available to try again now</small>':'';
      return '<button type="button" class="exercise-row'+(submission?' has-submission':'')+'" data-exercise-id="'+ex.id+'"><strong>'+
        escapeHtml(ex.title||("Exercise "+ex.exercise_number))+'</strong><small class="exercise-grade">'+escapeHtml(resultLabel+(ex.time_limit_minutes?" · "+ex.time_limit_minutes+" minutes":""))+
        '</small>'+timing+(opensLater?'<small>Not open yet</small>':'<span class="exercise-arrow">→</span>')+'</button>';
    }).join("")+'</div>';
    const timers=target.querySelectorAll("[data-open-countdown],[data-retry-countdown]");
    if(timers.length){const timer=window.setInterval(()=>{if(!document.body.contains(target)){window.clearInterval(timer);return;}let refresh=false;
      timers.forEach(node=>{const remaining=Number(node.dataset.openCountdown||node.dataset.retryCountdown)-Date.now();node.textContent=formatRemainingTime(remaining);if(remaining<=0)refresh=true;});
      if(refresh){window.clearInterval(timer);showExercises(type,section);}},1000);}
  };

  const showStudentResults = async () => {
    if(!currentStudentProfile){showStudentLogin("Please log in to continue.");return;}
    setView('<button class="back-link" data-action="home">← Back to home</button><p class="eyebrow">ENGLISH CHECK · STUDENT AREA</p><h2 class="view-title">My Results</h2><p class="view-description">Review your submitted work, grades and teacher feedback.</p><div id="myResultsList">Loading your results...</div>');
    const target=document.getElementById("myResultsList");
    const {data:submissions,error}=await supabaseClient.from("exercise_submissions")
      .select("id,exercise_id,answers,feedback,score,total_questions,max_score,grading_status,submitted_at,retry_available_at,manual_score,auto_score,teacher_feedback,correction_items,motivational_message,graded_at")
      .eq("student_id",currentStudentProfile.id).order("submitted_at",{ascending:false});
    if(!target)return;if(error){target.innerHTML='<p class="editor-error">Unable to load your results. Please refresh and try again.</p>';return;}
    if(!submissions?.length){target.innerHTML='<p class="editor-empty">You have not submitted any activities yet.</p>';return;}
    const ids=[...new Set(submissions.map(row=>row.exercise_id))];
    const {data:exercises,error:exerciseError}=await supabaseClient.from("exercises").select("id,title,section,question_type,content").in("id",ids);
    if(exerciseError){target.innerHTML='<p class="editor-error">Your results were loaded, but activity details could not be retrieved.</p>';return;}
    const map=new Map((exercises||[]).map(row=>[row.id,row]));
    const cards=submissions.map((submission,index)=>{
      const exercise=map.get(submission.exercise_id)||{},status=String(submission.grading_status||"").toLowerCase();
      const pending=!["graded","marked","completed","not_required"].includes(status);
      const score=pending?"Awaiting teacher review":submission.score!==null&&submission.score!==undefined
        ?String(submission.score)+" / "+String(submission.max_score??submission.total_questions??"—"):"Submitted";
      let questions=exercise.content||[];if(typeof questions==="string"){try{questions=JSON.parse(questions);}catch(_){questions=[];}}
      const answer=submission.answers?.response
        ?'<div class="result-answer"><strong>Your answer</strong><p>'+escapeHtml(submission.answers.response)+'</p></div>'
        :(Array.isArray(questions)?questions.map((q,i)=>{
          const selected=submission.answers?.[String(i)],fb=Array.isArray(submission.feedback)?submission.feedback.find(x=>Number(x.index)===i):null;
          const answerText=q.type === "short_answer" ? (selected ?? "No answer") : (Number.isInteger(Number(selected)) ? q.options?.[Number(selected)] : (selected ?? "No answer"));
          const correct=fb ? (q.type === "short_answer" ? fb.correct : (Number.isInteger(Number(fb.correct)) ? q.options?.[Number(fb.correct)] : null)) : null;
          return '<div class="result-answer"><strong>Q'+(i+1)+'. '+escapeHtml(q.prompt||q.text||"")+'</strong><p>Your answer: '+escapeHtml(answerText??"No answer")+'</p>'+
            (correct!==null?'<p>Correct answer: '+escapeHtml(correct)+'</p><p>'+(fb.is_correct?'✓ Correct':'✗ Incorrect')+'</p>':'')+'</div>';
        }).join(""):'<p>Answer details are not available.</p>');
      const corrections=Array.isArray(submission.correction_items)&&submission.correction_items.length?'<ul class="result-comment-list">'+submission.correction_items.map(item=>'<li>'+escapeHtml(item)+'</li>').join("")+'</ul>':'';
      const teacher=submission.teacher_feedback||corrections?'<div class="result-feedback"><strong>Teacher comments</strong>'+corrections+(submission.teacher_feedback?'<p>'+escapeHtml(submission.teacher_feedback)+'</p>':'')+'</div>':'';
      const motivation=submission.motivational_message?'<div class="result-motivation"><strong>A message for you</strong><p>'+escapeHtml(submission.motivational_message)+'</p></div>':'';
      const retry=submission.retry_available_at?new Date(submission.retry_available_at).getTime():0;
      const retryInfo=retry>Date.now()?'<p class="result-retry">Next attempt: '+new Date(retry).toLocaleString()+'</p>':'<p class="result-retry">Available to try again now</p>';
      return '<details class="student-result-card" '+(index===0?'open':'')+'><summary><span><strong>'+escapeHtml(exercise.title||"Activity")+'</strong><small>'+
        escapeHtml(exercise.section||"")+' · '+escapeHtml(exercise.question_type||"")+'</small></span><span class="student-result-score">'+escapeHtml(score)+'</span></summary>'+
        '<div class="student-result-details"><p>Submitted: '+escapeHtml(submission.submitted_at?new Date(submission.submitted_at).toLocaleString():"—")+
        '</p>'+answer+motivation+teacher+retryInfo+'</div></details>';
    }).join("");
    target.innerHTML='<div class="student-results-list">'+cards+'</div>';
  };

  const formatRemainingTime = (milliseconds) => {
    const totalSeconds = Math.max(0, Math.ceil(milliseconds / 1000));
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    return [days ? days + "d" : "", hours ? hours + "h" : "", minutes ? minutes + "m" : "", seconds + "s"].filter(Boolean).join(" ");
  };

  const showExercise = async (exerciseId) => {
    if (!currentStudentProfile) { showStudentLogin("Please log in to continue."); return; }
    setView('<button class="back-link" data-action="types">← Back to Listening</button><p class="eyebrow">ENGLISH CHECK · EXERCISE</p><h2 class="view-title">Loading exercise...</h2>');
    const { data: exercise, error } = await supabaseClient.from("exercises")
      .select("id,grade,semester,title,question_type,section,instructions,content,retry_delay_minutes,available_at,time_limit_minutes,audio_file_path,max_listens")
      .eq("id", exerciseId)
      .eq("grade", currentStudentProfile.grade)
      .eq("semester", currentStudentProfile.semester)
      .eq("is_published", true)
      .eq("is_active", true)
      .single();
    if (error || !exercise) {
      setView('<button class="back-link" data-action="types">← Back to Listening</button><p class="editor-error">This exercise is unavailable. It may have been unpublished.</p>');
      return;
    }
    const opensAt = exercise.available_at ? new Date(exercise.available_at).getTime() : 0;
    if (opensAt > Date.now()) {
      setView('<button class="back-link" data-action="types">← Back to Listening</button><h2 class="view-title">' + escapeHtml(exercise.title) + '</h2><div class="question-card"><p>This exercise is not available yet.</p><h3>It opens in <span id="exerciseOpenCountdown">' + formatRemainingTime(opensAt - Date.now()) + '</span></h3></div>');
      const openCountdown = document.getElementById("exerciseOpenCountdown");
      const timer = window.setInterval(() => {
        if (!openCountdown || !document.body.contains(openCountdown)) { window.clearInterval(timer); return; }
        const remaining = opensAt - Date.now();
        openCountdown.textContent = formatRemainingTime(remaining);
        if (remaining <= 0) { window.clearInterval(timer); showExercise(exerciseId); }
      }, 1000);
      return;
    }

    const { data: submissions, error: submissionError } = await supabaseClient.from("exercise_submissions")
      .select("student_id,answers,feedback,score,total_questions,max_score,manual_score,auto_score,grading_status,submitted_at,retry_available_at,teacher_feedback,correction_items,motivational_message")
      .eq("student_id", currentStudentProfile.id)
      .eq("exercise_id", exerciseId)
      .order("submitted_at", { ascending: false })
      .limit(1);
    if (submissionError) {
      setView('<button class="back-link" data-action="types">← Back to Listening</button><p class="editor-error">Unable to check your attempt status. Please refresh and try again.</p>');
      return;
    }
    const previous = submissions?.[0];
    const retryAt = previous?.retry_available_at ? new Date(previous.retry_available_at) : null;
    const retryLocked = Boolean(retryAt && retryAt.getTime() > Date.now());
    let questions = exercise.content;
    if (typeof questions === "string") { try { questions = JSON.parse(questions); } catch (_) { questions = []; } }
    if (!Array.isArray(questions) || !questions.length) {
      setView('<p class="editor-error">This exercise has no readable questions.</p>'); return;
    }
    const isGrade12VocabularyPassage = Number(exercise.grade) === 12 && exercise.section === "Grammar and Vocabulary" && exercise.question_type === "Vocabulary" && typeof questions[0]?.passage_text === "string";
    const isGrade12Reading1Student = isGrade12Reading1(exercise.grade, exercise.section, exercise.question_type) && questions.length === 7;
    const isGrade12Reading2Student = isGrade12Reading2(exercise.grade, exercise.section, exercise.question_type) && questions.length === 8 && typeof questions[0]?.passage_text === "string";
    const isGrade12Reading3Student = isGrade12Reading3(exercise.grade, exercise.section, exercise.question_type) && questions.length === 10 && typeof questions[0]?.passage_text === "string";
    const startExercise = async () => {
      const isGrade12ListeningActivity = Number(exercise.grade) === 12 && exercise.section === "Listening" && ["Listening 1", "Listening 2"].includes(exercise.question_type);
      const isGrade12ListeningAudio = isGrade12ListeningActivity && Boolean(exercise.audio_file_path);
      let audioMarkup = "";
      if (isGrade12ListeningAudio) {
        audioMarkup = '<section class="question-card student-audio-player"><h3>Listening audio</h3><audio id="studentListeningAudio" controls preload="none"></audio><p id="studentListeningCount" role="status">You can listen up to ' + Number(exercise.max_listens || 2) + ' times.</p></section>';
      } else if (isGrade12ListeningActivity) {
        audioMarkup = '<section class="question-card student-audio-player"><h3>Listening audio</h3><p class="editor-error">No audio file is attached to this activity. Please contact your teacher.</p></section>';
      }
      const isWriting = exercise.section === "Writing" || questions[0]?.type === "writing";
      const reading1StudentMarkup = isGrade12Reading1Student ? '<div class="reading1-activity" dir="ltr">' + questions.map((q,i) => '<section class="reading1-item"><div class="reading1-passage-box"><strong class="reading1-text-number">Text ' + (i + 1) + '</strong><div class="reading1-passage-text">' + escapeHtml(q.passage_text || "") + '</div></div><div class="reading1-statement-row"><strong>Statement:</strong><span class="reading1-statement">' + escapeHtml(q.text || "") + '</span><div class="reading1-answer-options">' + ["True","False"].map((option,j) => '<label class="reading1-answer-choice"><input required type="radio" name="q' + i + '" value="' + j + '"><span>' + option + '</span></label>').join("") + '</div></div></section>').join("") + '</div>' : "";
      const reading3StudentMarkup = isGrade12Reading3Student ? '<div class="reading3-activity" dir="ltr"><section class="reading3-passage-box"><h3>Read the following text</h3><div>' + escapeHtml(questions[0].passage_text || "") + '</div></section><section class="reading3-question-group"><h3>Answer the following questions</h3>' + questions.slice(0,6).map((q,i) => '<section class="question-card reading3-question"><label for="q' + i + '">(' + (i+1) + ') ' + escapeHtml(q.text || "") + '</label><textarea id="q' + i + '" name="q' + i + '" rows="2" required placeholder="Write a short answer"></textarea><div class="preview-question-feedback" data-student-feedback="' + i + '" aria-live="polite"></div></section>').join("") + '</section><section class="reading3-question-group"><h3>Choose the correct answer</h3>' + questions.slice(6).map((q,j) => { const i=j+6; return '<section class="question-card reading3-question"><h3>(' + (i+1) + ') ' + escapeHtml(q.text || "") + '</h3><div class="answer-options">' + (q.options || []).slice(0,3).map((option,k) => '<label class="answer-option"><input required type="radio" name="q' + i + '" value="' + k + '"><span>' + escapeHtml(option) + '</span></label>').join("") + '</div><div class="preview-question-feedback" data-student-feedback="' + i + '" aria-live="polite"></div></section>'; }).join("") + '</section></div>' : "";
      const reading2StudentMarkup = isGrade12Reading2Student ? '<div class="reading2-activity" dir="ltr"><section class="reading2-passage-box"><h3>Read the following text</h3><div>' + escapeHtml(questions[0].passage_text || "") + '</div></section><div class="reading2-question-list">' + questions.map((q,i) => '<section class="question-card"><h3>(' + (i+1) + ') ' + escapeHtml(q.text || "") + '</h3><div class="answer-options">' + (q.options || []).slice(0,3).map((option,j) => '<label class="answer-option"><input required type="radio" name="q' + i + '" value="' + j + '"><span>' + escapeHtml(option) + '</span></label>').join("") + '</div><div class="preview-question-feedback" data-student-feedback="' + i + '"></div></section>').join("") + '</div></div>' : "";
      const vocabularyStudentMarkup = isGrade12VocabularyPassage
        ? '<div class="vocabulary-activity" dir="ltr"><section class="vocabulary-passage-box"><p>' + escapeHtml(questions[0].passage_text).replace(/\{([1-5])\}/g, '($1) ____') + '</p></section><div class="vocabulary-choice-list">' +
          questions.map((q,i) => '<div class="vocabulary-choice-row"><strong class="vocabulary-item-number">(' + (i+1) + ')</strong><div class="vocabulary-choice-options">' +
            (q.options || []).slice(0,3).map((option,j) => '<label class="vocabulary-choice"><input required type="radio" name="q' + i + '" value="' + j + '"><span>' + escapeHtml(option) + '</span></label>').join("") +
            '</div><div class="preview-question-feedback" data-student-feedback="' + i + '"></div></div>').join("") + '</div></div>'
        : "";
      const task = questions[0] || {};
      const guides = Array.isArray(task.guiding_questions) ? task.guiding_questions : [];
      setView('<button class="back-link" data-action="types">← Back to activities</button><p class="eyebrow">' + escapeHtml(exercise.question_type || exercise.section) + '</p><h2 class="view-title">' + escapeHtml(exercise.title) + '</h2>' + (!isWriting ? '<p class="view-description">' + escapeHtml(exercise.instructions || "Choose the correct answer.") + '</p>' : '') + '<form id="studentExerciseForm">' +
        audioMarkup + (isWriting ? '<section class="question-card writing-instructions-box"><h3>Instructions</h3><p>' + escapeHtml(exercise.instructions || "Write your response on the topic below.") + '</p><p class="writing-topic-text">' + escapeHtml(task.prompt || task.text || "") + '</p>' + (guides.length ? '<div class="writing-ideas"><strong>Ideas</strong><ul>' + guides.map(x => '<li>' + escapeHtml(x) + '</li>').join("") + '</ul></div>' : '') + '</section>' +
        '<section class="question-card writing-answer-box"><h3>Write Your Answer Here</h3><textarea class="writing-answer-area" name="writingResponse" rows="24" required aria-label="Write your answer here" placeholder="Write your answer here"></textarea></section>' :
        (isGrade12Reading1Student ? reading1StudentMarkup : isGrade12Reading2Student ? reading2StudentMarkup : isGrade12Reading3Student ? reading3StudentMarkup : isGrade12VocabularyPassage ? vocabularyStudentMarkup : isGrade12GrammarDialogue(exercise.grade, exercise.section, exercise.question_type)
          ? '<div class="listening-questions grammar-dialogue-student" dir="ltr"><section class="question-card"><h3>Complete the dialogue</h3>' +
            (Array.isArray(questions[0]?.dialogue_turns) ? questions[0].dialogue_turns : []).map((turn, turnIndex) => {
              const speaker = ["A","B","A","B","A","B","A"][turnIndex];
              const inline = escapeHtml(turn).replace(/\{([1-5])\}/g, (_, number) => {
                const itemIndex = Number(number) - 1, item = questions[itemIndex] || {};
                return '<span class="grammar-item-number">(' + number + ')</span> <span class="grammar-inline-choices" role="group" aria-label="Item ' + number + '">' +
                  (item.options || []).slice(0,2).map((option, optionIndex) => '<label class="grammar-inline-choice" style="display:inline-flex;vertical-align:middle;margin:0 3px;cursor:pointer"><input required type="radio" name="q' + itemIndex + '" value="' + optionIndex + '" style="position:absolute;opacity:0;width:1px;height:1px"><span style="display:inline-block;border:1px solid #8b95a5;border-radius:6px;padding:3px 9px;background:#fff;color:#243044">' + escapeHtml(option) + '</span></label>').join("") + '</span>';
              });
              return '<p class="grammar-dialogue-line"><strong>SPEAKER ' + speaker + ':</strong> ' + inline + '</p>';
            }).join("") + '</section></div>'
          : '<div class="listening-questions" dir="ltr">' + questions.map((q,i) => ([11, 12].includes(Number(exercise.grade)) && exercise.section === "Listening" && ["Listening 1", "Listening 2"].includes(exercise.question_type) && !(Number(exercise.grade) === 12 && exercise.question_type === "Listening 1") && i === 4 ? '<div class="listening-part-two-title">' + (Number(exercise.grade) === 12 && exercise.question_type === "Listening 2" ? "Listen to Part 2 and choose the correct answer." : "Now listen to Part Two and for each item, choose the correct option.") + '</div>' : '') + '<section class="question-card"><h3>' + ([11, 12].includes(Number(exercise.grade)) && exercise.section === "Listening" && ["Listening 1", "Listening 2"].includes(exercise.question_type) && !(Number(exercise.grade) === 12 && exercise.question_type === "Listening 1") ? '' : (i+1) + '. ') + escapeHtml(normalizeGrade12QuestionText(q.text, exercise.grade, exercise.section, exercise.question_type)) + '</h3>' +
          (q.type === "short_answer"
            ? '<label class="short-answer-response">Your answer<textarea required rows="3" name="q' + i + '" autocomplete="off" placeholder="Write your answer here"></textarea></label>'
            : '<div class="answer-options">' + (q.options || []).map((option,j) => '<label class="answer-option"><input required type="radio" name="q' + i + '" value="' + j + '"><span>' + escapeHtml(option) + '</span></label>').join("") + '</div>') +
          '<div class="preview-question-feedback" data-student-feedback="' + i + '"></div></section>').join("") + '</div>')) +
        '<button class="teacher-submit" type="submit">Submit answers</button><div id="studentExerciseResult" role="status"></div></form>');
      const studentForm = document.getElementById("studentExerciseForm");
      if (isGrade12GrammarDialogue(exercise.grade, exercise.section, exercise.question_type) || isGrade12Reading1Student) {
        studentForm?.addEventListener("change", event => {
          const radio = event.target.closest('input[type="radio"][name^="q"]');
          if (!radio) return;
          studentForm.querySelectorAll('input[name="' + radio.name + '"]').forEach(input => {
            const chip = input.nextElementSibling;
            if (!chip) return;
            chip.style.background = input.checked ? "#dbeafe" : "#fff";
            chip.style.borderColor = input.checked ? "#2563eb" : "#8b95a5";
            chip.style.color = "#243044";
          });
        });
      }
      if (isGrade12ListeningAudio) {
        const audio = document.getElementById("studentListeningAudio");
        const counter = document.getElementById("studentListeningCount");
        let sessionStarted = false;
        let playbackBusy = false;
        let used = 0;
        const max = Math.max(1, Math.min(10, Number(exercise.max_listens || 2)));
        audio?.addEventListener("play", async () => {
          if (sessionStarted || playbackBusy) return;
          playbackBusy = true; audio.pause();
          try {
            const { data: listenResult, error: listenError } = await supabaseClient.functions.invoke("play-listening-audio", { body: { exercise_id: exerciseId } });
            if (listenError) throw listenError;
            if (listenResult?.error) throw new Error(listenResult.error);
            used = Number(listenResult?.listens_used || used);
            if (!listenResult?.allowed || !listenResult?.signed_url) { audio.pause(); audio.currentTime = 0; audio.controls = false; if (counter) counter.textContent = "You have used all " + max + " listening attempts."; return; }
            sessionStarted = true;
            audio.src = listenResult.signed_url;
            if (counter) counter.textContent = "Listening " + used + " of " + max + ". Remaining: " + Number(listenResult.remaining || 0) + ".";
            await audio.play();
          } catch (error) { audio.pause(); if (counter) counter.textContent = error.message || "Audio playback is unavailable. Please try again."; }
          finally { playbackBusy = false; }
        });
        audio?.addEventListener("ended", () => {
          sessionStarted = false;
          if (used >= max) { audio.controls = false; if (counter) counter.textContent = "You have used all " + max + " listening attempts."; }
          else if (counter) counter.textContent = "Listening completed. " + (max - used) + " attempt(s) remaining.";
        });
      }
      if (studentForm && Number(exercise.time_limit_minutes) > 0) {
        const timerBox = document.createElement("p");
        timerBox.className = "student-countdown-timer";
        timerBox.setAttribute("role", "timer");
        studentForm.prepend(timerBox);
        const endAt = Date.now() + Number(exercise.time_limit_minutes) * 60000;
        let timer;
        const updateTimer = () => {
          const remaining = endAt - Date.now();
          timerBox.textContent = remaining > 0
            ? "Time remaining: " + formatRemainingTime(remaining)
            : "Time is up. Please submit your answers.";
          if (remaining <= 0) window.clearInterval(timer);
        };
        updateTimer();
        timer = window.setInterval(updateTimer, 1000);
      }
      studentForm?.addEventListener("submit", async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const button = form.querySelector('button[type="submit"]');
      const resultBox = document.getElementById("studentExerciseResult");
      const answers = {};
      if (isWriting) {
        const response = form.querySelector('[name="writingResponse"]')?.value.trim() || "";
        const wordCount = response.split(/\s+/).filter(Boolean).length;
        const minimum = Number(questions[0]?.min_words || 100);
        if (!response || wordCount < minimum) {
          resultBox.textContent = "Please write at least " + minimum + " words. Your current response has " + wordCount + " words.";
          return;
        }
        answers.response = response;
      } else {
        for (let i=0; i<questions.length; i++) {
          if (questions[i]?.type === "short_answer") {
            const typed = form.querySelector('[name="q' + i + '"]')?.value.trim() || "";
            if (!typed) { resultBox.textContent = "Please answer every question before submitting."; return; }
            answers[String(i)] = typed;
          } else {
            const selected = form.querySelector('input[name="q' + i + '"]:checked');
            if (!selected) { resultBox.textContent = "Please answer every question before submitting."; return; }
            answers[String(i)] = Number(selected.value);
          }
        }
      }
      button.disabled = true; button.textContent = "Submitting...";
      try {
        const { data: result, error: submitError } = isWriting
          ? await supabaseClient.rpc("submit_writing_exercise", { p_exercise_id: exerciseId, p_answers: answers })
          : await supabaseClient.rpc("submit_exercise_answers", { p_exercise_id: exerciseId, p_answers: answers });
        if (submitError) throw submitError;
        if (isWriting) {
          form.querySelectorAll("input,textarea,button").forEach(input => { input.disabled = true; });
          resultBox.innerHTML = '<div class="question-card"><h3>Your answers have been submitted.</h3><p>Your result is awaiting teacher review.</p></div>';
        button.textContent = "Submitted";
          const retryTimestamp = result?.retry_available_at ? new Date(result.retry_available_at).getTime() : NaN;
          if (Number.isFinite(retryTimestamp)) {
            const retryCountdown = document.createElement("p");
            retryCountdown.className = "result-retry";
            resultBox.appendChild(retryCountdown);
            let retryTimer;
            const updateRetryCountdown = () => {
              const remaining = retryTimestamp - Date.now();
              retryCountdown.textContent = remaining > 0
                ? "You can try again in: " + formatRemainingTime(remaining)
                : "You can try this activity again now.";
              if (remaining <= 0) window.clearInterval(retryTimer);
            };
            updateRetryCountdown();
            if (retryTimestamp > Date.now()) retryTimer = window.setInterval(updateRetryCountdown, 1000);
          }
          return;
        }
        form.querySelectorAll("input, textarea, select").forEach(input => { input.disabled = true; });
        const feedback = result.feedback || [];
        feedback.forEach(item => {
          const q = questions[item.index];
          const box = form.querySelector('[data-student-feedback="' + item.index + '"]');
          if (!box || !q) return;
          const correctAnswerText = q.type === "short_answer" ? item.correct : (q.options?.[item.correct] || "Not available");
          if (isGrade12GrammarDialogue(exercise.grade, exercise.section, exercise.question_type)) {
            const selected = form.querySelector('input[name="q' + item.index + '"]:checked');
            const yourAnswer = selected ? (q.options?.[Number(selected.value)] || "Not available") : "No answer";
            box.innerHTML = '<div class="grammar-feedback-card"><div class="grammar-feedback-heading"><strong>(' + (Number(item.index) + 1) + ')</strong><span class="' + (item.is_correct ? 'grammar-feedback-status is-correct' : 'grammar-feedback-status is-incorrect') + '">' + (item.is_correct ? '✓ Correct' : '✗ Incorrect') + '</span></div><p>Your answer: <strong>' + escapeHtml(yourAnswer) + '</strong></p>' + (item.is_correct ? '' : '<p>Correct answer: <strong class="grammar-correct-answer">' + escapeHtml(correctAnswerText || "Not available") + '</strong></p>') + '</div>';
          } else {
            box.innerHTML = item.is_correct ? '<p class="preview-correct">✓ Correct answer</p>' : '<p class="preview-incorrect">✗ Incorrect. Correct answer: <strong>' + escapeHtml(correctAnswerText || "Not available") + '</strong></p>';
          }
        });
        const retryDate = new Date(result.retry_available_at);
        resultBox.innerHTML = '<div class="question-card"><h3>Your result: ' + result.score + ' / ' + result.total_questions + '</h3><p>Score: ' + result.percentage + '%</p><p>' +
          (Number(result.retry_delay_minutes) > 0 ? 'You can try again after ' + escapeHtml(formatRemainingTime(Number(result.retry_delay_minutes) * 60000)) + '.' : 'You can start another attempt now.') +
          '</p><p>Next attempt: ' + retryDate.toLocaleString() + '</p></div>';
        if (Number(exercise.grade) === 12 && ((exercise.section === "Grammar and Vocabulary" && ["Grammar", "Vocabulary"].includes(exercise.question_type)) || isGrade12Reading1(exercise.grade, exercise.section, exercise.question_type) || isGrade12Reading2(exercise.grade, exercise.section, exercise.question_type) || isGrade12Reading3(exercise.grade, exercise.section, exercise.question_type))) {
          const score = Number(result.score);
          const message = isGrade12Reading3(exercise.grade, exercise.section, exercise.question_type)
            ? (score === 10 ? "Excellent!" : score >= 8 ? "Very well done!" : score >= 6 ? "Good job!" : score >= 4 ? "Keep practising!" : "Try harder!")
            : isGrade12Reading2(exercise.grade, exercise.section, exercise.question_type)
            ? (score === 8 ? "Excellent!" : score === 7 ? "Very well done!" : score === 6 ? "Good job!" : score === 5 ? "Well tried!" : score >= 3 ? "Keep practising!" : "Try harder!")
            : isGrade12Reading1(exercise.grade, exercise.section, exercise.question_type)
              ? (score === 7 ? "Excellent!" : score === 6 ? "Well done!" : score === 5 ? "Good job!" : score === 4 ? "Do your best!" : "Try harder!")
              : (score === 5 ? "Excellent!" : score === 4 ? "Well done!" : score === 3 ? "Good job!" : score === 2 ? "Do your best!" : "Try harder!");
          const motivation = document.createElement("p");
          motivation.className = "result-motivation";
          motivation.textContent = message;
          resultBox.appendChild(motivation);
        }
        button.textContent = "Submitted";
        if (Number(result.retry_delay_minutes) > 0) {
          const countdown = document.createElement("p");
          countdown.id = "studentResultCountdown";
          countdown.textContent = "Time until next attempt: " + formatRemainingTime(retryDate.getTime() - Date.now());
          resultBox.appendChild(countdown);
          const timer = window.setInterval(() => {
            if (!document.body.contains(countdown)) { window.clearInterval(timer); return; }
            const remaining = retryDate.getTime() - Date.now();
            countdown.textContent = remaining > 0 ? "Time until next attempt: " + formatRemainingTime(remaining) : "You can try this exercise again now.";
            if (remaining <= 0) window.clearInterval(timer);
          }, 1000);
        }
      } catch (submitError) {
        console.error("Exercise submission failed:", submitError);
        resultBox.textContent = submitError.message || "Your answers could not be submitted. Please try again.";
        button.disabled = false; button.textContent = "Submit answers";
      }
      });
    };

    if(previous){
      const status=String(previous.grading_status||"").toLowerCase(),pending=!["graded","marked","completed","not_required"].includes(status);
      const scoreText=pending?"Your result is awaiting teacher review.":previous.score!==null&&previous.score!==undefined
        ?"Your grade: "+previous.score+" / "+(previous.max_score??previous.total_questions??"—"):"Your answers have been submitted.";
      let reviewQuestions=exercise.content||[];
      if(typeof reviewQuestions==="string"){try{reviewQuestions=JSON.parse(reviewQuestions);}catch(_){reviewQuestions=[];}}
      const answerText=previous.answers?.response||"";
      const answersMarkup=answerText?'<div class="result-answer"><strong>Your answer</strong><p>'+escapeHtml(answerText)+'</p></div>':
        (Array.isArray(reviewQuestions)?reviewQuestions.map((q,i)=>{
          const selected=previous.answers?.[String(i)],fb=Array.isArray(previous.feedback)?previous.feedback.find(x=>Number(x.index)===i):null;
          const selectedText=q.type === "short_answer" ? (selected ?? "No answer") : (Number.isInteger(Number(selected)) ? q.options?.[Number(selected)] : (selected ?? "No answer"));
          const correctText=fb ? (q.type === "short_answer" ? fb.correct : (Number.isInteger(Number(fb.correct)) ? q.options?.[Number(fb.correct)] : null)) : null;
          return '<div class="result-answer"><strong>Q'+(i+1)+'. '+escapeHtml(q.prompt||q.text||"")+'</strong><p>Your answer: '+escapeHtml(selectedText??"No answer")+'</p>'+
            (correctText!==null?'<p>Correct answer: '+escapeHtml(correctText)+'</p><p>'+(fb.is_correct?'✓ Correct':'✗ Incorrect')+'</p>':'')+'</div>';
        }).join(""):'<p>Answer details are not available.</p>');
      const corrections=Array.isArray(previous.correction_items)&&previous.correction_items.length?'<ul class="result-comment-list">'+previous.correction_items.map(item=>'<li>'+escapeHtml(item)+'</li>').join("")+'</ul>':'';
      const feedback=previous.teacher_feedback||corrections?'<div class="result-feedback"><strong>Teacher comments</strong>'+corrections+(previous.teacher_feedback?'<p>'+escapeHtml(previous.teacher_feedback)+'</p>':'')+'</div>':'';
      const motivation=previous.motivational_message?'<div class="result-motivation"><strong>A message for you</strong><p>'+escapeHtml(previous.motivational_message)+'</p></div>':'';
      const review='<div class="question-card"><h3>'+escapeHtml(scoreText)+'</h3><p>Submitted: '+escapeHtml(previous.submitted_at?new Date(previous.submitted_at).toLocaleString():"—")+'</p>'+answersMarkup+motivation+feedback+'</div>';
      const timing=retryLocked?'<p>You can try this activity again in:</p><h2 id="retryCountdown">'+formatRemainingTime(retryAt.getTime()-Date.now())+'</h2><p>Next attempt available: '+retryAt.toLocaleString()+'</p>'
        :'<p class="exercise-reopen-ready">You can start another attempt now.</p><button type="button" class="teacher-submit" id="startExerciseButton">Start another attempt</button>';
      setView('<button class="back-link" data-action="types">← Back to activities</button><p class="eyebrow">ENGLISH CHECK · ACTIVITY REVIEW</p><h2 class="view-title">'+escapeHtml(exercise.title)+'</h2>'+review+'<div class="question-card">'+timing+'</div>');
      if(retryLocked){const countdown=document.getElementById("retryCountdown");const timer=window.setInterval(()=>{if(!countdown||!document.body.contains(countdown)){window.clearInterval(timer);return;}
        const remaining=retryAt.getTime()-Date.now();countdown.textContent=formatRemainingTime(remaining);if(remaining<=0){window.clearInterval(timer);showExercise(exerciseId);}},1000);}
      else document.getElementById("startExerciseButton")?.addEventListener("click",startExercise);
      return;
    }
    setView('<button class="back-link" data-action="types">← Back to Listening</button><p class="eyebrow">ENGLISH CHECK · EXERCISE</p><h2 class="view-title">' + escapeHtml(exercise.title) + '</h2><p class="view-description">' + escapeHtml(exercise.instructions || "Read the instructions before you begin.") + '</p><div class="question-card"><p>Number of questions: <strong>' + questions.length + '</strong></p><p>Time limit: <strong>' + (exercise.time_limit_minutes ? exercise.time_limit_minutes + " minutes" : "No time limit") + '</strong></p><button type="button" class="teacher-submit" id="startExerciseButton">Start Exercise</button></div>');
    document.getElementById("startExerciseButton")?.addEventListener("click", startExercise);
  };

  document.getElementById("teacherLoginButton")?.addEventListener("click", openTeacherArea);
  document.getElementById("studentLoginButton")?.addEventListener("click", handleStudentHeaderClick);
  setStudentHeader();
  restoreSignedInUser();

  main.addEventListener("click", (event) => {
    const gradeChoice = event.target.closest("[data-preview-grade]");
    if (gradeChoice) { showTeacherPreviewHome(gradeChoice.dataset.previewGrade); return; }
    const previewSection = event.target.closest("[data-preview-section]");
    if (previewSection) { showTeacherPreviewTypes(previewSection.dataset.previewSection); return; }
    const previewExercise = event.target.closest("[data-preview-exercise]");
    if (previewExercise) { showTeacherPreviewExercise(previewExercise.dataset.previewExercise); return; }
    const card = event.target.closest("[data-section]");
    if (card) {
      event.preventDefault();
      if (!currentStudentProfile && !teacherSessionActive) { showStudentLogin("Please log in with your student code to continue."); return; }
      if (currentStudentProfile?.must_change_password) { showStudentPasswordChange(); return; }
      if (card.dataset.section === "My Results") showStudentResults();
      else if (card.dataset.section === "Listening") showListeningTypes();
      else if (card.dataset.section === "Reading") showReadingTypes();
      else if (card.dataset.section === "Exams Models") showModelExamTypes();
      else showSectionExercises(card.dataset.section);
      return;
    }
    const action = event.target.closest("[data-action]");
    if (action) {
      if (action.dataset.action === "home") showHome();
      if (action.dataset.action === "teacher-panel") showTeacherPanel(TEACHER_EMAIL);
      if (action.dataset.action === "all-exercises-current" && allExercisesCurrentGrade !== null && allExercisesCurrentSection) restoreAllExercisesView();
      if (action.dataset.action === "deleted-items-current" && deletedCurrentGrade !== null && deletedCurrentSection) restoreDeletedItemsView();
      if (action.dataset.action === "preview-grades") showTeacherPreviewGrades();
      if (action.dataset.action === "preview-home") showTeacherPreviewHome(previewGrade);
      if (action.dataset.action === "preview-section") showTeacherPreviewExercises(action.dataset.previewSection);
      if (action.dataset.action === "types") showListeningTypes();
      if (action.dataset.action === "reading-types") showReadingTypes();
      if (action.dataset.action === "model-types") showModelExamTypes();
      if (action.dataset.action === "exercises") showExercises(action.dataset.type);
      return;
    }
    const exercise = event.target.closest("[data-exercise-id]");
    if (exercise) { showExercise(exercise.dataset.exerciseId); return; }
    const readingType = event.target.closest("[data-section-type]");
    if (readingType) { showExercises(readingType.dataset.sectionType, readingType.dataset.parentSection); return; }
    const type = event.target.closest("[data-type]:not([data-action])");
    if (type) showExercises(type.dataset.type, type.dataset.parentSection || "Listening");
  });
});