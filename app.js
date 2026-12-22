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

// ---------- Weight tracking ----------

function parseHeight(str) {
  if (!str) return null;
  const s = str.trim();
  if (!isNaN(s) && s !== "") return Number(s);
  // Parse feet'inches" or feet'inches
  const ftInMatch = s.match(/^(\d+)'(\d+)"?$/) || s.match(/^(\d+)\s*ft\s*(\d+)?\s*in?$/i);
  if (ftInMatch) {
    const feet = parseInt(ftInMatch[1]);
    const inches = ftInMatch[2] ? parseInt(ftInMatch[2]) : 0;
    return (feet * 12) + inches;
  }
  // Try simple 6'1 format
  const simpleMatch = s.match(/^(\d+)'(\d+)$/);
  if (simpleMatch) {
    return (parseInt(simpleMatch[1]) * 12) + parseInt(simpleMatch[2]);
  }
  return Number(s) || null;
}

function formatHeight(val, unit) {
  if (val === null || val === undefined) return "";
  if (unit === "kg") return val.toFixed(1) + " cm";
  const feet = Math.floor(val / 12);
  const inches = Math.round(val % 12);
  return `${feet}'${inches}"`;
}

const weightForm = document.getElementById("weight-form");
const weightList = document.getElementById("weight-list");
const weightStatusEl = document.getElementById("weight-status");
const weightRateEl = document.getElementById("weight-rate");
const weightGoalInput = document.getElementById("weight-goal");
const weightUnitSelect = document.getElementById("weight-unit");

let weightEntries = JSON.parse(localStorage.getItem("weightEntries")) || [];
let weightGoal = localStorage.getItem("weightGoal") ? Number(localStorage.getItem("weightGoal")) : null;
let weightUnit = localStorage.getItem("weightUnit") || "lbs";

const LB_TO_KG = 0.45359237;
const KG_TO_LB = 2.20462262;
const KCAL_PER_LB = 3500;
const KCAL_PER_KG = 7700;
const TREND_THRESHOLD = 0.2; // lbs or kg per week to count as gaining/losing

function save() {
  localStorage.setItem("meals", JSON.stringify(meals));
  localStorage.setItem("mealPresets", JSON.stringify(mealPresets));
  render();
}

function saveWeights() {
  localStorage.setItem("weightEntries", JSON.stringify(weightEntries));
  if (weightGoal !== null) localStorage.setItem("weightGoal", weightGoal);
  localStorage.setItem("weightUnit", weightUnit);
  renderWeight();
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

function deleteMeal(id) {
  meals = meals.filter((m) => m.id !== id);
  save();
}

function saveWeightEntry(weight, date, heightRaw, workDays, workHours) {
  weightEntries.unshift({
    id: Date.now(),
    date,
    weight: Number(weight),
    height: parseHeight(heightRaw),
    workDays: workDays ? Number(workDays) : null,
    workHours: workHours ? Number(workHours) : null,
    unit: weightUnit,
  });
  saveWeights();
}

function deleteWeightEntry(id) {
  weightEntries = weightEntries.filter((e) => e.id !== id);
  saveWeights();
}

function toLbs(v) { return v * KG_TO_LB; }
function toKg(v) { return v * LB_TO_KG; }
function displayUnitLabel() { return weightUnit === "kg" ? "kg" : "lb"; }
function entryDisplayWeight(e) {
  const w = e.weight;
  if ((e.unit || "lbs") === weightUnit) return w;
  return e.unit === "kg" ? toLbs(w) : toKg(w);
}

function getWeekStart(dateStr) {
  const d = new Date(dateStr);
  const day = d.getDay(); // 0 = Sun
  const mondayOffset = day === 0 ? -6 : 1 - day;
  const monday = new Date(d);
  monday.setDate(d.getDate() + mondayOffset);
  return monday.toISOString().split("T")[0];
}

function getWeeklyAverages() {
  const weeks = {};
  for (const e of weightEntries) {
    const week = getWeekStart(e.date);
    if (!weeks[week]) weeks[week] = [];
    weeks[week].push(entryDisplayWeight(e));
  }
  const result = [];
  for (const [week, weights] of Object.entries(weeks)) {
    result.push({ week, avg: weights.reduce((a, b) => a + b, 0) / weights.length });
  }
  result.sort((a, b) => a.week.localeCompare(b.week));
  return result;
}

function getTrend() {
  const weeks = getWeeklyAverages();
  if (weeks.length < 2) return null;
  const last = weeks[weeks.length - 1].avg;
  const prev = weeks[weeks.length - 2].avg;
  const change = last - prev;
  let status = "maintaining";
  if (change > TREND_THRESHOLD) status = "gaining";
  else if (change < -TREND_THRESHOLD) status = "losing";
  return { last, prev, change, status, weeks };
}

function weightStatusText(trend) {
  const unit = displayUnitLabel();
  const change = Math.abs(trend.change).toFixed(1);
  if (trend.status === "gaining") return `Gaining ${change} ${unit}/wk`;
  if (trend.status === "losing") return `Losing ${change} ${unit}/wk`;
  return `Maintaining (±${change} ${unit}/wk)`;
}

function renderWeight() {
  const trend = getTrend();
  const latest = weightEntries.length ? entryDisplayWeight(weightEntries[0]) : null;

  // Status card
  if (trend) {
    weightStatusEl.textContent = weightStatusText(trend);
    const kcalUnit = weightUnit === "kg" ? KCAL_PER_KG : KCAL_PER_LB;
    const dailyKcal = (trend.change * kcalUnit) / 7;
    let rateText = "";
    if (trend.status === "gaining") {
      rateText = `+${dailyKcal.toFixed(0)} kcal/day surplus`;
    } else if (trend.status === "losing") {
      rateText = `${dailyKcal.toFixed(0)} kcal/day deficit`;
    } else {
      rateText = "~maintenance";
    }
    weightRateEl.textContent = rateText;

    // To green: how much more per week to flip status
    let toGreen = "";
    if (trend.status === "losing") {
      const need = (-trend.change + TREND_THRESHOLD).toFixed(1);
      const kcalNeed = (need * kcalUnit) / 7;
      toGreen = `Need +${need} ${unitLabel()}/wk (~+${kcalNeed.toFixed(0)} kcal/day) to get back to green`;
    } else if (trend.status === "gaining" && weightGoal !== null && latest !== null) {
      const remaining = (latest - weightGoal).toFixed(1);
      toGreen = `${remaining} ${unitLabel()} to goal`;
    }
    if (toGreen) {
      const el = document.getElementById("weight-to-green");
      if (el) el.textContent = toGreen;
    }
  } else {
    weightStatusEl.textContent = "No data yet";
    weightRateEl.textContent = "Log a few weights to see your trend";
  }

  // Chart
  renderWeightChart(trend ? trend.weeks : []);

  // List
  weightList.innerHTML = "";
  if (weightEntries.length === 0) {
    weightList.innerHTML = '<li class="empty">No weight entries yet</li>';
  } else {
    for (const e of weightEntries.slice(0, 12)) {
      const li = document.createElement("li");
      li.className = "weight-item";
      const w = entryDisplayWeight(e).toFixed(1);
      const h = e.height ? ` · ${formatHeight(e.height, e.unit || "lbs")}` : "";
      const work = e.workDays && e.workHours ? ` · ${e.workDays}d/${e.workHours}h` : "";
      li.innerHTML = `
        <div class="weight-info">
          <div class="weight-value">${w} ${displayUnitLabel()}</div>
          <div class="weight-meta">${new Date(e.date).toLocaleDateString([], { month: "short", day: "numeric" })}${h}${work}</div>
        </div>
        <button type="button" class="delete-weight" data-id="${e.id}">&times;</button>
      `;
      weightList.appendChild(li);
    }
    weightList.querySelectorAll(".delete-weight").forEach((btn) => {
      btn.addEventListener("click", () => deleteWeightEntry(Number(btn.dataset.id)));
    });
  }
}

function renderWeightChart(weeks) {
  const svg = document.getElementById("weight-curve");
  if (!svg) return;
  const width = svg.clientWidth || 300;
  const height = 160;
  const padding = 32;
  svg.innerHTML = "";

  if (!weeks || weeks.length < 2) {
    svg.setAttribute("width", width);
    svg.setAttribute("height", height);
    return;
  }

  const values = weeks.map((w) => w.avg);
  const minV = Math.min(...values) - 2;
  const maxV = Math.max(...values) + 2;
  const range = maxV - minV || 1;
  const stepX = width / (weeks.length - 1);

  // trend color
  const last = weeks[weeks.length - 1].avg;
  const prev = weeks[weeks.length - 2].avg;
  const change = last - prev;
  let lineColor = "#0a84ff";
  if (change > TREND_THRESHOLD) lineColor = "#34c759";
  else if (change < -TREND_THRESHOLD) lineColor = "#ff3b30";

  // axis labels
  for (let i = 0; i < weeks.length; i++) {
    const x = padding + i * stepX;
    const label = document.createElementNS("http://www.w3.org/2000/svg", "text");
    label.setAttribute("x", x);
    label.setAttribute("y", height - 8);
    label.setAttribute("text-anchor", "middle");
    label.setAttribute("font-size", "10");
    label.setAttribute("fill", "#8e8e93");
    const d = new Date(weeks[i].week + "T00:00:00");
    label.textContent = d.toLocaleDateString([], { month: "short", day: "numeric" });
    svg.appendChild(label);
  }

  // polyline
  const points = weeks.map((_, i) => {
    const x = padding + i * stepX;
    const y = height - padding - ((values[i] - minV) / range) * (height - 2 * padding);
    return `${x},${y}`;
  }).join(" ");
  const polyline = document.createElementNS("http://www.w3.org/2000/svg", "polyline");
  polyline.setAttribute("points", points);
  polyline.setAttribute("fill", "none");
  polyline.setAttribute("stroke", lineColor);
  polyline.setAttribute("stroke-width", "3");
  polyline.setAttribute("stroke-linecap", "round");
  polyline.setAttribute("stroke-linejoin", "round");
  svg.appendChild(polyline);

  // points + values
  weeks.forEach((_, i) => {
    const x = padding + i * stepX;
    const y = height - padding - ((values[i] - minV) / range) * (height - 2 * padding);
    const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    circle.setAttribute("cx", x);
    circle.setAttribute("cy", y);
    circle.setAttribute("r", "4");
    circle.setAttribute("fill", "#000000");
    circle.setAttribute("stroke", lineColor);
    circle.setAttribute("stroke-width", "2");
    svg.appendChild(circle);

    const val = document.createElementNS("http://www.w3.org/2000/svg", "text");
    val.setAttribute("x", x);
    val.setAttribute("y", y - 10);
    val.setAttribute("text-anchor", "middle");
    val.setAttribute("font-size", "10");
    val.setAttribute("font-weight", "600");
    val.setAttribute("fill", "#ffffff");
    val.textContent = values[i].toFixed(1);
    svg.appendChild(val);
  });

  svg.setAttribute("width", width);
  svg.setAttribute("height", height);
}

function unitLabel() { return weightUnit === "kg" ? "kg" : "lb"; }

// ---------- existing meals render ----------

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
  renderWeight();

  mealsList.querySelectorAll("[data-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      deleteMeal(Number(btn.dataset.id));
    });
  });
}

