import { Activity, Correction, catalog } from "./workflow";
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
  ImagePlus,
  SlidersHorizontal,
} from "lucide-react";
import {
  db,
  blank,
  samples,
  districts,
  resize,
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
    [draft, D] = useState(blank),
    [step, T] = useState(0),
    [selected, C] = useState(blank),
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
    published: t("Опубликовано", "Жарыяланды"),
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
      if (!session && _ === "SIGNED_OUT") {
        C(blank);
        D(blank);
        I("");
        P("home");
      }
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
  const [published, setPublished] = useState<Case[]>([]);
  useEffect(() => {
    const client = db;
    if (!client) return;
    let live = true,
      serial = 0;
    const reload = () => {
      const id = ++serial;
      catalog()
        .then((list) => {
          if (live && id === serial) setPublished(list);
        })
        .catch((e) => {
          if (live) M(e.message);
        });
    };
    reload();
    const channel = client
      .channel("catalog")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "polaris_public" },
        reload,
      )
      .subscribe();
    window.addEventListener("focus", reload);
    return () => {
      live = false;
      window.removeEventListener("focus", reload);
      void client.removeChannel(channel);
    };
  }, [page, uid]);
  const visible = db ? published : samples;
  const active = visible.filter((r) => !district || district === r.district);
  useEffect(() => {
    if (db && page === "item" && back !== "cases") {
      const current = published.find((row) => row.id === selected.id);
      if (!current) go("home");
    }
  }, [published, page, back, selected.id]);
  function open(c: Case) {
    A(page);
    C(c);
    go("item");
  }
  const photo = (c: Case) =>
    c.photo.startsWith("data:image/") ? (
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
  const field = (
    key: Exclude<keyof Case, "consent">,
    label: string,
    type = "text",
    max = 70,
  ) => (
    <label>
      {label}
      <input
        required
        type={type}
        maxLength={max}
        min={type === "number" ? 1 : undefined}
        max={type === "number" ? 120 : undefined}
        value={draft[key]}
        onChange={(e) => D({ ...draft, [key]: e.target.value })}
      />
    </label>
  );
  const steps = [
    t("Перед подачей", "Арыз берерден мурун"),
    t("Кого ищем?", "Кимди издейбиз?"),
    t("Где и когда?", "Кайда жана качан?"),
    t("Одежда и приметы", "Кийими жана белгилери"),
    t("Фотография", "Сүрөт"),
    t("Контакт заявителя", "Байланыш"),
    t("Проверьте заявку", "Арызды текшериңиз"),
  ];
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
                T(0);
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
        {["form", "item", "sos"].includes(page) && (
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
              <MapView rows={visible} ky={ky} district={district} choose={F} />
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
        {page === "form" && (
          <form
            key={step}
            onSubmit={(e) => {
              e.preventDefault();
              if (step < 6) {
                T(step + 1);
                window.scrollTo(0, 0);
                return;
              }
              run(async () => {
                await save({ ...draft, id: crypto.randomUUID(), owner: uid });
                R(await getCases());
                D(blank);
                T(0);
                go("cases");
              });
            }}
          >
            <p>
              {step + 1} / 7 · {t("Тестовая заявка", "Сыноо арызы")}
            </p>
            <progress value={step + 1} max="7" />
            <h2>{steps[step]}</h2>
            {step === 0 && (
              <>
                <p>
                  {t(
                    "Заявка волонтёрам не заменяет обращения в милицию. Это учебная версия. Используйте только вымышленные сведения и тестовое фото.",
                    "Ыктыярчыларга арыз милицияга кайрылууну алмаштырбайт. Сыноо үчүн гана.",
                  )}
                </p>
                <label>
                  <input type="checkbox" required />{" "}
                  {t(
                    "В тестовом сценарии заявление в милиции зарегистрировано",
                    "Сценарий боюнча арыз милицияда катталган",
                  )}
                </label>
              </>
            )}
            {step === 1 && (
              <>
                {field("name", t("Имя", "Аты"))}
                {field("age", t("Возраст", "Жашы"), "number")}
              </>
            )}
            {step === 2 && (
              <>
                {field("date", t("Дата", "Күнү"), "date")}
                <label>
                  {t("Район", "Район")}
                  <select
                    value={draft.district}
                    onChange={(e) => D({ ...draft, district: e.target.value })}
                  >
                    {districts.map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
                {field("place", t("Ориентир", "Белги"))}
              </>
            )}
            {step === 3 && (
              <textarea
                required
                maxLength={140}
                value={draft.description}
                onChange={(e) => D({ ...draft, description: e.target.value })}
              />
            )}
            {step === 4 && (
              <>
                <p>{t("Фото можно пропустить", "Сүрөт милдеттүү эмес")}</p>
                <label>
                  <ImagePlus /> {t("Загрузить тестовое фото", "Сүрөт жүктөө")}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f)
                        run(async () =>
                          D({ ...draft, photo: await resize(f) }),
                        );
                    }}
                  />
                </label>
                {draft.photo && (
                  <>
                    {photo(draft)}
                    <button
                      type="button"
                      className="link"
                      onClick={() => D({ ...draft, photo: "" })}
                    >
                      {t("Убрать фото", "Сүрөттү алып салуу")}
                    </button>
                  </>
                )}
              </>
            )}
            {step === 5 &&
              field(
                "contact",
                t(
                  "Тестовый контакт · только координатору",
                  "Байланыш · координатор үчүн гана",
                ),
              )}
            {step === 6 && (
              <>
                {info(draft)}
                {db && (
                  <label>
                    <input
                      type="checkbox"
                      checked={draft.consent}
                      onChange={(e) =>
                        D({ ...draft, consent: e.target.checked })
                      }
                    />
                    {t(
                      "Разрешаю публикацию тестовых имени, возраста, района, даты, описания и фото после проверки.",
                      "Текшерүүдөн кийин сыноо аты-жөнүн, жашын, районун, күнүн, сүрөттөмөсүн жана сүрөтүн жарыялоого макулмун.",
                    )}
                  </label>
                )}
              </>
            )}
            <button className="cta" disabled={busy}>
              {step === 6
                ? t("Отправить", "Жөнөтүү")
                : t("Продолжить", "Улантуу")}
              <ArrowRight />
            </button>
            {step > 0 && (
              <button
                type="button"
                className="link"
                disabled={busy}
                onClick={() => T(step - 1)}
              >
                {t("На шаг назад", "Мурунку кадам")}
              </button>
            )}
          </form>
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
            <p>{statuses[selected.status]}</p>
            {admin && back === "cases" && (
              <>
                <p>{selected.contact}</p>
                {selected.status === "new" && (
                  <textarea
                    maxLength={140}
                    value={selected.description}
                    onChange={(e) =>
                      C({ ...selected, description: e.target.value })
                    }
                  />
                )}
                {selected.status === "new" && (
                  <Correction
                    key={selected.id + selected.description}
                    ky={ky}
                    value={selected.description}
                    apply={(description) => C({ ...selected, description })}
                  />
                )}
                {db &&
                  selected.status === "approved" &&
                  (selected.consent ? (
                    <button
                      className="cta"
                      disabled={busy}
                      onClick={() =>
                        run(async () => {
                          if (
                            !window.confirm(
                              t(
                                "Опубликовать имя, возраст, район, дату, описание и фото? Проверьте отсутствие частных сведений.",
                                "Аты-жөнүн, жашын, районун, күнүн, сүрөттөмөсүн жана сүрөтүн жарыялайсызбы?",
                              ),
                            )
                          )
                            return;
                          const c = { ...selected, status: "published" };
                          await save(c, true);
                          C(c);
                          R(await getCases());
                        })
                      }
                    >
                      {t("Опубликовать на карте", "Картада жарыялоо")}
                    </button>
                  ) : (
                    <p>
                      {t(
                        "Нет согласия на публикацию",
                        "Жарыялоого макулдук жок",
                      )}
                    </p>
                  ))}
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
            <Activity
              key={selected.id + uid}
              item={selected}
              staff={staff}
              uid={uid}
              ky={ky}
              labels={statuses}
            />
            {["approved", "published"].includes(selected.status) &&
              admin &&
              back === "cases" && (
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
                      D(blank);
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
