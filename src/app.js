const STORAGE_KEY = "tidskompass-state-v1";
const DAY_START = 6 * 60;
const DAY_END = 23 * 60;

const categories = {
  school: { label: "Skole", color: "var(--cat-school)" },
  home: { label: "Hjemme", color: "var(--cat-home)" },
  health: { label: "Helse/aktivitet", color: "var(--cat-health)" },
  social: { label: "Sosialt", color: "var(--cat-social)" },
  travel: { label: "Transport", color: "var(--cat-travel)" },
  free: { label: "Fritid/pause", color: "var(--cat-free)" },
  work: { label: "Lekser/oppgaver", color: "var(--cat-work)" }
};

const taskDurations = [
  { task: "Pusse tenner", minutes: 3 },
  { task: "Dusje og tørke seg", minutes: 15 },
  { task: "Pakke gymbag", minutes: 8 },
  { task: "Spise frokost rolig", minutes: 20 },
  { task: "Gå til busstoppet", minutes: 10 },
  { task: "Finne frem PC, lader og bøker", minutes: 6 },
  { task: "Rydde skrivebordet", minutes: 12 },
  { task: "Lese 5 sider", minutes: 15 },
  { task: "Kort pause med drikke", minutes: 5 },
  { task: "Lage enkel matpakke", minutes: 10 }
];

let state = {
  events: [],
  checks: {},
  plannerMode: "day",
  selectedToday: todayISO(),
  selectedPlanner: todayISO(),
  selectedPrint: todayISO(),
  templates: []
};

let currentExercise = null;
let timer = {
  total: 10 * 60,
  remaining: 10 * 60,
  interval: null,
  running: false
};

const el = (id) => document.getElementById(id);
const qsa = (selector, root = document) => [...root.querySelectorAll(selector)];

init();

async function init() {
  loadState();
  await loadTemplates();
  setInitialInputs();
  populateCategories();
  bindEvents();
  renderAll();
  tickClock();
  setInterval(tickClock, 1000);
  newExercise();
}

function setInitialInputs() {
  el("todayDate").value = state.selectedToday;
  el("plannerDate").value = state.selectedPlanner;
  el("printDate").value = state.selectedPrint;
  el("eventDate").value = state.selectedPlanner;
}

async function loadTemplates() {
  try {
    const res = await fetch("data/default_templates.json");
    const data = await res.json();
    state.templates = data.templates || [];
    state.demoWeek = data.demoWeek || [];
  } catch (error) {
    state.templates = [];
    state.demoWeek = [];
  }
}

function bindEvents() {
  qsa(".tab").forEach((button) => {
    button.addEventListener("click", () => switchTab(button.dataset.tab));
  });

  el("todayDate").addEventListener("change", (event) => {
    state.selectedToday = event.target.value || todayISO();
    saveState();
    renderToday();
  });

  el("plannerDate").addEventListener("change", (event) => {
    state.selectedPlanner = event.target.value || todayISO();
    el("eventDate").value = state.selectedPlanner;
    saveState();
    renderEventList();
  });

  el("printDate").addEventListener("change", (event) => {
    state.selectedPrint = event.target.value || todayISO();
    saveState();
    renderPrintPreview("day");
  });

  el("eventForm").addEventListener("submit", handleEventSubmit);
  el("clearForm").addEventListener("click", clearForm);
  el("addDemoData").addEventListener("click", addDemoWeek);
  el("showDayList").addEventListener("click", () => setPlannerMode("day"));
  el("showWeekList").addEventListener("click", () => setPlannerMode("week"));

  el("startTimer").addEventListener("click", startTimer);
  el("pauseTimer").addEventListener("click", pauseTimer);
  el("resetTimer").addEventListener("click", resetTimer);
  el("timerMinutes").addEventListener("change", resetTimer);

  el("newExercise").addEventListener("click", newExercise);
  el("createFromExercise").addEventListener("click", createActivityFromExercise);

  el("printDay").addEventListener("click", () => printMode("day"));
  el("printWeek").addEventListener("click", () => printMode("week"));
  el("renderPrintPreview").addEventListener("click", () => renderPrintPreview("day"));

  el("exportData").addEventListener("click", exportData);
  el("importData").addEventListener("change", importData);
  el("resetApp").addEventListener("click", resetApp);
}

function switchTab(tabName) {
  qsa(".tab").forEach((tab) => tab.classList.toggle("active", tab.dataset.tab === tabName));
  qsa(".view").forEach((view) => view.classList.toggle("active-view", view.id === tabName));
  if (tabName === "print") renderPrintPreview("day");
}

