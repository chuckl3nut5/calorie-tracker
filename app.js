const DEFAULT_CALORIE_GOAL = 2000;
const DEFAULT_PROTEIN_GOAL = 150;

const form = document.getElementById("meal-form");
const mealsList = document.getElementById("meals-list");
const mealsCountEl = document.getElementById("meals-count");
const caloriesProgress = document.getElementById("calories-progress");
const proteinProgress = document.getElementById("protein-progress");
const ringCalories = document.getElementById("ring-calories");
const ringProtein = document.getElementById("ring-protein");

let calorieGoal = Number(localStorage.getItem("calorieGoal")) || DEFAULT_CALORIE_GOAL;
let proteinGoal = Number(localStorage.getItem("proteinGoal")) || DEFAULT_PROTEIN_GOAL;

let meals = JSON.parse(localStorage.getItem("meals")) || [];
let mealPresets = JSON.parse(localStorage.getItem("mealPresets")) || {};

function save() {
  localStorage.setItem("meals", JSON.stringify(meals));
  localStorage.setItem("mealPresets", JSON.stringify(mealPresets));
  render();
}

function addMeal(name, calories, protein, category) {
  meals.unshift({
    id: Date.now(),
    name,
    calories: Number(calories),
    protein: Number(protein),
    category: category || "Snack",
    date: new Date().toISOString(),
  });
  save();
}

function savePreset(name, calories, protein) {
  mealPresets[name.toLowerCase()] = { name, calories: Number(calories), protein: Number(protein) };
  save();
}

function deletePreset(key) {
  delete mealPresets[key];
  save();
}

function applyPreset(name) {
  const preset = mealPresets[name.toLowerCase()];
  if (!preset) return;
  document.getElementById("meal-calories").value = preset.calories;
  document.getElementById("meal-protein").value = preset.protein;
}

function renderPresets() {
  const list = document.getElementById("presets-list");
  list.innerHTML = "";

  const keys = Object.keys(mealPresets).sort((a, b) => a.localeCompare(b));
  if (keys.length === 0) {
    list.innerHTML = '<li class="empty">No presets yet</li>';
    return;
  }

  for (const key of keys) {
    const p = mealPresets[key];
    const li = document.createElement("li");
    li.className = "meal-item";
    li.innerHTML = `
      <div class="meal-info">
        <h3>${escapeHtml(p.name)}</h3>
        <div class="meal-meta">
          <p>${p.calories} kcal · ${p.protein.toFixed(1)}g protein</p>
        </div>
      </div>
      <div class="meal-actions">
        <button type="button" class="delete-preset" data-key="${escapeHtml(key)}">&times;</button>
      </div>
    `;
    list.appendChild(li);
  }

  list.querySelectorAll(".delete-preset").forEach((btn) => {
    btn.addEventListener("click", () => {
      deletePreset(btn.dataset.key.toLowerCase());
      renderDatalist();
    });
  });
}

function renderDatalist() {
  const datalist = document.getElementById("meal-name-options");
  datalist.innerHTML = "";
  for (const key of Object.keys(mealPresets).sort((a, b) => a.localeCompare(b))) {
    const p = mealPresets[key];
    const option = document.createElement("option");
    option.value = p.name;
    option.dataset.calories = p.calories;
    option.dataset.protein = p.protein;
    datalist.appendChild(option);
  }
}

function deleteMeal(id) {
  meals = meals.filter((m) => m.id !== id);
  save();
}

function ringOffset(value, goal) {
  const pct = goal > 0 ? Math.min(value / goal, 1) : 0;
  return 352 * (1 - pct);
}

