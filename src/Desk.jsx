import { WitnessMap, verdict } from "./Witness";
import leafletStyle from "leaflet/dist/leaflet.css?inline";
import witnessStyle from "./witness.css?inline";
const ru = (text) => text;
import { markDown, networkError } from "./offline";
import React, { useState as use, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import { db, districts, resize } from "./data";
import { codes, status, events, view, manage } from "./coord";
import { Details } from "./Report";
import { Exports } from "./Search";
import { makeNotice, noticeError, officialContacts } from "./notice";
import { poster } from "./output";
import css from "./desk.css?inline";
export default function Desk(props) {
  const [host, H] = use(null);
  return (
    <div
      ref={React.useCallback((node) => {
        if (node) H(node.shadowRoot || node.attachShadow({ mode: "open" }));
      }, [])}
    >
      {host &&
        createPortal(
          <>
            <style>{css + leafletStyle + witnessStyle}</style>
            <App {...props} />
          </>,
          host,
        )}
    </div>
  );
}
import {
  Scan,
  Inbox,
  MapPin,
  MessageSquare,
  History,
  FileText,
  Search,
  SlidersHorizontal,
  ChevronRight,
  RotateCcw,
  Check,
  CheckCheck,
  Clock3,
  Plus,
  Radio,
  ArrowUpRight,
  X,
  Menu,
  ChevronLeft,
  ImagePlus,
  Send,
  Eye,
  EyeOff,
  ShieldCheck,
  SquarePen,
  LockKeyhole,
  Flag,
  Info,
  ArrowLeft,
  ClipboardList,
  CalendarDays,
  ChevronDown,
  CircleCheck,
  PanelLeft,
  Trash2,
} from "lucide-react";
const tabs = ["Анкета", "Ориентировка", "Заметки", "История"];
const day = new Date().toLocaleDateString("sv-SE");
const yesterday = new Date(Date.now() - 86400000).toLocaleDateString("sv-SE");
const date = (d) =>
  !d
    ? ""
    : d === day
      ? "Сегодня"
      : d === yesterday
        ? "Вчера"
        : d.split("-").reverse().join(".");
const auto = (r) => makeNotice(r, years(r.age));
function Preview({ id, photo, text }) {
  const [src, set] = use("");
  const [failed, fail] = use(false);
  useEffect(() => {
    let live = true;
    set("");
    fail(false);
    const timer = setTimeout(
      () =>
        poster({ id, photo, poster_text: text })
          .then((image) => {
            if (live) set(image);
          })
          .catch(() => {
            if (live) fail(true);
          }),
      180,
    );
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [id, photo, text]);
  return failed ? (
    <p role="alert">Не удалось собрать макет. Проверьте фотографию.</p>
  ) : src ? (
    <img className="noticePreview" src={src} alt="Предпросмотр ориентировки" />
  ) : (
    <p>Подготовка макета…</p>
  );
}
function years(n) {
  n = +n;
  return n % 100 >= 11 && n % 100 <= 14
    ? "лет"
    : n % 10 === 1
      ? "год"
      : [2, 3, 4].includes(n % 10)
        ? "года"
        : "лет";
}
const color = [
  "#bd481f",
  "#99600d",
  "#176455",
  "#2057b0",
  "#147248",
  "#ac3534",
  "#54647a",
];
const bg = [
  "#fff0e8",
  "#fff6d6",
  "#dcf4ee",
  "#e8f0ff",
  "#e3f6e9",
  "#fdebed",
  "#edf1f5",
];
function Badge({ s }) {
  return (
    <span className="badge" style={{ color: color[s], background: bg[s] }}>
      <i />
      {status[s]}
    </span>
  );
}
function Avatar({ r, big = false }) {
  return (
    <span
      aria-hidden="true"
      className={
        "avatar tint" + (r.id.charCodeAt(0) % 5) + (big ? " large" : "")
      }
    >
      {r.photos.length ? (
        <img src={r.photos[r.cover]} />
      ) : (
        r.name
          .split(" ")
          .filter(Boolean)
          .map((x) => x[0])
          .slice(0, 2)
          .join("")
      )}
    </span>
  );
}
function Popup({ children, close, wide = false }) {
  let ref = useRef();
  useEffect(() => {
    let d = ref.current;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={wide ? "wide" : ""}
      aria-label="Действия с заявкой"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      {children}
    </dialog>
  );
}
function FormEdit({ r, save, close }) {
  const [a, A] = use(r),
    [err, E] = use(""),
    [loading, W] = use(false);
  function input(k, title, type = "text", opts = {}) {
    return (
      <label>
        {title}
        <input
          type={type}
          required={!["height", "time"].includes(k)}
          maxLength={210}
          pattern={type === "text" ? ".*\\S.*" : undefined}
          value={a[k]}
          {...opts}
          onChange={(e) => A({ ...a, [k]: e.target.value })}
        />
      </label>
    );
  }
  function remove(i) {
    A({
      ...a,
      photos: a.photos.filter((x, n) => n !== i),
      cover: i === a.cover ? 0 : i < a.cover ? a.cover - 1 : a.cover,
    });
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save({ ...a, age: +a.age, height: a.height, text: undefined });
      }}
    >
      <h2>Редактирование анкеты</h2>
      <p>Только вымышленные данные. Изменение анкеты обновит текст макета.</p>
      <div className="formgrid">
        {input("name", "Имя и фамилия")}
        {input("age", "Возраст", "number", { min: 0, max: 125 })}
        <label>
          Район
          <select
            value={a.district}
            onChange={(e) => A({ ...a, district: e.target.value })}
          >
            {districts.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        {input("place", "Последнее место")}
        {input("date", "Дата", "date", { max: day })}
        {input("time", "Время", "time")}
        {input("height", "Рост, см", "number", { min: 1, max: 280 })}
      </div>
      <label>
        Одежда и приметы
        <textarea
          maxLength={2400}
          value={a.desc}
          onChange={(e) => A({ ...a, desc: e.target.value })}
        />
      </label>
      <b>Основное фото</b>
      <p>Нажми на снимок, чтобы выбрать его для ориентировки.</p>
      <div className="flex photos">
        {a.photos.map((x, i) => (
          <div key={i}>
            <button
              type="button"
              aria-label={"Фото " + (i + 1)}
              aria-pressed={i === a.cover}
              onClick={() => A({ ...a, cover: i })}
            >
              <img src={x} />
              {i === a.cover && <Check />}
            </button>
            <button type="button" onClick={() => remove(i)}>
              Убрать
            </button>
          </div>
        ))}
        {a.photos.length < 3 && (
          <label className="upload">
            <ImagePlus />
            Добавить
            <input
              type="file"
              multiple
              accept="image/png,image/jpeg,image/webp"
              onChange={async (e) => {
                let fs = Array.from(e.target.files);
                e.target.value = "";
                if (
                  fs.some(
                    (f) =>
                      !["image/png", "image/jpeg", "image/webp"].includes(
                        f.type,
                      ) || f.size > 10000000,
                  ) ||
                  fs.length + a.photos.length > 3
                ) {
                  E("До 3 фото, JPG, PNG или WebP до 10 МБ каждое");
                  return;
                }
                W(true);
                E("");
                try {
                  const files = await Promise.all(fs.map(resize));
                  A((prev) => ({
                    ...prev,
                    photos: [...prev.photos, ...files],
                  }));
                } catch {
                  E("Не удалось прочитать фото");
                } finally {
                  W(false);
                }
              }}
            />
          </label>
        )}
      </div>
      {err && <p role="alert">{err}</p>}
      <div className="actions">
        <button type="button" onClick={close}>
          Отмена
        </button>
        <button disabled={loading} className="primary">
          Сохранить
        </button>
      </div>
    </form>
  );
}
function App({
  cases,
  published,
  uid,
  exit,
  reload,
  problem,
  offline,
  restored,
  retry,
}) {
  const [log, J] = use([]),
    [error, fail] = use(""),
    [busy, W] = use(false),
    [image, show] = use(""),
    [version, setVersion] = use(0);
  const locked = useRef(false);
  const all = React.useMemo(() => cases.map((c) => view(c, log)), [cases, log]);
  const rows = all.filter((x) => x.kind !== "sighting");
  const [reviewFilter, filterReview] = use("all");
  const messages = all
    .filter((x) => x.kind === "sighting")
    .map((x) => ({ ...x, read: x.s === 6 }))
    .sort(
      (a, b) =>
        Number(a.read) - Number(b.read) ||
        String(b.raw.created_at).localeCompare(String(a.raw.created_at)),
    );
  useEffect(() => {
    let live = true;
    events()
      .then((v) => {
        if (live) J(v);
      })
      .catch((e) => {
        if (live)
          fail(
            "Не удалось загрузить журнал. Проверьте миграцию coordinator.sql. " +
              e.message,
          );
      });
    return () => {
      live = false;
    };
  }, [cases]);
  const [section, S] = use(0),
    [filter, F] = use(-1),
    [query, Q] = use(""),
    [dist, D] = use(""),
    [age, G] = use(""),
    [dt, T] = use(""),
    [filters, H] = use(false),
    [id, I] = use(null),
    [tab, B] = use(0),
    [modal, P] = use(""),
    [menu, U] = use(false),
    [note, N] = use(""),
    [draft, L] = use(""),
    [sort, V] = use(false),
    [toast, Z] = use("");
  const r = all.find((x) => x.id === id),
    unread = messages.filter((m) => !m.read).length;
  const matching = messages.filter(
    (m) =>
      (reviewFilter === "all" ||
        (reviewFilter === "pending" ? !m.read : m.read)) &&
      [m.name, m.place, m.id, m.raw.details?.subject]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().replace(/^№/, "").toLowerCase()),
  );
  const nav = [
    ["Заявки", Inbox, rows.filter((x) => !x.s).length],
    ["Ориентировки", FileText],
    ["Свидетельства", MessageSquare, unread],
    ["Журнал действий", History],
  ];
  const stats = [
    ["На проверке", Clock3, 0, "#b94423", "#fff0e9"],
    ["Активные поиски", Radio, 3, "#235aba", "#e8f0ff"],
    ["Найдены", CircleCheck, 4, "#167250", "#e0f5ee"],
    ["Новые сообщения", MessageSquare, 6, "#7250b1", "#f0ebff"],
  ];
  const reset = () => {
    F(-1);
    Q("");
    D("");
    G("");
    T("");
    H(false);
    V(false);
  };
  function page(n) {
    S(n);
    filterReview("all");
    reset();
    I(null);
    U(false);
    window.scrollTo(0, 0);
  }
  function open(x, t = section === 1 ? 1 : 0) {
    show("");
    setVersion(x.raw.revision || 0);
    fail("");
    I(x.id);
    B(t);
    Z("");
    L(x.text ?? auto(x));
    N("");
    P("");
  }
  async function update(x, what, patch) {
    if (offline) {
      fail("Нет связи. Изменения не отправлены.");
      return false;
    }
    if (locked.current) return false;
    if (x.id === id && version !== (x.raw.revision || 0)) {
      fail("Карточка изменилась. Закройте её и откройте заново.");
      return false;
    }
    locked.current = true;
    W(true);
    fail("");
    try {
      let action = "status",
        data = {
          status: codes[patch.s],
          body: patch.reason || "",
          checked: patch.s === 3 ? "true" : "",
          poster: patch.s === 3 ? draft : undefined,
        };
      if (patch.result) {
        action = "review";
        data = { result: patch.result };
      } else if (patch.raw) {
        const other = patch.photos.filter((_, i) => i !== patch.cover);
        action = "edit";
        data = {
          name: patch.name.trim(),
          age: String(patch.age),
          district: patch.district,
          date: patch.date,
          time: patch.time,
          height: String(patch.height),
          place: patch.place.trim(),
          description: patch.desc,
          photo: patch.photos[patch.cover] || "",
          full: other[0] || "",
          extra: other[1] || "",
        };
      } else if (patch.notes) {
        action = "note";
        data = { body: patch.notes[0].text };
      } else if (patch.text !== undefined) {
        action = "poster";
        data = { body: patch.text };
      }
      await manage(x.raw, action, data);
      if (x.id === id) setVersion((x.raw.revision || 0) + 1);
      P("");
      Z(what);
      show("");
      try {
        await reload();
      } catch {
        fail("Изменения записаны. Обновите список.");
      }
      return true;
    } catch (e) {
      if (networkError(e)) {
        markDown();
        fail(
          "Связь прервалась. После подключения обновите карточку и проверьте историю.",
        );
      } else fail(e.message || "Ошибка записи");
      return false;
    } finally {
      W(false);
      locked.current = false;
    }
  }
  useEffect(() => {
    if (!toast) return;
    let h = setTimeout(() => Z(""), 2300);
    return () => clearTimeout(h);
  }, [toast]);
  const list = rows.filter(
    (x) =>
      (section !== 1 || [2, 3].includes(x.s)) &&
      (filter < 0 || filter === x.s) &&
      (!dist || x.district === dist) &&
      (!dt || x.date === dt) &&
      (!age ||
        (x.age !== "" &&
          (age === "Дети"
            ? x.age < 18
            : age === "Взрослые"
              ? x.age >= 18 && x.age < 60
              : x.age >= 60))) &&
      (x.name + " №" + x.id).toLowerCase().includes(query.trim().toLowerCase()),
  );
  list.sort(
    (a, b) =>
      (sort ? 1 : -1) * (a.date + a.time).localeCompare(b.date + b.time),
  );
  const count = [dist, age, dt, filter >= 0].filter(Boolean).length;
  function statusBtn(s, label, cls = "outline") {
    return (
      <button
        className={cls}
        onClick={() => {
          if (s === 3) B(1);
          P("s" + s);
        }}
      >
        {label}
      </button>
    );
  }
  function entry(log, i, x) {
    return (
      <div className="event" key={i}>
        <span className="point" />
        <div>
          <b>{log.what}</b>
          <small>
            {log.by} · {log.at}
          </small>
        </div>
        {x && (
          <button onClick={() => open(x, 3)}>
            №{x.short}
            <ChevronRight />
          </button>
        )}
      </div>
    );
  }
  function witness(m) {
    return (
      <button key={m.id} className="wMsg" onClick={() => open(m, 0)}>
        <span className="wMsgIcon">
          {m.raw.photo ? <img alt="" src={m.raw.photo} /> : <MessageSquare />}
        </span>
        <span>
          <b>{m.name}</b>
          <small>
            {date(m.date)} · {m.time} · {m.place}
          </small>
          <small>
            Поиск №{m.raw.details?.subject?.slice(0, 8)} · Сообщение №{m.short}
          </small>
        </span>
        <span className={"wFlag " + (m.read ? "done" : "")}>
          {verdict(m.raw, ru)}
        </span>
        <ChevronRight />
      </button>
    );
  }
  function linked(x) {
    if ((!dirty && !note.trim()) || confirm("Перейти без сохранения?"))
      open(x, 0);
  }
  function review(m) {
    const subject = rows.find((x) => x.id === m.raw.details?.subject);
    return (
      <div className="wRead">
        <div className="private">
          <b>Сведения очевидца · Только для проверки</b>
          <p>Эта информация не попадёт в публичную ленту.</p>
        </div>
        {subject ? (
          <button className="outline" onClick={() => linked(subject)}>
            Поиск №{subject.short} · {status[subject.s]} <ChevronRight />
          </button>
        ) : (
          <p>Поиск №{m.raw.details?.subject?.slice(0, 8)} недоступен</p>
        )}
        <h3>Где и когда видели</h3>
        <b>{m.place}</b>
        <p>
          {date(m.date)} · {m.time} по Бишкеку
        </p>
        <WitnessMap
          key={m.id}
          t={ru}
          offline={offline}
          details={m.raw.details}
        />
        <h3>Направление движения</h3>
        <p>{m.raw.details?.direction || "Неизвестно"}</p>
        <h3>Наблюдения</h3>
        <p>{m.desc || "Нет подробностей"}</p>
        {m.raw.photo && (
          <img className="wEvidence" alt="Фото от очевидца" src={m.raw.photo} />
        )}
        <h3>Контакт очевидца</h3>
        <p>{m.raw.contact}</p>
        {m.s === 0 ? (
          <>
            <h3>Результат проверки</h3>
            <p>
              Очевидец увидит результат. Внутренние заметки останутся закрытыми.
            </p>
            <div className="wDecide">
              {[
                ["useful", "Принять в работу"],
                ["unconfirmed", "Не подтвердилось"],
              ].map(([result, text]) => (
                <button
                  key={result}
                  className={result === "useful" ? "primary" : "outline"}
                  disabled={busy || offline}
                  onClick={() => {
                    if (confirm(text + "? Решение будет записано в историю."))
                      void update(m, "Решение сохранено", { result });
                  }}
                >
                  {text}
                </button>
              ))}
            </div>
          </>
        ) : (
          <div className="notice">{verdict(m.raw, ru)}</div>
        )}
      </div>
    );
  }
  const dirty = r && r.s < 3 && draft !== (r.text ?? auto(r));
  const copy =
    r?.s === 3
      ? (published?.find((p) => p.id === r.id)?.poster ?? draft)
      : draft;
  const invalid = noticeError(copy);
  const close = () => {
    if ((dirty || note.trim()) && !confirm("Закрыть без сохранения изменений?"))
      return;
    I(null);
  };
  return (
    <div className="deskContent" aria-busy={busy}>
      {menu && (
        <button
          className="shade"
          aria-label="Закрыть меню"
          onClick={() => U(false)}
        />
      )}
      <aside className={menu ? "show" : ""}>
        <div className="brand">
          <Scan />
          POLARIS <span>KG</span>
        </div>
        <div className="caption">Координация</div>
        {nav.map(([n, Icon, b], k) => (
          <button
            className={section === k ? "current" : ""}
            key={n}
            onClick={() => page(k)}
          >
            <Icon />
            {n}
            {!!b && <em>{b}</em>}
          </button>
        ))}
        <div className="bottom">
          <div className="demoBox">
            <ShieldCheck />
            <b>Учебный режим</b>
            <p>
              Только тестовые данные. Подтверждённые макеты видны в ленте без
              входа.
            </p>
          </div>
          <div className="user">
            <span className="avatar">АК</span>
            <div>
              <b>Координатор</b>
              <small>{uid?.slice(0, 8) || "Локальное демо"}</small>
            </div>
          </div>
        </div>
      </aside>
      <main>
        <header>
          <div className="flex">
            <button
              className="mobile"
              aria-label="Меню"
              onClick={() => U(true)}
            >
              <Menu />
            </button>
            <span className="crumb">Рабочая панель</span>
            <ChevronRight className="crumb" />
            <b>{nav[section][0]}</b>
          </div>
          <div className="flex">
            <button
              aria-label="Обновить"
              onClick={() => {
                fail("");
                reload().catch((e) => fail(e.message));
              }}
            >
              <RotateCcw />
            </button>
            <button onClick={exit}>В приложение</button>
          </div>
        </header>
        <article>
          {offline ? (
            <p role="alert">
              Нет связи. Данные могут устареть.{" "}
              <button onClick={retry}>Повторить подключение</button>
            </p>
          ) : (
            restored && <p role="status">Связь восстановлена</p>
          )}
          {(problem || error) && <p role="alert">{error || problem}</p>}
          <div className="between title">
            <div>
              <h1>
                {
                  [
                    "Заявки на поиск",
                    "Ориентировки",
                    "Сообщения очевидцев",
                    "Журнал действий",
                  ][section]
                }
              </h1>
              <p>
                {
                  [
                    "Бишкек · Сводка по всем заявкам",
                    "Одобренные и опубликованные учебные макеты",
                    "Сведения от очевидцев требуют проверки",
                    "Действия координаторов",
                  ][section]
                }
              </p>
            </div>
            <span className="demo">ДЕМО · V0.9</span>
          </div>
          {section === 0 && (
            <div className="stats">
              {stats.map(([title, Icon, k, fg, bg]) => (
                <button
                  key={k}
                  className={filter === k ? "chosen" : ""}
                  aria-pressed={filter === k}
                  onClick={() => {
                    if (k === 6) {
                      page(2);
                      return;
                    }
                    reset();
                    F(filter === k ? -1 : k);
                  }}
                >
                  <span className="ico" style={{ background: bg, color: fg }}>
                    <Icon />
                  </span>
                  <div>
                    <small>{title}</small>
                    <strong>
                      {k === 6 ? unread : rows.filter((x) => x.s === k).length}
                    </strong>
                  </div>
                  <ArrowUpRight className="arrow" />
                </button>
              ))}
            </div>
          )}
          <section className="panel">
            {section < 2 ? (
              <>
                <div className="bar">
                  <label className="search">
                    <Search />
                    <input
                      type="search"
                      placeholder="Поиск по имени или номеру"
                      aria-label="Поиск"
                      value={query}
                      onChange={(e) => Q(e.target.value)}
                    />
                  </label>
                  <select
                    aria-label="Статус"
                    value={filter}
                    onChange={(e) => F(+e.target.value)}
                  >
                    <option value="-1">Все статусы</option>
                    {status.map(
                      (x, k) =>
                        (section === 0 || k === 2 || k === 3) && (
                          <option key={k} value={k}>
                            {x}
                          </option>
                        ),
                    )}
                  </select>
                  <button
                    className="outline"
                    aria-expanded={filters}
                    onClick={() => H(!filters)}
                  >
                    <SlidersHorizontal />
                    Фильтры {count || ""}
                  </button>
                </div>
                {filters && (
                  <div className="filter">
                    <label>
                      Район
                      <select value={dist} onChange={(e) => D(e.target.value)}>
                        <option value="">Все районы</option>
                        {districts.map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Возраст
                      <select value={age} onChange={(e) => G(e.target.value)}>
                        <option value="">Любой возраст</option>
                        <option value="Дети">До 18 лет</option>
                        <option value="Взрослые">18–59 лет</option>
                        <option value="Старшие">60 лет и старше</option>
                      </select>
                    </label>
                    <label>
                      Дата исчезновения
                      <input
                        type="date"
                        value={dt}
                        onChange={(e) => T(e.target.value)}
                      />
                    </label>
                    <button onClick={reset}>Сбросить</button>
                  </div>
                )}
                <div className="line headings">
                  <span>Пропавший · {list.length}</span>
                  <span>Район</span>
                  <button onClick={() => V(!sort)}>
                    Исчезновение
                    <ChevronDown
                      style={{ transform: sort ? "rotate(180deg)" : "" }}
                    />
                  </button>
                  <span>Статус</span>
                </div>
                {list.map((x) => (
                  <button
                    key={x.id}
                    className="line record"
                    onClick={() => open(x)}
                  >
                    <div className="who">
                      <Avatar r={x} />
                      <div>
                        <b>{x.name}</b>
                        <small>
                          №{x.short} ·{" "}
                          {x.kind === "quick"
                            ? "Быстрая"
                            : x.age + " " + years(x.age)}
                        </small>
                      </div>
                    </div>
                    <span className="district">{x.district}</span>
                    <span className="when">
                      {[date(x.date), x.time].filter(Boolean).join(", ") ||
                        "Не указано"}
                    </span>
                    <Badge s={x.s} />
                    <ChevronRight />
                  </button>
                ))}
                {!list.length && (
                  <div className="empty">
                    Нет подходящих заявок
                    <button onClick={reset}>Очистить фильтры</button>
                  </div>
                )}
              </>
            ) : section === 2 ? (
              <>
                <div className="bar">
                  <label className="search">
                    <Search />
                    <input
                      type="search"
                      placeholder="Имя, место или номер"
                      aria-label="Поиск свидетельств"
                      value={query}
                      onChange={(e) => Q(e.target.value)}
                    />
                  </label>
                  <select
                    aria-label="Проверка свидетельств"
                    value={reviewFilter}
                    onChange={(e) => filterReview(e.target.value)}
                  >
                    <option value="all">Все · {messages.length}</option>
                    <option value="pending">На проверке · {unread}</option>
                    <option value="done">
                      Проверены · {messages.length - unread}
                    </option>
                  </select>
                </div>
                {matching.length ? (
                  matching.map(witness)
                ) : (
                  <p className="empty">
                    {messages.length
                      ? "Нет подходящих сообщений"
                      : "Сообщений пока нет"}
                  </p>
                )}
              </>
            ) : (
              <div className="log">
                {all
                  .flatMap((x) => x.logs.map((l) => ({ x, l })))
                  .sort((a, b) => b.l.stamp.localeCompare(a.l.stamp))
                  .map(({ x, l }, i) => entry(l, i, x))}
              </div>
            )}
          </section>
        </article>
      </main>
      {r && (
        <Popup wide close={close}>
          <div className="sheetHead">
            <div className="between">
              <span className="sub">
                {r.kind === "sighting" ? "Свидетельство" : "Заявка"} №{r.short}{" "}
                · Бишкек
              </span>
              <button aria-label="Закрыть" onClick={close}>
                <X />
              </button>
            </div>
            <div className="who">
              <Avatar r={r} big />
              <div>
                <h2>
                  {r.name}
                  {r.age !== "" ? ", " + r.age + " " + years(r.age) : ""}
                </h2>
                {r.kind === "sighting" ? (
                  <b className="wFlag">{verdict(r.raw, ru)}</b>
                ) : (
                  <Badge s={r.s} />
                )}
              </div>
            </div>
          </div>
          <div className="tabs">
            {tabs.map((x, k) => (
              <button
                key={k}
                aria-pressed={tab === k}
                disabled={k === 1 && r.kind !== "full"}
                onClick={() => B(k)}
              >
                {r.kind === "sighting" && k === 0 ? "Сообщение" : x}
                {k === 2 && r.notes.length > 0 ? " · " + r.notes.length : ""}
              </button>
            ))}
          </div>
          <div className="inside">
            {error && <p role="alert">{error}</p>}
            {toast && (
              <div className="notice" role="status">
                {toast}
              </div>
            )}
            {tab === 0 && r.kind === "sighting" ? (
              review(r)
            ) : tab === 0 ? (
              <>
                <div className="between">
                  <h3>Сведения о пропавшем</h3>
                  {r.kind === "full" && r.s < 3 && (
                    <button
                      className="accent"
                      onClick={() => {
                        if (
                          !dirty ||
                          confirm("Отменить правки текста ориентировки?")
                        ) {
                          L(r.text ?? auto(r));
                          P("edit");
                        }
                      }}
                    >
                      <SquarePen />
                      Изменить
                    </button>
                  )}
                </div>
                <div className="facts">
                  {[
                    ["Последний раз видели", r.place],
                    ["Район", r.district],
                    [
                      "Дата и время",
                      [date(r.date), r.time].filter(Boolean).join(", ") || "—",
                    ],
                    ["Рост", r.height ? r.height + " см" : "—"],
                  ].map(([k, v]) => (
                    <div key={k}>
                      <small>{k}</small>
                      <b>{v}</b>
                    </div>
                  ))}
                </div>
                <h3>Одежда и приметы</h3>
                <p>{r.desc}</p>
                {r.photos.length > 0 && (
                  <div className="flex thumbs">
                    {r.photos.map((src, k) => (
                      <figure key={src}>
                        <img src={src} />
                        {r.cover === k && <small>Основное</small>}
                      </figure>
                    ))}
                  </div>
                )}
                <div className="private">
                  <div className="flex">
                    <LockKeyhole />
                    <b>Только координаторам</b>
                  </div>
                  <p>
                    Заявитель · {r.raw.details?.reporter || "—"}
                    <br />
                    Телефон · {r.raw.contact || "—"}
                    <br />
                    Заявление · {r.raw.details?.report || "—"}
                  </p>
                </div>
                {r.kind === "full" && r.raw.details && (
                  <details className="drawerData">
                    <summary>Подробности анкеты</summary>
                    <Details a={r.raw.details} t={(ru) => ru} />
                  </details>
                )}
                {r.kind === "full" &&
                  messages.some((m) => m.raw.details?.subject === r.id) && (
                    <>
                      <h3>Свидетельства по этому поиску</h3>
                      {messages
                        .filter((m) => m.raw.details?.subject === r.id)
                        .map((m) => (
                          <button
                            className="wRelated"
                            key={m.id}
                            onClick={() => linked(m)}
                          >
                            {date(m.date)} · {m.time} · {m.place} ·{" "}
                            {verdict(m.raw, ru)} <ChevronRight />
                          </button>
                        ))}
                    </>
                  )}
                {r.raw.feedback && <p>Ответ заявителю · {r.raw.feedback}</p>}
                {rows
                  .filter(
                    (x) =>
                      x.id === r.raw.details?.parent ||
                      x.raw.details?.parent === r.id,
                  )
                  .map((x) => (
                    <button
                      key={x.id}
                      onClick={() => {
                        if (
                          (!dirty && !note.trim()) ||
                          confirm("Перейти без сохранения?")
                        )
                          open(x, 0);
                      }}
                    >
                      Связанная заявка №{x.short}
                      <ChevronRight />
                    </button>
                  ))}
                {r.s === 3 && (
                  <p>
                    Чтобы изменить анкету, сначала сними учебную ориентировку с
                    публикации.
                  </p>
                )}
                <div className="actions">
                  {r.kind === "quick" ? (
                    [0, 1].includes(r.s) && (
                      <>
                        {statusBtn(5, "Отклонить", "danger")}
                        {r.s === 0 && statusBtn(1, "Уточнить")}
                        {statusBtn(6, "Завершить обработку", "primary")}
                      </>
                    )
                  ) : (
                    <>
                      {[0, 1].includes(r.s) &&
                        statusBtn(5, "Отклонить", "danger")}
                      {r.s === 0 && statusBtn(1, "Уточнить")}
                      {r.s === 1 && statusBtn(0, "На проверку")}
                      {[0, 1].includes(r.s) &&
                        statusBtn(2, "Одобрить", "primary")}
                      {r.s === 2 && (
                        <button className="primary" onClick={() => B(1)}>
                          Проверить макет
                          <ChevronRight />
                        </button>
                      )}
                      {r.s === 3 && statusBtn(2, "Снять с публикации")}
                      {r.s === 3 && statusBtn(4, "Человек найден", "primary")}
                      {r.s >= 4 && statusBtn(0, "Вернуть на проверку")}
                    </>
                  )}
                </div>
              </>
            ) : tab === 1 ? (
              <>
                <Preview
                  id={r.id}
                  photo={r.photos[r.cover] || ""}
                  text={copy}
                />
                <p>
                  {officialContacts
                    ? "Настроены контакты организации. Проверьте номера и QR-код."
                    : "Учебный шаблон · QR-код содержит номер поиска. Реальные телефоны и ссылки отключены."}
                </p>
                {invalid && <p role="alert">{invalid}</p>}
                {r.s === 2 && r.raw.details?.share !== "yes" && (
                  <p role="alert">
                    Публикация недоступна без согласия на учебную ориентировку.
                  </p>
                )}
                {r.s < 3 ? (
                  <>
                    <label>
                      Текст ориентировки
                      <textarea
                        maxLength={2400}
                        rows={9}
                        value={draft}
                        onChange={(e) => {
                          show("");
                          L(e.target.value);
                        }}
                      />
                    </label>
                    <p>
                      В ленту попадёт весь текст макета. Убери контакты, точный
                      адрес и данные о здоровье. Первая строка — имя и возраст,
                      вторая — населённый пункт и район. Проверь заголовок и год
                      рождения. Для нового шаблона нажми «По анкете».
                    </p>
                    <div className="actions">
                      <button
                        onClick={() => {
                          show("");
                          L(auto(r));
                        }}
                      >
                        По анкете
                      </button>
                      <button
                        className="outline"
                        disabled={!dirty || !!invalid || busy || offline}
                        onClick={() =>
                          update(r, "Текст макета сохранён", { text: draft })
                        }
                      >
                        Сохранить
                      </button>
                      {r.s === 2 && (
                        <button
                          disabled={
                            dirty ||
                            !!invalid ||
                            busy ||
                            offline ||
                            r.raw.details?.share !== "yes"
                          }
                          className="primary"
                          onClick={() => P("s3")}
                        >
                          Опубликовать в ленте
                        </button>
                      )}
                    </div>
                    {r.s !== 2 && <p>Сначала одобри анкету.</p>}
                  </>
                ) : r.s === 3 ? (
                  <div className="actions">
                    {statusBtn(2, "Снять с публикации")}
                  </div>
                ) : (
                  <p>Поиск закрыт. Публикация недоступна.</p>
                )}
                {[2, 3].includes(r.s) && (
                  <>
                    <button
                      className="outline"
                      disabled={dirty || !!invalid}
                      onClick={async () => {
                        try {
                          show(
                            await poster({
                              ...r.raw,
                              poster_text: copy,
                              photo: r.photos[r.cover] || "",
                            }),
                          );
                        } catch (e) {
                          fail(e.message);
                        }
                      }}
                    >
                      Создать ориентировку
                    </button>
                    {image && <Exports png={image} t={(ru) => ru} />}
                  </>
                )}
              </>
            ) : tab === 2 ? (
              <>
                <div className="flex">
                  <LockKeyhole />
                  <h3>Внутренние заметки</h3>
                </div>
                <p>Доступны только координаторам. В ориентировку не попадут.</p>
                <textarea
                  aria-label="Заметка"
                  placeholder="Что важно передать следующей смене?"
                  value={note}
                  onChange={(e) => N(e.target.value)}
                  maxLength={600}
                />
                <button
                  className="primary"
                  disabled={!note.trim()}
                  onClick={() => {
                    update(r, "Добавлена внутренняя заметка", {
                      notes: [{ text: note.trim() }],
                    }).then((ok) => {
                      if (ok) N("");
                    });
                  }}
                >
                  <Plus />
                  Добавить заметку
                </button>
                {r.notes.map((n, i) => (
                  <div className="private" key={i}>
                    <small>
                      {n.by} · {n.at}
                    </small>
                    <p>{n.text}</p>
                  </div>
                ))}
              </>
            ) : (
              r.logs.map((l, k) => entry(l, k))
            )}
          </div>
        </Popup>
      )}
      {modal && r && (
        <Popup close={() => P("")}>
          {error && <p role="alert">{error}</p>}
          {modal === "edit" ? (
            <FormEdit
              r={r}
              close={() => P("")}
              save={async (x) => {
                const s = x.s === 2 ? 0 : x.s;
                if (
                  await update(
                    r,
                    s === x.s
                      ? "Обновлена анкета"
                      : "Анкета изменена и возвращена на проверку",
                    { ...x, s },
                  )
                )
                  L(auto(x));
              }}
            />
          ) : (
            (() => {
              const s = +modal.slice(1),
                why = s === 1 || s === 5;
              return (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const reason = String(
                      new FormData(e.target).get("reason") || "",
                    ).trim();
                    if (why && !reason) return;
                    if (
                      !(await update(
                        r,
                        status[r.s] +
                          " → " +
                          status[s] +
                          (reason ? " · " + reason : ""),
                        { s, reason },
                      ))
                    )
                      return;
                    if (s === 2) B(1);
                    if (s === 3 || s === 4) B(0);
                  }}
                >
                  <h2>
                    {
                      [
                        "Вернуть на проверку?",
                        "Запросить уточнение",
                        r.s === 3 ? "Снять с публикации?" : "Одобрить анкету?",
                        "Опубликовать в ленте?",
                        "Завершить поиск?",
                        "Отклонить заявку",
                        "Завершить обработку?",
                      ][s]
                    }
                  </h2>
                  <p>
                    {r.name} · №{r.short}
                  </p>
                  {why ? (
                    <label>
                      {s === 1
                        ? "Каких сведений не хватает? Заявитель увидит текст."
                        : "Причина отказа для заявителя"}
                      <input
                        name="reason"
                        required
                        pattern=".*\S.*"
                        maxLength={180}
                      />
                    </label>
                  ) : (
                    <p>
                      {s === 2
                        ? "Макет останется доступен координатору. Публикация выполняется отдельно."
                        : s === 4
                          ? "Фото и текст исчезнут из ленты. В завершённых останутся район, номер и дата завершения."
                          : "Статус сохранится в системе. Рассылки в соцсети нет."}
                    </p>
                  )}
                  {s === 3 && (
                    <p>
                      Демо-лента доступна без регистрации. Офлайн-копия может
                      оставаться на устройстве до 6 часов после последней
                      синхронизации.
                    </p>
                  )}
                  {s === 3 && (
                    <label className="check">
                      <input type="checkbox" required />
                      Разрешаю просмотр без входа. Проверены текст, фото, район,
                      дата и время. Данные вымышленные, контакты и закрытые
                      сведения исключены.
                    </label>
                  )}
                  <div className="actions">
                    <button type="button" onClick={() => P("")}>
                      Отмена
                    </button>
                    <button className="primary">Подтвердить</button>
                  </div>
                </form>
              );
            })()
          )}
        </Popup>
      )}
      {toast && !r && (
        <div role="status" className="toast">
          {toast}
        </div>
      )}
    </div>
  );
}