function populateCategories() {
  const select = el("eventCategory");
  select.innerHTML = Object.entries(categories)
    .map(([key, cat]) => `<option value="${key}">${escapeHtml(cat.label)}</option>`)
    .join("");

  el("categoryLegend").innerHTML = Object.entries(categories)
    .map(([key, cat]) => `<span class="legend-pill"><span class="legend-dot" style="--pill-color:${cat.color}"></span>${escapeHtml(cat.label)}</span>`)
    .join("");
}

function loadState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      state = { ...state, ...parsed, events: parsed.events || [], checks: parsed.checks || {} };
    }
  } catch (error) {
    console.warn("Kunne ikke laste lokal data", error);
  }
}

function saveState() {
  const toSave = {
    events: state.events,
    checks: state.checks,
    plannerMode: state.plannerMode,
    selectedToday: state.selectedToday,
    selectedPlanner: state.selectedPlanner,
    selectedPrint: state.selectedPrint
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(toSave));
}

function renderAll() {
  renderToday();
  renderEventList();
  renderTimer();
  renderPrintPreview("day");
}

function tickClock() {
  const now = new Date();
  const clock = now.toLocaleTimeString("no-NO", { hour: "2-digit", minute: "2-digit" });
  el("digitalClock").textContent = clock;
  el("bigTime").textContent = clock;
  el("dateLabel").textContent = longDate(now);
  renderDayProgress();
  renderNextEvent();
}

function renderToday() {
  renderDayProgress();
  renderNextEvent();
  renderDayTimeline();
  renderDailyChecklist();
}

function renderDayProgress() {
  const selected = state.selectedToday;
  if (selected !== todayISO()) {
    el("visualDayFill").style.width = "0%";
    el("visualDayText").textContent = `Du ser på ${formatDate(selected)}. Den røde nå-linjen vises bare for i dag.`;
    return;
  }
  const now = new Date();
  const minutes = now.getHours() * 60 + now.getMinutes();
  const progress = clamp(((minutes - DAY_START) / (DAY_END - DAY_START)) * 100, 0, 100);
  el("visualDayFill").style.width = `${progress}%`;
  const left = Math.max(DAY_END - minutes, 0);
  el("visualDayText").textContent = `Dagen er ca. ${Math.round(progress)} % gjennomført. Det er ${formatDuration(left)} igjen til 23:00.`;
}

function renderNextEvent() {
  const container = el("nextEventCard");
  const events = getEventsForDate(state.selectedToday);

  if (!events.length) {
    container.innerHTML = `<p class="empty-state">Ingen aktiviteter denne dagen. Legg inn skole, avtaler, pauser eller rutiner i planleggeren.</p>`;
    return;
  }

  if (state.selectedToday !== todayISO()) {
    const first = events[0];
    container.innerHTML = `
      <div class="next-title">${escapeHtml(first.title)}</div>
      <div class="next-time">Første aktivitet: ${first.start}–${first.end}</div>
      <p class="muted">Denne dagen har ${events.length} planlagte aktiviteter.</p>
    `;
    return;
  }

  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const active = events.find((event) => timeToMinutes(event.start) <= nowMinutes && timeToMinutes(event.end) > nowMinutes);
  const upcoming = events.find((event) => timeToMinutes(event.start) > nowMinutes);
  const event = active || upcoming;

  if (!event) {
    container.innerHTML = `
      <div class="next-title">Ferdig med planen</div>
      <p class="muted">Det er ingen flere aktiviteter i dag.</p>
    `;
    return;
  }

  const start = timeToMinutes(event.start);
  const end = timeToMinutes(event.end);
  const prep = Number(event.prep || 0);
  const cat = categories[event.category] || categories.free;

  if (active) {
    container.innerHTML = `
      <div class="next-title">${escapeHtml(event.title)}</div>
      <div class="next-time">Nå: ${event.start}–${event.end} · ${formatDuration(end - nowMinutes)} igjen</div>
      <div class="next-alert" style="border-left-color:${cat.color}">Dette skjer nå. Neste steg: ${nextChecklistItem(event) || "fortsett til sluttiden."}</div>
      ${event.note ? `<p class="muted">${escapeHtml(event.note)}</p>` : ""}
    `;
  } else {
    const until = start - nowMinutes;
    const prepStart = Math.max(start - prep, nowMinutes);
    const prepText = prep > 0 && start - prep > nowMinutes
      ? `Start forberedelse ca. ${minutesToTime(start - prep)}.`
      : prep > 0
        ? "Forberedelsen bør starte nå."
        : "Ingen egen forberedelsestid er lagt inn.";

    container.innerHTML = `
      <div class="next-title">${escapeHtml(event.title)}</div>
      <div class="next-time">Starter om ${formatDuration(until)} · ${event.start}–${event.end}</div>
      <div class="next-alert" style="border-left-color:${cat.color}">${prepText}</div>
      ${event.location ? `<p class="muted">Sted: ${escapeHtml(event.location)}</p>` : ""}
    `;
  }
}

