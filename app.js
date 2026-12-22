const CALORIE_GOAL = 2000;
const PROTEIN_GOAL = 150;

const form = document.getElementById("meal-form");
const mealsList = document.getElementById("meals-list");
const mealsCountEl = document.getElementById("meals-count");
const caloriesProgress = document.getElementById("calories-progress");
const proteinProgress = document.getElementById("protein-progress");
const ringCalories = document.getElementById("ring-calories");
const ringProtein = document.getElementById("ring-protein");

let meals = JSON.parse(localStorage.getItem("meals")) || [];

function save() {
  localStorage.setItem("meals", JSON.stringify(meals));
  render();
}

function addMeal(name, calories, protein) {
  meals.unshift({
    id: Date.now(),
    name,
    calories: Number(calories),
    protein: Number(protein),
    date: new Date().toISOString(),
  });
  save();
}

function deleteMeal(id) {
  meals = meals.filter((m) => m.id !== id);
  save();
}

function ringOffset(value, goal) {
  const pct = Math.min(value / goal, 1);
  return 352 * (1 - pct);
}

function render() {
  let totalCalories = 0;
  let totalProtein = 0;

  for (const meal of meals) {
    totalCalories += meal.calories;
    totalProtein += meal.protein;
  }

  caloriesProgress.style.strokeDashoffset = ringOffset(totalCalories, CALORIE_GOAL);
  proteinProgress.style.strokeDashoffset = ringOffset(totalProtein, PROTEIN_GOAL);

  ringCalories.textContent = totalCalories;
  ringProtein.textContent = totalProtein.toFixed(1) + "g";

  mealsCountEl.textContent = meals.length + " meal" + (meals.length !== 1 ? "s" : "");

  mealsList.innerHTML = "";

  if (meals.length === 0) {
    mealsList.innerHTML = '<li class="empty">No meals yet</li>';
  }

  for (const meal of meals) {
    const time = new Date(meal.date).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });

    const li = document.createElement("li");
    li.className = "meal-item";
    li.innerHTML = `
      <div class="meal-info">
        <h3>${escapeHtml(meal.name)}</h3>
        <div class="meal-meta">
          <p>${meal.calories} kcal · ${meal.protein.toFixed(1)}g protein</p>
          <span class="meal-time">${time}</span>
        </div>
      </div>
      <div class="meal-actions">
        <button type="button" aria-label="Delete" data-id="${meal.id}">&times;</button>
      </div>
    `;
    mealsList.appendChild(li);
  }

  mealsList.querySelectorAll("[data-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      deleteMeal(Number(btn.dataset.id));
    });
  });
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

form.addEventListener("submit", (e) => {
  e.preventDefault();
  const name = document.getElementById("meal-name").value.trim();
  const calories = document.getElementById("meal-calories").value;
  const protein = document.getElementById("meal-protein").value;

  if (!name || calories === "" || protein === "") return;

  addMeal(name, calories, protein);
  form.reset();
});

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch((err) => {
    console.log("Service worker registration failed:", err);
  });
}

render();