function renderPresets() {
  const list = document.getElementById("presets-list");
  if (!list) return;
  list.innerHTML = "";
  const names = Object.keys(mealPresets).sort();
  for (const name of names) {
    const p = mealPresets[name];
    const li = document.createElement("li");
    li.className = "preset-item";
    li.innerHTML = `
      <div class="preset-info">
        <div class="preset-name">${escapeHtml(name)}</div>
        <div class="preset-meta">${p.calories} kcal · ${p.protein.toFixed(1)}g protein</div>
      </div>
      <button type="button" class="delete-preset" data-name="${name}">&times;</button>
    `;
    list.appendChild(li);
  }
  list.querySelectorAll(".delete-preset").forEach((btn) => {
    btn.addEventListener("click", () => {
      const name = btn.dataset.name;
      delete mealPresets[name];
      localStorage.setItem("mealPresets", JSON.stringify(mealPresets));
      renderPresets();
    });
  });
}

function applyPreset(name) {
  const key = name.toLowerCase();
  const p = mealPresets[key];
  if (!p) return;
  document.getElementById("meal-calories").value = p.calories;
  document.getElementById("meal-protein").value = p.protein;
}

function savePreset(name, calories, protein) {
  const key = name.toLowerCase();
  mealPresets[key] = { calories: Number(calories), protein: Number(protein) };
  localStorage.setItem("mealPresets", JSON.stringify(mealPresets));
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
  }
}