function nextChecklistItem(event) {
  const items = event.checklist || [];
  const found = items.find((_, index) => !state.checks[checkKey(event.id, index)]);
  return found ? escapeHtml(found) : "alle punkter er krysset av";
}

function renderDayTimeline() {
  const timeline = el("dayTimeline");
  const events = getEventsForDate(state.selectedToday);
  const hourLabels = [];
  for (let minutes = DAY_START; minutes <= DAY_END; minutes += 60) {
    const top = ((minutes - DAY_START) / (DAY_END - DAY_START)) * 100;
    hourLabels.push(`<span class="time-row-label" style="top:${top}%">${minutesToTime(minutes)}</span>`);
  }

  const eventBlocks = events.map((event) => {
    const start = clamp(timeToMinutes(event.start), DAY_START, DAY_END);
    const end = clamp(timeToMinutes(event.end), DAY_START, DAY_END);
    const top = ((start - DAY_START) / (DAY_END - DAY_START)) * 100;
    const height = Math.max(((end - start) / (DAY_END - DAY_START)) * 100, 5.2);
    const cat = categories[event.category] || categories.free;
    const prepInfo = event.prep > 0 ? ` · forbered ${event.prep} min før` : "";
    return `
      <div class="timeline-event" style="top:${top}%;height:${height}%;--event-color:${cat.color}">
        <strong>${escapeHtml(event.title)}</strong>
        <small>${event.start}–${event.end} · ${formatDuration(duration(event))}${prepInfo}</small>
        ${event.location ? `<small> · ${escapeHtml(event.location)}</small>` : ""}
      </div>
    `;
  }).join("");

  let nowLine = "";
  if (state.selectedToday === todayISO()) {
    const now = new Date();
    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    if (nowMinutes >= DAY_START && nowMinutes <= DAY_END) {
      const top = ((nowMinutes - DAY_START) / (DAY_END - DAY_START)) * 100;
      nowLine = `<div class="now-line" style="top:${top}%"></div>`;
    }
  }

  timeline.innerHTML = hourLabels.join("") + eventBlocks + nowLine;
}

function renderDailyChecklist() {
  const container = el("dailyChecklist");
  const events = getEventsForDate(state.selectedToday).filter((event) => event.checklist?.length);

  if (!events.length) {
    container.innerHTML = `<p class="empty-state">Ingen sjekklister denne dagen. Legg inn huskeliste på aktiviteter for å få avkryssing.</p>`;
    return;
  }

  container.innerHTML = events.map((event) => {
    const cat = categories[event.category] || categories.free;
    const rows = event.checklist.map((item, index) => {
      const key = checkKey(event.id, index);
      return `
        <label class="check-row">
          <input type="checkbox" data-check-key="${key}" ${state.checks[key] ? "checked" : ""} />
          <span>${escapeHtml(item)}</span>
        </label>
      `;
    }).join("");
    return `
      <div class="checklist-event" style="border-left:8px solid ${cat.color}">
        <strong>${escapeHtml(event.title)}</strong>
        <div class="event-meta">${event.start}–${event.end}</div>
        <div class="checklist-items">${rows}</div>
      </div>
    `;
  }).join("");

  qsa("[data-check-key]", container).forEach((checkbox) => {
    checkbox.addEventListener("change", (event) => {
      state.checks[event.target.dataset.checkKey] = event.target.checked;
      saveState();
      renderNextEvent();
    });
  });
}

