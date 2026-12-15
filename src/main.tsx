import { Report, Details } from "./Report";
import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  House,
  MapPin,
  ClipboardList,
  UserRound,
  ArrowRight,
  Phone,
  ChevronLeft,
  Scan,
  SlidersHorizontal,
} from "lucide-react";
import {
  db,
  blank,
  samples,
  districts,
  getCases,
  save,
  type Case,
} from "./data";
import { poster, download } from "./output";
import { MapView } from "./Map";
import "./style.css";
function App() {
  const [page, P] = useState("home"),
    [ky, K] = useState(localStorage.lang === "ky"),
    [rows, R] = useState<Case[]>([]),
    [uid, U] = useState(""),
    [staff, S] = useState(false),
    [msg, M] = useState(""),
    [busy, B] = useState(false),
    [selected, C] = useState<Case>(blank),
    [png, I] = useState(""),
    [district, F] = useState(""),
    [filters, H] = useState(false),
    [showPassword, reveal] = useState(false),
    [back, A] = useState("home");
  const t = (ru: string, k: string) => (ky ? k : ru);
  const admin = staff;
  const statuses: Record<string, string> = {
    new: t("На проверке", "Текшерүүдө"),
    approved: t("Одобрено", "Бекитилди"),
    closed: t("Завершено", "Жабылды"),
  };
  function go(p: string) {
    reveal(false);
    P(p);
    M("");
    I("");
    window.scrollTo(0, 0);
  }
  async function run(fn: () => Promise<void>) {
    if (busy) return;
    B(true);
    M("");
    try {
      await fn();
    } catch (e: any) {
      M(e.message || "Ошибка");
    } finally {
      B(false);
    }
  }
  useEffect(() => {
    if (!db) return;
    const { data } = db.auth.onAuthStateChange((_, session) => {
      U(session?.user.id || "");
      reveal(false);
    });
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    let live = true;
    R([]);
    S(false);
    if (db && !uid) return;
    const refresh = () =>
      getCases()
        .then((r) => {
          if (live) R(r);
        })
        .catch((e) => M(e.message));
    refresh();
    const client = db;
    if (client) {
      client
        .from("polaris_staff")
        .select("id")
        .eq("id", uid)
        .maybeSingle()
        .then(({ data }) => {
          if (live) S(!!data);
        });
      const channel = client
        .channel("cases")
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "polaris_cases" },
          refresh,
        )
        .subscribe();
      return () => {
        live = false;
        void client.removeChannel(channel);
      };
    }
  }, [uid]);
  useEffect(() => {
    if (db && !uid) {
      C(blank);
      I("");
      if (page === "item" || page === "form") go("profile");
    }
  }, [uid]);
  const active = samples.filter((r) => !district || district === r.district);
  function open(c: Case) {
    A(page);
    C(c);
    go("item");
  }
  const photo = (c: Case) =>
    c.photo?.startsWith("data:image/") ? (
      <img className="photo" alt="" src={c.photo} />
    ) : null;
  const card = (c: Case) => (
    <button className="card" key={c.id} onClick={() => open(c)}>
      {photo(c)}
      <strong>
        {c.name}
        {c.age ? ", " + c.age : ""}
      </strong>
      <small>
        {c.district} {t("район", "району")}
      </small>
    </button>
  );
  const info = (c: Case) => (
    <>
      {photo(c)}
      <h2>
        {c.name} {c.age}
      </h2>
      <p>
        {c.date} · {c.district} · {c.place}
      </p>
      <p>{c.description}</p>
    </>
  );
  const home = page === "home",
    map = page === "map";
  return (
    <div className="app">
      <header className={home ? "hero" : ""}>
        <div className="bar">
          <b>
            <Scan size={35} /> POLARIS KG
          </b>
          <button
            onClick={() => {
              localStorage.lang = ky ? "ru" : "ky";
              K(!ky);
            }}
          >
            {ky ? "KY / ru" : "RU / ky"}
          </button>
        </div>
        {home && (
          <>
            <h1>
              {ky ? (
                <>
                  Жакыныңыз
                  <br />
                  жоголдубу?
                </>
              ) : (
                <>
                  Пропал
                  <br />
                  близкий?
                </>
              )}
            </h1>
            <button
              className="cta"
              onClick={() => {
                go(db && !uid ? "profile" : "form");
              }}
            >
              {t("Сообщить о пропаже", "Арыз берүү")}
              <ArrowRight />
            </button>
            <button className="sos" onClick={() => go("sos")}>
              <Phone size={19} />
              {t("Экстренная помощь", "Шашылыш жардам")} 112
            </button>
          </>
        )}
      </header>
      <main>
        {["item", "sos"].includes(page) && (
          <button
            className="link"
            onClick={() => go(page === "item" ? back : "home")}
          >
            <ChevronLeft />
            {t("Назад", "Артка")}
          </button>
        )}
        {(home || map) && (
          <>
            <div className="bar">
              <h2>
                {t("Активные поиски", "Издөөдө")} <em>Демо</em>
              </h2>
              {map ? (
                district && (
                  <button className="clearDistrict" onClick={() => F("")}>
                    {t("Сбросить", "Тазалоо")}
                  </button>
                )
              ) : (
                <button aria-label="Фильтр" onClick={() => H(!filters)}>
                  <SlidersHorizontal />
                </button>
              )}
            </div>
            {(map || filters || district) && (
              <select
                aria-label="Район"
                value={district}
                onChange={(e) => F(e.target.value)}
              >
                <option value="">{t("Все районы", "Бардык райондор")}</option>
                {districts.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            )}
            <div className="switch">
              <button className={home ? "on" : ""} onClick={() => go("home")}>
                {t("Список", "Тизме")}
              </button>
              <button className={map ? "on" : ""} onClick={() => go("map")}>
                {t("На карте", "Картада")}
              </button>
            </div>
            {map ? (
              <MapView rows={samples} ky={ky} district={district} choose={F} />
            ) : (
              <div className="grid">
                {active.map(card)}
                {!active.length && t("Нет записей", "Маалымат жок")}
              </div>
            )}
            <p>
              {t(
                "Учебный режим · Только вымышленные данные",
                "Сыноо режими · Ойдон чыгарылган маалыматтар гана",
              )}
            </p>
          </>
        )}
        {page === "sos" && (
          <>
            <h2>{t("Экстренная помощь", "Шашылыш жардам")}</h2>
            <p>
              {t(
                "Откроется набор номера. Вызов подтвердите на телефоне. Для проверки приложения не звоните.",
                "Номер терүү ачылат. Сыноо үчүн чалбаңыз.",
              )}
            </p>
            <a className="cta" href="tel:112">
              <Phone />
              112
            </a>
          </>
        )}
        {page === "form" && (!db || uid) && (
          <Report
            key={uid}
            uid={uid}
            t={t}
            exit={(saved) => {
              go("home");
              if (saved)
                M(
                  t(
                    "Черновик сохранён. Нажмите «Сообщить о пропаже», чтобы продолжить.",
                    "Долбоор сакталды. Улантуу үчүн «Арыз берүү» баскычын басыңыз.",
                  ),
                );
            }}
            send={async (c) => {
              await save(c);
              R((prev) => [c, ...prev.filter((row) => row.id !== c.id)]);
              go("cases");
              M(
                t(
                  "Тестовая заявка отправлена на проверку.",
                  "Сыноо арызы текшерүүгө жөнөтүлдү.",
                ),
              );
            }}
          />
        )}
        {page === "cases" && (
          <>
            <h2>
              {admin
                ? t("Все заявки", "Бардык арыздар")
                : t("Мои заявки", "Менин арыздарым")}
            </h2>
            <p>{db ? "Supabase" : t("На этом устройстве", "Бул түзмөктө")}</p>
            {!rows.length && <p>{t("Пока нет заявок", "Арыздар жок")}</p>}
            {rows.map((c) => (
              <button key={c.id} className="row" onClick={() => open(c)}>
                {c.name} <em>{statuses[c.status]}</em>
              </button>
            ))}
            <button
              className="link"
              onClick={() => run(async () => R(await getCases()))}
            >
              {t("Обновить", "Жаңылоо")}
            </button>
          </>
        )}
        {page === "item" && (
          <>
            {info(selected)}
            {selected.details && (
              <Details
                a={{ ...selected.details, photo: selected.photo }}
                t={t}
              />
            )}
            <p>{statuses[selected.status]}</p>
            {admin && selected.contact && (
              <>
                {!selected.details && <p>{selected.contact}</p>}
                {selected.status === "new" && (
                  <textarea
                    maxLength={2400}
                    aria-label={t(
                      "Описание для ориентировки",
                      "Издөө барагынын сүрөттөмөсү",
                    )}
                    value={selected.description}
                    onChange={(e) =>
                      C({ ...selected, description: e.target.value })
                    }
                  />
                )}
                {selected.status !== "closed" && (
                  <button
                    className="cta"
                    onClick={() =>
                      run(async () => {
                        const c = {
                          ...selected,
                          status:
                            selected.status === "new" ? "approved" : "closed",
                        };
                        await save(c, true);
                        C(c);
                        I("");
                        R(await getCases());
                      })
                    }
                  >
                    {selected.status === "new"
                      ? t("Одобрить", "Бекитүү")
                      : t("Завершить поиск", "Издөөнү аяктоо")}
                  </button>
                )}
              </>
            )}
            {selected.status === "approved" && admin && (
              <button
                className="link"
                onClick={() => run(async () => I(await poster(selected)))}
              >
                {t("Создать ориентировку", "Издөө барагын түзүү")}
              </button>
            )}
            {png && (
              <>
                <img src={png} width="100%" />
                <button
                  className="cta"
                  onClick={() => run(() => download(png))}
                >
                  {t("Сохранить PNG", "PNG сактоо")}
                </button>
              </>
            )}
          </>
        )}
        {page === "profile" && (
          <>
            <h2>{t("Профиль", "Профиль")}</h2>
            <p>
              {db
                ? "Supabase"
                : t(
                    "Локальное демо · без синхронизации",
                    "Жергиликтүү демо · синхрондоштуруу жок",
                  )}
            </p>
            {!db ? (
              <button
                className="cta"
                onClick={() => {
                  S(!staff);
                  go("cases");
                }}
              >
                {staff
                  ? t("Вернуться к роли заявителя", "Арыз ээсине кайтуу")
                  : t("Стать координатором · демо", "Координатор болуу · демо")}
              </button>
            ) : uid ? (
              <>
                <p>
                  {staff
                    ? t("Координатор", "Координатор")
                    : t("Заявитель", "Арыз ээси")}
                </p>
                <button
                  className="cta"
                  onClick={() =>
                    run(async () => {
                      const { error } = await db!.auth.signOut();
                      if (error) throw error;
                      C(blank);
                      go("home");
                    })
                  }
                >
                  {t("Выйти", "Чыгуу")}
                </button>
              </>
            ) : (
              <>
                <p>
                  {t(
                    "Для заявки войдите в тестовый аккаунт",
                    "Арыз берүү үчүн кириңиз",
                  )}
                </p>
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    const fields = new FormData(event.currentTarget);
                    const email = String(fields.get("email") || "").trim();
                    const password = String(fields.get("password") || "");
                    run(async () => {
                      const { error } = await db!.auth.signInWithPassword({
                        email,
                        password,
                      });
                      if (error) {
                        reveal(false);
                        if (error.code === "invalid_credentials")
                          throw Error(
                            t(
                              "Проверьте почту и пароль. Если браузер заполнил их сам, проверьте выбранный аккаунт.",
                              "Почтаны жана сырсөздү текшериңиз.",
                            ),
                          );
                        throw error;
                      }
                      go("home");
                    });
                  }}
                >
                  <label>
                    Email
                    <input
                      type="email"
                      name="email"
                      placeholder="Email"
                      autoComplete="username"
                      required
                      autoCapitalize="none"
                      spellCheck={false}
                    />
                  </label>
                  <label>
                    {t("Пароль", "Сырсөз")}
                    <input
                      type={showPassword ? "text" : "password"}
                      name="password"
                      autoComplete="current-password"
                      required
                      autoCapitalize="none"
                      spellCheck={false}
                    />
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={showPassword}
                      onChange={(e) => reveal(e.target.checked)}
                    />{" "}
                    {t("Показать пароль", "Сырсөздү көрсөтүү")}
                  </label>
                  <button type="submit" disabled={busy} className="cta">
                    {busy ? "…" : t("Войти", "Кирүү")}
                  </button>
                </form>
              </>
            )}
          </>
        )}
        {msg && <p role="alert">{msg}</p>}
      </main>
      <nav>
        {[House, MapPin, ClipboardList, UserRound].map((Icon, i) => {
          const p = ["home", "map", "cases", "profile"][i];
          return (
            <button
              key={i}
              className={p === page ? "active" : ""}
              onClick={() => go(p)}
            >
              <Icon size={21} />
              {
                (ky
                  ? ["Башкы", "Карта", "Арыздар", "Профиль"]
                  : ["Главная", "Карта", "Заявки", "Профиль"])[i]
              }
            </button>
          );
        })}
      </nav>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
