import { useEffect, useRef, useState, type FormEvent, type PointerEvent } from "react";
import "./App.css";

type WindowId = "notes" | "tasks" | "calendar" | "about";
type MenuId = "file" | "window" | "help";

type DeskWindow = {
  id: WindowId;
  x: number;
  y: number;
  width: number;
  height: number;
  z: number;
};

type Task = {
  id: number;
  title: string;
  completed: boolean;
};

type DragState = {
  id: WindowId;
  pointerX: number;
  pointerY: number;
  originX: number;
  originY: number;
};

const WINDOW_TITLES: Record<WindowId, string> = {
  notes: "SimpleText",
  tasks: "To Do List",
  calendar: "Calendar",
  about: "About Tiny Desk",
};

const INITIAL_WINDOWS: DeskWindow[] = [
  { id: "notes", x: 104, y: 82, width: 430, height: 360, z: 2 },
];

function readNote(): string {
  try {
    return localStorage.getItem("tiny-desk:note") ?? "";
  } catch {
    return "";
  }
}

function readTasks(): Task[] {
  try {
    const saved = localStorage.getItem("tiny-desk:tasks");
    if (!saved) return [];
    const parsed: unknown = JSON.parse(saved);
    return Array.isArray(parsed) ? (parsed as Task[]) : [];
  } catch {
    return [];
  }
}