function handleEventSubmit(event) {
  event.preventDefault();
  const start = el("eventStart").value;
  const end = el("eventEnd").value;
  const message = el("formMessage");

  if (timeToMinutes(end) <= timeToMinutes(start)) {
    message.textContent = "Sluttid må være etter starttid.";
    message.className = "form-message error";
    return;
  }

  const existingId = el("eventId").value;
  const eventData = {
    id: existingId || makeId(),
    title: el("eventTitle").value.trim(),
    date: el("eventDate").value,
    start,
    end,
    category: el("eventCategory").value,
    prep: Number(el("eventPrep").value || 0),
    location: el("eventLocation").value.trim(),
    checklist: el("eventChecklist").value.split("\n").map((item) => item.trim()).filter(Boolean),
    note: el("eventNote").value.trim()
  };

  if (!eventData.title) return;

  const index = state.events.findIndex((item) => item.id === eventData.id);
  if (index >= 0) state.events[index] = eventData;
  else state.events.push(eventData);

  sortEvents();
  state.selectedPlanner = eventData.date;
  state.selectedToday = eventData.date;
  state.selectedPrint = eventData.date;
  el("plannerDate").value = eventData.date;
  el("todayDate").value = eventData.date;
  el("printDate").value = eventData.date;
  saveState();
  clearForm(false);
  message.textContent = "Aktiviteten er lagret.";
  message.className = "form-message ok";
  renderAll();
}

function clearForm(clearMessage = true) {
  el("eventId").value = "";
  el("formTitle").textContent = "Ny aktivitet";
  el("eventTitle").value = "";
  el("eventDate").value = state.selectedPlanner || todayISO();
  el("eventStart").value = "";
  el("eventEnd").value = "";
  el("eventCategory").value = "school";
  el("eventPrep").value = 0;
  el("eventLocation").value = "";
  el("eventChecklist").value = "";
  el("eventNote").value = "";
  if (clearMessage) {
    el("formMessage").textContent = "";
    el("formMessage").className = "form-message";
  }
}

function renderEventList() {
  const container = el("eventList");
  const date = state.selectedPlanner;
  const events = state.plannerMode === "day" ? getEventsForDate(date) : getEventsForWeek(date);

  if (!events.length) {
    container.innerHTML = `<p class="empty-state">Ingen aktiviteter her ennå. Bruk skjemaet til venstre, eller legg inn eksempeluke.</p>`;
    return;
  }

  container.innerHTML = events.map((event) => {
    const cat = categories[event.category] || categories.free;
    return `
      <article class="event-item" style="--event-color:${cat.color}">
        <div class="event-item-title">
          <div>
            <h4>${escapeHtml(event.title)}</h4>
            <div class="event-meta">${formatDate(event.date)} · ${event.start}–${event.end} · ${formatDuration(duration(event))}</div>
          </div>
          <div class="event-actions">
            <button type="button" data-edit="${event.id}">Endre</button>
            <button type="button" data-duplicate="${event.id}">Kopier</button>
            <button type="button" data-delete="${event.id}" class="danger">Slett</button>
          </div>
        </div>
        ${event.prep ? `<div class="event-meta">Forberedelse: start ${event.prep} min før.</div>` : ""}
        ${event.note ? `<p>${escapeHtml(event.note)}</p>` : ""}
      </article>
    `;
  }).join("");

  qsa("[data-edit]", container).forEach((button) => button.addEventListener("click", () => editEvent(button.dataset.edit)));
  qsa("[data-duplicate]", container).forEach((button) => button.addEventListener("click", () => duplicateEvent(button.dataset.duplicate)));
  qsa("[data-delete]", container).forEach((button) => button.addEventListener("click", () => deleteEvent(button.dataset.delete)));
}

function setPlannerMode(mode) {
  state.plannerMode = mode;
  el("showDayList").classList.toggle("active-filter", mode === "day");
  el("showWeekList").classList.toggle("active-filter", mode === "week");
  saveState();
  renderEventList();
}