document.querySelectorAll(".tab").forEach((tab) => {
  tab.addEventListener("click", (e) => {
    e.preventDefault();
    showView(tab.dataset.view);
  });
});

// ---------- Meals form ----------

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

// ---------- Weight form ----------

weightForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const weight = document.getElementById("weight-value").value;
  const date = document.getElementById("weight-date").value;
  const height = document.getElementById("weight-height").value;
  const workDays = document.getElementById("weight-work-days").value;
  const workHours = document.getElementById("weight-work-hours").value;

  if (!weight || !date) return;

  saveWeightEntry(weight, date, height, workDays, workHours);
  weightForm.reset();
  document.getElementById("weight-date").value = new Date().toISOString().split("T")[0];
});

// ---------- Weight settings ----------

document.getElementById("save-weight-goal").addEventListener("click", () => {
  const g = document.getElementById("weight-goal").value;
  weightGoal = g !== "" ? Number(g) : null;
  saveWeights();
});

document.getElementById("weight-unit").addEventListener("change", (e) => {
  weightUnit = e.target.value;
  saveWeights();
});
document.getElementById("weight-unit-setting").addEventListener("change", (e) => {
  weightUnit = e.target.value;
  document.getElementById("weight-unit").value = weightUnit;
  saveWeights();
});

document.getElementById("reset-weight").addEventListener("click", () => {
  if (!confirm("Delete all weight entries?")) return;
  weightEntries = [];
  weightGoal = null;
  localStorage.removeItem("weightEntries");
  localStorage.removeItem("weightGoal");
  renderWeight();
});

// ---------- Goals (calorie/protein) ----------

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

document.getElementById("weight-date").value = new Date().toISOString().split("T")[0];

render();
