import {
  Quick,
  PublicCase,
  Photo,
  Card,
  Exports,
  Team,
  examples,
  displayDate,
} from "./Search";
import { Plus, X, List, UsersRound, Search } from "lucide-react";
import { Report, Details } from "./Report";
import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  MapPin,
  ClipboardList,
  UserRound,
  Phone,
  ChevronLeft,
  Scan,
  SlidersHorizontal,
} from "lucide-react";
import { db, blank, districts, getCases, save, type Case } from "./data";
import { poster } from "./output";
import { MapView } from "./Map";
import "./style.css";
import "./mobile.css";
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
    [radius, setRadius] = useState(1),
    [initial, seed] = useState<Case>(),
    [afterLogin, resume] = useState(""),
    [back, A] = useState("home");
  const t = (ru: string, k: string) => (ky ? k : ru);
  const admin = staff;
  useEffect(() => {
    const latest = rows.find((r) => r.id === selected.id);
    if (page === "item" && latest && latest.status !== selected.status) {
      C(latest);
      I("");
    }
  }, [rows, selected.id, selected.status, page]);
  const statuses: Record<string, string> = {
    new: t("На проверке", "Текшерүүдө"),
    approved: t("Одобрено", "Бекитилди"),
    closed: t("Завершено", "Жабылды"),
  };
  function go(p: string) {
    reveal(false);
    resume("");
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
      seed(undefined);
      if (["item", "form", "quick", "sight"].includes(page)) go("profile");
    }
  }, [uid]);
  const all = React.useMemo(() => examples(t), [ky]);
  const samples = React.useMemo(
    () => all.filter((c) => c.status === "approved"),
    [all],
  );
  const current = all.find((c) => c.id === selected.id);
  const kind = selected.details?.kind;
  function requireLogin(p: string) {
    if (db && !uid) {
      go("profile");
      resume(p);
    } else go(p);
  }
  async function send(c: Case) {
    await save(c);
    R((prev) => [c, ...prev.filter((row) => row.id !== c.id)]);
    go("cases");
    M(t("Отправлено на проверку · Демо", "Текшерүүгө жөнөтүлдү · Демо"));
  }
  function title(c: Case) {
    return (
      (c.details?.kind === "quick"
        ? t("Быстрая заявка · ", "Тез арыз · ")
        : c.details?.kind === "sighting"
          ? t("Встреча · ", "Жолугушуу · ")
          : c.details?.parent
            ? t("Дополнение · ", "Кошумча · ")
            : "") + c.name
    );
  }
  const active = samples.filter((r) => !district || district === r.district);
  function open(c: Case) {
    A(page);
    C(c);
    go(c.id.startsWith("demo") ? "public" : "item");
  }
  const home = page === "home",
    map = page === "map";
  return (
    <div className={"app" + (png ? " printable" : "")} lang={ky ? "ky" : "ru"}>
      <header>
        <div className="bar">
          <b>
            <Scan size={27} /> POLARIS KG
          </b>
          <button
            className="emergency"
            aria-label={t("Экстренная помощь 112", "Шашылыш жардам 112")}
            onClick={() => go("sos")}
          >
            <Phone size={16} />
            112
          </button>
          <button
            onClick={() => {
              localStorage.lang = ky ? "ru" : "ky";
              K(!ky);
            }}
          >
            {ky ? "KY / ru" : "RU / ky"}
          </button>
        </div>
      </header>
      <main>
        {msg && <p role="alert">{msg}</p>}
        {["item", "sos", "public", "quick", "sight", "poster"].includes(
          page,
        ) && (
          <button
            className="link back"
            onClick={() =>
              go(
                page === "public" || page === "item"
                  ? back
                  : page === "sight" || page === "poster"
                    ? "public"
                    : "home",
              )
            }
          >
            <ChevronLeft size={18} />
            {t("Назад", "Артка")}
          </button>
        )}
        {(home || map) && (
          <>
            <button className="cta lead" onClick={() => requireLogin("quick")}>
              <Plus />
              {t("Сообщить о пропаже", "Арыз берүү")}
            </button>
            <div className="switch">
              {["home", "map"].map((p, i) => (
                <button
                  key={p}
                  aria-pressed={page === p}
                  aria-current={
                    p === page || (p === "home" && map) ? "page" : undefined
                  }
                  onClick={() => go(p)}
                >
                  {i ? <MapPin size={19} /> : <List size={20} />}
                  {i ? t("Карта", "Карта") : t("Лента", "Тизме")}
                </button>
              ))}
            </div>
            <div className="bar">
              <h2>
                {t("Сейчас ищут", "Издөөдө")} · {active.length}
              </h2>
              <em>Демо</em>
              <button
                aria-label={
                  district
                    ? t("Сбросить район", "Районду тазалоо")
                    : t("Фильтр", "Чыпка")
                }
                onClick={() => {
                  if (district) F("");
                  H(!filters);
                }}
              >
                {district ? <X /> : <SlidersHorizontal />}
              </button>
            </div>
            {(map || district || filters) && (
              <select
                aria-label={t("Район", "Район")}
                value={district}
                onChange={(e) => F(e.target.value)}
              >
                <option value="">{t("Все районы", "Бардык райондор")}</option>
                {districts.map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
            )}
            {map && (
              <>
                {district && active.length > 0 ? (
                  <label>
                    {t("Радиус поиска", "Издөө радиусу")} · {radius} км
                    <input
                      type="range"
                      min="0.5"
                      max="3"
                      step="0.5"
                      value={radius}
                      onChange={(e) => setRadius(+e.target.value)}
                    />
                  </label>
                ) : (
                  <small>
                    {t(
                      "Выбери район с активным поиском для настройки радиуса.",
                      "Радиус үчүн издөө жүрүп жаткан районду тандаңыз.",
                    )}
                  </small>
                )}
                <MapView
                  rows={samples}
                  ky={ky}
                  district={district}
                  choose={F}
                  radius={active.length ? radius : undefined}
                />
              </>
            )}
            <div className="stack">
              {active.map((c) => (
                <Card key={c.id} c={c} t={t} open={open} />
              ))}
              {!active.length && t("Нет активных поисков", "Издөө жок")}
              {!map && (!district || district === all[2].district) && (
                <>
                  <h3>{t("Завершённые поиски", "Аяктаган издөөлөр")}</h3>
                  <Card c={all[2]} t={t} open={open} />
                </>
              )}
            </div>
            <p>
              {t(
                "Учебный режим · Только вымышленные данные",
                "Сыноо режими · Ойдон чыгарылган маалыматтар гана",
              )}
            </p>
          </>
        )}
        {page === "public" && current && (
          <PublicCase
            c={current}
            t={t}
            sight={() => requireLogin("sight")}
            share={() =>
              run(async () => {
                const image = await poster(current);
                go("poster");
                I(image);
              })
            }
          />
        )}
        {page === "poster" && png && <Exports png={png} t={t} />}
        {page === "team" && <Team t={t} />}
        {(page === "quick" || page === "sight") && (!db || uid) && (
          <Quick
            key={page + uid}
            uid={uid}
            t={t}
            target={page === "sight" ? current : undefined}
            send={send}
            full={(draft) => {
              seed(draft);
              go("form");
            }}
          />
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
                    "Черновик сохранён. Чтобы продолжить, откройте подробную анкету или исходную быструю заявку в разделе «Заявки».",
                    "Долбоор сакталды. Улантуу үчүн «Арыздар» бөлүмүнө кириңиз.",
                  ),
                );
            }}
            initial={initial}
            send={send}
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
            <button
              className="cta second"
              onClick={() => {
                seed(undefined);
                requireLogin("form");
              }}
            >
              {t("Подробная анкета", "Толук арыз")}
            </button>
            {!rows.length && <p>{t("Пока нет заявок", "Арыздар жок")}</p>}
            {rows.map((c) => (
              <button key={c.id} className="row" onClick={() => open(c)}>
                {title(c)} <em>{statuses[c.status]}</em>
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
            {selected.photo && <Photo c={selected} t={t} />}
            <h2>
              {title(selected)} {selected.age && " · ≈ " + selected.age}
            </h2>
            <p>
              {[
                displayDate(selected.date),
                selected.details?.time,
                selected.district,
                selected.place,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
            <p>{selected.description}</p>
            {kind && (
              <p>
                {t("Контакт", "Байланыш")} · {selected.contact}
              </p>
            )}
            {kind === "quick" &&
              selected.status === "new" &&
              selected.owner === uid &&
              !rows.some((c) => c.details?.parent === selected.id) && (
                <button
                  className="cta"
                  onClick={() => {
                    seed(selected);
                    go("form");
                  }}
                >
                  {t("Дополнить анкету", "Арызды толуктоо")}
                </button>
              )}
            {rows
              .filter(
                (c) =>
                  c.id === selected.details?.parent ||
                  c.details?.parent === selected.id,
              )
              .map((c) => (
                <button
                  key={c.id}
                  className="link"
                  onClick={() => {
                    C(c);
                    I("");
                    window.scrollTo(0, 0);
                  }}
                >
                  {t("Связано", "Байланыштуу")} · {title(c)}
                </button>
              ))}
            {selected.details && !kind && (
              <Details
                a={{ ...selected.details, photo: selected.photo }}
                t={t}
              />
            )}
            <p>{statuses[selected.status]}</p>
            {admin && selected.contact && (
              <>
                {!selected.details && <p>{selected.contact}</p>}
                {selected.status === "new" && !kind && (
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
                            selected.status === "new" && !kind
                              ? "approved"
                              : "closed",
                        };
                        await save(c, true);
                        C(c);
                        I("");
                        R(await getCases());
                      })
                    }
                  >
                    {kind
                      ? t("Завершить обработку", "Иштетүүнү аяктоо")
                      : selected.status === "new"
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
            {png && <Exports png={png} t={t} />}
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
                      go(afterLogin || "home");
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
      </main>
      {!(page === "public" && current?.status === "approved") && (
        <nav>
          {[Search, ClipboardList, UsersRound, UserRound].map((Icon, i) => {
            const p = ["home", "cases", "team", "profile"][i];
            return (
              <button
                key={p}
                className={p === page || (p === "home" && map) ? "active" : ""}
                aria-current={
                  p === page || (p === "home" && map) ? "page" : undefined
                }
                onClick={() => go(p)}
              >
                <Icon size={22} />
                {
                  (ky
                    ? ["Издөө", "Арыздар", "Ыктыярчы", "Профиль"]
                    : ["Поиск", "Заявки", "Волонтёры", "Профиль"])[i]
                }
              </button>
            );
          })}
        </nav>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