function editEvent(id) {
  const event = state.events.find((item) => item.id === id);
  if (!event) return;
  switchTab("planner");
  el("formTitle").textContent = "Endre aktivitet";
  el("eventId").value = event.id;
  el("eventTitle").value = event.title;
  el("eventDate").value = event.date;
  el("eventStart").value = event.start;
  el("eventEnd").value = event.end;
  el("eventCategory").value = event.category;
  el("eventPrep").value = event.prep || 0;
  el("eventLocation").value = event.location || "";
  el("eventChecklist").value = (event.checklist || []).join("\n");
  el("eventNote").value = event.note || "";
  el("formMessage").textContent = "";
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function duplicateEvent(id) {
  const event = state.events.find((item) => item.id === id);
  if (!event) return;
  const copy = { ...event, id: makeId(), title: `${event.title} kopi` };
  state.events.push(copy);
  sortEvents();
  saveState();
  renderAll();
}

function deleteEvent(id) {
  const event = state.events.find((item) => item.id === id);
  if (!event) return;
  const ok = confirm(`Slette «${event.title}»?`);
  if (!ok) return;
  state.events = state.events.filter((item) => item.id !== id);
  Object.keys(state.checks).forEach((key) => {
    if (key.startsWith(`${id}:`)) delete state.checks[key];
  });
  saveState();
  renderAll();
}

function addDemoWeek() {
  if (!state.demoWeek?.length) return;
  const base = weekStart(state.selectedPlanner || todayISO());
  const weekdays = [0, 1, 2, 3, 4];

  weekdays.forEach((offset) => {
    const date = addDaysISO(base, offset);
    state.demoWeek.forEach((template) => {
      state.events.push({
        id: makeId(),
        date,
        ...template,
        checklist: [...(template.checklist || [])]
      });
    });
  });

  sortEvents();
  saveState();
  renderAll();
  switchTab("planner");
  el("formMessage").textContent = "Eksempeluke er lagt inn. Du kan endre eller slette aktivitetene.";
  el("formMessage").className = "form-message ok";
}

function startTimer() {
  const minutes = Number(el("timerMinutes").value || 10);
  if (!timer.running && timer.remaining <= 0) {
    timer.total = minutes * 60;
    timer.remaining = timer.total;
  }
  if (!timer.running && timer.remaining === timer.total) {
    timer.total = minutes * 60;
    timer.remaining = timer.total;
  }
  timer.running = true;
  clearInterval(timer.interval);
  timer.interval = setInterval(() => {
    timer.remaining = Math.max(timer.remaining - 1, 0);
    renderTimer();
    if (timer.remaining <= 0) {
      pauseTimer();
      if ("vibrate" in navigator) navigator.vibrate([200, 100, 200]);
    }
  }, 1000);
  renderTimer();
}

function pauseTimer() {
  timer.running = false;
  clearInterval(timer.interval);
  renderTimer();
}

function resetTimer() {
  pauseTimer();
  const minutes = clamp(Number(el("timerMinutes").value || 10), 1, 180);
  el("timerMinutes").value = minutes;
  timer.total = minutes * 60;
  timer.remaining = timer.total;
  renderTimer();
}

function renderTimer() {
  const progress = timer.total > 0 ? (timer.remaining / timer.total) * 360 : 0;
  el("timerCircle").style.setProperty("--timer-progress", `${progress}deg`);
  const mins = Math.floor(timer.remaining / 60);
  const secs = timer.remaining % 60;
  el("timerText").textContent = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function newExercise() {
  const exercises = [makeDurationExercise, makeTimeMathExercise, makePlanningExercise, makeOrderExercise];
  currentExercise = exercises[Math.floor(Math.random() * exercises.length)]();
  el("exerciseFeedback").className = "exercise-feedback";
  el("exerciseFeedback").textContent = "";
  renderExercise();
}

function renderExercise() {
  const area = el("exerciseArea");
  if (!currentExercise) return;

  if (currentExercise.type === "choice") {
    area.innerHTML = `
      <div class="exercise-question">${currentExercise.question}</div>
      <div class="exercise-options">
        ${currentExercise.options.map((option, index) => `<button type="button" data-answer="${index}">${option.label}</button>`).join("")}
      </div>
    `;
    qsa("[data-answer]", area).forEach((button) => {
      button.addEventListener("click", () => answerChoice(Number(button.dataset.answer)));
    });
  }

  if (currentExercise.type === "selectTasks") {
    area.innerHTML = `
      <div class="exercise-question">${currentExercise.question}</div>
      <p class="muted">Trykk på oppgaver. Målet er å holde deg innenfor tiden.</p>
      <div class="task-select-grid">
        ${currentExercise.tasks.map((task, index) => `<button type="button" class="task-card-button" data-task="${index}">${task.task}<br><span class="muted">${task.minutes} min</span></button>`).join("")}
      </div>
      <div class="button-row wrap">
        <button type="button" id="checkTaskSelection" class="primary">Sjekk planen</button>
        <button type="button" id="clearTaskSelection">Tøm valg</button>
      </div>
      <p id="taskTotal" class="hint">Valgt tid: 0 min</p>
    `;
    qsa("[data-task]", area).forEach((button) => {
      button.addEventListener("click", () => {
        const index = Number(button.dataset.task);
        currentExercise.selected[index] = !currentExercise.selected[index];
        button.classList.toggle("selected", currentExercise.selected[index]);
        updateTaskTotal();
      });
    });
    el("checkTaskSelection").addEventListener("click", checkTaskSelection);
    el("clearTaskSelection").addEventListener("click", () => {
      currentExercise.selected = {};
      renderExercise();
    });
  }
}

function answerChoice(index) {
  const selected = currentExercise.options[index];
  const feedback = el("exerciseFeedback");
  if (selected.correct) {
    feedback.className = "exercise-feedback ok";
    feedback.innerHTML = `<strong>Riktig.</strong> ${currentExercise.explanation}`;
  } else {
    feedback.className = "exercise-feedback no";
    feedback.innerHTML = `<strong>Nesten.</strong> ${selected.feedback || currentExercise.hint}`;
  }
}

function makeDurationExercise() {
  const task = taskDurations[Math.floor(Math.random() * taskDurations.length)];
  const options = shuffle([
    { label: `${task.minutes} minutter`, correct: true },
    { label: `${Math.max(1, task.minutes - 7)} minutter`, correct: false, feedback: "Det kan være for lite. Mange oppgaver tar litt ekstra tid når man skal starte og avslutte." },
    { label: `${task.minutes + 10} minutter`, correct: false, feedback: "Det kan være for mye for selve oppgaven, men kan passe hvis du trenger buffer." }
  ]);
  return {
    type: "choice",
    question: `Hvor lang tid er realistisk å sette av til: «${task.task}»?`,
    options,
    explanation: `«${task.task}» er satt til omtrent ${task.minutes} minutter. I en ekte plan kan du legge på 5 minutter buffer.`,
    hint: "Tenk på både start, selve oppgaven og avslutning."
  };
}

function makeTimeMathExercise() {
  const starts = ["14:10", "15:25", "16:40", "18:05", "20:15"];
  const durations = [15, 20, 25, 35, 45, 50];
  const start = starts[Math.floor(Math.random() * starts.length)];
  const minutes = durations[Math.floor(Math.random() * durations.length)];
  const answer = minutesToTime(timeToMinutes(start) + minutes);
  const options = shuffle([
    { label: answer, correct: true },
    { label: minutesToTime(timeToMinutes(start) + minutes - 10), correct: false, feedback: "Du stoppet litt for tidlig. Tell hele varigheten." },
    { label: minutesToTime(timeToMinutes(start) + minutes + 10), correct: false, feedback: "Du telte litt for langt. Prøv å dele i 10-minuttersbiter." }
  ]);
  return {
    type: "choice",
    question: `Du starter kl. ${start} og holder på i ${minutes} minutter. Når er du ferdig?`,
    options,
    explanation: `${start} + ${minutes} minutter = ${answer}.`,
    hint: "Tell først til nærmeste hele time, og deretter resten."
  };
}

function makePlanningExercise() {
  const goal = [20, 25, 30, 40][Math.floor(Math.random() * 4)];
  const tasks = shuffle(taskDurations).slice(0, 6);
  return {
    type: "selectTasks",
    question: `Du har ${goal} minutter. Hvilke oppgaver kan du realistisk rekke?`,
    tasks,
    goal,
    selected: {}
  };
}

function makeOrderExercise() {
  const scenario = [
    {
      question: "Du skal rekke bussen kl. 08:00. Hva bør skje først?",
      options: [
        { label: "Pakke sekk og finne busskort", correct: true },
        { label: "Se en video mens du venter", correct: false, feedback: "Det kan stjele tid. Start med det som må være klart for å komme deg ut." },
        { label: "Ta på sko helt til slutt uten å sjekke tiden", correct: false, feedback: "Sko er viktig, men først må du sikre at sekken og busskortet er klart." }
      ],
      explanation: "Det første er å sikre det som kan stoppe deg: sekk, nøkler, busskort og klær."
    },
    {
      question: "Du har lekser og trening samme ettermiddag. Hva er mest realistisk plan?",
      options: [
        { label: "Kort lekseøkt før trening, og pakke treningstøy tidlig", correct: true },
        { label: "Starte lekser fem minutter før trening", correct: false, feedback: "Da rekker du nesten ingenting og får stress." },
        { label: "Droppe pausen helt", correct: false, feedback: "Uten pause kan planen bli vanskeligere å følge. Legg inn kort pause." }
      ],
      explanation: "En god plan har små økter, forberedelse og litt buffer."
    }
  ];
  const picked = scenario[Math.floor(Math.random() * scenario.length)];
  return { type: "choice", ...picked, options: shuffle(picked.options), hint: "Tenk: Hva må være klart før neste ting kan starte?" };
}

function updateTaskTotal() {
  const total = currentExercise.tasks.reduce((sum, task, index) => sum + (currentExercise.selected[index] ? task.minutes : 0), 0);
  el("taskTotal").textContent = `Valgt tid: ${total} min av ${currentExercise.goal} min`;
}

function checkTaskSelection() {
  const total = currentExercise.tasks.reduce((sum, task, index) => sum + (currentExercise.selected[index] ? task.minutes : 0), 0);
  const feedback = el("exerciseFeedback");
  if (total === 0) {
    feedback.className = "exercise-feedback no";
    feedback.innerHTML = "Velg minst én oppgave først.";
  } else if (total <= currentExercise.goal) {
    const buffer = currentExercise.goal - total;
    feedback.className = "exercise-feedback ok";
    feedback.innerHTML = `<strong>God plan.</strong> Du bruker ${total} minutter og har ${buffer} minutter buffer.`;
  } else {
    feedback.className = "exercise-feedback no";
    feedback.innerHTML = `<strong>For tett plan.</strong> Du har valgt ${total} minutter, men har bare ${currentExercise.goal}. Fjern noe eller lag mer tid.`;
  }
}

function createActivityFromExercise() {
  switchTab("planner");
  clearForm(false);
  el("eventTitle").value = "Tidsøvelse / planleggingsøkt";
  el("eventDate").value = state.selectedPlanner;
  el("eventStart").value = "16:00";
  el("eventEnd").value = "16:20";
  el("eventCategory").value = "work";
  el("eventPrep").value = 5;
  el("eventChecklist").value = "Sette timer\nVelge første oppgave\nJobbe til timeren ringer\nKrysse av ferdig";
  el("eventNote").value = "Laget fra treningsdelen. Juster tidspunkt og varighet.";
  el("formMessage").textContent = "Utkast lagt i skjemaet. Trykk Lagre aktivitet når det passer.";
  el("formMessage").className = "form-message ok";
}

function renderPrintPreview(mode = "day") {
  const html = mode === "week" ? makeWeekPrintHtml(state.selectedPrint, true) : makeDayPrintHtml(state.selectedPrint, true);
  el("printPreview").innerHTML = `<div class="preview-sheet">${html}</div>`;
}

function printMode(mode) {
  const root = el("printRoot");
  root.innerHTML = mode === "week"
    ? `<div class="print-sheet">${makeWeekPrintHtml(state.selectedPrint, false)}</div>`
    : `<div class="print-sheet">${makeDayPrintHtml(state.selectedPrint, false)}</div>`;
  setTimeout(() => window.print(), 50);
}

function makeDayPrintHtml(date, preview) {
  const events = getEventsForDate(date);
  const titleTag = preview ? "h2" : "h1";
  const rows = events.length ? events.map((event) => {
    const checks = (event.checklist || []).map((item) => `<div class="print-check">□ ${escapeHtml(item)}</div>`).join("");
    return `
      <div class="print-event-box">
        <strong>${event.start}–${event.end} · ${escapeHtml(event.title)}</strong>
        ${event.location ? `<div>Sted: ${escapeHtml(event.location)}</div>` : ""}
        ${event.prep ? `<div>Forberedelse: ${event.prep} minutter før start</div>` : ""}
        ${event.note ? `<div>Notat: ${escapeHtml(event.note)}</div>` : ""}
        ${checks}
      </div>
    `;
  }).join("") : `<div class="print-event-box">Ingen aktiviteter lagt inn.</div>`;

  return `
    <${titleTag}>Dagsplan – ${formatDate(date)}</${titleTag}>
    <h2>Plan</h2>
    ${rows}
    <h2>Hva skjer først, etterpå og til slutt?</h2>
    <div class="print-reflection-row">
      <div class="print-reflection-box"><strong>Først</strong><br><br></div>
      <div class="print-reflection-box"><strong>Etterpå</strong><br><br></div>
      <div class="print-reflection-box"><strong>Til slutt</strong><br><br></div>
    </div>
    <h2>Husk buffer</h2>
    <div class="print-reflection-row">
      <div class="print-reflection-box"><strong>Ting jeg må finne frem</strong><br><br><br></div>
      <div class="print-reflection-box"><strong>Mulig tidstyv</strong><br><br><br></div>
      <div class="print-reflection-box"><strong>Hva gjør jeg hvis planen sprekker?</strong><br><br><br></div>
    </div>
  `;
}

function makeWeekPrintHtml(date, preview) {
  const start = weekStart(date);
  const titleTag = preview ? "h2" : "h1";
  const days = Array.from({ length: 7 }, (_, index) => addDaysISO(start, index));
  const columns = days.map((day) => {
    const events = getEventsForDate(day);
    const eventRows = events.length ? events.map((event) => `
      <div class="print-event-box">
        <strong>${event.start} ${escapeHtml(event.title)}</strong>
        <div>${event.end} slutt${event.prep ? ` · prep ${event.prep} min` : ""}</div>
      </div>
    `).join("") : `<div class="print-event-box">—</div>`;
    return `<div class="print-day-box"><h4>${weekdayName(day)}<br>${shortDate(day)}</h4>${eventRows}</div>`;
  }).join("");

  return `
    <${titleTag}>Ukeplan – uke fra ${formatDate(start)}</${titleTag}>
    <div class="print-grid-week">${columns}</div>
    <h2>Ukas viktigste punkter</h2>
    <div class="print-reflection-row">
      <div class="print-reflection-box"><strong>Dette må jeg huske</strong><br><br><br></div>
      <div class="print-reflection-box"><strong>Dette kan bli vanskelig</strong><br><br><br></div>
      <div class="print-reflection-box"><strong>Dette hjelper meg</strong><br><br><br></div>
    </div>
  `;
}

function exportData() {
  const data = {
    exportedAt: new Date().toISOString(),
    app: "Tidskompass",
    version: 1,
    events: state.events,
    checks: state.checks
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `tidskompass-backup-${todayISO()}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function importData(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const imported = JSON.parse(reader.result);
      if (!Array.isArray(imported.events)) throw new Error("Mangler events");
      state.events = imported.events;
      state.checks = imported.checks || {};
      sortEvents();
      saveState();
      renderAll();
      alert("Backup importert.");
    } catch (error) {
      alert("Kunne ikke importere filen. Sjekk at det er en Tidskompass-backup.");
    }
  };
  reader.readAsText(file);
  event.target.value = "";
}

function resetApp() {
  const ok = confirm("Vil du slette alle lokale planer på denne enheten?");
  if (!ok) return;
  state.events = [];
  state.checks = {};
  saveState();
  renderAll();
}

function makeId() {
  if (globalThis.crypto && typeof globalThis.crypto.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  return "event-" + Date.now() + "-" + Math.random().toString(16).slice(2);
}

function getEventsForDate(date) {
  return state.events
    .filter((event) => event.date === date)
    .sort((a, b) => a.start.localeCompare(b.start));
}

function getEventsForWeek(date) {
  const start = weekStart(date);
  const days = new Set(Array.from({ length: 7 }, (_, index) => addDaysISO(start, index)));
  return state.events
    .filter((event) => days.has(event.date))
    .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
}

function sortEvents() {
  state.events.sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
}

function duration(event) {
  return Math.max(timeToMinutes(event.end) - timeToMinutes(event.start), 0);
}

function timeToMinutes(time) {
  if (!time) return 0;
  const [hour, minute] = time.split(":").map(Number);
  return hour * 60 + minute;
}

function minutesToTime(minutes) {
  const safe = ((minutes % (24 * 60)) + (24 * 60)) % (24 * 60);
  const hour = Math.floor(safe / 60);
  const minute = safe % 60;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function formatDuration(minutes) {
  if (minutes <= 0) return "0 min";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h && m) return `${h} t ${m} min`;
  if (h) return `${h} t`;
  return `${m} min`;
}

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function formatDate(iso) {
  return new Date(`${iso}T12:00:00`).toLocaleDateString("no-NO", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}

function shortDate(iso) {
  return new Date(`${iso}T12:00:00`).toLocaleDateString("no-NO", { day: "2-digit", month: "2-digit" });
}

function longDate(date) {
  return date.toLocaleDateString("no-NO", { weekday: "long", day: "numeric", month: "long" });
}

function weekdayName(iso) {
  return new Date(`${iso}T12:00:00`).toLocaleDateString("no-NO", { weekday: "short" });
}

function weekStart(iso) {
  const date = new Date(`${iso}T12:00:00`);
  const day = date.getDay() || 7;
  date.setDate(date.getDate() - day + 1);
  return date.toISOString().slice(0, 10);
}

function addDaysISO(iso, days) {
  const date = new Date(`${iso}T12:00:00`);
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

function checkKey(eventId, index) {
  return `${eventId}:${index}`;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function shuffle(array) {
  return [...array].sort(() => Math.random() - 0.5);
}

function escapeHtml(value) {
  return String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
