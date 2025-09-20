// App.js
import React, { useEffect, useMemo, useState } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";

/* -------------------------
   Helpers
   ------------------------- */
const fmtDate = (d = new Date()) => new Date(d).toISOString().slice(0, 10);
const todayKey = () => fmtDate(new Date());
const dayToPlanIndex = (d) => {
  const js = d.getDay();
  return js === 0 ? 6 : js - 1;
};
function uuid() {
  try {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
  } catch (e) { /* ignore */ }
  return `id_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
}

/* -------------------------
   Small UI primitives
   ------------------------- */
const Card = ({ children, className = "" }) => (
  <div className={`rounded-2xl shadow-sm overflow-hidden ${className}`}>{children}</div>
);
const CardContent = ({ children, className = "" }) => (
  <div className={`p-4 ${className}`}>{children}</div>
);
const Button = ({ children, className = "", onClick, ...props }) => (
  <button onClick={onClick} {...props} className={`inline-flex items-center justify-center px-3 py-2 rounded ${className}`}>
    {children}
  </button>
);
const Input = ({ className = "", ...props }) => (
  <input {...props} className={`w-full p-2 rounded bg-zinc-800 text-white ${className}`} />
);
const Progress = ({ value = 0, className = "" }) => (
  <div className={`w-full h-3 bg-zinc-800 rounded ${className}`}>
    <div style={{ width: `${Math.max(0, Math.min(100, value))}%` }} className="h-full rounded bg-green-500" />
  </div>
);

/* -------------------------
   Static data
   ------------------------- */
const WEEKLY_PLAN = [
  { day: "Monday", exercises: ["Push-ups", "Squats", "Plank", "Jumping Jacks"] },
  { day: "Tuesday", exercises: ["Pull-ups", "Lunges", "Bicycle Crunches", "Mountain Climbers"] },
  { day: "Wednesday", exercises: ["Dips", "Deadlifts", "Leg Raises", "Burpees"] },
  { day: "Thursday", exercises: ["Bench Press", "Step-ups", "Russian Twists", "High Knees"] },
  { day: "Friday", exercises: ["Overhead Press", "Calf Raises", "Side Plank", "Skater Jumps"] },
  { day: "Saturday", exercises: ["Bicep Curls", "Hip Thrusts", "Flutter Kicks", "Jump Rope"] },
  { day: "Sunday", exercises: ["Rest", "Light Stretching", "Walking"] },
];

const POPULAR_FOODS = [
  { name: "Rice (100g)", kcal: 130, protein: 2.7 },
  { name: "Chicken Breast (100g)", kcal: 165, protein: 31 },
  { name: "Egg (1 large)", kcal: 78, protein: 6 },
  { name: "Tofu (100g)", kcal: 76, protein: 8 },
  { name: "Tempeh (100g)", kcal: 195, protein: 19 },
  { name: "Milk (250ml)", kcal: 103, protein: 8 },
  { name: "Apple (1 medium)", kcal: 95, protein: 0.5 },
  { name: "Banana (1 medium)", kcal: 105, protein: 1.3 },
  { name: "Broccoli (100g)", kcal: 55, protein: 3.7 },
  { name: "Almonds (28g)", kcal: 161, protein: 6 },
  { name: "Salmon (100g)", kcal: 206, protein: 22 },
  { name: "Sweet Potato (100g)", kcal: 86, protein: 1.6 },
  { name: "Oats (100g)", kcal: 389, protein: 16.9 },
  { name: "Greek Yogurt (150g)", kcal: 100, protein: 10 },
  { name: "Quinoa (100g)", kcal: 120, protein: 4.1 },
  { name: "Peanut Butter (2 tbsp)", kcal: 190, protein: 8 },
];

/* -------------------------
   Component
   ------------------------- */
export default function App() {
  // selected date
  const [selectedDate, setSelectedDate] = useState(todayKey());

  // checklists
  const [checklists, setChecklists] = useState(() => {
    try {
      const raw = localStorage.getItem("ft_checklists_v1");
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });

  // foods
  const [foods, setFoods] = useState(() => {
    try {
      const raw = localStorage.getItem("ft_foods_v1");
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [useCustomFood, setUseCustomFood] = useState(false);
  const [foodPick, setFoodPick] = useState("");
  const [foodKcal, setFoodKcal] = useState("");
  const [foodProtein, setFoodProtein] = useState("");

  // water logs
  const [waterLogs, setWaterLogs] = useState(() => {
    try {
      const raw = localStorage.getItem("ft_water_v1");
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });

  // weights - normalize legacy shapes so UI shows past entries reliably
  const normalizeWeights = (arr) => {
    if (!Array.isArray(arr)) return [];
    return arr.map((w) => {
      // handle legacy key names: weight vs value, ensure date string ISO yyyy-mm-dd
      const id = w.id || uuid();
      const rawDate = w.date || w.day || w.dt || todayKey();
      let dateStr;
      try {
        dateStr = fmtDate(new Date(rawDate));
      } catch {
        dateStr = todayKey();
      }
      // prefer numeric value, fall back to weight or parsed string
      let value = typeof w.value === "number" ? w.value : (typeof w.weight === "number" ? w.weight : Number(w.value ?? w.weight ?? w.val ?? w.w ?? 0));
      if (Number.isNaN(value)) value = 0;
      return { id, date: dateStr, value };
    });
  };

  const [weights, setWeights] = useState(() => {
    try {
      const raw = localStorage.getItem("ft_weights_v1");
      const arr = raw ? JSON.parse(raw) : [];
      return normalizeWeights(arr);
    } catch {
      return [];
    }
  });

  // persistent target/current
  const [targetWeight, setTargetWeight] = useState(() => {
    try {
      const raw = localStorage.getItem("ft_targetWeight_v1");
      return raw ? JSON.parse(raw) : 70;
    } catch {
      return 70;
    }
  });
  const [currentWeight, setCurrentWeight] = useState(() => {
    try {
      const raw = localStorage.getItem("ft_currentWeight_v1");
      return raw ? JSON.parse(raw) : 70;
    } catch {
      return 70;
    }
  });

  // editing UI / plan
  const [weightInput, setWeightInput] = useState("");
  const [customPlans, setCustomPlans] = useState(() => {
    try {
      const raw = localStorage.getItem("ft_customPlans_v1");
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });
  const [isEditingPlan, setIsEditingPlan] = useState(false);
  const [editingDay, setEditingDay] = useState("");
  const [editingList, setEditingList] = useState([]);

  /* Persist to localStorage */
  useEffect(() => { try { localStorage.setItem("ft_checklists_v1", JSON.stringify(checklists)); } catch (e) { } }, [checklists]);
  useEffect(() => { try { localStorage.setItem("ft_foods_v1", JSON.stringify(foods)); } catch (e) { } }, [foods]);
  useEffect(() => { try { localStorage.setItem("ft_water_v1", JSON.stringify(waterLogs)); } catch (e) { } }, [waterLogs]);
  useEffect(() => { try { localStorage.setItem("ft_weights_v1", JSON.stringify(weights)); } catch (e) { } }, [weights]);
  useEffect(() => { try { localStorage.setItem("ft_targetWeight_v1", JSON.stringify(targetWeight)); } catch (e) { } }, [targetWeight]);
  useEffect(() => { try { localStorage.setItem("ft_currentWeight_v1", JSON.stringify(currentWeight)); } catch (e) { } }, [currentWeight]);
  useEffect(() => { try { localStorage.setItem("ft_customPlans_v1", JSON.stringify(customPlans)); } catch (e) { } }, [customPlans]);

  /* Utility: most recent weight (by ISO date string) */
  const getMostRecentWeight = (arr) => {
    if (!arr || arr.length === 0) return null;
    return arr.reduce((best, cur) => {
      if (!best) return cur;
      return cur.date > best.date ? cur : best;
    }, null);
  };

  /* Keep currentWeight synced to most recent stored weight */
  useEffect(() => {
    const recent = getMostRecentWeight(weights);
    if (recent && typeof recent.value === "number") {
      setCurrentWeight(recent.value);
    }
  }, [weights]);

  /* When selecting a date, prefill weightInput with existing entry for that date (if any) */
  useEffect(() => {
    const entry = weights.find(w => w.date === selectedDate);
    setWeightInput(entry ? String(entry.value) : "");
  }, [selectedDate, weights]);

  /* --- Weight ops --- */
  const addWeight = () => {
    const val = Number(weightInput);
    if (!weightInput || isNaN(val)) return;
    const entryDate = selectedDate || todayKey();

    setWeights((s) => {
      // remove any existing entry for same date
      const filtered = s.filter(w => w.date !== entryDate);
      const entry = { id: uuid(), date: entryDate, value: val };
      return [...filtered, entry];
    });

    // update currentWeight immediately (UI feedback). effect will also sync to most recent if needed.
    setCurrentWeight(val);
    setWeightInput("");
  };

  // Delete weight by id — defensive: only delete if entry matches selectedDate
  const deleteWeight = (id) => {
    const toDelete = weights.find(w => w.id === id);
    if (!toDelete) return;
    // enforce: only allow deletion when it belongs to selectedDate
    if (toDelete.date !== selectedDate) {
      return; // ignore (defensive)
    }
    setWeights((s) => s.filter(w => w.id !== id));
  };

  /* Progress calculation */
  const progressWeight = useMemo(() => {
    if (typeof targetWeight !== "number" || typeof currentWeight !== "number") return 0;
    if (!weights || weights.length === 0) return 0;

    const oldest = weights.reduce((best, cur) => {
      if (!best) return cur;
      return cur.date < best.date ? cur : best;
    }, null);

    const startWeight = oldest && typeof oldest.value === "number" ? oldest.value : currentWeight;
    if (startWeight === targetWeight) return 100;

    let prog = 0;
    if (targetWeight > startWeight) {
      const denom = (targetWeight - startWeight);
      if (denom === 0) return 100;
      prog = ((currentWeight - startWeight) / denom) * 100;
    } else {
      const denom = (startWeight - targetWeight);
      if (denom === 0) return 100;
      prog = ((startWeight - currentWeight) / denom) * 100;
    }
    return Math.round(Math.max(0, Math.min(100, prog)));
  }, [currentWeight, targetWeight, weights]);

  /* --- Food ops --- */
  const addFood = () => {
    if (!foodPick || !foodKcal) return;
    const kcal = Number(foodKcal);
    const protein = isNaN(Number(foodProtein)) ? 0 : Number(foodProtein);
    const entry = { id: uuid(), date: selectedDate, name: foodPick, kcal: Number(kcal), protein: Number(protein) };
    setFoods((s) => [entry, ...s]);
    setFoodPick(""); setFoodKcal(""); setFoodProtein(""); setUseCustomFood(false);
  };
  const deleteFood = (id) => setFoods((s) => s.filter(f => f.id !== id));

  const dailyCalories = useMemo(() => foods.filter(f => f.date === selectedDate).reduce((a, f) => a + Number(f.kcal || 0), 0), [foods, selectedDate]);
  const dailyProtein = useMemo(() => foods.filter(f => f.date === selectedDate).reduce((a, f) => a + Number(f.protein || 0), 0), [foods, selectedDate]);

  const startOfWeek = (d) => {
    const dt = new Date(d);
    const day = dt.getDay();
    const diff = (day === 0 ? -6 : 1) - day; // Monday as start
    dt.setDate(dt.getDate() + diff);
    return fmtDate(dt);
  };
  const weekData = useMemo(() => {
    const now = new Date(selectedDate);
    const start = new Date(startOfWeek(now));
    const labels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const base = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      const key = fmtDate(d);
      base.push({
        day: labels[i],
        kcal: foods.filter(f => f.date === key).reduce((a, f) => a + Number(f.kcal || 0), 0),
        protein: foods.filter(f => f.date === key).reduce((a, f) => a + Number(f.protein || 0), 0)
      });
    }
    return base;
  }, [foods, selectedDate]);

  const selectPopular = (name) => {
    const item = POPULAR_FOODS.find(p => p.name === name);
    if (!item) return;
    setFoodPick(item.name); setFoodKcal(String(item.kcal)); setFoodProtein(String(item.protein)); setUseCustomFood(false);
  };

  /* --- Plan / checklist helpers --- */
  const dayNameFromSelected = (dateStr) => {
    const idx = dayToPlanIndex(new Date(dateStr));
    return WEEKLY_PLAN[idx] ? WEEKLY_PLAN[idx].day : "";
  };

  const getPlanForDay = (dayName) => {
    if (customPlans && customPlans[dayName] && Array.isArray(customPlans[dayName])) return customPlans[dayName];
    const plan = WEEKLY_PLAN.find(p => p.day === dayName);
    if (!plan) return [];
    return plan.exercises.map(name => ({ name }));
  };

  const openEditModal = (dayName) => {
    setEditingDay(dayName);
    setEditingList(getPlanForDay(dayName).map(item => ({ ...item, id: item.id || uuid() })));
    setIsEditingPlan(true);
  };
  const closeModal = () => {
    setIsEditingPlan(false); setEditingDay(""); setEditingList([]);
  };
  const addEditingRow = () => setEditingList(prev => [...prev, { id: uuid(), name: "", sets: "", reps: "", weight: "" }]);
  const updateEditingRow = (idx, key, value) => setEditingList(prev => prev.map((r, i) => i === idx ? { ...r, [key]: value } : r));
  const deleteEditingRow = (idx) => setEditingList(prev => prev.filter((_, i) => i !== idx));
  const savePlan = () => {
    const cleaned = editingList.map(r => ({
      name: String(r.name || "").trim(),
      sets: r.sets ? Number(r.sets) : null,
      reps: r.reps ? Number(r.reps) : null,
      weight: r.weight ? Number(r.weight) : null
    })).filter(r => r.name.length > 0);
    setCustomPlans(prev => ({ ...prev, [editingDay]: cleaned }));
    setIsEditingPlan(false);
  };

  const formattedExercise = (ex) => {
    const parts = [];
    if (ex.sets || ex.reps) {
      const s = ex.sets ? ex.sets : "-";
      const r = ex.reps ? ex.reps : "-";
      parts.push(`${s}x${r}`);
    }
    if (ex.weight) parts.push(`(${ex.weight}kg)`);
    return parts.length ? ` — ${parts.join(" ")}` : "";
  };

  const toggleChecklist = (exerciseKey) => {
    setChecklists((prev) => {
      const dayList = Array.isArray(prev[selectedDate]) ? prev[selectedDate] : [];
      if (dayList.includes(exerciseKey)) {
        return { ...prev, [selectedDate]: dayList.filter(it => it !== exerciseKey) };
      }
      return { ...prev, [selectedDate]: [...dayList, exerciseKey] };
    });
  };

  const selectAllChecklist = () => {
    setChecklists((prev) => {
      const d = new Date(selectedDate);
      if (isNaN(d)) return prev;
      const idx = dayToPlanIndex(d);
      const dayName = WEEKLY_PLAN[idx] ? WEEKLY_PLAN[idx].day : "";
      const plan = (customPlans && customPlans[dayName] && customPlans[dayName].length)
        ? customPlans[dayName]
        : WEEKLY_PLAN[idx] ? WEEKLY_PLAN[idx].exercises.map(n => ({ name: n })) : [];
      return {
        ...prev,
        [selectedDate]: plan.map((ex) => {
          if (typeof ex === "string") return `${dayName}_${ex}`;
          return `${dayName}_${ex.id || ex.name}${ex.sets || ""}${ex.reps || ""}`;
        }),
      };
    });
  };

  const resetChecklist = () => {
    setChecklists((prev) => ({ ...prev, [selectedDate]: [] }));
  };

  /* sorted weights descending for display */
  const sortedWeightsDesc = useMemo(() => {
    return [...weights].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  }, [weights]);

  /* -------------------------
     Water target (NEW) + persist
     ------------------------- */
  const [waterTarget, setWaterTarget] = useState(() => {
    try {
      const raw = localStorage.getItem("ft_waterTarget_v1");
      return raw ? JSON.parse(raw) : 8;
    } catch {
      return 8;
    }
  });
  useEffect(() => { try { localStorage.setItem("ft_waterTarget_v1", JSON.stringify(waterTarget)); } catch (e) { } }, [waterTarget]);

  const todayWaterCount = waterLogs[selectedDate] || 0;
  const waterProgress = useMemo(() => {
    if (!waterTarget || Number(waterTarget) <= 0) return 0;
    return Math.round(Math.max(0, Math.min(100, (todayWaterCount / Number(waterTarget)) * 100)));
  }, [todayWaterCount, waterTarget]);

  /* -------------------------
     Render
     ------------------------- */
  return (
    <div className="min-h-screen bg-black text-gray-100 p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-green-400">🏋 Fitness Dashboard</h1>
        <div className="flex items-center gap-2">
          <Input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="w-[170px] bg-zinc-800 text-white"
          />
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="bg-zinc-900">
          <CardContent className="text-center">
            <div className="text-3xl">🍽</div>
            <div className="text-lg font-semibold">{dailyCalories} kcal</div>
            <div className="text-sm text-zinc-400">Today calories</div>
          </CardContent>
        </Card>

        <Card className="bg-zinc-900">
          <CardContent className="text-center">
            <div className="text-3xl">🥚</div>
            <div className="text-lg font-semibold">{Math.round(dailyProtein * 10) / 10} g</div>
            <div className="text-sm text-zinc-400">Today protein</div>
          </CardContent>
        </Card>

        <Card className="bg-zinc-900">
          <CardContent className="text-center">
            <div className="text-3xl">⚖</div>
            <div className="text-lg font-semibold">{currentWeight} kg</div>
            <div className="text-sm text-zinc-400">Current weight</div>
          </CardContent>
        </Card>

        <Card className="bg-zinc-900">
          <CardContent className="text-center">
            <div className="text-3xl">💧</div>
            <div className="text-lg font-semibold">{waterLogs[selectedDate] || 0} glasses</div>
            <div className="text-sm text-zinc-400">Today water</div>
          </CardContent>
        </Card>
      </div>

      {/* Main grid: Workout checklist + Food picker */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Workout Checklist */}
        <Card className="bg-zinc-900 md:col-span-1">
          <CardContent>
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-lg mb-2">Today's Workout Plan</h3>
              <Button className="bg-zinc-800 text-white" onClick={() => openEditModal(dayNameFromSelected(selectedDate))}>Edit Plan</Button>
            </div>
            {(() => {
              const d = new Date(selectedDate);
              const idx = dayToPlanIndex(d);
              const dayName = WEEKLY_PLAN[idx] ? WEEKLY_PLAN[idx].day : "";
              const plan = customPlans[dayName] && customPlans[dayName].length ? customPlans[dayName] : WEEKLY_PLAN[idx] ? WEEKLY_PLAN[idx].exercises.map(n => ({ name: n })) : [];
              const dayDoneList = Array.isArray(checklists[selectedDate]) ? checklists[selectedDate] : [];

              return (
                <div className="pl-3">
                  <div className="text-sm text-zinc-400 mb-2">{dayName}</div>
                  <ul className="space-y-2 max-h-56 overflow-auto mb-3">
                    {plan.map((ex) => {
                      const key = `${dayName}_${ex.id || ex.name}${ex.sets || ""}${ex.reps || ""}`;
                      return (
                        <li key={key} className="flex items-start gap-3">
                          <input
                            type="checkbox"
                            checked={dayDoneList.includes(key)}
                            onChange={() => toggleChecklist(key)}
                          />
                          <div className={dayDoneList.includes(key) ? "text-green-300 line-through text-sm" : "text-white text-sm"}>
                            {ex.name}{formattedExercise(ex)}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                  <div className="flex gap-2 mt-2">
                    <Button className="bg-green-700 text-white" onClick={selectAllChecklist}>Select All</Button>
                    <Button className="bg-red-700 text-white" onClick={resetChecklist}>Reset</Button>
                  </div>
                </div>
              );
            })()}
          </CardContent>
        </Card>

        {/* Food Picker & Log */}
        <Card className="bg-zinc-900 md:col-span-2">
          <CardContent>
            <h3 className="font-semibold text-lg mb-2">Food Log</h3>
            <div className="flex gap-2 mb-3">
              <select
                className="p-2 rounded bg-zinc-800 text-white"
                value={useCustomFood ? "custom" : foodPick}
                onChange={(e) => {
                  const v = e.target.value;
                  if (v === "custom") {
                    setUseCustomFood(true);
                    setFoodPick("");
                    setFoodKcal("");
                    setFoodProtein("");
                  } else {
                    selectPopular(v);
                  }
                }}
              >
                <option value="">-- Select popular food --</option>
                {POPULAR_FOODS.map(p => <option key={p.name} value={p.name}>{p.name}</option>)}
                <option value="custom">Custom...</option>
              </select>
              <Input placeholder="Name" value={foodPick} onChange={(e) => setFoodPick(e.target.value)} className="w-1/3" />
              <Input placeholder="Kcal" value={foodKcal} onChange={(e) => setFoodKcal(e.target.value)} className="w-28" />
              <Input placeholder="Protein" value={foodProtein} onChange={(e) => setFoodProtein(e.target.value)} className="w-28" />
              <Button className="bg-green-600 text-white" onClick={addFood}>Add</Button>
            </div>

            <div className="mb-3 text-sm text-zinc-300">Today: <b>{dailyCalories} kcal</b> / <b>{Math.round(dailyProtein * 10) / 10} g protein</b></div>
            <ul className="space-y-2 max-h-44 overflow-auto">
              {foods.filter(f => f.date === selectedDate).map(f => (
                <li key={f.id} className="flex items-center justify-between text-sm">
                  <div>{f.name} — {f.kcal} kcal / {f.protein} g</div>
                  <div className="flex gap-2">
                    <Button className="bg-zinc-800 text-gray-300" onClick={() => deleteFood(f.id)}>Delete</Button>
                  </div>
                </li>
              ))}
            </ul>

            <div className="mt-4">
              <h4 className="font-semibold mb-2">Weekly Calories (last 7 days)</h4>
              <div style={{ width: "100%", height: 160 }}>
                <ResponsiveContainer width="100%" height={160}>
                  <LineChart data={weekData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#222" />
                    <XAxis dataKey="day" stroke="#888" />
                    <YAxis stroke="#888" />
                    <Tooltip />
                    <Line type="monotone" dataKey="kcal" stroke="#06b6d4" strokeWidth={3} />
                    <Line type="monotone" dataKey="protein" stroke="#f97316" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Weight Tracker */}
      <Card className="bg-zinc-900">
        <CardContent>
          <h3 className="font-semibold text-lg mb-2">Weight Tracker</h3>

          {/* Add weight */}
          <div className="flex gap-2 mb-3">
            <Input
              placeholder="Weight for selected date"
              value={weightInput}
              onChange={(e) => setWeightInput(e.target.value)}
              className="w-40"
            />
            <Button className="bg-green-600 text-white" onClick={addWeight}>Add / Replace</Button>
          </div>

          {/* Start / Current / Target / Mode */}
          <div className="flex flex-wrap gap-4 mb-3 items-center">
            <div className="flex items-center gap-2">
              <span className="text-sm">Start:</span>
              <div className="px-3 py-1 bg-zinc-800 rounded text-sm">
                {weights.length > 0
                  ? weights.reduce((oldest, cur) => (!oldest || cur.date < oldest.date ? cur : oldest), null)?.value ?? currentWeight
                  : currentWeight} kg
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm">Current:</span>
              <div className="px-3 py-1 bg-zinc-800 rounded text-sm">{currentWeight} kg</div>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm">Target:</span>
              <Input
                type="number"
                value={targetWeight}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (!isNaN(v)) setTargetWeight(v);
                }}
                className="w-20"
              />
            </div>
            <div className="text-sm">
              Mode: <strong>{currentWeight > targetWeight ? "Cutting" : currentWeight < targetWeight ? "Bulking" : "Maintain"}</strong>
            </div>
          </div>

          {/* Progress */}
          <Progress value={progressWeight} className="mb-3" />
          <div className="text-sm mb-2">
            {currentWeight === targetWeight
              ? "Target reached! 🎯"
              : currentWeight < targetWeight
                ? `Only ${Math.round((targetWeight - currentWeight) * 10) / 10} kg left`
                : `Only ${Math.round((currentWeight - targetWeight) * 10) / 10} kg left`}
          </div>

          {/* Weight log */}
          <ul className="space-y-2 max-h-40 overflow-auto mb-3">
            {sortedWeightsDesc
              .filter((w) => w.date === selectedDate)
              .map((w) => (
                <li
                  key={w.id}
                  className="flex justify-between items-center bg-zinc-800 p-2 rounded text-sm"
                >
                  <div>
                    {w.date}: {w.value} kg
                  </div>
                  <Button
                    className="bg-red-600 text-white"
                    onClick={() => deleteWeight(w.id)}
                  >
                    Delete
                  </Button>
                </li>
              ))}
          </ul>

          {/* Chart (chronological left->right) */}
          <div style={{ width: "100%", height: 220 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={[...weights].slice().sort((a, b) => (a.date > b.date ? 1 : -1)).map((e) => ({ date: e.date, weight: e.value }))}>
                <CartesianGrid stroke="#222" strokeDasharray="3 3" />
                <XAxis dataKey="date" stroke="#aaa" />
                <YAxis stroke="#aaa" domain={["auto", "auto"]} />
                <Tooltip />
                <Line type="monotone" dataKey="weight" stroke="#60a5fa" strokeWidth={2} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>


      {/* Water Tracker */}
      {/* Water Tracker (fixed) */}
      <Card className="bg-zinc-900">
        <CardContent>
          <h3 className="font-semibold text-lg mb-2">Water Tracker</h3>

          {/* Buttons */}
          <div className="flex gap-2 mb-3">
            <Button
              className="bg-blue-600 text-white"
              onClick={() =>
                setWaterLogs((s) => ({ ...s, [selectedDate]: (s[selectedDate] || 0) + 1 }))
              }
            >
              +1 Glass
            </Button>

            <Button
              className="bg-red-600 text-white"
              onClick={() =>
                setWaterLogs((s) => ({ ...s, [selectedDate]: Math.max(0, (s[selectedDate] || 0) - 1) }))
              }
            >
              -1 Glass
            </Button>

            <Button
              className="bg-zinc-800 text-white"
              onClick={() => setWaterLogs((s) => ({ ...s, [selectedDate]: 0 }))}
            >
              Reset
            </Button>
          </div>

          {/* Target input (allow empty -> treated as 0) */}
          <div className="flex items-center gap-2">
            <span className="text-sm">Daily Target (glasses):</span>
            <Input
              type="number"
              min={0}
              step={1}
              // show empty string when target is 0 so user can delete field
              value={waterTarget === 0 ? "" : waterTarget}
              onChange={(e) => {
                const v = e.target.value;
                if (v === "") {
                  // user cleared the field -> treat as 0
                  setWaterTarget(0);
                  return;
                }
                const n = Number(v);
                // guard: NaN -> 0, negative -> 0, keep integer by Math.floor
                if (Number.isNaN(n)) {
                  setWaterTarget(0);
                } else {
                  setWaterTarget(Math.max(0, Math.floor(n)));
                }
              }}
              className="w-20"
            />
            <span className="text-sm text-zinc-400">glasses</span>
          </div>

          {/* Progress */}
          <div className="mt-3">
            <Progress value={waterProgress} className="mb-2" />
            <div className="text-sm text-zinc-300 mb-2">
              {waterLogs[selectedDate] || 0} / {waterTarget} glasses ({waterProgress}%)
            </div>

            {/* only show celebration if a positive target exists */}
            {(waterLogs[selectedDate] || 0) >= waterTarget && waterTarget > 0 && (
              <div className="text-green-400 text-sm">🎉 Target reached!</div>
            )}
          </div>
        </CardContent>
      </Card>


      {/* Edit Plan Modal */}

      {isEditingPlan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/70" onClick={closeModal} />
          <div className="relative bg-zinc-900 p-6 rounded-2xl shadow-xl w-full max-w-4xl z-10">
            {/* Header */}
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-semibold">Edit {editingDay} Workout Plan</h3>
              <button onClick={closeModal} className="text-zinc-400 hover:text-white text-2xl">✕</button>
            </div>

            {/* List Exercises */}
            <div className="space-y-4 max-h-[70vh] overflow-auto pr-2">
              {editingList.length === 0 && (
                <div className="text-sm text-zinc-400">No exercises yet. Add one.</div>
              )}

              {editingList.map((row, idx) => (
                <div key={row.id} className="grid grid-cols-[2fr_1fr_1fr_1fr_auto] gap-3 items-center">
                  <Input
                    placeholder="Exercise name"
                    value={row.name || ""}
                    onChange={(e) => updateEditingRow(idx, "name", e.target.value)}
                    className="w-full"
                  />
                  <Input
                    placeholder="Sets"
                    type="number"
                    value={row.sets || ""}
                    onChange={(e) => updateEditingRow(idx, "sets", e.target.value)}
                    className="text-center"
                  />
                  <Input
                    placeholder="Reps"
                    type="number"
                    value={row.reps || ""}
                    onChange={(e) => updateEditingRow(idx, "reps", e.target.value)}
                    className="text-center"
                  />
                  <Input
                    placeholder="Weight"
                    type="number"
                    value={row.weight || ""}
                    onChange={(e) => updateEditingRow(idx, "weight", e.target.value)}
                    className="text-center"
                  />
                  <button
                    onClick={() => deleteEditingRow(idx)}
                    className="bg-red-600 hover:bg-red-700 text-white text-sm px-3 py-1 rounded"
                  >
                    Delete
                  </button>
                </div>
              ))}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between mt-6">
              <Button className="bg-zinc-800 text-white" onClick={addEditingRow}>+ Add Exercise</Button>
              <div className="flex gap-2">
                <Button className="bg-zinc-800 text-white" onClick={closeModal}>Cancel</Button>
                <Button className="bg-green-600 text-white" onClick={savePlan}>Save Plan</Button>
              </div>
            </div>
          </div>
        </div>
      )}


    </div>
  );
}