function formatTime(dateStr) {
  return new Date(dateStr).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDate(dateStr) {
  return new Date(dateStr).toLocaleDateString([], {
    month: "short",
    day: "numeric",
  });
}

function render() {
  let totalCalories = 0;
  let totalProtein = 0;

  for (const meal of meals) {
    totalCalories += meal.calories;
    totalProtein += meal.protein;
  }

  caloriesProgress.style.strokeDashoffset = ringOffset(totalCalories, calorieGoal);
  proteinProgress.style.strokeDashoffset = ringOffset(totalProtein, proteinGoal);

  ringCalories.textContent = totalCalories;
  ringProtein.textContent = totalProtein.toFixed(1) + "g";

  mealsCountEl.textContent = meals.length + " meal" + (meals.length !== 1 ? "s" : "");

  mealsList.innerHTML = "";

  if (meals.length === 0) {
    mealsList.innerHTML = '<li class="empty">No meals yet</li>';
  }

  for (const meal of meals) {
    const time = formatTime(meal.date);

    const li = document.createElement("li");
    li.className = "meal-item";
    li.innerHTML = `
      <div class="meal-info">
        <h3>${escapeHtml(meal.name)}</h3>
        <div class="meal-meta">
          <p>${meal.calories} kcal · ${meal.protein.toFixed(1)}g protein</p>
          <span class="meal-time">${time}</span>
          <span class="meal-category" data-cat="${meal.category}">${meal.category}</span>
        </div>
      </div>
      <div class="meal-actions">
        <button type="button" aria-label="Delete" data-id="${meal.id}">&times;</button>
      </div>
    `;
    mealsList.appendChild(li);
  }

  renderHistory();
  renderPresets();

  mealsList.querySelectorAll("[data-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      deleteMeal(Number(btn.dataset.id));
    });
  });
}

function renderHistory() {
  const historyList = document.getElementById("history-list");
  historyList.innerHTML = "";

  if (meals.length === 0) {
    historyList.innerHTML = '<li class="empty">No meals yet</li>';
    return;
  }

  const byDate = {};
  for (const meal of meals) {
    const d = formatDate(meal.date);
    if (!byDate[d]) byDate[d] = [];
    byDate[d].push(meal);
  }

  for (const [date, dayMeals] of Object.entries(byDate)) {
    const dateHeader = document.createElement("li");
    dateHeader.className = "history-date";
    dateHeader.textContent = date;
    historyList.appendChild(dateHeader);

    for (const meal of dayMeals) {
      const time = formatTime(meal.date);
      const li = document.createElement("li");
      li.className = "meal-item";
      li.innerHTML = `
        <div class="meal-info">
          <h3>${escapeHtml(meal.name)}</h3>
          <div class="meal-meta">
            <p>${meal.calories} kcal · ${meal.protein.toFixed(1)}g protein · ${meal.category}</p>
            <span class="meal-time">${time}</span>
          </div>
        </div>
        <div class="meal-actions">
          <button type="button" aria-label="Delete" data-id="${meal.id}">&times;</button>
        </div>
      `;
      historyList.appendChild(li);
    }
  }
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

function showView(viewId) {
  document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
  document.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));

  document.getElementById(viewId).classList.add("active");
  document.querySelector(`[data-view="${viewId}"]`).classList.add("active");

  if (viewId === "view-settings") {
    document.getElementById("goal-calories").value = calorieGoal;
    document.getElementById("goal-protein").value = proteinGoal;
    renderDatalist();
  }
}

document.querySelectorAll(".tab").forEach((tab) => {
  tab.addEventListener("click", (e) => {
    e.preventDefault();
    showView(tab.dataset.view);
  });
});

document.getElementById("meal-name").addEventListener("input", (e) => {
  applyPreset(e.target.value.trim());
});

form.addEventListener("submit", (e) => {
  e.preventDefault();
  const name = document.getElementById("meal-name").value.trim();
  const calories = document.getElementById("meal-calories").value;
  const protein = document.getElementById("meal-protein").value;
  const category = document.getElementById("meal-category").value;

  if (!name || calories === "" || protein === "") return;

  addMeal(name, calories, protein, category);
  savePreset(name, calories, protein);
  form.reset();
});

document.getElementById("save-goals").addEventListener("click", () => {
  const cg = document.getElementById("goal-calories").value;
  const pg = document.getElementById("goal-protein").value;
  if (cg !== "") calorieGoal = Number(cg);
  if (pg !== "") proteinGoal = Number(pg);
  localStorage.setItem("calorieGoal", calorieGoal);
  localStorage.setItem("proteinGoal", proteinGoal);
  render();
});

document.getElementById("reset-data").addEventListener("click", () => {
  if (!confirm("Delete all meals and reset goals?")) return;
  meals = [];
  calorieGoal = DEFAULT_CALORIE_GOAL;
  proteinGoal = DEFAULT_PROTEIN_GOAL;
  localStorage.removeItem("meals");
  localStorage.removeItem("calorieGoal");
  localStorage.removeItem("proteinGoal");
  render();
});

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch((err) => {
    console.log("Service worker registration failed:", err);
  });
}

render();