function App() {
  const [now, setNow] = useState(() => new Date());
  const [windows, setWindows] = useState<DeskWindow[]>(INITIAL_WINDOWS);
  const [activeWindow, setActiveWindow] = useState<WindowId>("notes");
  const [activeMenu, setActiveMenu] = useState<MenuId | null>(null);
  const [note, setNote] = useState(readNote);
  const [tasks, setTasks] = useState<Task[]>(readTasks);
  const [newTask, setNewTask] = useState("");
  const [calendarDate, setCalendarDate] = useState(
    () => new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  );
  const dragState = useRef<DragState | null>(null);
  const nextZ = useRef(3);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem("tiny-desk:note", note);
    } catch {
      // The app remains usable if local storage is unavailable.
    }
  }, [note]);

  useEffect(() => {
    try {
      localStorage.setItem("tiny-desk:tasks", JSON.stringify(tasks));
    } catch {
      // The app remains usable if local storage is unavailable.
    }
  }, [tasks]);

  function focusWindow(id: WindowId) {
    const z = nextZ.current++;
    setWindows((current) =>
      current.map((item) => (item.id === id ? { ...item, z } : item)),
    );
    setActiveWindow(id);
  }

  function openWindow(id: WindowId) {
    setWindows((current) => {
      const existing = current.find((item) => item.id === id);
      if (existing) {
        const z = nextZ.current++;
        return current.map((item) => (item.id === id ? { ...item, z } : item));
      }

      const offset = current.length * 24;
      const defaults: Record<WindowId, Omit<DeskWindow, "z">> = {
        notes: { id: "notes", x: 104, y: 82, width: 430, height: 360 },
        tasks: { id: "tasks", x: 220, y: 120, width: 350, height: 390 },
        calendar: { id: "calendar", x: 300, y: 76, width: 330, height: 370 },
        about: { id: "about", x: 250, y: 150, width: 340, height: 260 },
      };
      const z = nextZ.current++;
      return [...current, { ...defaults[id], x: defaults[id].x + offset, y: defaults[id].y + offset, z }];
    });
    setActiveWindow(id);
    setActiveMenu(null);
  }

  function closeWindow(id: WindowId) {
    setWindows((current) => current.filter((item) => item.id !== id));
    if (activeWindow === id) {
      const remaining = windows.filter((item) => item.id !== id);
      if (remaining.length > 0) setActiveWindow(remaining[remaining.length - 1].id);
    }
  }

  function startDragging(event: PointerEvent<HTMLDivElement>, item: DeskWindow) {
    if ((event.target as HTMLElement).closest("button")) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragState.current = {
      id: item.id,
      pointerX: event.clientX,
      pointerY: event.clientY,
      originX: item.x,
      originY: item.y,
    };
    focusWindow(item.id);
  }

  function dragWindow(event: PointerEvent<HTMLDivElement>) {
    const drag = dragState.current;
    if (!drag) return;
    const dx = event.clientX - drag.pointerX;
    const dy = event.clientY - drag.pointerY;
    setWindows((current) =>
      current.map((item) =>
        item.id === drag.id
          ? { ...item, x: Math.max(0, drag.originX + dx), y: Math.max(0, drag.originY + dy) }
          : item,
      ),
    );
  }

  function stopDragging() {
    dragState.current = null;
  }

  function addTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = newTask.trim();
    if (!title) return;
    setTasks((current) => [
      ...current,
      { id: Date.now(), title, completed: false },
    ]);
    setNewTask("");
  }

  function toggleTask(id: number) {
    setTasks((current) =>
      current.map((task) =>
        task.id === id ? { ...task, completed: !task.completed } : task,
      ),
    );
  }

  function deleteTask(id: number) {
    setTasks((current) => current.filter((task) => task.id !== id));
  }

  const time = now.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
  const date = now.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

  const year = calendarDate.getFullYear();
  const month = calendarDate.getMonth();
  const monthLabel = calendarDate.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
  const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const calendarCells: Array<number | null> = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ];
  const today = new Date();

  function changeMonth(amount: number) {
    setCalendarDate(new Date(year, month + amount, 1));
  }

  function toggleMenu(menu: MenuId) {
    setActiveMenu((current) => (current === menu ? null : menu));
  }

  return (
    <main className="tiny-desk">
      <header className="system-menu" onMouseLeave={() => undefined}>
        <button
          className="brand-mark"
          aria-label="Tiny Desk home"
          onClick={() => setActiveMenu(null)}
        >
          <span className="brand-glyph">✿</span>
        </button>
        <span className="app-name">Tiny Desk</span>

        <div className="menu-items">
          <div className="menu-wrap">
            <button className={activeMenu === "file" ? "menu-button selected" : "menu-button"} onClick={() => toggleMenu("file")}>File</button>
            {activeMenu === "file" && (
              <div className="menu-popover">
                <button onClick={() => openWindow("notes")}>New note</button>
                <button onClick={() => openWindow("tasks")}>Open to-do list</button>
                <div className="menu-separator" />
                <button onClick={() => closeWindow(activeWindow)}>Close active window</button>
              </div>
            )}
          </div>
          <div className="menu-wrap">
            <button className={activeMenu === "window" ? "menu-button selected" : "menu-button"} onClick={() => toggleMenu("window")}>Window</button>
            {activeMenu === "window" && (
              <div className="menu-popover">
                <button onClick={() => openWindow("notes")}>SimpleText</button>
                <button onClick={() => openWindow("tasks")}>To Do List</button>
                <button onClick={() => openWindow("calendar")}>Calendar</button>
              </div>
            )}
          </div>
          <div className="menu-wrap">
            <button className={activeMenu === "help" ? "menu-button selected" : "menu-button"} onClick={() => toggleMenu("help")}>Help</button>
            {activeMenu === "help" && (
              <div className="menu-popover">
                <button onClick={() => openWindow("about")}>About Tiny Desk</button>
                <span className="menu-hint">A little workspace for your day.</span>
              </div>
            )}
          </div>
        </div>

        <div className="menu-spacer" />
        <span className="menu-date">{date}</span>
        <span className="menu-clock">{time}</span>
      </header>

      <section className="desktop" onClick={() => activeMenu && setActiveMenu(null)}>
        <div className="desktop-heading">
          <span className="desktop-eyebrow">WELCOME TO YOUR WORKSPACE</span>
          <h1>Good day.</h1>
          <p>A little space to think, plan and make things.</p>
        </div>

        <div className="desktop-shortcuts" aria-label="Applications">
          <button className="desktop-shortcut" onClick={(event) => { event.stopPropagation(); openWindow("notes"); }}>
            <span className="shortcut-icon notes-icon"><span className="paper-lines" /></span>
            <span className="shortcut-label">SimpleText</span>
          </button>
          <button className="desktop-shortcut" onClick={(event) => { event.stopPropagation(); openWindow("tasks"); }}>
            <span className="shortcut-icon tasks-icon"><span>✓</span></span>
            <span className="shortcut-label">To Do List</span>
          </button>
          <button className="desktop-shortcut" onClick={(event) => { event.stopPropagation(); openWindow("calendar"); }}>
            <span className="shortcut-icon calendar-icon"><span className="calendar-icon-top">MON</span><strong>{today.getDate()}</strong></span>
            <span className="shortcut-label">Calendar</span>
          </button>
        </div>

        <div className="desktop-note">
          <span className="desktop-note-mark">✳</span>
          <span>Make yourself at home.</span>
        </div>

        {windows.map((item) => (
          <section
            key={item.id}
            className={"app-window" + (activeWindow === item.id ? " is-active" : "")}
            style={{
              left: item.x,
              top: item.y,
              width: item.width,
              height: item.height,
              zIndex: item.z,
            }}
            onPointerDown={() => focusWindow(item.id)}
          >
            <div
              className="window-titlebar"
              onPointerDown={(event) => startDragging(event, item)}
              onPointerMove={dragWindow}
              onPointerUp={stopDragging}
              onPointerCancel={stopDragging}
            >
              <button
                className="window-close"
                aria-label={"Close " + WINDOW_TITLES[item.id]}
                onClick={() => closeWindow(item.id)}
              >
                <span />
              </button>
              <span className="window-title">{WINDOW_TITLES[item.id]}</span>
              <span className="window-title-lines" />
            </div>

            {item.id === "notes" && (
              <div className="window-body notes-body">
                <div className="document-toolbar">
                  <span className="document-dot" />
                  <span>Untitled</span>
                  <span className="toolbar-spacer" />
                  <span className="saved-label">Saved on this Mac</span>
                </div>
                <textarea
                  className="note-editor"
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  placeholder="Start with a thought..."
                  spellCheck
                  aria-label="Your note"
                />
                <div className="window-status">
                  <span>SimpleText</span>
                  <span>{note.length} characters</span>
                </div>
              </div>
            )}

            {item.id === "tasks" && (
              <div className="window-body tasks-body">
                <div className="panel-heading">
                  <span className="panel-kicker">YOUR DAY</span>
                  <strong>Things to do</strong>
                </div>
                <form className="task-entry" onSubmit={addTask}>
                  <input
                    value={newTask}
                    onChange={(event) => setNewTask(event.target.value)}
                    placeholder="Add a task..."
                    aria-label="New task"
                  />
                  <button type="submit" aria-label="Add task">+</button>
                </form>
                <div className="task-list">
                  {tasks.length === 0 ? (
                    <div className="empty-state">
                      <span className="empty-state-icon">✳</span>
                      <strong>A clear desk.</strong>
                      <span>Add a task when something comes to mind.</span>
                    </div>
                  ) : (
                    tasks.map((task) => (
                      <div className="task-row" key={task.id}>
                        <input
                          type="checkbox"
                          checked={task.completed}
                          onChange={() => toggleTask(task.id)}
                          aria-label={"Mark " + task.title + " complete"}
                        />
                        <span className={task.completed ? "task-title completed" : "task-title"}>{task.title}</span>
                        <button className="task-remove" onClick={() => deleteTask(task.id)} aria-label={"Delete " + task.title}>×</button>
                      </div>
                    ))
                  )}
                </div>
                <div className="window-status">
                  <span>{tasks.filter((task) => !task.completed).length} remaining</span>
                  <span>{tasks.filter((task) => task.completed).length} completed</span>
                </div>
              </div>
            )}

            {item.id === "calendar" && (
              <div className="window-body calendar-body">
                <div className="calendar-heading">
                  <button onClick={() => changeMonth(-1)} aria-label="Previous month">‹</button>
                  <strong>{monthLabel}</strong>
                  <button onClick={() => changeMonth(1)} aria-label="Next month">›</button>
                </div>
                <div className="calendar-grid">
                  {["M", "T", "W", "T", "F", "S", "S"].map((day, index) => (
                    <span className="calendar-weekday" key={index}>{day}</span>
                  ))}
                  {calendarCells.map((day, index) => {
                    const isToday = day === today.getDate() && month === today.getMonth() && year === today.getFullYear();
                    return (
                      <span className={isToday ? "calendar-day today" : "calendar-day"} key={index}>
                        {day ?? ""}
                      </span>
                    );
                  })}
                </div>
                <div className="calendar-footer">A little time, just for you.</div>
              </div>
            )}

            {item.id === "about" && (
              <div className="window-body about-body">
                <div className="about-mark">✿</div>
                <h2>Tiny Desk</h2>
                <p>A small, thoughtful workspace for macOS.</p>
                <span>Made with care. Designed to stay light.</span>
                <span className="about-version">Version 0.1.0 · Early preview</span>
              </div>
            )}
          </section>
        ))}

        <footer className="dock">
          <button className="dock-app" onClick={() => openWindow("notes")} aria-label="Open notes" title="SimpleText">
            <span className="dock-notes">N</span>
          </button>
          <button className="dock-app" onClick={() => openWindow("tasks")} aria-label="Open tasks" title="To Do List">
            <span className="dock-tasks">✓</span>
          </button>
          <button className="dock-app" onClick={() => openWindow("calendar")} aria-label="Open calendar" title="Calendar">
            <span className="dock-calendar">{today.getDate()}</span>
          </button>
          <span className="dock-divider" />
          <span className="dock-caption">Tiny Desk</span>
          <button className="dock-about" onClick={() => openWindow("about")} aria-label="About Tiny Desk" title="About Tiny Desk">i</button>
        </footer>
      </section>
    </main>
  );
}

export default App;
