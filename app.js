const STORAGE_KEY = "wazza-budget";
const COLORS = ["#e8c547", "#5ee0b5", "#7aa2ff", "#ff9f6b", "#d08cff", "#67d4ff", "#ff7b9c", "#b7e35b"];
const PRESETS = ["بنزين", "أكل", "إيجار", "فواتير", "تسوق", "ترفيه", "ادخار", "اتصالات"];

const state = loadState();

const totalInput = document.getElementById("totalInput");
const remainingValue = document.getElementById("remainingValue");
const allocatedValue = document.getElementById("allocatedValue");
const remainingPercent = document.getElementById("remainingPercent");
const overStat = document.getElementById("overStat");
const overValue = document.getElementById("overValue");
const taskForm = document.getElementById("taskForm");
const taskName = document.getElementById("taskName");
const taskAmount = document.getElementById("taskAmount");
const taskList = document.getElementById("taskList");
const taskCount = document.getElementById("taskCount");
const emptyState = document.getElementById("emptyState");
const presetsEl = document.getElementById("presets");
const resetBtn = document.getElementById("resetBtn");
const chart = document.getElementById("chart");
const ctx = chart.getContext("2d");

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && typeof saved.total === "number" && Array.isArray(saved.tasks)) {
      return saved;
    }
  } catch (_) {}
  return { total: 0, tasks: [] };
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function formatMoney(value) {
  return Number(value || 0).toLocaleString("ar-SA", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

function allocated() {
  return state.tasks.reduce((sum, task) => sum + Number(task.amount || 0), 0);
}

function remaining() {
  return state.total - allocated();
}

function updateSummary() {
  const used = allocated();
  const left = remaining();

  remainingValue.textContent = `${formatMoney(Math.max(left, 0))} ر.س`;
  allocatedValue.textContent = `${formatMoney(used)} ر.س`;
  remainingPercent.textContent = state.total
    ? `${Math.max(0, Math.round((left / state.total) * 100))}%`
    : "100%";

  const over = left < 0;
  overStat.hidden = !over;
  overValue.textContent = `${formatMoney(Math.abs(left))} ر.س`;
  remainingValue.style.color = over ? "#ff7b7b" : "#5ee0b5";

  taskCount.textContent = `${state.tasks.length} مهام`;
  emptyState.classList.toggle("hidden", state.tasks.length > 0);
  drawChart();
  saveState();
}

function renderList() {
  taskList.innerHTML = state.tasks
    .map((task, index) => {
      const percent = state.total ? Math.min(100, (task.amount / state.total) * 100) : 0;
      return `
        <li class="task">
          <div class="task-row">
            <div class="task-name">
              <span class="dot" style="background:${task.color}"></span>
              ${escapeHtml(task.name)}
            </div>
            <div class="task-actions">
              <input class="amount-edit" data-edit="${index}" type="number" min="0" step="0.01" value="${task.amount}" />
              <span class="currency-mini">ر.س</span>
              <button class="icon-btn" data-delete="${index}" type="button" aria-label="حذف">×</button>
            </div>
          </div>
          <div class="bar"><span data-bar="${index}" style="width:${percent}%; background:${task.color}"></span></div>
          <div class="task-meta">
            <span data-percent="${index}">${percent.toFixed(1)}% من الميزانية</span>
          </div>
        </li>
      `;
    })
    .join("");
}

function updateBars() {
  state.tasks.forEach((task, index) => {
    const percent = state.total ? Math.min(100, (task.amount / state.total) * 100) : 0;
    const bar = taskList.querySelector(`[data-bar="${index}"]`);
    const label = taskList.querySelector(`[data-percent="${index}"]`);
    if (bar) bar.style.width = `${percent}%`;
    if (label) label.textContent = `${percent.toFixed(1)}% من الميزانية`;
  });
}

function render() {
  if (document.activeElement !== totalInput) {
    totalInput.value = state.total || "";
  }
  renderList();
  updateSummary();
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function addTask(name, amount) {
  const cleanName = name.trim();
  const value = Number(amount);
  if (!cleanName || !(value >= 0)) return;

  state.tasks.push({
    name: cleanName,
    amount: value,
    color: COLORS[state.tasks.length % COLORS.length],
  });
  render();
}

function drawChart() {
  const size = chart.width;
  const center = size / 2;
  const radius = 92;
  const thickness = 26;
  ctx.clearRect(0, 0, size, size);

  const slices = state.tasks.map((task) => ({
    value: Number(task.amount || 0),
    color: task.color,
  }));
  const left = Math.max(remaining(), 0);
  if (left > 0 || slices.length === 0) {
    slices.push({ value: left || 1, color: "#2a3342" });
  }

  const total = slices.reduce((sum, slice) => sum + slice.value, 0) || 1;
  let angle = -Math.PI / 2;

  slices.forEach((slice) => {
    const next = angle + (slice.value / total) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(center, center, radius, angle, next);
    ctx.strokeStyle = slice.color;
    ctx.lineWidth = thickness;
    ctx.lineCap = "butt";
    ctx.stroke();
    angle = next;
  });
}

presetsEl.innerHTML = PRESETS.map(
  (name) => `<button class="preset" type="button" data-preset="${name}">${name}</button>`
).join("");

totalInput.addEventListener("input", () => {
  state.total = Number(totalInput.value || 0);
  updateBars();
  updateSummary();
});

taskForm.addEventListener("submit", (event) => {
  event.preventDefault();
  addTask(taskName.value, taskAmount.value);
  taskForm.reset();
  taskName.focus();
});

presetsEl.addEventListener("click", (event) => {
  const button = event.target.closest("[data-preset]");
  if (!button) return;
  taskName.value = button.dataset.preset;
  taskAmount.focus();
});

taskList.addEventListener("click", (event) => {
  const button = event.target.closest("[data-delete]");
  if (!button) return;
  state.tasks.splice(Number(button.dataset.delete), 1);
  render();
});

taskList.addEventListener("input", (event) => {
  const input = event.target.closest("[data-edit]");
  if (!input) return;
  const index = Number(input.dataset.edit);
  state.tasks[index].amount = Number(input.value || 0);
  updateBars();
  updateSummary();
});

resetBtn.addEventListener("click", () => {
  if (!confirm("تبي تمسح الميزانية وكل المهام؟")) return;
  state.total = 0;
  state.tasks = [];
  render();
});

render();
